const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const test = require('node:test');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const modulePath = path.join(root, 'exercises', 'ports.mjs');

function loadPorts() {
  return import(pathToFileURL(modulePath).href);
}

function withTempDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ports-test-'));
  try {
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// Occupies a port on a given host until released; used to force "busy".
function occupy(port, host) {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen({ port, host, exclusive: true }, () => resolve(server));
  });
}

function release(server) {
  return new Promise((resolve) => server.close(() => resolve()));
}

// Finds a free ephemeral port to build a deterministic, non-flaky fixture.
function freeEphemeralPort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen({ port: 0, host: '127.0.0.1' }, () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

test('canonical port is preferred when the probe reports it free', async () => {
  const { suggestPorts } = await loadPorts();
  const alwaysFree = async () => true;
  const { services, moved } = await suggestPorts(['dev'], { probe: alwaysFree, includeOwner: false });
  assert.equal(services.length, 1);
  assert.equal(services[0].suggested, services[0].canonical);
  assert.equal(services[0].busy, false);
  assert.deepEqual(moved, []);
});

test('service moves to the next free port when the canonical port is occupied (real bind)', async () => {
  const { suggestPorts, probePort } = await loadPorts();
  const occupiedPort = await freeEphemeralPort();
  const server = await occupy(occupiedPort, '127.0.0.1');
  try {
    // Real net.createServer probing against the port we actually occupied,
    // remapped onto the service's canonical port; every other candidate is
    // treated as free so the result never depends on other host state.
    const probe = async (candidatePort, host) => {
      if (candidatePort === 8080) return probePort(occupiedPort, host);
      return true;
    };
    const { services, moved } = await suggestPorts(['llama'], { range: 3, includeOwner: false, probe });
    assert.equal(services[0].canonical, 8080);
    assert.equal(services[0].busy, true, 'the occupied port must be reported busy');
    assert.notEqual(services[0].suggested, 8080);
    assert.ok(moved.includes('llama'));
  } finally {
    await release(server);
  }
});

test('a wildcard-only (0.0.0.0) bind counts as busy', async () => {
  const port = await freeEphemeralPort();
  const server = await occupy(port, '0.0.0.0');
  try {
    const { probePort } = await loadPorts();
    const freeOn127 = await probePort(port, '127.0.0.1');
    assert.equal(freeOn127, false, 'binding 127.0.0.1 must fail while 0.0.0.0 holds the port');
  } finally {
    await release(server);
  }
});

test('overlapping search windows never assign the same port to two services', async () => {
  const { suggestPorts } = await loadPorts();
  // llama (canonical 8080) and litellm (canonical 4000) get a wide enough
  // range that their windows overlap; only ports 8080 and 8090 are ever free,
  // forcing both services to compete for the same two slots.
  const probe = async (port) => port === 8080 || port === 8090;
  const { services } = await suggestPorts(['llama', 'litellm'], { range: 4200, probe, includeOwner: false });
  const suggestions = services.map((service) => service.suggested).filter((value) => value !== null);
  assert.equal(suggestions.length, 2);
  assert.equal(new Set(suggestions).size, suggestions.length, 'no two services may share a suggested port');
});

test('a service with no free port anywhere in its range reports suggested: null', async () => {
  const { suggestPorts } = await loadPorts();
  const neverFree = async () => false;
  const { services } = await suggestPorts(['dev'], { range: 5, probe: neverFree, includeOwner: false });
  assert.equal(services[0].suggested, null);
  assert.equal(services[0].busy, true);
});

test('--json emits the documented schema', async () => {
  const { suggestPorts, buildEnv, OWNER_TOOLS } = await loadPorts();
  const { services, moved } = await suggestPorts(['ollama', 'dev'], {
    probe: async () => true,
    includeOwner: false
  });
  const payload = {
    checkedAt: new Date().toISOString(),
    platform: process.platform,
    hosts: ['127.0.0.1', '0.0.0.0'],
    ownerTools: OWNER_TOOLS,
    services,
    moved,
    env: buildEnv(services)
  };
  assert.match(payload.checkedAt, /^\d{4}-\d{2}-\d{2}T/);
  assert.equal(payload.platform, process.platform);
  assert.deepEqual(payload.hosts, ['127.0.0.1', '0.0.0.0']);
  assert.ok(Array.isArray(payload.ownerTools));
  for (const service of payload.services) {
    for (const key of ['id', 'env', 'canonical', 'suggested', 'busy', 'owner', 'range']) {
      assert.ok(key in service, `service is missing ${key}`);
    }
    assert.ok(Array.isArray(service.range));
    assert.equal(service.range.length, 2);
  }
  assert.ok('OLLAMA_API_BASE' in payload.env);
  assert.match(payload.env.OLLAMA_API_BASE, /^http:\/\/host\.docker\.internal:\d+$/);
});

test('--json produced by the CLI matches the schema and has no secret-looking values', () => {
  const result = spawnSync(process.execPath, [modulePath, '--json', '--services', 'dev'], {
    encoding: 'utf8',
    timeout: 15000
  });
  assert.equal(result.status, 0);
  const payload = JSON.parse(result.stdout);
  assert.ok(payload.checkedAt);
  assert.ok(Array.isArray(payload.services));
  assert.equal(payload.services.length, 1);
  assert.doesNotMatch(result.stdout, /KEY|TOKEN|PASSWORD|SECRET/i);
});

test('--write-env writes ports only, with no secret-looking lines', () => withTempDir(async (dir) => {
  const target = path.join(dir, 'sample.env');
  const result = spawnSync(
    process.execPath,
    [modulePath, '--services', 'ollama,dev', '--write-env', target, '--no-owner'],
    { encoding: 'utf8', timeout: 15000 }
  );
  assert.ok(result.status === 0 || result.status === 1);
  assert.ok(fs.existsSync(target));
  const content = fs.readFileSync(target, 'utf8');
  assert.match(content, /^OLLAMA_PORT=\d+$/m);
  assert.match(content, /^DEV_PORT=\d+$/m);
  assert.match(content, /^OLLAMA_API_BASE=http:\/\/host\.docker\.internal:\d+$/m);
  for (const line of content.split('\n')) {
    if (!line || line.startsWith('#')) continue;
    assert.doesNotMatch(line, /KEY|TOKEN|PASSWORD|SECRET/i, `line looks secret-like: ${line}`);
  }
}));

test('renderEnv never writes the busy canonical port for a service with no free port', async () => {
  const { suggestPorts, renderEnv } = await loadPorts();
  const { services } = await suggestPorts(['ollama', 'dev'], { range: 3, probe: async () => false, includeOwner: false });
  assert.ok(services.every((service) => service.suggested === null));
  const content = renderEnv(services);
  assert.doesNotMatch(content, /^[A-Z_]+=\d+$/m, 'no port assignment is written for a stuck service');
  assert.doesNotMatch(content, /^OLLAMA_API_BASE=/m);
  assert.match(content, /^# OLLAMA_PORT not set: no free port/m);
  const mixed = await suggestPorts(['ollama', 'dev'], { range: 3, probe: async (port) => !(port >= 11434 && port <= 11436), includeOwner: false });
  const mixedContent = renderEnv(mixed.services);
  assert.doesNotMatch(mixedContent, /^OLLAMA_PORT=/m);
  assert.match(mixedContent, /^DEV_PORT=\d+$/m, 'a service that did find a port is still written');
});

test('an unknown --services entry exits 2', () => {
  const result = spawnSync(process.execPath, [modulePath, '--services', 'not-a-real-service'], {
    encoding: 'utf8',
    timeout: 15000
  });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /unknown service/);
});

test('an unknown flag exits 2', () => {
  const result = spawnSync(process.execPath, [modulePath, '--not-a-flag'], { encoding: 'utf8', timeout: 15000 });
  assert.equal(result.status, 2);
});

test('--help exits 0', () => {
  const result = spawnSync(process.execPath, [modulePath, '--help'], { encoding: 'utf8', timeout: 15000 });
  assert.equal(result.status, 0);
  assert.match(result.stdout, /--services/);
});

test('parseArgs rejects an unknown service and a bad --range', async () => {
  const { parseArgs } = await loadPorts();
  assert.throws(() => parseArgs(['--services', 'nope']), /unknown service/);
  assert.throws(() => parseArgs(['--range', '0']), /--range/);
  assert.throws(() => parseArgs(['--range', 'abc']), /--range/);
  const parsed = parseArgs(['--services', 'ollama,dev', '--json', '--range', '5']);
  assert.deepEqual(parsed.services, ['ollama', 'dev']);
  assert.equal(parsed.json, true);
  assert.equal(parsed.range, 5);
});

test('parseDockerPs reads neutral fixture names and ignores unpublished ports', async () => {
  const { parseDockerPs } = await loadPorts();
  const fixture = [
    'demo-ollama\t127.0.0.1:11434->11434/tcp',
    'demo-webui\t127.0.0.1:3000->8080/tcp',
    'demo-unpublished\t8000/tcp',
    'demo-empty\t'
  ].join('\n');
  const owners = parseDockerPs(fixture);
  assert.equal(owners.get(11434), 'demo-ollama');
  assert.equal(owners.get(3000), 'demo-webui');
  assert.equal(owners.has(8000), false);
});

test('parseSs reads a neutral ss -ltnp fixture with and without a process column', async () => {
  const { parseSs } = await loadPorts();
  const withProcess = 'LISTEN 0      4096        127.0.0.1:11434      0.0.0.0:*          users:(("demo-ollama",pid=4242,fd=7))';
  const withoutProcess = 'LISTEN 0      4096        127.0.0.1:11434      0.0.0.0:*';
  assert.equal(parseSs(withProcess, 11434), 'demo-ollama');
  assert.equal(parseSs(withoutProcess, 11434), null);
  assert.equal(parseSs(withProcess, 9999), null);
});

test('parseLsof reads a neutral lsof fixture', async () => {
  const { parseLsof } = await loadPorts();
  const fixture = [
    'COMMAND   PID  USER   FD   TYPE DEVICE SIZE/OFF NODE NAME',
    'demo-svc  4242 user   10u  IPv4 0x1234      0t0  TCP 127.0.0.1:11434 (LISTEN)'
  ].join('\n');
  assert.equal(parseLsof(fixture), 'demo-svc');
  assert.equal(parseLsof(''), null);
});

test('parsePowerShell reads a neutral Get-NetTCPConnection-derived fixture', async () => {
  const { parsePowerShell } = await loadPorts();
  assert.equal(parsePowerShell('demo-svc\n'), 'demo-svc');
  assert.equal(parsePowerShell('\n\n'), null);
  assert.equal(parsePowerShell(''), null);
});

test('lookupOwner is never fatal when every tool fails or is missing', async () => {
  const { lookupOwner } = await loadPorts();
  const failingSpawn = () => ({ error: new Error('ENOENT'), stdout: undefined });
  const result = lookupOwner(11434, { spawn: failingSpawn });
  assert.equal(result, null);
});

test('lookupOwner returns the first tool that identifies an owner, in documented order', async () => {
  const { lookupOwner } = await loadPorts();
  const spawn = (command) => {
    if (command === 'docker') return { status: 0, stdout: 'demo-ollama\t127.0.0.1:11434->11434/tcp\n' };
    return { status: 1, stdout: '' };
  };
  const result = lookupOwner(11434, { spawn });
  assert.deepEqual(result, { source: 'docker', name: 'demo-ollama' });
});

test('run-eval --threshold sets the pass rate needed for exit code 0', async () => {
  const http = require('node:http');
  const { spawn } = require('node:child_process');
  const script = path.join(root, 'exercises', 'eval-skeleton', 'run-eval.mjs');
  // The fake model answers "alpha" every time, so only cases that expect "alpha" pass.
  const server = http.createServer((req, res) => {
    req.resume();
    req.on('end', () => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: 'alpha' } }] }));
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'run-eval-threshold-'));
  const cases = path.join(dir, 'cases.json');
  const contains = (id, value) => ({ id, prompt: 'x', expect: { type: 'contains', value } });
  fs.writeFileSync(cases, JSON.stringify([contains('a', 'alpha'), contains('b', 'alpha'), contains('c', 'alpha'), contains('d', 'beta')]));
  const runWith = (extra) => new Promise((resolve) => {
    const child = spawn(process.execPath, [script, '--endpoint', `http://127.0.0.1:${server.address().port}/v1/chat/completions`, '--cases', cases, ...extra]);
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('close', (status) => resolve({ status, stdout, stderr }));
  });
  try {
    const strict = await runWith([]);
    assert.equal(strict.status, 1, 'default threshold is 100 percent');
    assert.match(strict.stdout, /3\/4 passed \(75\.0%\)/);
    const relaxed = await runWith(['--threshold', '70']);
    assert.equal(relaxed.status, 0, relaxed.stderr);
    assert.match(relaxed.stdout, /gate: pass rate 75\.0% >= threshold 70%/);
    const tight = await runWith(['--threshold', '90']);
    assert.equal(tight.status, 1);
    const bad = await runWith(['--threshold', 'lots']);
    assert.equal(bad.status, 2);
    assert.match(bad.stderr, /--threshold must be a number/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
    await new Promise((resolve) => server.close(resolve));
  }
});

test('run-eval scores strictly: equals, regex, fenced JSON, think blocks, truncation, and unknown types', async () => {
  const http = require('node:http');
  const { spawn } = require('node:child_process');
  const script = path.join(root, 'exercises', 'eval-skeleton', 'run-eval.mjs');
  const shipped = JSON.parse(fs.readFileSync(path.join(root, 'exercises', 'eval-skeleton', 'cases.json'), 'utf8'));
  let reply = { content: '' };
  const server = http.createServer((req, res) => {
    req.resume();
    req.on('end', () => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: reply.content }, finish_reason: reply.finish || 'stop' }] }));
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'run-eval-strict-'));
  const run = (cases, content, finish) => new Promise((resolve) => {
    reply = { content, finish };
    const file = path.join(dir, 'cases.json');
    fs.writeFileSync(file, JSON.stringify(cases));
    const child = spawn(process.execPath, [script, '--endpoint', `http://127.0.0.1:${server.address().port}/v1/chat/completions`, '--cases', file]);
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('close', (status) => resolve({ status, stdout, stderr }));
  });
  const one = (expect) => [{ id: 'c', prompt: 'x', expect }];
  try {
    // The shipped one-word case must reject a reply that only contains the word.
    const wordCase = shipped.filter((c) => c.id === 'one-word-reply');
    assert.equal((await run(wordCase, 'Sure, not ready at all')).status, 1);
    assert.equal((await run(wordCase, ' ready\n')).status, 0);
    const numberCase = shipped.filter((c) => c.id === 'arithmetic');
    assert.equal((await run(numberCase, '142')).status, 1, '42 inside 142 is not an exact answer');
    assert.equal((await run(numberCase, '42')).status, 0);
    // contains still means "appears somewhere".
    assert.equal((await run(one({ type: 'contains', value: 'ready' }), 'Sure, not ready at all')).status, 0);
    // regex, with and without flags.
    assert.equal((await run(one({ type: 'regex', value: '^ready$' }), 'ready')).status, 0);
    assert.equal((await run(one({ type: 'regex', value: '^ready$' }), 'not ready')).status, 1);
    assert.equal((await run(one({ type: 'regex', value: '^ready$', flags: 'i' }), 'READY')).status, 0);
    // A fenced JSON reply fails by default and passes only when the case opts in.
    const fenced = '```json\n{"id":"T-100"}\n```';
    assert.equal((await run(one({ type: 'json', keys: ['id'] }), fenced)).status, 1);
    assert.equal((await run(one({ type: 'json', keys: ['id'], stripFence: true }), fenced)).status, 0);
    assert.equal((await run(one({ type: 'json', keys: ['id'], stripFence: true }), 'Sure! Here is the JSON: {"id":"T-100"}')).status, 1, 'friendly text is still a failure');
    assert.equal((await run(one({ type: 'json', keys: ['id'] }), '[1,2]')).status, 1, 'an array has no keys');
    // A thinking block is removed before scoring, so it can neither pass nor break a case.
    assert.equal((await run(one({ type: 'equals', value: 'ready' }), '<think>the word is ready, I think</think>\nready')).status, 0);
    assert.equal((await run(one({ type: 'contains', value: 'secret' }), '<think>secret</think>no')).status, 1);
    // A reply cut off by the cap fails with a readable reason.
    const cut = await run(one({ type: 'contains', value: 'ready' }), 'ready', 'length');
    assert.equal(cut.status, 1);
    assert.match(cut.stdout, /FAIL c: \(truncated at max_tokens 200/);
    // A malformed case file is a setup error, not a silent failure.
    const bad = await run(one({ type: 'exact', value: 'x' }), 'x');
    assert.equal(bad.status, 2);
    assert.match(bad.stderr, /expect\.type of equals, contains, regex, json/);
    const badRegex = await run(one({ type: 'regex', value: '(' }), 'x');
    assert.equal(badRegex.status, 2);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
    await new Promise((resolve) => server.close(resolve));
  }
});
