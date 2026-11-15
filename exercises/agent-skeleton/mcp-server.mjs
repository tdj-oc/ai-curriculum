#!/usr/bin/env node
// TEACHING SKETCH of a Model Context Protocol (MCP) server over stdio. Not production code.
// It exposes the same read-only tools (list_files, read_file) that tools.mjs defines.
//
// Specification followed: MCP revision 2026-07-28 (the "latest" revision at modelcontextprotocol.io,
// read on 2026-10-03), plus the older 2025-11-25 "initialize" handshake for clients that still use it.
// MCP changes quickly: re-check the current revision and your host's (client's) supported
// versions before relying on any of this. The sections cited are Versioning, stdio, Tools, and _meta.
//
// Framing (stdio): one JSON-RPC 2.0 message per line on stdin and stdout, no embedded newlines.
// Nothing but protocol messages may be written to stdout; logs go to stderr.
// stdio only, on purpose: no port is opened, so no other program or web page can connect.
// A Streamable HTTP version would also need authentication and an Origin header check (see the lesson).
// Usage: node mcp-server.mjs [--workspace <dir>]   (the host launches it and talks over stdin/stdout)
import path from 'node:path';
import process from 'node:process';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { createTools, messageForModel } from './tools.mjs';
import { validate } from './schema.mjs';

const MODERN = ['2026-07-28'];
const LEGACY = '2025-11-25';
const SERVER_INFO = { name: 'agent-skeleton-readonly', version: '0.1.0' };
const META = 'io.modelcontextprotocol/';

const args = process.argv.slice(2);
const here = path.dirname(fileURLToPath(import.meta.url));
const workspace = args.includes('--workspace') ? args[args.indexOf('--workspace') + 1] : path.join(here, 'workspace');
const tools = createTools(workspace).readOnly(); // never expose execute tools here
let legacySession = false; // set by an "initialize" request

const ok = (id, result) => ({ jsonrpc: '2.0', id, result });
const fail = (id, code, message, data) => ({ jsonrpc: '2.0', id, error: { code, message, ...(data ? { data } : {}) } });
const textResult = (text, isError = false) => ({ ...(legacySession ? {} : { resultType: 'complete' }), content: [{ type: 'text', text }], isError });

// Modern requests carry their own version and capabilities in params._meta (the server remembers nothing).
// Returns an error response, or null when the request is acceptable.
function checkMeta(request) {
  if (legacySession) return null;
  const meta = request.params?._meta || {};
  const version = meta[META + 'protocolVersion'];
  if (typeof version !== 'string' || typeof meta[META + 'clientCapabilities'] !== 'object' || meta[META + 'clientCapabilities'] === null) {
    return fail(request.id, -32602, `Invalid params: _meta must include ${META}protocolVersion and ${META}clientCapabilities`);
  }
  if (!MODERN.includes(version)) return fail(request.id, -32022, 'Unsupported protocol version', { supported: [...MODERN, LEGACY], requested: version });
  return null;
}

async function handle(request) {
  const { id, method, params } = request;
  if (method === 'initialize') { // legacy handshake
    legacySession = true;
    return ok(id, { protocolVersion: LEGACY, capabilities: { tools: {} }, serverInfo: SERVER_INFO });
  }
  if (method === 'ping') return ok(id, {});
  const metaError = checkMeta(request);
  if (metaError) return metaError;

  if (method === 'server/discover') {
    return ok(id, { resultType: 'complete', supportedVersions: [...MODERN, LEGACY], capabilities: { tools: {} }, _meta: { [META + 'serverInfo']: SERVER_INFO }, instructions: 'Read-only access to a synthetic workspace.' });
  }
  if (method === 'tools/list') {
    const list = tools.map((t) => ({ name: t.name, description: t.description, inputSchema: t.parameters, annotations: { readOnlyHint: true } }));
    return ok(id, { ...(legacySession ? {} : { resultType: 'complete' }), tools: list });
  }
  if (method === 'tools/call') {
    const tool = tools.find((t) => t.name === params?.name);
    if (!tool) return fail(id, -32602, `Unknown tool: ${params?.name}`); // protocol error: the request itself is wrong
    const toolArgs = params.arguments ?? {};
    const problems = validate(tool.parameters, toolArgs);
    if (problems.length) return ok(id, textResult(`Invalid arguments: ${problems.join('; ')}`, true)); // tool error: the model can fix it
    try { return ok(id, textResult(await tool.run(toolArgs))); } catch (error) {
      process.stderr.write(`tools/call ${tool.name} failed: ${error.message}\n`); // the detail goes to the log, not the model
      return ok(id, textResult(`Error: ${messageForModel(error)}`, true));
    }
  }
  return fail(id, -32601, `Method not found: ${method}`);
}

readline.createInterface({ input: process.stdin }).on('line', async (line) => {
  if (!line.trim()) return;
  let request;
  const send = (message) => process.stdout.write(JSON.stringify(message) + '\n'); // JSON.stringify never emits a raw newline
  try { request = JSON.parse(line); } catch { send(fail(null, -32700, 'Parse error')); return; }
  // Valid JSON is not always a request: null, a number, or an array (a batch, which this sketch does not accept).
  if (request === null || typeof request !== 'object' || Array.isArray(request)) { send(fail(null, -32600, 'Invalid Request')); return; }
  if (request.id === undefined) return; // a notification (such as notifications/initialized): no reply
  try {
    send(await handle(request));
  } catch (error) {
    process.stderr.write(`internal error: ${error.message}\n`);
    send(fail(request.id, -32603, 'Internal error')); // one bad request must not stop a long-lived server
  }
}); // When stdin closes, readline ends and Node exits: that is the spec's shutdown signal.
