// Approval and audit. One decision per tool call, and every decision is written down.
// Rules: unknown tools are denied; "read" tools are allowed; "execute" tools need a yes,
// which comes from --approve-execute, --deny-execute, or a question on the terminal.
// The audit log records the arguments the model sent. It never records file contents.
import fs from 'node:fs';
import process from 'node:process';
import readline from 'node:readline/promises';

async function askOnTerminal(name, args) {
  // With no terminal to ask, the safe answer is no.
  if (!process.stdin.isTTY) return false;
  const rl = readline.createInterface({ input: process.stdin, output: process.stderr });
  try {
    const answer = await rl.question(`Allow ${name} ${JSON.stringify(args)}? [y/N] `);
    return answer.trim().toLowerCase() === 'y';
  } finally {
    rl.close();
  }
}

// Keep log lines small: long strings are shortened.
function shorten(value) {
  if (typeof value === 'string') return value.length > 200 ? value.slice(0, 200) + '...' : value;
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shorten(v)]));
  return value;
}

export function createPolicy({ approveExecute, auditPath, ask = askOnTerminal } = {}) {
  function record(entry) {
    if (!auditPath) return;
    fs.appendFileSync(auditPath, JSON.stringify({ time: new Date().toISOString(), ...entry, arguments: shorten(entry.arguments) }) + '\n');
  }

  async function decide(name, tool, args) {
    let allowed;
    let reason;
    if (!tool) { allowed = false; reason = `unknown tool "${name}"`; }
    else if (tool.effect === 'read') { allowed = true; reason = 'read-only tool'; }
    else if (tool.effect === 'execute' && approveExecute === true) { allowed = true; reason = 'approved with --approve-execute'; }
    else if (tool.effect === 'execute' && approveExecute === false) { allowed = false; reason = 'execute tools are disabled by --deny-execute'; }
    else if (tool.effect === 'execute') {
      allowed = await ask(name, args);
      reason = allowed ? 'approved at the terminal' : 'not approved at the terminal';
    } else { allowed = false; reason = 'tool has no recognised effect'; }
    record({ event: 'decision', tool: name, arguments: args, allowed, reason });
    return { allowed, reason };
  }

  return { decide, record };
}
