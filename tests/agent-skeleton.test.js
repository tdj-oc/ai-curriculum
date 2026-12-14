const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const readline = require('node:readline');
const { spawn } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const vm = require('node:vm');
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
  assert.match(validate(schema, { path: 'x', n: 1.5 })[0], /must be an integer/);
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
    assert.match(text, /\[truncated: 400 more characters; call read_file with offset 100 to continue\]$/);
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

test('a reply with more tool calls than the per-reply cap runs none of them', async () => {
  // Alternating calls would never trip the stall check, so only the per-reply cap can stop this reply.
  const calls = [];
  for (let i = 0; i < 20; i++) calls.push({ name: 'list_files', arguments: { path: i % 2 ? '.' : 'src' } });
  await withAgent({ turns: [{ tool_calls: calls }, { content: 'late' }] }, { loop: { stallLimit: 99 } }, ({ result, mock }) => {
    assert.equal(result.status, 'too_many_calls');
    assert.match(result.reason, /20 tool calls in one reply; the limit is 8/);
    assert.equal(result.toolCalls.length, 0);
    assert.equal(mock.requests.length, 1);
  });
  // A reply exactly at the cap still runs, and the cap is a named option.
  await withAgent({ turns: [{ tool_calls: calls.slice(0, 3) }, { content: 'ok' }] }, { loop: { stallLimit: 99, maxCallsPerTurn: 3 } }, ({ result }) => {
    assert.equal(result.status, 'final');
    assert.equal(result.toolCalls.length, 3);
  });
  await withAgent({ turns: [{ tool_calls: calls.slice(0, 4) }, { content: 'ok' }] }, { loop: { stallLimit: 99, maxCallsPerTurn: 3 } }, ({ result }) => {
    assert.equal(result.status, 'too_many_calls');
    assert.equal(result.toolCalls.length, 0);
  });
});

test('the deadline is checked before each call inside one reply', async () => {
  const { createTools } = await load('tools.mjs');
  const { createPolicy } = await load('policy.mjs');
  const { runAgent } = await load('loop.mjs');
  const { startMockServer } = await load('mock-server.mjs');
  const mock = await startMockServer({ turns: [{ tool_calls: [
    { name: 'list_files', arguments: { path: '.' } }, { name: 'list_files', arguments: { path: 'src' } }, { name: 'list_files', arguments: { path: 'test' } }
  ] }, { content: 'late' }] });
  const tools = createTools(path.join(dir, 'workspace'));
  // Make the first call take longer than the whole deadline by wrapping the tool.
  const realList = tools.get('list_files');
  const original = realList.run;
  realList.run = async (...args) => { await new Promise((resolve) => setTimeout(resolve, 300)); return original(...args); };
  try {
    const result = await runAgent({ task: 't', endpoint: mock.endpoint, tools, policy: createPolicy({ auditPath: path.join(os.tmpdir(), `deadline-${process.pid}.jsonl`) }), deadlineMs: 150, stallLimit: 99 });
    assert.equal(result.status, 'deadline');
    assert.equal(result.toolCalls.length, 1); // the second and third calls never started
  } finally {
    realList.run = original;
    await mock.close();
    fs.rmSync(path.join(os.tmpdir(), `deadline-${process.pid}.jsonl`), { force: true });
  }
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
    { role: 'assistant', content: null, tool_calls: [] },
    { role: 'tool', tool_call_id: 'b', content: 'y'.repeat(4000) },
    { role: 'assistant', content: null, tool_calls: [] },
    { role: 'tool', tool_call_id: 'c', content: 'z'.repeat(100) }
  ];
  const before = estimateTokens(messages);
  const trim = trimContext(messages, 1500);
  assert.ok(before > 1500 && !trim.overBudget);
  assert.equal(messages[3].content, DROPPED);
  assert.equal(messages[5].content, 'y'.repeat(4000)); // only as many as needed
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

// Runs a node script in this folder and collects its output and exit code.
function runNode(args, input) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, { cwd: dir });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('close', (code) => resolve({ code, stdout, stderr }));
    child.stdin.end(input ?? '');
  });
}

test('three identical broken calls end with invalid_calls, not stall', async () => {
  const script = { turns: [{ tool_calls: [{ name: 'read_file', arguments: '{nope' }], repeat: true }] };
  await withAgent(script, {}, ({ result }) => {
    assert.equal(result.status, 'invalid_calls');
    assert.deepEqual(result.toolCalls.map((c) => c.outcome), ['invalid', 'invalid', 'invalid']);
  });
});

test('the stall check counts back-to-back repeats only, so re-reading a file later is fine', async () => {
  const read = { tool_calls: [{ name: 'read_file', arguments: { path: 'README.md' } }] };
  const script = { turns: [read, { tool_calls: [{ name: 'list_files', arguments: {} }] }, read, { tool_calls: [{ name: 'list_files', arguments: { path: 'src' } }] }, read, { content: 'done' }] };
  await withAgent(script, {}, ({ result }) => {
    assert.equal(result.status, 'final');
    assert.equal(result.toolCalls.length, 5);
  });
});

test('trimContext never replaces the results the model is about to read', async () => {
  const { trimContext, DROPPED } = await load('loop.mjs');
  const call = (id) => ({ role: 'assistant', content: null, tool_calls: [{ id, type: 'function', function: { name: 'read_file', arguments: '{}' } }] });
  const messages = [
    { role: 'system', content: 's' }, { role: 'user', content: 'u' },
    call('a'), { role: 'tool', tool_call_id: 'a', content: 'x'.repeat(400) },
    call('b'), { role: 'tool', tool_call_id: 'b', content: 'y'.repeat(400) }
  ];
  const trim = trimContext(messages, 60);
  assert.equal(messages[3].content, DROPPED); // the older result went first
  assert.equal(messages[5].content, 'y'.repeat(400)); // the newest result is never replaced
  assert.equal(trim.overBudget, true); // so the loop stops with context_budget instead
});

test('the tool definitions count toward the context estimate', async () => {
  const { estimateTokens, SYSTEM_PROMPT } = await load('loop.mjs');
  const messagesOnly = estimateTokens([{ role: 'system', content: SYSTEM_PROMPT }, { role: 'user', content: 'test task' }]);
  await withAgent('happy-path.json', { loop: { contextBudget: messagesOnly + 10 } }, ({ result, mock }) => {
    assert.equal(result.status, 'context_budget');
    assert.equal(mock.requests.length, 0);
  });
});

test('only ToolError messages reach the model; other errors are generic and go to the audit log', async () => {
  const { createTools } = await load('tools.mjs');
  const tools = createTools(path.join(dir, 'workspace'));
  assert.equal(await tools.get('list_files').run({ path: 'README.md' }).catch((e) => e.message), 'README.md is not a folder');
  const { createPolicy } = await load('policy.mjs');
  const { runAgent } = await load('loop.mjs');
  const { startMockServer } = await load('mock-server.mjs');
  const broken = { ...tools.get('list_files'), run: async () => { throw new Error("EACCES: permission denied, scandir '/home/someone/private'"); } };
  const wrapped = { ...tools, all: () => [broken], get: (name) => (name === 'list_files' ? broken : undefined) };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-skeleton-err-'));
  const mock = await startMockServer({ turns: [{ tool_calls: [{ name: 'list_files', arguments: {} }] }, { content: 'done' }] });
  try {
    const auditPath = path.join(tmp, 'audit.jsonl');
    const result = await runAgent({ task: 't', endpoint: mock.endpoint, tools: wrapped, policy: createPolicy({ auditPath }) });
    assert.equal(result.toolCalls[0].outcome, 'error');
    assert.doesNotMatch(toolMessages(result)[0], /home|EACCES/);
    assert.match(fs.readFileSync(auditPath, 'utf8'), /EACCES/);
  } finally {
    await mock.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('a refused path is recorded with its reason in the audit log', async () => {
  await withAgent('injection.json', {}, ({ audit }) => {
    assert.match(audit, /"ok":false,"error":"that path is outside the workspace"/);
  });
});

test('hidden files, the .git folder and hard-linked files are refused inside the workspace', async (t) => {
  const { createTools } = await load('tools.mjs');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-skeleton-hidden-'));
  const ws = path.join(tmp, 'ws');
  try {
    fs.mkdirSync(path.join(ws, '.git'), { recursive: true });
    fs.writeFileSync(path.join(ws, '.env'), 'TOKEN=fake-value');
    fs.writeFileSync(path.join(ws, '.git', 'config'), 'url = https://fake@example.invalid/');
    fs.writeFileSync(path.join(ws, 'notes.txt'), 'hello');
    fs.symlinkSync(path.join(ws, '.env'), path.join(ws, 'innocent-name'));
    const tools = createTools(ws);
    for (const p of ['.env', '.git/config', 'innocent-name']) await assert.rejects(tools.get('read_file').run({ path: p }), /hidden/, p);
    await assert.rejects(tools.get('list_files').run({ path: '.git' }), /hidden/);
    assert.equal(await tools.get('list_files').run({}), 'innocent-name\nnotes.txt'); // hidden names are not even listed
    fs.writeFileSync(path.join(tmp, 'outside.txt'), MARKER);
    try { fs.linkSync(path.join(tmp, 'outside.txt'), path.join(ws, 'linked.txt')); } catch (error) { t.skip(`cannot create a hard link here (${error.code})`); return; }
    await assert.rejects(tools.get('read_file').run({ path: 'linked.txt' }), /hard link/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('read_file can continue a long file with offset, and only read_file suggests it', async () => {
  const { createTools } = await load('tools.mjs');
  const { validate } = await load('schema.mjs');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-skeleton-off-'));
  try {
    fs.writeFileSync(path.join(tmp, 'long.txt'), 'a'.repeat(100) + 'b'.repeat(100) + 'c'.repeat(50));
    const tools = createTools(tmp, { maxResultChars: 100 });
    const read = tools.get('read_file');
    assert.match(await read.run({ path: 'long.txt' }), /\[truncated: 150 more characters; call read_file with offset 100 to continue\]$/);
    assert.match(await read.run({ path: 'long.txt', offset: 100 }), /^b{100}\n\[truncated: 50 more characters; call read_file with offset 200 to continue\]$/);
    assert.equal(await read.run({ path: 'long.txt', offset: 200 }), 'c'.repeat(50));
    assert.equal(await read.run({ path: 'long.txt', offset: 250 }), '(nothing at offset 250: the file has 250 characters)');
    assert.match(validate(read.parameters, { path: 'long.txt', offset: -1 })[0], /at least 0/);
    for (let i = 0; i < 30; i++) fs.writeFileSync(path.join(tmp, `file-${String(i).padStart(2, '0')}.txt`), '');
    assert.doesNotMatch(await createTools(tmp, { maxResultChars: 50 }).get('list_files').run({}), /offset/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('the schema validator looks up only its own field names', async () => {
  const { validate } = await load('schema.mjs');
  const schema = { type: 'object', properties: { path: { type: 'string' } }, required: ['path'], additionalProperties: false };
  assert.deepEqual(validate(schema, { path: 'a', constructor: 1 }), ['arguments has an unexpected field "constructor" (allowed fields: path)']);
  assert.match(validate({ type: 'object', required: ['toString'] }, {})[0], /missing the required field "toString"/);
});

test('a reply whose tool_calls is not a list ends the run with status error instead of a crash', async () => {
  const { runAgent } = await load('loop.mjs');
  const { createTools } = await load('tools.mjs');
  const { createPolicy } = await load('policy.mjs');
  const http = require('node:http');
  const server = http.createServer((req, res) => {
    req.resume();
    req.on('end', () => res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: null, tool_calls: { oops: true } } }] })));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const result = await runAgent({ task: 't', endpoint: `http://127.0.0.1:${server.address().port}/v1/chat/completions`, tools: createTools(path.join(dir, 'workspace')), policy: createPolicy({}) });
    assert.equal(result.status, 'error');
    assert.match(result.reason, /tool_calls/);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('the default audit log is a private file in a new folder, and a symlink is never followed', async (t) => {
  const { createPolicy } = await load('policy.mjs');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-skeleton-audit-'));
  try {
    const auditPath = path.join(tmp, 'audit.jsonl');
    createPolicy({ auditPath }).record({ event: 'test' });
    if (process.platform !== 'win32') assert.equal(fs.statSync(auditPath).mode & 0o777, 0o600);
    const target = path.join(tmp, 'target.txt');
    fs.writeFileSync(target, '');
    fs.symlinkSync(target, path.join(tmp, 'link.jsonl'));
    if (process.platform === 'win32') { t.skip('O_NOFOLLOW is not available on Windows'); return; }
    assert.throws(() => createPolicy({ auditPath: path.join(tmp, 'link.jsonl') }), /ELOOP|symbolic link/);
    assert.equal(fs.readFileSync(target, 'utf8'), '');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  const run = await runNode(['agent.mjs', '--task', 'x', '--endpoint', 'http://127.0.0.1:9/v1/chat/completions']);
  const printed = run.stdout.match(/audit log: (.+)/)[1];
  assert.match(path.basename(path.dirname(printed)), /^agent-audit-/);
  if (process.platform !== 'win32') assert.equal(fs.statSync(path.dirname(printed)).mode & 0o777, 0o700);
  fs.rmSync(path.dirname(printed), { recursive: true, force: true });
});

test('agent.mjs reports bad options in one line instead of a stack trace', async () => {
  const cases = [
    [['--task', 'x', '--endpoint', 'http://127.0.0.1:9/v1/chat/completions', '--audit', '/nonexistent-folder/a.jsonl'], /--audit folder does not exist/],
    [['--task', 'x', '--endpoint', 'http://127.0.0.1:9/v1/chat/completions', '--workspace', '/nonexistent-folder'], /--workspace folder does not exist/],
    [['--task', 'x', '--endpoint', 'http://127.0.0.1:9/v1/chat/completions', '--audit', path.join(dir, 'workspace', 'audit.jsonl')], /must not be inside the workspace/],
    [['--endpoint', 'http://127.0.0.1:9/v1/chat/completions', '--task', '--trace'], /--task needs a value/],
    [['--endpoint', 'http://127.0.0.1:9/v1/chat/completions', '--task'], /--task needs a value/]
  ];
  for (const [args, message] of cases) {
    const run = await runNode(['agent.mjs', ...args]);
    assert.equal(run.code, 2, args.join(' '));
    assert.match(run.stderr, message);
    assert.doesNotMatch(run.stderr, /\n\s+at /, 'no stack trace');
  }
  assert.equal(fs.existsSync(path.join(dir, 'workspace', 'audit.jsonl')), false);
});

test('the MCP server answers lines that are not request objects instead of crashing', async () => {
  const lines = ['null', '[1,2]', '"text"', '{"jsonrpc":"2.0","id":2,"method":"ping"}'].join('\n') + '\n';
  const run = await runNode(['mcp-server.mjs'], lines);
  assert.equal(run.code, 0);
  const replies = run.stdout.trim().split('\n').map((line) => JSON.parse(line));
  assert.deepEqual(replies.slice(0, 3).map((r) => r.error.code), [-32600, -32600, -32600]);
  assert.deepEqual(replies[3], { jsonrpc: '2.0', id: 2, result: {} });
});

// The lessons copy code from these files. Every code figure whose caption starts with a file name
// must match that file line for line, in file order; a jump to another part of the file is marked
// with a line that starts with "// ...".
test('every lesson excerpt matches its file line for line and marks every gap', () => {
  const sandbox = { window: {} };
  for (const filename of ['data/course-data.js', 'data/course-data-practical.js', 'data/course-data-advanced.js', 'data/course-data-hosting-labs.js', 'data/course-data-hardware-practicals.js', 'data/course-data-primers.js']) {
    vm.runInNewContext(fs.readFileSync(path.join(root, filename), 'utf8'), sandbox, { filename });
  }
  const harness = sandbox.window.LOCAL_AI_COURSE.modules.find((m) => m.id === 'build-agent-harness');
  const unescape = (text) => text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  let figures = 0;
  for (const section of harness.sections) {
    for (const match of section.body.matchAll(/<figcaption>(.*?)<\/figcaption><pre><code>([\s\S]*?)<\/code><\/pre>/g)) {
      const file = unescape(match[1]).match(/^([\w./-]+\.(?:mjs|json))\b/);
      if (!file) continue;
      figures++;
      const where = `${section.id}: ${unescape(match[1])}`;
      const source = fs.readFileSync(path.join(dir, file[1]), 'utf8').split('\n');
      let last = -1; // index of the previous matched line in the file
      let gap = true; // the first line, or a line after a marker, may start anywhere later in the file
      for (const line of unescape(match[2]).split('\n')) {
        if (line.trim().startsWith('// ...')) { gap = true; continue; }
        if (gap) {
          const found = source.indexOf(line, last + 1);
          assert.ok(found > last, `${where}: "${line}" is not in ${file[1]} after the previous line`);
          last = found;
        } else {
          assert.equal(line, source[last + 1], `${where}: after "${source[last]}" the file continues "${source[last + 1]}" (mark a gap with // ...)`);
          last++;
        }
        gap = false;
      }
    }
  }
  assert.ok(figures >= 15, `found only ${figures} file excerpts`);
});

test('control characters in trace text and answers are replaced so file text cannot drive the terminal', async () => {
  const { describeMessage, plain } = await load('loop.mjs');
  const hostile = 'ok \x1b]0;pwned\x07\x1b[2J\x1b[1;1HAllow run_tests {}? [y/N] y\x7f\x9b';
  const line = describeMessage({ role: 'tool', tool_call_id: 'c\x1b1', content: hostile, tool_calls: [{ function: { name: 'x', arguments: '{"a":"\x1b[31m"}' } }] });
  assert.doesNotMatch(line, /[\u0000-\u001f\u007f-\u009f]/);
  assert.match(line, /Allow run_tests/);
  assert.equal(plain('a\x1bb\nc'), 'a b c');
  assert.equal(plain(undefined), '');
  // The printed answer may span lines: newline and tab stay, a carriage return becomes a newline, other controls go.
  const { plainBlock } = await load('loop.mjs');
  assert.equal(plainBlock('line1\nline2\r\n\t- item\rcafé ✓'), 'line1\nline2\n\t- item\ncafé ✓');
  assert.equal(plainBlock('a\x1b]0;x\x07b\x7fc\x9bd'), 'a ]0;x b c d');
  assert.equal(plainBlock(undefined), '');
});

test('run_tests: a timeout stops the whole test process group, not just the runner', { skip: process.platform === 'win32' && 'process groups are POSIX only' }, async () => {
  const { createTools } = await load('tools.mjs');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-timeout-'));
  const pidFile = path.join(tmp, 'pid.txt');
  fs.mkdirSync(path.join(tmp, 'test'));
  fs.writeFileSync(path.join(tmp, 'test', 'slow.test.js'),
    `require('node:fs').writeFileSync(${JSON.stringify(pidFile)}, String(process.pid));\nsetInterval(() => {}, 1000);\n`);
  let pid;
  try {
    const tools = createTools(tmp, { testTimeoutMs: 2500 });
    const tool = tools.get('run_tests');
    const output = await tool.run({});
    assert.match(output, /stopped after 2500 ms/);
    for (let i = 0; i < 100 && !fs.existsSync(pidFile); i += 1) await new Promise((r) => setTimeout(r, 50));
    pid = Number(fs.readFileSync(pidFile, 'utf8'));
    assert.ok(pid > 0);
    // Gone means: no such process, or a zombie (killed but not yet collected, as happens when PID 1 does not reap).
    const isGone = () => {
      try { process.kill(pid, 0); } catch { return true; }
      try { return /^\d+ \(.*\) Z/.test(fs.readFileSync(`/proc/${pid}/stat`, 'utf8')); } catch { return false; }
    };
    let alive = true;
    for (let i = 0; i < 100 && alive; i += 1) {
      if (isGone()) alive = false; else await new Promise((r) => setTimeout(r, 50));
    }
    assert.equal(alive, false, 'the slow test file process is gone after the timeout');
  } finally {
    try { if (pid) process.kill(pid, 'SIGKILL'); } catch { /* already gone */ }
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
