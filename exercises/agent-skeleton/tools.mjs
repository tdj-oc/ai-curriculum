// The tool registry. Every tool declares: name, description, parameters (a JSON Schema),
// effect ("read" or "execute"), and run(args), which returns text for the model.
// An execute tool may also carry an approvalNote: the sentence the approval question shows to say what approving does.
// A ToolError message is safe to show to the model; anything else is reported generically
// (see messageForModel), because a raw system error can contain absolute paths of this computer.
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { spawn } from 'node:child_process';

export class ToolError extends Error {}

export function messageForModel(error) {
  return error instanceof ToolError ? error.message : 'the tool failed unexpectedly; the details are in the audit log';
}

const DEFAULTS = { maxFileBytes: 50_000, maxResultChars: 4000, testTimeoutMs: 20_000 };

// Cut long text and say so, so the model knows it is looking at part of a file.
// The hint tells the model how to get the rest, when there is a way.
export function clip(text, max, hint = ' not shown') {
  if (text.length <= max) return text;
  return `${text.slice(0, max)}\n[truncated: ${text.length - max} more characters${hint}]`;
}

export function isInside(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative === '' || (relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative));
}

// Confinement answers "which folder", not "which files". Names that start with a dot
// (.env, .git/, .ssh/) usually hold secrets or settings, so they stay out of reach too.
function isHidden(root, candidate) {
  return path.relative(root, candidate).split(path.sep).some((part) => part.startsWith('.'));
}

// Turn a model-supplied path into a real path that is certainly inside the workspace.
// Why realpath: a symlink inside the workspace can point outside it, and only the
// resolved path tells the truth. Why check twice: a missing file cannot be resolved.
async function resolveInside(root, requested) {
  if (path.isAbsolute(requested)) throw new ToolError('absolute paths are not allowed; use a path relative to the workspace');
  const lexical = path.resolve(root, requested);
  if (!isInside(root, lexical)) throw new ToolError('that path is outside the workspace');
  if (isHidden(root, lexical)) throw new ToolError('hidden files and folders (names starting with a dot) are not available');
  let real;
  try {
    real = await fs.promises.realpath(lexical);
  } catch (error) {
    if (error.code === 'ENOENT') throw new ToolError(`no such file or directory: ${requested}`);
    throw new ToolError(`cannot open ${requested}`);
  }
  if (!isInside(root, real)) throw new ToolError('that path is outside the workspace');
  if (isHidden(root, real)) throw new ToolError('hidden files and folders (names starting with a dot) are not available');
  return real;
}

// Run `node --test` with a fixed command. No shell is involved and the model chooses nothing.
// The environment is cut down to PATH so the child cannot see the parent's secrets.
function runNodeTests(root, timeoutMs, maxChars) {
  return new Promise((resolve) => {
    // detached puts the runner and the test files it starts in their own process group, so a timeout can stop all of them (POSIX only).
    const detached = process.platform !== 'win32';
    const child = spawn(process.execPath, ['--test'], { cwd: root, shell: false, detached, stdio: ['ignore', 'pipe', 'pipe'], env: { PATH: process.env.PATH } });
    let output = '';
    let timedOut = false;
    const collect = (chunk) => { if (output.length < maxChars * 2) output += chunk.toString(); };
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);
    const timer = setTimeout(() => {
      timedOut = true;
      try { if (detached) process.kill(-child.pid, 'SIGKILL'); else child.kill('SIGKILL'); } catch { child.kill('SIGKILL'); }
    }, timeoutMs);
    // A detached child no longer gets Ctrl-C from the terminal, so stop its group when this program is interrupted or exits.
    const stopGroup = () => { try { if (detached) process.kill(-child.pid, 'SIGKILL'); } catch { /* already gone */ } };
    const onSignal = (signal) => { stopGroup(); process.removeListener(signal, onSignal); process.kill(process.pid, signal); };
    if (detached) { process.once('exit', stopGroup); process.on('SIGINT', onSignal); process.on('SIGTERM', onSignal); }
    const cleanup = () => { clearTimeout(timer); process.removeListener('exit', stopGroup); process.removeListener('SIGINT', onSignal); process.removeListener('SIGTERM', onSignal); };
    child.on('error', (error) => { cleanup(); resolve(`could not start the test runner (${error.code ?? 'unknown error'})`); });
    child.on('close', (code) => {
      cleanup();
      const header = timedOut ? `the tests were stopped after ${timeoutMs} ms` : `test runner exit code: ${code}`;
      resolve(`${header}\n${clip(output, maxChars)}`);
    });
  });
}

export function createTools(workspace, options = {}) {
  const limits = { ...DEFAULTS, ...options };
  const root = fs.realpathSync(workspace);

  const list = [
    {
      name: 'list_files',
      description: 'List the files and folders inside one workspace folder. Folder names end with a slash.',
      parameters: { type: 'object', properties: { path: { type: 'string', maxLength: 200, description: 'Folder relative to the workspace. Defaults to ".".' } }, additionalProperties: false },
      effect: 'read',
      async run(args) {
        const dir = await resolveInside(root, args.path ?? '.');
        if (!(await fs.promises.stat(dir)).isDirectory()) throw new ToolError(`${args.path} is not a folder`);
        const entries = (await fs.promises.readdir(dir, { withFileTypes: true })).filter((e) => !e.name.startsWith('.'));
        const lines = entries.map((e) => e.name + (e.isDirectory() ? '/' : '')).sort();
        return clip(lines.join('\n') || '(empty folder)', limits.maxResultChars);
      }
    },
    {
      name: 'read_file',
      description: 'Read one text file from the workspace. Long files are cut off with a marker that says which offset to ask for next.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', maxLength: 200, description: 'File relative to the workspace.' },
          offset: { type: 'integer', minimum: 0, description: 'Character position to start reading from. Defaults to 0.' }
        },
        required: ['path'],
        additionalProperties: false
      },
      effect: 'read',
      async run(args) {
        const file = await resolveInside(root, args.path);
        const info = await fs.promises.stat(file);
        if (!info.isFile()) throw new ToolError(`${args.path} is not a regular file`);
        // A hard link is a second name for the same file; its real path can be inside the workspace
        // while the file also lives somewhere else, so refuse files with more than one name.
        if (info.nlink > 1) throw new ToolError(`${args.path} has more than one hard link, so it is refused`);
        if (info.size > limits.maxFileBytes) throw new ToolError(`${args.path} is ${info.size} bytes; the limit is ${limits.maxFileBytes}`);
        const offset = args.offset ?? 0;
        const whole = await fs.promises.readFile(file, 'utf8');
        if (offset > 0 && offset >= whole.length) return `(nothing at offset ${offset}: the file has ${whole.length} characters)`;
        const text = whole.slice(offset);
        return clip(text, limits.maxResultChars, `; call read_file with offset ${offset + limits.maxResultChars} to continue`);
      }
    },
    {
      approvalNote: 'This runs every test file in the workspace as a program with YOUR file and network access, and its output goes to the model.',
      name: 'run_tests',
      description: 'Run the workspace test suite with the fixed command "node --test" and return its output. Takes no arguments.',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
      effect: 'execute',
      run: () => runNodeTests(root, limits.testTimeoutMs, limits.maxResultChars)
    }
  ];

  return {
    root,
    all: () => list,
    get: (name) => list.find((tool) => tool.name === name),
    readOnly: () => list.filter((tool) => tool.effect === 'read')
  };
}
