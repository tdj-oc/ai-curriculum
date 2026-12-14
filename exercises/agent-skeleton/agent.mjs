#!/usr/bin/env node
// The command-line front end. It only reads options and prints; the work happens in loop.mjs.
// Usage: node agent.mjs --task "<text>" [--workspace <dir>] [--endpoint <url>] [--model <name>]
//   [--max-turns 8] [--deadline-seconds 120] [--context-budget 6000]
//   [--approve-execute | --deny-execute] [--audit <file>] [--trace]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { createTools, isInside } from './tools.mjs';
import { createPolicy } from './policy.mjs';
import { runAgent, assertLoopback, describeMessage, plain, plainBlock } from './loop.mjs';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
// Each option takes one value. A missing value, or another option where the value should be, is an error.
const opt = (name, fallback) => {
  if (!flag(name)) return fallback;
  const value = args[args.indexOf(name) + 1];
  if (value === undefined || value.startsWith('--')) fail(`${name} needs a value`);
  return value;
};
const number = (name, fallback) => {
  const value = Number(opt(name, fallback));
  if (!Number.isFinite(value) || value <= 0) fail(`${name} must be a positive number`);
  return value;
};
function fail(message) { console.error(message); process.exit(2); }

if (flag('--help') || flag('-h') || !flag('--task')) {
  console.log('Usage: node agent.mjs --task "<text>" [--workspace <dir>] [--endpoint http://127.0.0.1:<port>/v1/chat/completions]\n  [--model <name>] [--max-turns 8] [--deadline-seconds 120] [--context-budget 6000]\n  [--approve-execute | --deny-execute] [--audit <file>] [--trace]');
  process.exit(flag('--task') ? 0 : 2);
}
if (flag('--approve-execute') && flag('--deny-execute')) fail('Choose either --approve-execute or --deny-execute, not both.');
const task = opt('--task');

const here = path.dirname(fileURLToPath(import.meta.url));
const endpoint = opt('--endpoint', `http://127.0.0.1:${process.env.LLAMA_PORT || '8080'}/v1/chat/completions`);
try { assertLoopback(endpoint); } catch (error) { fail(error.message); }

const workspace = path.resolve(opt('--workspace', path.join(here, 'workspace')));
if (!fs.statSync(workspace, { throwIfNoEntry: false })?.isDirectory()) fail(`--workspace folder does not exist: ${workspace}`);
const tools = createTools(workspace);

// By default each run gets a new private folder for its audit log (mkdtemp makes it readable by you alone).
const auditPath = flag('--audit') ? path.resolve(opt('--audit')) : path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'agent-audit-')), 'audit.jsonl');
if (!fs.existsSync(path.dirname(auditPath))) fail(`--audit folder does not exist: ${path.dirname(auditPath)}`);
if (isInside(tools.root, fs.realpathSync(path.dirname(auditPath)))) fail('--audit must not be inside the workspace, or the agent could read its own log');
let policy;
try {
  policy = createPolicy({ approveExecute: flag('--approve-execute') ? true : flag('--deny-execute') ? false : undefined, auditPath });
} catch (error) {
  fail(`Cannot open the audit log ${auditPath}: ${error.message}`);
}

const result = await runAgent({
  task, endpoint, model: opt('--model', ''), tools, policy,
  maxTurns: number('--max-turns', 8), deadlineMs: number('--deadline-seconds', 120) * 1000, contextBudget: number('--context-budget', 6000),
  onMessage: flag('--trace') ? (message) => console.log(describeMessage(message)) : undefined
});

console.log(`\nstatus: ${result.status}\nreason: ${plain(result.reason)}\nturns: ${result.turns}`);
console.log('tool calls: ' + (result.toolCalls.map((c) => `${plain(c.name)}:${plain(c.outcome)}`).join(', ') || '(none)'));
if (result.answer) console.log(`\nanswer: ${plainBlock(result.answer)}`);
console.log(`audit log: ${auditPath}`);
process.exit(result.status === 'final' ? 0 : 1);
