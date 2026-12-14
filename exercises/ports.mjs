#!/usr/bin/env node
// Dependency-free port discovery for the exercise labs. It never keeps a port: it
// listens on each candidate port for an instant, releases it at once, and, best-effort,
// asks who already owns a busy one. Both 127.0.0.1 and 0.0.0.0 are probed because some
// systems let a loopback listen succeed next to a wildcard owner.
//
// Usage: node exercises/ports.mjs [--services ollama,llama,webui,litellm,vllm,dev]
//        [--range <width>] [--json] [--write-env [path]] [--no-owner] [--help]
//
// Exit codes: 0 = suggestions produced, 1 = no free port in range for a
// requested service, 2 = usage error (unknown flag or unknown service id).
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import process from 'node:process';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const SERVICES = [
  { id: 'ollama', env: 'OLLAMA_PORT', canonical: 11434 },
  { id: 'llama', env: 'LLAMA_PORT', canonical: 8080 },
  { id: 'webui', env: 'WEBUI_PORT', canonical: 3000 },
  { id: 'litellm', env: 'LITELLM_PORT', canonical: 4000 },
  { id: 'vllm', env: 'VLLM_PORT', canonical: 8000 },
  { id: 'dev', env: 'DEV_PORT', canonical: 4173 }
];

const SERVICE_IDS = new Set(SERVICES.map((service) => service.id));
// Default .env lands next to this script, so the tool works from any working directory.
const DEFAULT_ENV_PATH = path.join(path.dirname(fileURLToPath(import.meta.url)), '.env');
const HOSTS = ['127.0.0.1', '0.0.0.0'];
const OWNER_TIMEOUT_MS = 3000;
export const OWNER_TOOLS = [
  "docker ps --format '{{.Names}}\\t{{.Ports}}'",
  'ss -ltnp',
  'lsof -nP -iTCP:<port> -sTCP:LISTEN',
  'PowerShell Get-NetTCPConnection'
];

const HELP_TEXT = `node exercises/ports.mjs [options]

Suggest free ports for the exercise labs without changing anything.

Options:
  --services <ids>     Comma-separated subset of: ${[...SERVICE_IDS].join(', ')}
                        (default: all)
  --range <width>       Ports to search per service, starting at the
                        canonical port (default: 100)
  --json                Emit a machine-readable report instead of text
  --write-env [path]    Write NAME=port lines (default: exercises/.env)
  --no-owner            Skip best-effort owner lookup (docker/ss/lsof/PowerShell)
  --help                Show this help and exit 0

Exit codes: 0 suggestions produced, 1 no free port in range for a service,
2 usage error.

Load the result into your shell before a lab: set -a; . exercises/.env; set +a
Or point Compose at it directly: docker compose --env-file exercises/.env ...
`;

function usageError(message) {
  const error = new Error(message);
  error.exitCode = 2;
  return error;
}

export function parseArgs(argv) {
  const result = {
    services: SERVICES.map((service) => service.id),
    range: 100,
    json: false,
    writeEnv: null,
    owner: true,
    help: false
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--help' || arg === '-h') {
      result.help = true;
      continue;
    }
    if (arg === '--json') {
      result.json = true;
      continue;
    }
    if (arg === '--no-owner') {
      result.owner = false;
      continue;
    }
    if (arg === '--services') {
      const value = argv[index + 1];
      index += 1;
      if (!value) throw usageError('--services requires a comma-separated list');
      const ids = value.split(',').map((id) => id.trim()).filter(Boolean);
      if (ids.length === 0) throw usageError('--services requires a comma-separated list');
      for (const id of ids) {
        if (!SERVICE_IDS.has(id)) throw usageError(`unknown service: ${id} (expected one of ${[...SERVICE_IDS].join(', ')})`);
      }
      result.services = ids;
      continue;
    }
    if (arg === '--range') {
      const value = Number(argv[index + 1]);
      index += 1;
      if (!Number.isInteger(value) || value <= 0) throw usageError('--range requires a positive integer');
      result.range = value;
      continue;
    }
    if (arg === '--write-env') {
      const next = argv[index + 1];
      if (next && !next.startsWith('--')) {
        result.writeEnv = next;
        index += 1;
      } else {
        result.writeEnv = DEFAULT_ENV_PATH;
      }
      continue;
    }
    throw usageError(`unknown argument: ${arg}`);
  }
  return result;
}

// Resolves true (free) or false (busy). Any bind error, including EACCES,
// counts as busy. Never throws.
export function probePort(port, host) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    const server = net.createServer();
    server.once('error', () => finish(false));
    try {
      server.listen({ port, host, exclusive: true }, () => {
        server.close(() => finish(true));
      });
    } catch {
      finish(false);
    }
  });
}

async function isFree(port, probe) {
  for (const host of HOSTS) {
    // eslint-disable-next-line no-await-in-loop
    const free = await probe(port, host);
    if (!free) return false;
  }
  return true;
}

export function parseDockerPs(stdout) {
  const owners = new Map();
  for (const line of String(stdout || '').split('\n')) {
    if (!line.trim()) continue;
    const [name, ports] = line.split('\t');
    if (!name || !ports) continue;
    const regex = /(?:\d{1,3}(?:\.\d{1,3}){3}|\[[0-9a-fA-F:]*\]|\*):(\d+)->/g;
    let match;
    while ((match = regex.exec(ports))) {
      owners.set(Number(match[1]), name.trim());
    }
  }
  return owners;
}

export function parseSs(stdout, port) {
  for (const rawLine of String(stdout || '').split('\n')) {
    const line = rawLine.trim();
    if (!line.startsWith('LISTEN')) continue;
    const fields = line.split(/\s+/);
    const local = fields[3];
    if (!local) continue;
    const localPort = local.slice(local.lastIndexOf(':') + 1);
    if (Number(localPort) !== port) continue;
    const match = line.match(/users:\(\("([^"]+)"/);
    return match ? match[1] : null;
  }
  return null;
}

export function parseLsof(stdout) {
  for (const line of String(stdout || '').split('\n')) {
    if (!line.trim()) continue;
    if (/^COMMAND\s/.test(line)) continue;
    const fields = line.trim().split(/\s+/);
    if (fields[0]) return fields[0];
  }
  return null;
}

export function parsePowerShell(stdout) {
  const line = String(stdout || '')
    .split('\n')
    .map((entry) => entry.trim())
    .find(Boolean);
  return line || null;
}

function runTool(spawn, command, args) {
  try {
    const result = spawn(command, args, { timeout: OWNER_TIMEOUT_MS, encoding: 'utf8' });
    if (result.error || result.stdout === undefined) return null;
    return result.stdout;
  } catch {
    return null;
  }
}

// Best-effort owner lookup. Never throws; a missing tool, non-zero exit, or
// empty output simply means "unknown owner".
export function lookupOwner(port, { spawn = spawnSync } = {}) {
  const dockerOut = runTool(spawn, 'docker', ['ps', '--format', '{{.Names}}\t{{.Ports}}']);
  if (dockerOut) {
    const owners = parseDockerPs(dockerOut);
    if (owners.has(port)) return { source: 'docker', name: owners.get(port) };
  }
  const ssOut = runTool(spawn, 'ss', ['-ltnp']);
  if (ssOut) {
    const name = parseSs(ssOut, port);
    if (name) return { source: 'ss', name };
  }
  const lsofOut = runTool(spawn, 'lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN']);
  if (lsofOut) {
    const name = parseLsof(lsofOut);
    if (name) return { source: 'lsof', name };
  }
  const psOut = runTool(spawn, 'powershell', [
    '-NoProfile',
    '-NonInteractive',
    '-Command',
    `(Get-Process -Id (Get-NetTCPConnection -LocalPort ${port} -State Listen -ErrorAction SilentlyContinue).OwningProcess -ErrorAction SilentlyContinue).ProcessName`
  ]);
  if (psOut) {
    const name = parsePowerShell(psOut);
    if (name) return { source: 'powershell', name };
  }
  return null;
}

// Suggests a port per requested service id. Prefers the canonical port; when
// busy, picks the lowest free port in [canonical, canonical+range) that has
// not already been assigned earlier in this run (ranges may overlap).
export async function suggestPorts(serviceIds, { range = 100, probe = probePort, owner = lookupOwner, includeOwner = true } = {}) {
  const assigned = new Set();
  const services = [];
  const moved = [];
  for (const id of serviceIds) {
    const definition = SERVICES.find((service) => service.id === id);
    if (!definition) throw usageError(`unknown service: ${id}`);
    const low = definition.canonical;
    const high = low + range;
    let suggested = null;
    for (let port = low; port < high; port += 1) {
      if (assigned.has(port)) continue;
      // eslint-disable-next-line no-await-in-loop
      if (await isFree(port, probe)) {
        suggested = port;
        break;
      }
    }
    const busy = suggested !== low;
    // A canonical port taken by an earlier service in this run is reserved, not busy on the host.
    const reserved = busy && assigned.has(low);
    if (suggested !== null) assigned.add(suggested);
    let ownerInfo = null;
    if (reserved) ownerInfo = { source: 'this run', name: services.find((service) => service.suggested === low).id };
    else if (includeOwner && busy) {
      try {
        ownerInfo = (await owner(low)) || null;
      } catch {
        ownerInfo = null;
      }
    }
    if (busy && suggested !== null) moved.push(id);
    services.push({
      id,
      env: definition.env,
      canonical: low,
      suggested,
      busy,
      owner: ownerInfo,
      range: [low, high - 1]
    });
  }
  return { services, moved };
}

function envPort(service) {
  return service.suggested === null ? service.canonical : service.suggested;
}

export function buildEnv(services) {
  const env = {};
  for (const service of services) env[service.env] = envPort(service);
  const ollama = services.find((service) => service.id === 'ollama');
  const ollamaPort = ollama ? envPort(ollama) : SERVICES.find((service) => service.id === 'ollama').canonical;
  env.OLLAMA_API_BASE = `http://host.docker.internal:${ollamaPort}`;
  return env;
}

// Ports only, never anything secret-looking.
export function renderEnv(services) {
  const lines = [
    '# Generated by exercises/ports.mjs -- port numbers and one derived address, never a secret.',
    '# Load with: set -a; . exercises/.env; set +a',
    `# Generated at ${new Date().toISOString()}`,
    '# OLLAMA_API_BASE is for a native Ollama reached from Docker Desktop on macOS. On Linux and WSL2 the gateway lab uses http://ollama:11434 instead.',
    ''
  ];
  const env = buildEnv(services);
  // A service with no free port is written as a comment: exporting its busy canonical port would
  // point the lab at whatever already owns it.
  for (const service of services) {
    if (service.suggested === null) lines.push(`# ${service.env} not set: no free port in [${service.range[0]}-${service.range[1]}]`);
    else lines.push(`${service.env}=${env[service.env]}`);
  }
  const ollamaStuck = services.some((service) => service.id === 'ollama' && service.suggested === null);
  lines.push(ollamaStuck ? '# OLLAMA_API_BASE not set: no free Ollama port' : `OLLAMA_API_BASE=${env.OLLAMA_API_BASE}`);
  return `${lines.join('\n')}\n`;
}

export function renderText(services, { includeHint = true } = {}) {
  const lines = services.map((service) => {
    const label = service.id.padEnd(8, ' ');
    if (service.suggested === null) {
      return `${label} ${service.canonical} no free port in [${service.range[0]}-${service.range[1]}]`;
    }
    if (!service.busy) return `${label} ${service.canonical} free`;
    const ownerText = service.owner ? ` (${service.owner.source}: ${service.owner.name})` : ' (owner unknown)';
    if (service.owner && service.owner.source === 'this run') return `${label} ${service.canonical} reserved above for ${service.owner.name} -> use ${service.suggested}`;
    return `${label} ${service.canonical} busy${ownerText} -> use ${service.suggested}`;
  });
  if (includeHint) {
    lines.push(
      '',
      'Load the values into your shell before running a lab:',
      '  set -a; . exercises/.env; set +a',
      'Or point Compose at them directly:',
      '  docker compose --env-file exercises/.env -f exercises/compose.yaml up -d'
    );
  }
  return `${lines.join('\n')}\n`;
}

async function main(argv) {
  let args;
  try {
    args = parseArgs(argv);
  } catch (error) {
    console.error(error.message);
    process.exitCode = error.exitCode || 2;
    return;
  }
  if (args.help) {
    process.stdout.write(HELP_TEXT);
    process.exitCode = 0;
    return;
  }
  const { services, moved } = await suggestPorts(args.services, {
    range: args.range,
    includeOwner: args.owner
  });
  const anyStuck = services.some((service) => service.suggested === null);
  if (args.json) {
    const payload = {
      checkedAt: new Date().toISOString(),
      platform: process.platform,
      hosts: HOSTS,
      ownerTools: args.owner ? OWNER_TOOLS : [],
      services,
      moved,
      env: buildEnv(services)
    };
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
  } else {
    process.stdout.write(renderText(services));
  }
  if (args.writeEnv) {
    // The file can later hold keys, so it is readable by this user only (the mode applies when the file is created; chmod covers an existing file).
    fs.writeFileSync(args.writeEnv, renderEnv(services), { mode: 0o600 });
    try { fs.chmodSync(args.writeEnv, 0o600); } catch { /* a filesystem without modes, such as on Windows */ }
    const shown = path.relative(process.cwd(), args.writeEnv);
    console.error(`Wrote ${shown && !shown.startsWith('..') ? shown : args.writeEnv}`);
  }
  process.exitCode = anyStuck ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2));
}
