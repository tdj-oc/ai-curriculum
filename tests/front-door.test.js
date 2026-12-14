const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const vm = require('node:vm');
const { spawn } = require('node:child_process');
const test = require('node:test');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const script = path.join(root, 'exercises', 'front-door.mjs');
const KEY = 'k-0123456789abcdef0123456789abcdef0123456789abcdef';
const PROMPT = 'PROMPT-MARKER-what-is-the-refund-window';

// A stand-in for llama-server on an ephemeral port. Requests wait while `hold` is set.
function mockUpstream() {
  const seen = [];
  const seenHeaders = [];
  const waiting = [];
  const state = { hold: false };
  const server = http.createServer((req, res) => {
    const parts = [];
    req.on('data', (c) => parts.push(c));
    req.on('end', () => {
      seen.push(JSON.parse(Buffer.concat(parts).toString('utf8')));
      seenHeaders.push(req.headers);
      const answer = () => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ choices: [{ message: { content: 'ok' } }] })); };
      if (state.hold) waiting.push(answer); else answer();
    });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({
    server, seen, seenHeaders, state, port: server.address().port,
    release() { while (waiting.length) waiting.shift()(); },
    close: () => new Promise((done) => { server.closeAllConnections(); server.close(done); })
  })));
}

function startFrontDoor(env) {
  const child = spawn(process.execPath, [script], { env: { PATH: process.env.PATH, FRONT_DOOR_PORT: '0', ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  const lines = [];
  let stderr = '';
  child.stderr.on('data', (c) => { stderr += c; });
  const ready = new Promise((resolve, reject) => {
    let buffer = '';
    child.stdout.on('data', (chunk) => {
      buffer += chunk;
      let cut;
      while ((cut = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, cut);
        buffer = buffer.slice(cut + 1);
        lines.push(line);
        try { const parsed = JSON.parse(line); if (parsed.event === 'listening') resolve(parsed.port); } catch { /* a log line */ }
      }
    });
    child.once('exit', (code) => reject(new Error(`front door exited with ${code}: ${stderr}`)));
  });
  const exited = new Promise((resolve) => child.once('exit', (code) => resolve(code)));
  return { child, lines, ready, exited, stderr: () => stderr, stop: () => { child.kill(); return exited; } };
}

const post = (port, body, key = KEY) => fetch(`http://127.0.0.1:${port}/v1/chat/completions`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) },
  body: typeof body === 'string' ? body : JSON.stringify(body)
});
const chat = (extra = {}) => ({ messages: [{ role: 'user', content: PROMPT }], ...extra });

async function closedPort() {
  const probe = http.createServer();
  await new Promise((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const { port } = probe.address();
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

test('front door: 200 with a valid key and the output cap, 401 without, 400 and 413 for bad bodies, and a log without secrets', async () => {
  const upstream = await mockUpstream();
  const door = startFrontDoor({ CLIENT_KEYS: `alice:${KEY}`, UPSTREAM_PORT: String(upstream.port) });
  try {
    const port = await door.ready;
    const ok = await post(port, chat({ max_tokens: 500 }));
    assert.equal(ok.status, 200);
    assert.equal((await ok.json()).choices[0].message.content, 'ok');
    assert.equal(upstream.seen[0].max_tokens, 128, 'a larger request is cut to the cap');
    await post(port, chat());
    assert.equal(upstream.seen[1].max_tokens, 128, 'a missing value gets the cap');
    await post(port, chat({ max_tokens: 20 }));
    assert.equal(upstream.seen[2].max_tokens, 20, 'a smaller request is kept');

    assert.equal((await post(port, chat(), null)).status, 401);
    assert.equal((await post(port, chat(), 'not-the-key')).status, 401);
    assert.equal(upstream.seen.length, 3, 'a refused caller never reaches the model');

    assert.equal((await post(port, 'this is not json')).status, 400);
    assert.equal((await post(port, '[1,2]')).status, 400);

    // Bytes, not characters: 3,000 three-byte characters are 9,000 bytes, over the 8,192 limit.
    const big = await post(port, JSON.stringify({ messages: [{ role: 'user', content: '€'.repeat(3000) }] }));
    assert.equal(big.status, 413);
    assert.equal(upstream.seen.length, 3);

    const logged = door.lines.join('\n');
    assert.match(logged, /"client":"alice"/);
    assert.match(logged, /"client":"none"/);
    assert.doesNotMatch(logged, new RegExp(KEY));
    assert.doesNotMatch(logged, /PROMPT-MARKER/);
    assert.doesNotMatch(door.stderr(), new RegExp(KEY));
  } finally {
    await door.stop();
    await upstream.close();
  }
});

test('front door: the output cap also covers n_predict and max_completion_tokens, which llama-server would otherwise honour', async () => {
  const upstream = await mockUpstream();
  const door = startFrontDoor({ CLIENT_KEYS: `alice:${KEY}`, UPSTREAM_PORT: String(upstream.port) });
  try {
    const port = await door.ready;
    assert.equal((await post(port, chat({ n_predict: 100000, max_completion_tokens: 100000 }))).status, 200);
    assert.equal(upstream.seen[0].max_tokens, 128);
    assert.equal('n_predict' in upstream.seen[0], false, 'n_predict is removed');
    assert.equal('max_completion_tokens' in upstream.seen[0], false, 'max_completion_tokens is removed');
  } finally {
    await door.stop();
    await upstream.close();
  }
});

test('front door: the upstream key is sent only when UPSTREAM_API_KEY is set, and the client key is never forwarded', async () => {
  const upstream = await mockUpstream();
  const without = startFrontDoor({ CLIENT_KEYS: `alice:${KEY}`, UPSTREAM_PORT: String(upstream.port) });
  const withKey = startFrontDoor({ CLIENT_KEYS: `alice:${KEY}`, UPSTREAM_PORT: String(upstream.port), UPSTREAM_API_KEY: 'upstream-secret-value' });
  try {
    await post(await without.ready, chat());
    assert.equal(upstream.seenHeaders[0].authorization, undefined, 'no upstream key configured, nothing sent');
    await post(await withKey.ready, chat());
    assert.equal(upstream.seenHeaders[1].authorization, 'Bearer upstream-secret-value');
    assert.doesNotMatch(withKey.lines.join('\n'), /upstream-secret-value/);
  } finally {
    await without.stop();
    await withKey.stop();
    await upstream.close();
  }
});

test('front door: the fifth simultaneous request is refused with 429, and refused callers take no place', async () => {
  const upstream = await mockUpstream();
  upstream.state.hold = true;
  const door = startFrontDoor({ CLIENT_KEYS: `alice:${KEY}`, UPSTREAM_PORT: String(upstream.port) });
  try {
    const port = await door.ready;
    // Unauthenticated callers do not count toward the limit.
    for (let i = 0; i < 6; i += 1) assert.equal((await post(port, chat(), 'wrong')).status, 401);
    const four = [1, 2, 3, 4].map(() => post(port, chat()));
    while (upstream.seen.length < 4) await new Promise((resolve) => setTimeout(resolve, 10));
    const fifth = await post(port, chat());
    assert.equal(fifth.status, 429);
    assert.equal(fifth.headers.get('retry-after'), '2');
    upstream.state.hold = false;
    upstream.release();
    assert.deepEqual((await Promise.all(four)).map((r) => r.status), [200, 200, 200, 200]);
    assert.equal((await post(port, chat())).status, 200, 'places are freed when responses finish');
  } finally {
    await door.stop();
    await upstream.close();
  }
});

test('front door: only allow-listed fields are forwarded, stream is forced off, and messages must be a list', async () => {
  const upstream = await mockUpstream();
  const door = startFrontDoor({ CLIENT_KEYS: `alice:${KEY}`, UPSTREAM_PORT: String(upstream.port) });
  try {
    const port = await door.ready;
    const ok = await post(port, chat({ model: 'm', temperature: 0.2, stream: true, n: 8, grammar: 'root ::= "x"', id_slot: 3, cache_prompt: true, logit_bias: [[1, 5]], tools: [] }));
    assert.equal(ok.status, 200);
    assert.deepEqual(Object.keys(upstream.seen[0]).sort(), ['max_tokens', 'messages', 'model', 'stream', 'temperature']);
    assert.equal(upstream.seen[0].stream, false);
    assert.equal((await post(port, { prompt: 'no messages' })).status, 400);
    assert.equal((await post(port, { messages: 'hi' })).status, 400);
    assert.equal(upstream.seen.length, 1);
    // the scheme is case-insensitive and required
    const lower = await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', headers: { Authorization: `bearer ${KEY}` }, body: JSON.stringify(chat()) });
    assert.equal(lower.status, 200);
    const bare = await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', headers: { Authorization: KEY }, body: JSON.stringify(chat()) });
    assert.equal(bare.status, 401);
    // an oversized Content-Length is refused before the body is read
    const big = await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', headers: { Authorization: `Bearer ${KEY}` }, body: 'x'.repeat(9000) });
    assert.equal(big.status, 413);
  } finally {
    await door.stop();
    await upstream.close();
  }
});

test('front door: a client that disconnects makes the front door drop its upstream request', async () => {
  const upstream = await mockUpstream();
  upstream.state.hold = true;
  let upstreamClosed = false;
  upstream.server.on('connection', (socket) => socket.on('close', () => { upstreamClosed = true; }));
  const door = startFrontDoor({ CLIENT_KEYS: `alice:${KEY}`, UPSTREAM_PORT: String(upstream.port) });
  try {
    const port = await door.ready;
    const controller = new AbortController();
    const aborted = fetch(`http://127.0.0.1:${port}/v1/chat/completions`, { method: 'POST', signal: controller.signal, headers: { Authorization: `Bearer ${KEY}` }, body: JSON.stringify(chat()) }).catch(() => {});
    for (let i = 0; i < 500 && upstream.seen.length < 1; i += 1) await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(upstream.seen.length, 1, 'the request reached the model server within five seconds');
    controller.abort();
    await aborted;
    for (let i = 0; i < 100 && !upstreamClosed; i += 1) await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal(upstreamClosed, true, 'the upstream connection is closed once the client is gone');
  } finally {
    upstream.release();
    await door.stop();
    await upstream.close();
  }
});

test('front door: a model server that never answers gets 504 after UPSTREAM_TIMEOUT_MS and frees the place', async () => {
  const upstream = await mockUpstream();
  upstream.state.hold = true;
  const door = startFrontDoor({ CLIENT_KEYS: `alice:${KEY}`, UPSTREAM_PORT: String(upstream.port), UPSTREAM_TIMEOUT_MS: '500' });
  try {
    const port = await door.ready;
    const response = await post(port, chat());
    assert.equal(response.status, 504);
    assert.match((await response.json()).error, /too slow/);
    upstream.state.hold = false;
    assert.equal((await post(port, chat())).status, 200, 'the place was freed');
  } finally {
    upstream.release();
    await door.stop();
    await upstream.close();
  }
});

test('front door: 502 when the model server is down', async () => {
  const door = startFrontDoor({ CLIENT_KEYS: `alice:${KEY}`, UPSTREAM_PORT: String(await closedPort()) });
  try {
    const port = await door.ready;
    const response = await post(port, chat());
    assert.equal(response.status, 502);
    assert.match((await response.json()).error, /unavailable/);
  } finally {
    await door.stop();
  }
});

test('front door: a missing or malformed CLIENT_KEYS stops it with one line, and it refuses any host but 127.0.0.1', async () => {
  const bad = [
    [{}, /CLIENT_KEYS must look like/],
    [{ CLIENT_KEYS: '' }, /CLIENT_KEYS must look like/],
    [{ CLIENT_KEYS: 'alice' }, /CLIENT_KEYS must look like/],
    [{ CLIENT_KEYS: 'alice:' }, /CLIENT_KEYS must look like/],
    [{ CLIENT_KEYS: ':secret-value' }, /CLIENT_KEYS must look like/],
    [{ CLIENT_KEYS: `alice:${KEY},` }, /CLIENT_KEYS must look like/],
    [{ CLIENT_KEYS: `alice:${KEY}`, FRONT_DOOR_HOST: '0.0.0.0' }, /only listens on 127\.0\.0\.1/],
    [{ CLIENT_KEYS: `alice:${KEY}`, FRONT_DOOR_PORT: 'eighty' }, /FRONT_DOOR_PORT must be/],
    [{ CLIENT_KEYS: 'alice:short' }, /at least 24 characters/],
    [{ CLIENT_KEYS: `alice:${KEY}`, UPSTREAM_TIMEOUT_MS: 'soon' }, /UPSTREAM_TIMEOUT_MS must be/],
    [{ CLIENT_KEYS: `alice:${KEY}`, UPSTREAM_TIMEOUT_MS: '9999999999' }, /UPSTREAM_TIMEOUT_MS must be/]
  ];
  for (const [env, message] of bad) {
    const door = startFrontDoor(env);
    const code = await door.exited;
    assert.equal(code, 2, JSON.stringify(Object.keys(env)));
    assert.match(door.stderr(), message);
    assert.equal(door.stderr().trim().split('\n').length, 1, 'one line, no stack trace');
    assert.doesNotMatch(door.stderr(), /secret-value|k-0123/);
    await door.ready.catch(() => {});
  }
});

test('the capstone lesson excerpt of front-door.mjs matches the file line for line and marks every gap', () => {
  const sandbox = { window: {} };
  for (const filename of ['data/course-data.js', 'data/course-data-practical.js', 'data/course-data-advanced.js', 'data/course-data-hosting-labs.js', 'data/course-data-hardware-practicals.js', 'data/course-data-primers.js']) {
    vm.runInNewContext(fs.readFileSync(path.join(root, filename), 'utf8'), sandbox, { filename });
  }
  const module = sandbox.window.LOCAL_AI_COURSE.modules.find((m) => m.id === 'local-service-capstone');
  const section = module.sections.find((s) => s.id === 'auth-and-limits');
  const unescape = (text) => text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const figure = section.body.match(/<figcaption>(exercises\/front-door\.mjs[^<]*)<\/figcaption><pre><code>([\s\S]*?)<\/code><\/pre>/);
  assert.ok(figure, 'the lesson shows exercises/front-door.mjs in a captioned figure');
  const source = fs.readFileSync(script, 'utf8').split('\n');
  let last = -1;
  let gap = true;
  for (const line of unescape(figure[2]).split('\n')) {
    if (line.trim().startsWith('// ...')) { gap = true; continue; }
    if (gap) {
      const found = source.indexOf(line, last + 1);
      assert.ok(found > last, `"${line}" is not in front-door.mjs after the previous line`);
      last = found;
    } else {
      assert.equal(line, source[last + 1], `after "${source[last]}" the file continues "${source[last + 1]}" (mark a gap with // ...)`);
      last += 1;
    }
    gap = false;
  }
  assert.match(fs.readFileSync(path.join(root, 'exercises', 'GUIDE.md'), 'utf8'), /front-door\.mjs/);
});
