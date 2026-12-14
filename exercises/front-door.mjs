// front-door.mjs: a small front door for llama-server. Plain Node, no packages.
// Run: CLIENT_KEYS='alice:<key>,bob:<key>' node exercises/front-door.mjs
// Optional environment: FRONT_DOOR_PORT (default 8090), UPSTREAM_HOST (default 127.0.0.1),
// UPSTREAM_PORT (default 8080), UPSTREAM_API_KEY (sent to llama-server only if you started it with a key).
// Port 0 asks the system for a free port; the real one is printed.
import http from 'node:http';
import crypto from 'node:crypto';

const MAX_INFLIGHT = 4, MAX_BODY = 8192, MAX_TOKENS = 128;
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

function fail(message) {
  console.error(`front-door: ${message}`);   // one line, and never the value that was wrong
  process.exit(2);
}
function port(name, fallback) {
  const value = Number(process.env[name] || fallback);   // an empty setting counts as unset
  if (!Number.isInteger(value) || value < 0 || value > 65535) fail(`${name} must be a whole number from 0 to 65535`);
  return value;
}

// CLIENT_KEYS='alice:<key>,bob:<key>' lives in the environment, never in this file.
// Only the hash of each key is kept, so a lookup in the map is also the key comparison.
const clients = new Map();
for (const pair of (process.env.CLIENT_KEYS ?? '').split(',')) {
  const cut = pair.indexOf(':');
  if (!pair || cut < 1 || cut === pair.length - 1) fail('CLIENT_KEYS must look like alice:KEY,bob:KEY (a name, a colon, a key)');
  if (pair.length - cut - 1 < 24) fail('each key in CLIENT_KEYS must be at least 24 characters (openssl rand -hex 24 makes one)');
  clients.set(sha(pair.slice(cut + 1)), pair.slice(0, cut));
}
if ((process.env.FRONT_DOOR_HOST ?? '127.0.0.1') !== '127.0.0.1') fail('this program only listens on 127.0.0.1');
const LISTEN_PORT = port('FRONT_DOOR_PORT', 8090);
const UPSTREAM_PORT = port('UPSTREAM_PORT', 8080);
// UPSTREAM_TIMEOUT_MS (default 120000): the longest one request may wait for llama-server.
const UPSTREAM_TIMEOUT_MS = Number(process.env.UPSTREAM_TIMEOUT_MS || 120000);
if (!Number.isInteger(UPSTREAM_TIMEOUT_MS) || UPSTREAM_TIMEOUT_MS < 1 || UPSTREAM_TIMEOUT_MS > 2147483647) fail('UPSTREAM_TIMEOUT_MS must be a whole number of milliseconds from 1 to 2147483647');
const UPSTREAM_HOST = process.env.UPSTREAM_HOST ?? '127.0.0.1';
const UPSTREAM_API_KEY = process.env.UPSTREAM_API_KEY ?? '';   // the key llama-server was started with, if any
let inflight = 0;

const reply = (res, code, message, headers = {}) => {
  res.writeHead(code, { 'Content-Type': 'application/json', ...headers });
  res.end(JSON.stringify({ error: message }));
};

const server = http.createServer((req, res) => {
  const started = Date.now();
  const bearer = /^Bearer (.+)$/i.exec(req.headers.authorization || '');   // the scheme is required; its case is not
  const client = bearer ? clients.get(sha(bearer[1])) : undefined;
  let counted = false;
  res.on('close', () => {
    if (counted) inflight -= 1;
    // log the client name, status, and time; never the key and never the prompt
    console.log(JSON.stringify({ at: new Date().toISOString(), client: client || 'none', status: res.statusCode, ms: Date.now() - started }));
  });
  if (!client) return reply(res, 401, 'missing or wrong key');
  if (inflight >= MAX_INFLIGHT) return reply(res, 429, 'too many requests in flight', { 'Retry-After': '2' });
  inflight += 1;                                   // only a caller that signed in takes a place
  counted = true;                                  // and the place is freed when the response closes
  if (Number(req.headers['content-length']) > MAX_BODY) return reply(res, 413, 'request too large', { Connection: 'close' });
  const chunks = [];
  let size = 0, tooBig = false;
  req.on('data', (chunk) => {
    size += chunk.length;                          // bytes, not characters
    if (size > MAX_BODY) {
      if (!tooBig) { tooBig = true; reply(res, 413, 'request too large', { Connection: 'close' }); }
      return;
    }
    chunks.push(chunk);
  });
  req.on('end', () => {
    if (tooBig) return;
    let job;
    try { job = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return reply(res, 400, 'body is not JSON'); }
    if (job === null || typeof job !== 'object' || Array.isArray(job)) return reply(res, 400, 'body must be a JSON object');
    if (!Array.isArray(job.messages)) return reply(res, 400, 'messages must be a list');
    const asked = Number.isFinite(job.max_tokens) ? job.max_tokens : MAX_TOKENS;
    // Forward only the fields this service supports. Anything else the client sends (n_predict, n, grammar,
    // id_slot, stream, ...) is dropped, so the output cap below cannot be sidestepped by another field name.
    const allowed = { messages: job.messages, max_tokens: Math.max(1, Math.min(asked, MAX_TOKENS)), stream: false };   // output cap
    for (const name of ['model', 'temperature', 'top_p', 'seed', 'stop']) if (name in job) allowed[name] = job[name];
    // This file does no retrieval: only the allowed fields are forwarded. A retrieval step would go
    // here, and its folder would be a constant in this program, never a value from the request.
    let upstream, timedOut = false;
    upstream = http.request({ host: UPSTREAM_HOST, port: UPSTREAM_PORT, path: '/v1/chat/completions', method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(UPSTREAM_API_KEY ? { Authorization: `Bearer ${UPSTREAM_API_KEY}` } : {}) } }, (answer) => {
      res.writeHead(answer.statusCode, { 'Content-Type': 'application/json' });
      answer.pipe(res);
    });
    // Tie the model's work to the client: if the client goes away, or the model is too slow, stop the upstream request.
    const timer = setTimeout(() => { timedOut = true; if (!res.headersSent) reply(res, 504, 'model server too slow'); else res.destroy(); upstream.destroy(); }, UPSTREAM_TIMEOUT_MS);
    res.on('close', () => { clearTimeout(timer); if (!res.writableFinished) upstream.destroy(); });
    upstream.on('error', () => { if (timedOut || res.destroyed) return; if (res.headersSent) res.destroy(); else reply(res, 502, 'model server unavailable'); });
    upstream.end(JSON.stringify(allowed));
  });
});
server.requestTimeout = 30000;                      // a slow sender cannot hold one of the four places for Node's default 300 s
server.headersTimeout = 10000;
server.listen(LISTEN_PORT, '127.0.0.1', () => {
  console.log(JSON.stringify({ event: 'listening', host: '127.0.0.1', port: server.address().port }));
});
