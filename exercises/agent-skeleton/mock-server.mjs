#!/usr/bin/env node
// A scripted fake chat-completions server on 127.0.0.1, so the harness runs with no model.
// It ignores what it is asked and replays the turns of a script, one per request.
//   node mock-server.mjs --script scripts/happy-path.json [--port 8099]
// Script format: {"turns": [ {content?, tool_calls?: [{name, arguments}], delayMs?, status?, repeat?, rawArguments?} ]}
//   arguments as a string is sent verbatim (use it to send broken JSON); an object is sent as a JSON string.
//   rawArguments:true sends the object unchanged, like servers that skip the string step.
//   repeat:true on the last turn replays it forever. status:500 sends an HTTP error instead.
import fs from 'node:fs';
import http from 'node:http';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

function toReply(turn, requestNumber) {
  const message = { role: 'assistant', content: turn.content ?? null };
  if (turn.tool_calls) {
    message.tool_calls = turn.tool_calls.map((call, i) => ({
      id: `mock_${requestNumber}_${i}`,
      type: 'function',
      function: { name: call.name, arguments: typeof call.arguments === 'string' || turn.rawArguments ? call.arguments : JSON.stringify(call.arguments ?? {}) }
    }));
  }
  return { id: `mock-${requestNumber}`, object: 'chat.completion', choices: [{ index: 0, message, finish_reason: turn.tool_calls ? 'tool_calls' : 'stop' }] };
}

export function startMockServer(script, { port = 0 } = {}) {
  const turns = script.turns || [];
  const requests = []; // every request body, so tests can inspect what the harness sent
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', async () => {
      if (req.method !== 'POST' || req.url !== '/v1/chat/completions') { res.writeHead(404).end('not found'); return; }
      let parsed;
      try { parsed = JSON.parse(body); } catch { res.writeHead(400).end('bad json'); return; }
      requests.push(parsed);
      const index = requests.length - 1;
      const last = turns[turns.length - 1];
      const turn = index < turns.length ? turns[index] : last?.repeat ? last : { content: '(the mock script has no more turns)' };
      if (turn.delayMs) await new Promise((resolve) => setTimeout(resolve, turn.delayMs));
      if (turn.status) { res.writeHead(turn.status, { 'Content-Type': 'text/plain' }).end('mock error'); return; }
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(toReply(turn, index)));
    });
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen({ port, host: '127.0.0.1' }, () => {
      const actual = server.address().port;
      resolve({
        port: actual,
        endpoint: `http://127.0.0.1:${actual}/v1/chat/completions`,
        requests,
        close: () => new Promise((done) => { server.close(() => done()); server.closeAllConnections(); })
      });
    });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
  if (!args.includes('--script')) { console.error('Usage: node mock-server.mjs --script scripts/happy-path.json [--port 8099]'); process.exit(2); }
  const mock = await startMockServer(JSON.parse(fs.readFileSync(opt('--script'), 'utf8')), { port: Number(opt('--port', 0)) });
  console.log(`mock server ready: ${mock.endpoint}`);
  console.log('Press Ctrl+C to stop.');
}
