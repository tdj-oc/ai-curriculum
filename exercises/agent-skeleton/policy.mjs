// Approval and audit. One decision per tool call, and every decision is written down.
// Rules: unknown tools are denied; "read" tools are allowed; "execute" tools need a yes,
// which comes from --approve-execute, --deny-execute, or a question on the terminal.
// The audit log records the arguments the model sent. It never records file contents.
// It is created readable by you alone (mode 0600), and a symlink at its path is refused.
import fs from 'node:fs';
import process from 'node:process';
import readline from 'node:readline/promises';

// The tool's own approvalNote says what approving it does; this default is true of any execute tool.
async function askOnTerminal(name, args, note = 'This runs a command with YOUR file and network access, and its output goes to the model.') {
  // With no terminal to ask, the safe answer is no.
  if (!process.stdin.isTTY) return false;
  const rl = readline.createInterface({ input: process.stdin, output: process.stderr });
  try {
    const answer = await rl.question(`Allow ${name} ${JSON.stringify(args)}? ${note} [y/N] `);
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

// Append, create if missing, and never follow a symlink (O_NOFOLLOW does not exist on Windows).
const APPEND = fs.constants.O_WRONLY | fs.constants.O_APPEND | fs.constants.O_CREAT | (fs.constants.O_NOFOLLOW ?? 0);

export function createPolicy({ approveExecute, auditPath, ask = askOnTerminal } = {}) {
  function write(text) {
    fs.appendFileSync(auditPath, text, { flag: APPEND, mode: 0o600 });
  }
  function record(entry) {
    if (!auditPath) return;
    write(JSON.stringify({ time: new Date().toISOString(), ...entry, arguments: shorten(entry.arguments) }) + '\n');
  }
  if (auditPath) write(''); // create the file now, so a bad path fails at start-up, not halfway through a run

  async function decide(name, tool, args) {
    let allowed;
    let reason;
    if (!tool) { allowed = false; reason = `unknown tool "${name}"`; }
    else if (tool.effect === 'read') { allowed = true; reason = 'read-only tool'; }
    else if (tool.effect === 'execute' && approveExecute === true) { allowed = true; reason = 'approved with --approve-execute'; }
    else if (tool.effect === 'execute' && approveExecute === false) { allowed = false; reason = 'execute tools are disabled by --deny-execute'; }
    else if (tool.effect === 'execute') {
      allowed = await ask(name, args, tool.approvalNote);
      reason = allowed ? 'approved at the terminal' : 'not approved at the terminal';
    } else { allowed = false; reason = 'tool has no recognised effect'; }
    record({ event: 'decision', tool: name, arguments: args, allowed, reason });
    return { allowed, reason };
  }

  return { decide, record };
}
