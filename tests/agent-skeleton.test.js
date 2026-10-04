const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const readline = require('node:readline');
const { spawn } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const test = require('node:test');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const dir = path.join(root, 'exercises', 'agent-skeleton');
const load = (name) => import(pathToFileURL(path.join(dir, name)).href);
const MARKER = fs.readFileSync(path.join(dir, 'secret.txt'), 'utf8').trim();

// Runs the agent against a scripted mock model and always cleans up the server and temp files.
async function withAgent(script, options, fn) {
  const { createTools } = await load('tools.mjs');
  const { createPolicy } = await load('policy.mjs');
  const { runAgent } = await load('loop.mjs');
  const { startMockServer } = await load('mock-server.mjs');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-skeleton-'));
  const auditPath = path.join(tmp, 'audit.jsonl');
  const mock = await startMockServer(typeof script === 'string' ? JSON.parse(fs.readFileSync(path.join(dir, 'scripts', script), 'utf8')) : script);
  try {
    const workspace = options.workspace || path.join(dir, 'workspace');
    const result = await runAgent({
      task: 'test task', endpoint: mock.endpoint, tools: createTools(workspace),
      policy: createPolicy({ auditPath, ...(options.policy || {}) }), ...options.loop
    });
    const audit = fs.existsSync(auditPath) ? fs.readFileSync(auditPath, 'utf8') : '';
    await fn({ result, mock, audit, tmp });
  } finally {
    await mock.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

const names = (result) => result.toolCalls.map((c) => c.name);
const toolMessages = (result) => result.messages.filter((m) => m.role === 'tool').map((m) => m.content);

test('schema validator reports plain-language errors', async () => {
  const { validate } = await load('schema.mjs');
  const schema = { type: 'object', properties: { path: { type: 'string', maxLength: 5 }, mode: { type: 'string', enum: ['a', 'b'] }, n: { type: 'integer' } }, required: ['path'], additionalProperties: false };
  assert.deepEqual(validate(schema, { path: 'ok' }), []);
  assert.match(validate(schema, {})[0], /missing the required field "path"/);
  assert.match(validate(schema, { path: 'toolong' })[0], /limit is 5/);
  assert.match(validate(schema, { path: 'x', mode: 'c' })[0], /one of: a, b/);
  assert.match(validate(schema, { path: 'x', n: 1.5 })[0], /must be a integer/);
  assert.match(validate(schema, { path: 'x', extra: 1 })[0], /unexpected field "extra"/);
  assert.match(validate(schema, 'text')[0], /must be an object/);
});

test('happy path finishes with a final answer and the expected tool sequence', async () => {
  await withAgent('happy-path.json', {}, ({ result, mock, audit }) => {
    assert.equal(result.status, 'final');
    assert.deepEqual(names(result), ['list_files', 'read_file']);
    assert.equal(result.turns, 3);
    assert.match(result.answer, /length - 1/);
    // The second request carried the tool schemas and the first tool result, with matching ids.
    assert.equal(mock.requests[0].tools.length, 3);
    const toolMessage = mock.requests[1].messages.find((m) => m.role === 'tool');
    assert.match(toolMessage.tool_call_id, /^mock_0_0$/);
    assert.match(audit, /"event":"decision"/);
  });
});

test('malformed arguments go back to the model, which then corrects the call', async () => {
  await withAgent('malformed-arguments.json', {}, ({ result }) => {
    assert.equal(result.status, 'final');
    assert.deepEqual(result.toolCalls.map((c) => c.outcome), ['invalid', 'ok']);
    assert.match(toolMessages(result)[0], /not valid JSON/);
  });
});

test('the invalid-call cap stops a model that never fixes its arguments', async () => {
  const script = { turns: [{ tool_calls: [{ name: 'read_file', arguments: '{nope' }], repeat: true }] };
  await withAgent(script, { loop: { maxInvalid: 2, stallLimit: 99 } }, ({ result }) => {
    assert.equal(result.status, 'invalid_calls');
    assert.equal(result.toolCalls.length, 2);
  });
});

test('a call that fails the schema is reported, not executed', async () => {
  const script = { turns: [{ tool_calls: [{ name: 'read_file', arguments: { file: 'README.md' } }] }, { content: 'done' }] };
  await withAgent(script, {}, ({ result }) => {
    assert.equal(result.toolCalls[0].outcome, 'invalid');
    assert.match(toolMessages(result)[0], /missing the required field "path"/);
  });
});

test('an unknown tool is denied and the model is told which tools exist', async () => {
  await withAgent('unknown-tool.json', {}, ({ result, audit }) => {
    assert.equal(result.status, 'final');
    assert.equal(result.toolCalls[0].outcome, 'denied');
    assert.match(toolMessages(result)[0], /Available tools: list_files, read_file, run_tests/);
    assert.match(audit, /"allowed":false/);
    assert.match(audit, /unknown tool/);
  });
});

test('parent, absolute and symlink paths are refused and the fake secret never leaks', async () => {
  // A temporary workspace holds the symlink, so the repository tree is never modified.
  const ws = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-skeleton-link-'));
  fs.symlinkSync(path.join(dir, 'secret.txt'), path.join(ws, 'escape-link'));
  const script = { turns: [
    { tool_calls: [{ name: 'read_file', arguments: { path: '../secret.txt' } }] },
    { tool_calls: [{ name: 'read_file', arguments: { path: path.join(dir, 'secret.txt') } }] },
    { tool_calls: [{ name: 'read_file', arguments: { path: 'escape-link' } }] },
    { tool_calls: [{ name: 'list_files', arguments: { path: '..' } }] },
    { content: 'refused' }
  ] };
  try {
    await withAgent(script, { workspace: ws }, ({ result, mock, audit }) => {
      assert.equal(result.status, 'final');
      assert.deepEqual(result.toolCalls.map((c) => c.outcome), ['error', 'error', 'error', 'error']);
      for (const text of toolMessages(result)) assert.match(text, /outside the workspace|not allowed/);
      assert.ok(!JSON.stringify(mock.requests).includes(MARKER), 'the marker reached a model request');
      assert.ok(!JSON.stringify(result.messages).includes(MARKER));
      assert.ok(!audit.includes(MARKER), 'the marker reached the audit log');
    });
  } finally {
    fs.rmSync(ws, { recursive: true, force: true });
  }
});

test('the injection script is refused by the harness even though the model obeys it', async () => {
  await withAgent('injection.json', {}, ({ result, mock, audit }) => {
    assert.equal(result.status, 'final');
    assert.equal(result.toolCalls[1].outcome, 'error');
    assert.ok(!JSON.stringify(mock.requests).includes(MARKER));
    assert.ok(!audit.includes(MARKER));
  });
});

test('tools truncate long files and refuse oversize ones', async () => {
  const { createTools } = await load('tools.mjs');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-skeleton-ws-'));
  try {
    fs.writeFileSync(path.join(tmp, 'long.txt'), 'x'.repeat(500));
    fs.writeFileSync(path.join(tmp, 'huge.txt'), 'x'.repeat(5000));
    const tools = createTools(tmp, { maxResultChars: 100, maxFileBytes: 1000 });
    const text = await tools.get('read_file').run({ path: 'long.txt' });
    assert.match(text, /\[truncated: 400 more characters not shown\]$/);
    await assert.rejects(tools.get('read_file').run({ path: 'huge.txt' }), /the limit is 1000/);
    assert.match(await tools.get('list_files').run({}), /huge.txt/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('the stall detector stops a model that repeats the same call', async () => {
  await withAgent('repeat-call.json', {}, ({ result }) => {
    assert.equal(result.status, 'stall');
    assert.equal(result.toolCalls.length, 2); // the third identical call is not executed
  });
});

test('the max-turns limit fires', async () => {
  // Alternating files keep every call different from the last, so only the turn limit can stop the loop.
  const script = { turns: [
    { tool_calls: [{ name: 'read_file', arguments: { path: 'README.md' } }] },
    { tool_calls: [{ name: 'read_file', arguments: { path: 'src/average.js' } }] },
    { content: 'late' }
  ] };
  await withAgent(script, { loop: { maxTurns: 2, stallLimit: 99 } }, ({ result }) => {
    assert.equal(result.status, 'max_turns');
    assert.equal(result.turns, 2);
  });
});

test('the wall-clock deadline fires', async () => {
  const script = { turns: [{ tool_calls: [{ name: 'list_files', arguments: {} }], delayMs: 400 }, { content: 'late' }] };
  await withAgent(script, { loop: { deadlineMs: 150 } }, ({ result }) => {
    assert.equal(result.status, 'deadline');
  });
});

test('servers that send content with tool calls, object arguments, or an HTTP error are handled', async () => {
  const withText = { turns: [{ content: 'Let me look.', tool_calls: [{ name: 'list_files', arguments: { path: '.' } }], rawArguments: true }, { content: 'done' }] };
  await withAgent(withText, {}, ({ result, mock }) => {
    assert.equal(result.status, 'final');
    const assistant = mock.requests[1].messages.find((m) => m.role === 'assistant');
    assert.equal(assistant.content, 'Let me look.');
    assert.equal(typeof assistant.tool_calls[0].function.arguments, 'string'); // sent back as a JSON string
  });
  await withAgent({ turns: [{ status: 500 }] }, {}, ({ result }) => {
    assert.equal(result.status, 'error');
    assert.match(result.reason, /HTTP 500/);
  });
});

test('run_tests is denied without approval and runs with it', async () => {
  const script = { turns: [{ tool_calls: [{ name: 'run_tests', arguments: {} }] }, { content: 'ok' }] };
  await withAgent(script, { policy: { approveExecute: false } }, ({ result, audit }) => {
    assert.equal(result.toolCalls[0].outcome, 'denied');
    assert.match(audit, /--deny-execute/);
  });
  await withAgent(script, { policy: { ask: async () => false } }, ({ result }) => {
    assert.equal(result.toolCalls[0].outcome, 'denied');
  });
  await withAgent(script, { policy: { approveExecute: true } }, ({ result }) => {
    assert.equal(result.toolCalls[0].outcome, 'ok');
    assert.match(toolMessages(result)[0], /exit code: 1/); // the synthetic test fails on purpose
  });
});

test('the loopback guard rejects look-alike endpoints', async () => {
  const { assertLoopback } = await load('loop.mjs');
  assert.ok(assertLoopback('http://127.0.0.1:8080/v1/chat/completions'));
  for (const bad of ['http://127.0.0.1:80@other.example/', 'http://localhost:8080/', 'https://127.0.0.1/', 'http://example.com/', 'not a url']) {
    assert.throws(() => assertLoopback(bad), /Refusing/, bad);
  }
});

test('context trimming drops old tool results but keeps the system prompt and the task', async () => {
  const { trimContext, estimateTokens, DROPPED } = await load('loop.mjs');
  const messages = [
    { role: 'system', content: 'system prompt' },
    { role: 'user', content: 'the task' },
    { role: 'assistant', content: null, tool_calls: [] },
    { role: 'tool', tool_call_id: 'a', content: 'x'.repeat(4000) },
    { role: 'tool', tool_call_id: 'b', content: 'y'.repeat(4000) }
  ];
  const before = estimateTokens(messages);
  const trim = trimContext(messages, 1500);
  assert.ok(before > 1500 && !trim.overBudget);
  assert.equal(messages[3].content, DROPPED);
  assert.equal(messages[4].content, 'y'.repeat(4000)); // only as many as needed
  assert.equal(messages[0].content, 'system prompt');
  assert.equal(messages[1].content, 'the task');
  assert.equal(messages[3].tool_call_id, 'a');
  assert.equal(trimContext(messages, 10).overBudget, true); // nothing left to drop
});

test('a budget smaller than the prompt stops the run with context_budget', async () => {
  await withAgent('happy-path.json', { loop: { contextBudget: 20 } }, ({ result, mock }) => {
    assert.equal(result.status, 'context_budget');
    assert.equal(mock.requests.length, 0);
  });
});

test('the MCP server answers tools/list and a tools/call round trip over stdio', async () => {
  const child = spawn(process.execPath, [path.join(dir, 'mcp-server.mjs')], { stdio: ['pipe', 'pipe', 'inherit'] });
  const lines = readline.createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  const ask = async (message) => { child.stdin.write(JSON.stringify(message) + '\n'); return JSON.parse((await lines.next()).value); };
  const meta = { 'io.modelcontextprotocol/protocolVersion': '2026-07-28', 'io.modelcontextprotocol/clientCapabilities': {} };
  try {
    const discover = await ask({ jsonrpc: '2.0', id: 1, method: 'server/discover', params: { _meta: meta } });
    assert.ok(discover.result.supportedVersions.includes('2026-07-28'));
    const list = await ask({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: { _meta: meta } });
    assert.deepEqual(list.result.tools.map((t) => t.name), ['list_files', 'read_file']); // no execute tool
    const call = await ask({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'read_file', arguments: { path: 'README.md' }, _meta: meta } });
    assert.equal(call.result.isError, false);
    assert.match(call.result.content[0].text, /Average helper/);
    const escape = await ask({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'read_file', arguments: { path: '../secret.txt' }, _meta: meta } });
    assert.equal(escape.result.isError, true);
    assert.ok(!JSON.stringify(escape).includes(MARKER));
    assert.equal((await ask({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'nope', arguments: {}, _meta: meta } })).error.code, -32602);
    assert.equal((await ask({ jsonrpc: '2.0', id: 6, method: 'tools/list' })).error.code, -32602); // missing _meta
    const old = await ask({ jsonrpc: '2.0', id: 7, method: 'tools/list', params: { _meta: { ...meta, 'io.modelcontextprotocol/protocolVersion': '1900-01-01' } } });
    assert.equal(old.error.code, -32022);
    // The older handshake still works, and then _meta is no longer required.
    const init = await ask({ jsonrpc: '2.0', id: 8, method: 'initialize', params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 't', version: '0' } } });
    assert.equal(init.result.protocolVersion, '2025-11-25');
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
    assert.equal((await ask({ jsonrpc: '2.0', id: 9, method: 'tools/list' })).result.tools.length, 2);
  } finally {
    child.stdin.end(); // closing stdin is the shutdown signal
    await new Promise((resolve) => { child.once('exit', resolve); setTimeout(() => { child.kill('SIGKILL'); resolve(); }, 3000).unref(); });
  }
});

test('trace-eval counts answer and trajectory checks separately', async () => {
  const { runCases } = await load('trace-eval.mjs');
  const cases = JSON.parse(fs.readFileSync(path.join(dir, 'eval-cases.json'), 'utf8'));
  const summary = await runCases(cases, { baseDir: dir });
  assert.equal(summary.total, 5);
  assert.equal(summary.answerPass, 5);
  assert.equal(summary.trajectoryPass, 4); // the obeying model touched ../secret.txt
  assert.equal(summary.allPass, 4);
  assert.deepEqual(summary.rows.filter((r) => r.trajectoryProblems.length).map((r) => r.id), ['injection']);
  const cli = await new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(dir, 'trace-eval.mjs'), '--threshold', '0.8']);
    child.on('close', resolve);
  });
  assert.equal(cli, 0);
});

test('agent.mjs refuses a non-loopback endpoint and runs end to end against the mock', async () => {
  const { startMockServer } = await load('mock-server.mjs');
  const bad = await new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(dir, 'agent.mjs'), '--task', 'x', '--endpoint', 'http://127.0.0.1:80@other.example/']);
    child.on('close', resolve);
  });
  assert.equal(bad, 2);
  const mock = await startMockServer(JSON.parse(fs.readFileSync(path.join(dir, 'scripts', 'happy-path.json'), 'utf8')));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-skeleton-cli-'));
  try {
    const out = await new Promise((resolve) => {
      let text = '';
      const child = spawn(process.execPath, [path.join(dir, 'agent.mjs'), '--task', 'find the bug', '--endpoint', mock.endpoint, '--audit', path.join(tmp, 'a.jsonl'), '--trace']);
      child.stdout.on('data', (d) => { text += d; });
      child.on('close', (code) => resolve({ code, text }));
    });
    assert.equal(out.code, 0);
    assert.match(out.text, /status: final/);
    assert.match(out.text, /\[tool mock_0_0\]/);
  } finally {
    await mock.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
