#!/usr/bin/env node
// The command-line front end. It only reads options and prints; the work happens in loop.mjs.
// Usage: node agent.mjs --task "<text>" [--workspace <dir>] [--endpoint <url>] [--model <name>]
//   [--max-turns 8] [--deadline-seconds 120] [--context-budget 6000]
//   [--approve-execute | --deny-execute] [--audit <file>] [--trace]
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { createTools } from './tools.mjs';
import { createPolicy } from './policy.mjs';
import { runAgent, assertLoopback, describeMessage } from './loop.mjs';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const opt = (name, fallback) => (flag(name) ? args[args.indexOf(name) + 1] : fallback);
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

const here = path.dirname(fileURLToPath(import.meta.url));
const endpoint = opt('--endpoint', `http://127.0.0.1:${process.env.LLAMA_PORT || '8080'}/v1/chat/completions`);
try { assertLoopback(endpoint); } catch (error) { fail(error.message); }

const auditPath = path.resolve(opt('--audit', path.join(os.tmpdir(), 'agent-audit.jsonl')));
const tools = createTools(path.resolve(opt('--workspace', path.join(here, 'workspace'))));
const policy = createPolicy({ approveExecute: flag('--approve-execute') ? true : flag('--deny-execute') ? false : undefined, auditPath });

const result = await runAgent({
  task: opt('--task'), endpoint, model: opt('--model', ''), tools, policy,
  maxTurns: number('--max-turns', 8), deadlineMs: number('--deadline-seconds', 120) * 1000, contextBudget: number('--context-budget', 6000),
  onMessage: flag('--trace') ? (message) => console.log(describeMessage(message)) : undefined
});

console.log(`\nstatus: ${result.status}\nreason: ${result.reason}\nturns: ${result.turns}`);
console.log('tool calls: ' + (result.toolCalls.map((c) => `${c.name}:${c.outcome}`).join(', ') || '(none)'));
if (result.answer) console.log(`\nanswer: ${result.answer}`);
console.log(`audit log: ${auditPath}`);
process.exit(result.status === 'final' ? 0 : 1);
