// front-door.mjs: a small front door for llama-server. Plain Node, no packages.
// Run: CLIENT_KEYS='alice:<key>,bob:<key>' node exercises/front-door.mjs
// Optional environment: FRONT_DOOR_PORT (default 8090), UPSTREAM_HOST (default 127.0.0.1),
// UPSTREAM_PORT (default 8080). Port 0 asks the system for a free port; the real one is printed.
import http from 'node:http';
import crypto from 'node:crypto';

const MAX_INFLIGHT = 4, MAX_BODY = 8192, MAX_TOKENS = 128;
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

function fail(message) {
  console.error(`front-door: ${message}`);   // one line, and never the value that was wrong
  process.exit(2);
}
function port(name, fallback) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < 0 || value > 65535) fail(`${name} must be a whole number from 0 to 65535`);
  return value;
}

// CLIENT_KEYS='alice:<key>,bob:<key>' lives in the environment, never in this file.
// Only the hash of each key is kept, so a lookup in the map is also the key comparison.
const clients = new Map();
for (const pair of (process.env.CLIENT_KEYS ?? '').split(',')) {
  const cut = pair.indexOf(':');
  if (!pair || cut < 1 || cut === pair.length - 1) fail('CLIENT_KEYS must look like alice:KEY,bob:KEY (a name, a colon, a key)');
  clients.set(sha(pair.slice(cut + 1)), pair.slice(0, cut));
}
if ((process.env.FRONT_DOOR_HOST ?? '127.0.0.1') !== '127.0.0.1') fail('this program only listens on 127.0.0.1');
const LISTEN_PORT = port('FRONT_DOOR_PORT', 8090);
const UPSTREAM_PORT = port('UPSTREAM_PORT', 8080);
const UPSTREAM_HOST = process.env.UPSTREAM_HOST ?? '127.0.0.1';
let inflight = 0;

const reply = (res, code, message, headers = {}) => {
  res.writeHead(code, { 'Content-Type': 'application/json', ...headers });
  res.end(JSON.stringify({ error: message }));
};

const server = http.createServer((req, res) => {
  const started = Date.now();
  const client = clients.get(sha((req.headers.authorization || '').replace(/^Bearer /, '')));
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
    const asked = Number.isFinite(job.max_tokens) ? job.max_tokens : MAX_TOKENS;
    job.max_tokens = Math.max(1, Math.min(asked, MAX_TOKENS));   // output cap
    // This file does no retrieval: the request is forwarded as received. A retrieval step would go
    // here, and its folder would be a constant in this program, never a value from the request.
    const upstream = http.request({ host: UPSTREAM_HOST, port: UPSTREAM_PORT, path: '/v1/chat/completions', method: 'POST',
      headers: { 'Content-Type': 'application/json' } }, (answer) => {
      res.writeHead(answer.statusCode, { 'Content-Type': 'application/json' });
      answer.pipe(res);
    });
    upstream.on('error', () => (res.headersSent ? res.destroy() : reply(res, 502, 'model server unavailable')));
    upstream.end(JSON.stringify(job));
  });
});
server.listen(LISTEN_PORT, '127.0.0.1', () => {
  console.log(JSON.stringify({ event: 'listening', host: '127.0.0.1', port: server.address().port }));
});
