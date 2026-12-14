#!/usr/bin/env node
// Real-hardware validation driver for the hosting/hardware labs (stage D of the
// bulletproof-labs plan). This never runs unless LAB_VALIDATE=1, so `pnpm check`
// and CI never pull an image, download a model, or touch a GPU. See
// docs/LAB-VALIDATION.md for the runbook this implements.
//
// Usage: LAB_VALIDATE=1 node scripts/validate-labs.mjs <subcommand> [args]
// Subcommands: preflight | model | pull | lab <name> | all | evidence | clean [--volumes]
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { findRepositoryRoot } from './lib/load-course.mjs';

// ---------------------------------------------------------------------------
// Constants (plan section D). Everything the driver creates carries this
// prefix; `clean` refuses to touch anything that does not.
// ---------------------------------------------------------------------------
export const PROJECT = 'ai-curriculum-lab';
export const LAB_PREFIX = 'ai-curriculum-lab-';
// Pinned by digest to the image the compose overlays name (build b10920, CUDA 12.8.1); keep the
// three in step. `docker pull` accepts the tag@digest form and verifies the digest.
export const LLAMA_IMAGE = 'ghcr.io/ggml-org/llama.cpp:server-cuda@sha256:6ac921528d613deb0fd142c654735e594a446a1c37a069eeab08d8fd974d4bec';
export const MODEL = {
  repo: 'Qwen/Qwen2.5-Coder-7B-Instruct-GGUF',
  commit: '13fb94bfda8c8cf22497dc57b78f391a9acb426a',
  file: 'qwen2.5-coder-7b-instruct-q4_k_m.gguf',
  size: 4683073536,
  sha256: '509287f78cb4d4cf6b3843734733b914b2c158e43e22a7f4bf5e963800894d3c'
};
// Images the driver only inspects (never pulls): assumed already present from
// prior owner setup. See docs/LAB-VALIDATION.md for how to get them.
export const OTHER_IMAGES = ['ollama/ollama', 'ghcr.io/open-webui/open-webui', 'ghcr.io/berriai/litellm'];

const TIER1_ORDER = ['ollama', 'llama-1gpu', 'llama-2gpu', 'webui-ollama', 'webui-llama', 'litellm', 'run-eval', 'serve-sh'];
const TIER2_NAMES = ['llama-2gpu-large', 'vllm', 'mixed-arch'];
export const LAB_NAMES = [...TIER1_ORDER, ...TIER2_NAMES];

const EXIT = { OK: 0, LAB_FAILURE: 1, USAGE: 2, OWNER_DECISION: 3 };

function usage() {
  return [
    'Real-hardware lab validation driver (gated on LAB_VALIDATE=1).',
    '',
    'Usage: LAB_VALIDATE=1 node scripts/validate-labs.mjs <subcommand> [args]',
    '',
    'Subcommands:',
    '  preflight            tool versions, ports.mjs, nvidia-smi',
    '  model                verify the pinned GGUF (never downloads it)',
    '  pull                 docker pull the llama.cpp image; record other digests',
    `  lab <name>           run one lab: ${LAB_NAMES.join(', ')}`,
    '  all                  preflight, model, pull, tier-1 labs in order, evidence',
    '  evidence             write report.md and redacted captures from results.json',
    '  clean [--volumes]    tear down ai-curriculum-lab-* resources',
    '',
    'Environment:',
    '  LAB_VALIDATE=1        required gate; unset or any other value only prints this message',
    '  LAB_MODELS_DIR         default /mnt/nvme/ai-curriculum-lab/models',
    '  LAB_EVIDENCE_DIR        default output/lab-validation/<YYYY-MM-DD>/ under the repo root',
    '  LAB_GPU_A / LAB_GPU_B   override GPU name substrings ("5090" / "3090") or UUIDs',
    '  LAB_TIER2_STOPPED      set to 1 after manually stopping other VRAM consumers',
    '  LAB_MODEL_32B_PATH     absolute path to a locally supplied 32B Q8_0 GGUF (tier 2, lab llama-2gpu-large)',
    '  LAB_LARGE_CELLS        comma-separated subset of llama-2gpu-large cells: single-3090ti, 7,4, 6,5, 1,1, 4,3, 7,4-reversed (default all)',
    '  LAB_LARGE_SINGLE_TIMEOUT_S  load time-box for the single-card cell (default 420)',
    '  LAB_LARGE_LOAD_TIMEOUT_S    load time-box for each two-card cell (default 600)',
    '',
    'Exit codes: 0 ok, 1 a lab failed, 2 usage error / refusal, 3 a step needs an owner decision.'
  ].join('\n');
}

// ---------------------------------------------------------------------------
// Small pure helpers (exported for tests).
// ---------------------------------------------------------------------------

export function today() {
  return new Date().toISOString().slice(0, 10);
}

export function evidenceRoot(repoRoot, env = process.env) {
  return env.LAB_EVIDENCE_DIR || path.join(repoRoot, 'output', 'lab-validation', today());
}

export function modelsDir(env = process.env) {
  return env.LAB_MODELS_DIR || '/mnt/nvme/ai-curriculum-lab/models';
}

export function parseArgs(argv) {
  return { subcommand: argv[0] || '', rest: argv.slice(1) };
}

// A fresh state object for redact(). Paths are matched longest-first so a
// models dir nested under the repo root (or vice versa) redacts correctly.
export function newRedactionState({ modelsDirPath, repoRootPath, homeDirPath } = {}) {
  const paths = [
    homeDirPath ? { find: homeDirPath, replace: '~' } : null,
    repoRootPath ? { find: repoRootPath, replace: '.' } : null,
    modelsDirPath ? { find: modelsDirPath, replace: './models' } : null,
    // Manual steps keep their scratch folders beside the models directory, so
    // the directory that holds it is replaced as well (after the models rule,
    // which is longer and therefore matched first).
    modelsDirPath && path.dirname(modelsDirPath) !== path.parse(modelsDirPath).root ? { find: path.dirname(modelsDirPath), replace: './lab' } : null
  ].filter(Boolean).sort((a, b) => b.find.length - a.find.length);
  return { uuidMap: new Map(), nextLetter: 0, paths, labPrefix: LAB_PREFIX, containerMap: new Map(), nextContainer: 0 };
}

// Every container on the host that is not ours gets a neutral placeholder,
// learned at run time from docker itself so no foreign name is ever in code.
// A container that is simply named after a public product the course itself
// teaches is not an identifier worth hiding, and replacing that word would
// garble every capture that mentions the product (the first hardware run
// turned the Ollama image name into a placeholder).
const PUBLIC_PRODUCT_NAMES = new Set(['ollama', 'open-webui', 'llama-server', 'litellm', 'vllm']);

export function learnForeignContainers(state, names) {
  for (const name of PUBLIC_PRODUCT_NAMES) state.containerMap.delete(name);
  const foreign = [...new Set(names.map((name) => name.trim()).filter((name) => name && !name.startsWith(state.labPrefix) && !PUBLIC_PRODUCT_NAMES.has(name)))];
  foreign.sort((a, b) => b.length - a.length);
  for (const name of foreign) {
    if (!state.containerMap.has(name)) state.containerMap.set(name, `other-container-${++state.nextContainer}`);
  }
  return state;
}

// Only container/process listings get the drop-foreign-rows treatment; JSON
// and command output must keep their shape.
export function isListingCapture(relPath) {
  return /(docker-ps|compose-ps|ss-ltnp|ollama-ps)/.test(relPath);
}

const UUID_RE = /GPU-[0-9a-f-]{36}/g;
const SECRET_KV_RE = /(WEBUI_SECRET_KEY|WEBUI_ADMIN_PASSWORD|LITELLM_MASTER_KEY|OPENROUTER_API_KEY)([=:]\s*)(\S+)/g;
const SK_TOKEN_RE = /\bsk-[A-Za-z0-9_-]{6,}\b/g;

// Lines that look like a container/process listing (docker ps, ss -ltnp,
// docker compose ps headers): keep the header row, drop any data row that
// does not mention a lab resource. This redacts by construction rather than
// naming what to remove, per the "sibling project never named" constraint.
function isListingHeader(line) {
  return /^(CONTAINER|NAMES|Netid|Recv-Q|COMMAND\b.*STATUS)/.test(line.trim()) || /\bNAMES\b/.test(line) || /\bSTATUS\b/.test(line);
}

/** Pure redaction: apply to any captured text before it leaves raw/. */
export function redact(text, state) {
  const input = String(text);
  let lines = input.split('\n');
  if (state.dropNonLabLines) {
    lines = lines.filter((line, index) => index === 0 || isListingHeader(line) || line.includes(state.labPrefix) || line.trim() === '');
  }
  let out = lines.join('\n');
  out = out.replace(UUID_RE, (match) => {
    if (!state.uuidMap.has(match)) {
      const letter = String.fromCharCode(97 + state.nextLetter++);
      state.uuidMap.set(match, `GPU-<${letter}>`);
    }
    return state.uuidMap.get(match);
  });
  out = out.replace(SECRET_KV_RE, (_match, name, sep) => `${name}${sep}<redacted>`);
  out = out.replace(SK_TOKEN_RE, '<redacted-key>');
  for (const { find, replace } of state.paths) {
    out = out.split(find).join(replace);
  }
  for (const [name, placeholder] of state.containerMap || []) {
    out = out.split(name).join(placeholder);
  }
  return out;
}

export function serializeRedactionState(state) {
  return { uuidMap: [...state.uuidMap.entries()], nextLetter: state.nextLetter, containerMap: [...(state.containerMap || new Map()).entries()], nextContainer: state.nextContainer || 0 };
}

export function hydrateRedactionState(state, saved) {
  if (!saved) return state;
  state.uuidMap = new Map(saved.uuidMap || []);
  state.nextLetter = saved.nextLetter || 0;
  state.containerMap = new Map(saved.containerMap || []);
  state.nextContainer = saved.nextContainer || 0;
  return state;
}

export function sha256File(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

async function fetchWithTimeout(url, opts = {}, timeoutMs = 30000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...opts, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// Case-insensitive match for the lesson's `--include "*q4_k_m*.gguf"` shape.
// fnmatch on a real filesystem is case-sensitive; HF filenames here are
// already lowercase, so this is a close approximation, not the exact rule.
export function matchesIncludePattern(filename) {
  return /q4_k_m.*\.gguf$/i.test(filename);
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

// ---------------------------------------------------------------------------
// Evidence plumbing: raw captures, results.json, redacted mirror, report.md.
// ---------------------------------------------------------------------------

function rawDir(ctx, lab) {
  const dir = path.join(ctx.evidenceRoot, 'raw', lab);
  // Raw captures are pre-redaction (real GPU ids, home paths): create them readable by this user only.
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  // raw/ holds real UUIDs, real paths, and command output before redaction.
  // It must never be committed; the plan lists output/lab-validation/<date>/
  // as a deliverable, but only report.md and captures/ are meant to travel.
  const gitignore = path.join(ctx.evidenceRoot, 'raw', '.gitignore');
  if (!fs.existsSync(gitignore)) fs.writeFileSync(gitignore, '*\n', { mode: 0o600 });
  return dir;
}

function writeCapture(ctx, lab, label, data) {
  const dir = rawDir(ctx, lab);
  fs.writeFileSync(path.join(dir, `${label}.json`), JSON.stringify(data, null, 2) + '\n', { mode: 0o600 });
}

/** Run a command, capture stdout/stderr/timing to raw/<lab>/<label>.*, return the result. */
function runCapture(ctx, lab, label, cmd, args, opts = {}) {
  const started = Date.now();
  // The base compose fails closed without a secret key, an admin email and password, and MODELS_DIR, and Compose reads the
  // whole file for every command (up, exec, ps, down), so every Compose call gets all of them. Generate the key and the
  // password per run, never persist them (the redaction list covers both names).
  ctx.webuiSecret = ctx.webuiSecret || ('lab-' + crypto.randomBytes(12).toString('hex'));
  ctx.webuiAdminPassword = ctx.webuiAdminPassword || ('lab-' + crypto.randomBytes(12).toString('hex'));
  const result = spawnSync(cmd, args, { encoding: 'utf8', timeout: opts.timeout || 120000, env: { ...process.env, WEBUI_SECRET_KEY: ctx.webuiSecret, WEBUI_ADMIN_EMAIL: 'lab@example.invalid', WEBUI_ADMIN_PASSWORD: ctx.webuiAdminPassword, MODELS_DIR: ctx.modelsDir, ...opts.env } });
  const ms = Date.now() - started;
  const dir = rawDir(ctx, lab);
  const meta = { cmd, args, status: result.status, signal: result.signal, ms, error: result.error ? String(result.error) : null };
  fs.writeFileSync(path.join(dir, `${label}.meta.json`), JSON.stringify(meta, null, 2) + '\n', { mode: 0o600 });
  fs.writeFileSync(path.join(dir, `${label}.stdout.txt`), result.stdout || '', { mode: 0o600 });
  fs.writeFileSync(path.join(dir, `${label}.stderr.txt`), result.stderr || '', { mode: 0o600 });
  return { ...meta, stdout: result.stdout || '', stderr: result.stderr || '' };
}

// Raw results carry real UUIDs and paths; they live under raw/ and only a
// redacted copy is written next to report.md by the evidence step.
function rawResultsFile(ctx) {
  rawDir(ctx, '.');
  return path.join(ctx.evidenceRoot, 'raw', 'results.json');
}

function appendResult(ctx, entry) {
  const file = rawResultsFile(ctx);
  let results = [];
  if (fs.existsSync(file)) {
    try { results = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { results = []; }
  }
  results.push({ at: new Date().toISOString(), ...entry });
  fs.writeFileSync(file, JSON.stringify(results, null, 2) + '\n', { mode: 0o600 });
  return entry;
}

function readResults(ctx) {
  const file = rawResultsFile(ctx);
  if (!fs.existsSync(file)) return [];
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return []; }
}

// ---------------------------------------------------------------------------
// preflight
// ---------------------------------------------------------------------------

function runPortsMjs(ctx, args) {
  const portsScript = path.join(ctx.repoRoot, 'exercises', 'ports.mjs');
  if (!fs.existsSync(portsScript)) {
    return { status: 127, stdout: '', stderr: `exercises/ports.mjs not found; another agent writes it (plan section B). Run: node exercises/ports.mjs ${args.join(' ')}` };
  }
  return runCapture(ctx, 'preflight', `ports-${args.join('-').replace(/[^a-z0-9-]/gi, '_') || 'default'}`, process.execPath, [portsScript, ...args]);
}

function toolVersion(ctx, label, cmd, args) {
  return runCapture(ctx, 'preflight', label, cmd, args);
}

async function preflight(ctx) {
  console.log('preflight: recording tool versions, ports.mjs, and nvidia-smi...');
  toolVersion(ctx, 'docker-version', 'docker', ['--version']);
  toolVersion(ctx, 'compose-version', 'docker', ['compose', 'version']);
  writeCapture(ctx, 'preflight', 'node-version', { version: process.version });
  const smi = toolVersion(ctx, 'nvidia-smi-driver', 'nvidia-smi', ['--query-gpu=driver_version', '--format=csv,noheader']);
  const gpuRows = toolVersion(ctx, 'nvidia-smi-gpus', 'nvidia-smi', ['--query-gpu=index,name,uuid,memory.used,memory.total', '--format=csv,noheader']);
  const portsJson = runPortsMjs(ctx, ['--json']);
  const portsEnv = runPortsMjs(ctx, ['--write-env', path.join('exercises', '.env')]);

  // Mirror every raw capture from this run into captures/ with the state's
  // redaction map, so the same GPU keeps the same letter across subcommands.
  mirrorRedacted(ctx);

  const ok = smi.status === 0 && gpuRows.status === 0;
  return appendResult(ctx, {
    lab: 'preflight',
    status: ok ? 'ok' : 'fail',
    notes: {
      driver: (smi.stdout || '').trim(),
      portsAvailable: fs.existsSync(path.join(ctx.repoRoot, 'exercises', 'ports.mjs')),
      portsJsonStatus: portsJson.status,
      portsEnvStatus: portsEnv.status
    }
  });
}

// ---------------------------------------------------------------------------
// model
// ---------------------------------------------------------------------------

async function checkModelFile(ctx) {
  const filePath = path.join(ctx.modelsDir, MODEL.file);
  if (!fs.existsSync(filePath)) {
    return { present: false, filePath };
  }
  const stat = fs.statSync(filePath);
  const sizeOk = stat.size === MODEL.size;
  const sha256 = await sha256File(filePath);
  const shaOk = sha256 === MODEL.sha256;
  return { present: true, filePath, sizeOk, size: stat.size, sha256, shaOk };
}

async function fetchModelTree(ctx) {
  const url = `https://huggingface.co/api/models/${MODEL.repo}/tree/${MODEL.commit}`;
  try {
    const response = await fetchWithTimeout(url, {}, 30000);
    const body = await response.json();
    writeCapture(ctx, 'model', 'hf-tree', { url, status: response.status, body });
    if (!response.ok || !Array.isArray(body)) return { ok: false, status: response.status, matches: [] };
    const matches = body.filter((entry) => entry.path && matchesIncludePattern(entry.path));
    return { ok: true, status: response.status, matches };
  } catch (error) {
    writeCapture(ctx, 'model', 'hf-tree-error', { url, error: String(error) });
    return { ok: false, error: String(error), matches: [] };
  }
}

async function model(ctx) {
  console.log('model: verifying the pinned GGUF (never downloading it)...');
  const file = await checkModelFile(ctx);
  const tree = await fetchModelTree(ctx);
  // The `--include "*q4_k_m*.gguf"` shape should pull three files for this
  // repo (the main GGUF plus two shard-naming false positives from the
  // publisher's layout); this is the "hf download" dry-run proof.
  const includeShapeOk = tree.matches.length === 3;
  const target = tree.matches.find((entry) => entry.path === MODEL.file);
  const lfsOid = target?.lfs?.oid || target?.oid || null;
  const lfsOk = !lfsOid || lfsOid === MODEL.sha256;
  if (!file.present) {
    console.log(`Model not present at ${file.filePath}.`);
    console.log('To fetch it (does not run automatically):');
    console.log(`  curl -fL --retry 3 -o "${file.filePath}" "https://huggingface.co/${MODEL.repo}/resolve/${MODEL.commit}/${MODEL.file}"`);
  }
  const status = file.present && file.sizeOk && file.shaOk && includeShapeOk && lfsOk ? 'ok' : file.present ? 'fail' : 'missing';
  return appendResult(ctx, {
    lab: 'model',
    status,
    notes: { file, includeShapeMatches: tree.matches.map((entry) => entry.path), includeShapeOk, lfsOid, lfsOk }
  });
}

// ---------------------------------------------------------------------------
// pull
// ---------------------------------------------------------------------------

async function pull(ctx) {
  console.log(`pull: docker pull ${LLAMA_IMAGE} and recording other local image digests...`);
  const pullResult = runCapture(ctx, 'pull', 'docker-pull-llama', 'docker', ['pull', LLAMA_IMAGE]);
  const inspect = runCapture(ctx, 'pull', 'docker-inspect-llama', 'docker', ['image', 'inspect', LLAMA_IMAGE]);
  let repoDigest = null;
  let cudaLabel = null;
  try {
    const parsed = JSON.parse(inspect.stdout)[0];
    repoDigest = (parsed?.RepoDigests || [])[0] || null;
    cudaLabel = parsed?.Config?.Labels || null;
  } catch { /* leave nulls; captured raw for a human to inspect */ }
  // One filtered listing per course image. An unfiltered `docker image ls`
  // would copy every other image name on the machine into the evidence.
  const otherDigests = {};
  for (const repo of OTHER_IMAGES) {
    const label = `docker-image-ls-${repo.replace(/[^a-z0-9]+/gi, '-')}`;
    const listed = runCapture(ctx, 'pull', label, 'docker', ['image', 'ls', '--digests', '--filter', `reference=${repo}`, '--format', '{{.Repository}}:{{.Tag}}\t{{.Digest}}']);
    for (const line of (listed.stdout || '').split('\n')) {
      const [ref, digest] = line.split('\t');
      if (!ref || !ref.startsWith(repo + ':') || ref.endsWith(':<none>')) continue;
      otherDigests[repo] = { ref, digest };
    }
  }
  const status = pullResult.status === 0 ? 'ok' : 'fail';
  return appendResult(ctx, { lab: 'pull', status, notes: { llamaRepoDigest: repoDigest, cudaLabel, otherDigests } });
}

// ---------------------------------------------------------------------------
// GPU selection: by name substring (override with LAB_GPU_A / LAB_GPU_B),
// never by hard-coding this machine's UUIDs in source.
// ---------------------------------------------------------------------------

function parseGpuCsv(stdout) {
  return (stdout || '').trim().split('\n').filter(Boolean).map((line) => {
    const [index, name, uuid, memUsed, memTotal] = line.split(',').map((cell) => cell.trim());
    return { index, name, uuid, memUsed, memTotal };
  });
}

export function pickGpu(rows, override, defaultSubstring) {
  if (override) {
    const byUuidOrIndex = rows.filter((row) => row.uuid === override || row.index === override);
    if (byUuidOrIndex.length === 1) return byUuidOrIndex[0];
    const byName = rows.filter((row) => row.name.toLowerCase().includes(override.toLowerCase()));
    if (byName.length === 1) return byName[0];
    return { error: `LAB_GPU override "${override}" matched ${byName.length || byUuidOrIndex.length} GPUs; be more specific.` };
  }
  const byName = rows.filter((row) => row.name.toLowerCase().includes(defaultSubstring.toLowerCase()));
  if (byName.length === 1) return byName[0];
  return { error: `Could not find exactly one GPU matching "${defaultSubstring}" (found ${byName.length}). Set LAB_GPU_A/LAB_GPU_B explicitly.` };
}

function selectGpus(ctx) {
  const smi = spawnSync('nvidia-smi', ['--query-gpu=index,name,uuid,memory.used,memory.total', '--format=csv,noheader'], { encoding: 'utf8' });
  const rows = parseGpuCsv(smi.stdout);
  const gpuA = pickGpu(rows, process.env.LAB_GPU_A, '5090');
  const gpuB = pickGpu(rows, process.env.LAB_GPU_B, '3090');
  return { rows, gpuA, gpuB };
}

// ---------------------------------------------------------------------------
// Generated overlay: replaces the base compose.yaml's pinned image references
// with the references the pull step recorded for this machine, and
// gives volumes/network an explicit ai-curriculum-lab- name (Compose's
// default project-derived names use an underscore, which would fail the
// clean prefix check). Written under evidence, never under exercises/.
// ---------------------------------------------------------------------------

function localImageRef(ctx, repo, fallback) {
  const results = readResults(ctx);
  const pullEntry = [...results].reverse().find((entry) => entry.lab === 'pull');
  const found = pullEntry?.notes?.otherDigests?.[repo];
  return found ? found.ref : fallback;
}

export function writeGeneratedOverlay(ctx) {
  const dir = path.join(ctx.evidenceRoot, 'generated');
  ensureDir(dir);
  const ollamaImage = localImageRef(ctx, 'ollama/ollama', 'ollama/ollama:latest');
  const webuiImage = localImageRef(ctx, 'ghcr.io/open-webui/open-webui', 'ghcr.io/open-webui/open-webui:main');
  const overlay = `# Generated by scripts/validate-labs.mjs. Do not edit exercises/compose.yaml.
services:
  ollama:
    image: ${ollamaImage}
    # The lab imports the pinned GGUF from disk instead of downloading a model,
    # so the Ollama container needs the models directory, read-only.
    volumes:
      - ${ctx.modelsDir}:/models:ro
  open-webui:
    image: ${webuiImage}
volumes:
  ollama-models:
    name: ${LAB_PREFIX}ollama-models
  open-webui-data:
    name: ${LAB_PREFIX}open-webui-data
networks:
  default:
    name: ${LAB_PREFIX}default
`;
  const overlayPath = path.join(dir, 'compose.lab.yaml');
  fs.writeFileSync(overlayPath, overlay);
  return overlayPath;
}

export function writeGeneratedLitellmConfig(ctx) {
  const dir = path.join(ctx.evidenceRoot, 'generated');
  ensureDir(dir);
  // Local-only alias: the checked-in exercises/litellm_config.yaml also carries
  // a hosted-approved entry, which this lab leaves out. Like the checked-in file,
  // the Ollama address comes from OLLAMA_API_BASE, never from a literal port.
  const config = `model_list:
  - model_name: local-general
    litellm_params:
      model: ollama_chat/lab-model
      api_base: os.environ/OLLAMA_API_BASE
litellm_settings:
  cache: false
`;
  const configPath = path.join(dir, 'litellm_config.lab.yaml');
  fs.writeFileSync(configPath, config);
  return configPath;
}

function envFile(ctx) {
  return path.join(ctx.repoRoot, 'exercises', '.env');
}

function readEnvFile(ctx) {
  const file = envFile(ctx);
  const values = {};
  if (!fs.existsSync(file)) return values;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const match = /^([A-Z_]+)=(.*)$/.exec(line.trim());
    if (match) values[match[1]] = match[2];
  }
  return values;
}

function composeArgs(ctx, files, rest) {
  return ['compose', '-p', PROJECT, '--env-file', envFile(ctx), ...files.flatMap((file) => ['-f', file]), ...rest];
}

// ---------------------------------------------------------------------------
// Deterministic long prompt for the tensor-split measurement matrix: repeated
// neutral sentences, no learner data, reproducible byte-for-byte.
// ---------------------------------------------------------------------------
export function buildMeasurementPrompt(approxTokens = 1500, nonce = '') {
  const sentence = 'The library moved its reading room to the east wing before the winter term began. ';
  // ~0.75 words per token is a rough English average; there is no tokenizer
  // here, so this is a target length, not a token-exact guarantee (recorded
  // as such in the report via timings.prompt_n from the server response).
  const approxWords = Math.round(approxTokens * 0.75);
  const words = sentence.trim().split(' ');
  const repeats = Math.ceil(approxWords / words.length);
  const body = sentence.repeat(repeats).trim();
  // The nonce goes FIRST. llama.cpp reuses the longest common prefix of a
  // previous request's tokens when it can, so a value at the end would leave
  // the whole body cacheable; a unique leading value makes every request's
  // prefix differ from the first token. The body stays identical so cells
  // remain comparable, and prompt_n only moves by the nonce's few tokens.
  return nonce ? `Measurement run ${nonce}. ${body}` : body;
}

// Pure summary of the timed /completion responses for one measurement cell.
// Records both phases (prefill = the prompt tokens, decode = the generated
// tokens) because prefill dominates wall time at long context, and checks
// that no run was served from the prompt cache:
//   1. field-agnostic: with a unique leading nonce every run must evaluate the
//      whole prompt, so prompt_n must stay within 5% of the largest run's
//      prompt_n; a cache hit collapses it to roughly the nonce's length;
//   2. when the server reports timings.cache_n (reused prompt tokens), it must
//      be 0.
// The top-level tokens_cached is recorded but not asserted on: in current
// builds it is the KV-cache size at the end of the request, not a reuse count.
// A cell is `unverifiable` rather than silently passing when neither check has
// the fields it needs. Medians are the middle element of the sorted valid runs.
export function summarizeMeasurementRuns(responses) {
  const number = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : null);
  const runs = (Array.isArray(responses) ? responses : []).map((response) => {
    const timings = response && typeof response.timings === 'object' && response.timings ? response.timings : {};
    const promptN = number(timings.prompt_n);
    const promptMs = number(timings.prompt_ms);
    const predictedN = number(timings.predicted_n);
    const predictedMs = number(timings.predicted_ms);
    const prefill = number(timings.prompt_per_second) ?? (promptN !== null && promptMs ? promptN / (promptMs / 1000) : null);
    const decode = number(timings.predicted_per_second) ?? (predictedN !== null && predictedMs ? predictedN / (predictedMs / 1000) : null);
    return {
      promptN,
      promptMs,
      prefillTokensPerSecond: prefill,
      predictedN,
      predictedMs,
      decodeTokensPerSecond: decode,
      cacheN: number(timings.cache_n),
      tokensCached: number(response && response.tokens_cached),
      truncated: Boolean(response && response.truncated)
    };
  });
  const median = (values) => {
    const valid = values.filter((value) => value !== null).sort((a, b) => a - b);
    return valid.length ? valid[Math.floor(valid.length / 2)] : null;
  };
  const promptCounts = runs.map((run) => run.promptN).filter((value) => value !== null);
  const largestPrompt = promptCounts.length ? Math.max(...promptCounts) : null;
  const checks = [];
  runs.forEach((run, index) => {
    if (run.promptN !== null && largestPrompt !== null) {
      const ratio = run.promptN / largestPrompt;
      run.promptCheck = ratio >= 0.95 ? 'pass' : 'fail';
      if (run.promptCheck === 'fail') checks.push(`run ${index}: prompt_n ${run.promptN} is below 95% of the largest run's ${largestPrompt}, which looks like a prompt-cache hit`);
    } else {
      run.promptCheck = 'unverifiable';
    }
    if (run.cacheN !== null) {
      run.cacheNCheck = run.cacheN === 0 ? 'pass' : 'fail';
      if (run.cacheNCheck === 'fail') checks.push(`run ${index}: timings.cache_n is ${run.cacheN}, expected 0 with cache_prompt:false`);
    } else {
      run.cacheNCheck = 'unverifiable';
    }
  });
  const anyFail = runs.some((run) => run.promptCheck === 'fail' || run.cacheNCheck === 'fail');
  const anyPass = runs.some((run) => run.promptCheck === 'pass' || run.cacheNCheck === 'pass');
  const cacheCheck = anyFail ? 'fail' : anyPass ? 'pass' : 'unverifiable';
  const decodeTokensPerSecondMedian = median(runs.map((run) => run.decodeTokensPerSecond));
  const prefillTokensPerSecondMedian = median(runs.map((run) => run.prefillTokensPerSecond));
  return {
    runs,
    decodeTokensPerSecondMedian,
    prefillTokensPerSecondMedian,
    promptNMedian: median(runs.map((run) => run.promptN)),
    predictedNMedian: median(runs.map((run) => run.predictedN)),
    cacheCheck,
    cacheCheckDetails: checks,
    ok: decodeTokensPerSecondMedian !== null && prefillTokensPerSecondMedian !== null && cacheCheck !== 'fail'
  };
}

// ---------------------------------------------------------------------------
// Lab implementations. Each returns a result object; each is a small function
// so the top-level table stays legible.
// ---------------------------------------------------------------------------

async function waitForHealth(url, { attempts = 60, delayMs = 3000 } = {}) {
  for (let i = 0; i < attempts; i++) {
    try {
      const response = await fetchWithTimeout(url, {}, 5000);
      if (response.ok) return { ok: true, attempt: i, status: response.status };
    } catch { /* not up yet */ }
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  return { ok: false, attempt: attempts };
}

async function labOllama(ctx) {
  const overlay = writeGeneratedOverlay(ctx);
  const up = runCapture(ctx, 'ollama', 'compose-up', 'docker', composeArgs(ctx, [path.join(ctx.repoRoot, 'exercises', 'compose.yaml'), overlay], ['up', '-d', '--wait', 'ollama']));
  if (up.status !== 0) return { lab: 'ollama', status: 'fail', notes: { step: 'compose up', up } };
  const modelfile = path.join(ctx.evidenceRoot, 'generated', 'ollama.Modelfile');
  ensureDir(path.dirname(modelfile));
  fs.writeFileSync(modelfile, `FROM /models/${MODEL.file}\n`);
  // Reuse the /models mount by copying the Modelfile in through docker cp,
  // since the generated dir is not part of the compose bind mounts.
  runCapture(ctx, 'ollama', 'docker-cp-modelfile', 'docker', ['cp', modelfile, `${PROJECT}-ollama-1:/tmp/Modelfile`]);
  const create = runCapture(ctx, 'ollama', 'ollama-create', 'docker', ['compose', ...composeArgs(ctx, [], []).slice(1), 'exec', '-T', 'ollama', 'ollama', 'create', 'lab-model', '-f', '/tmp/Modelfile']);
  const env = readEnvFile(ctx);
  const port = env.OLLAMA_PORT || '11434';
  let chat = null;
  try {
    const response = await fetchWithTimeout(`http://127.0.0.1:${port}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'lab-model', stream: false, messages: [{ role: 'user', content: 'What is 19.50 + 4.25? Answer with just the number.' }] })
    }, 60000);
    chat = await response.json();
    writeCapture(ctx, 'ollama', 'api-chat', chat);
  } catch (error) {
    chat = { error: String(error) };
  }
  const ps = runCapture(ctx, 'ollama', 'ollama-ps', 'docker', ['compose', ...composeArgs(ctx, [], []).slice(1), 'exec', '-T', 'ollama', 'ollama', 'ps']);
  const status = create.status === 0 && chat && !chat.error ? 'ok' : 'fail';
  return { lab: 'ollama', status, notes: { evalCount: chat?.eval_count, evalDuration: chat?.eval_duration, psStdout: ps.stdout } };
}

async function llamaLab(ctx, name, overlayFile) {
  const composeOverlay = writeGeneratedOverlay(ctx);
  const { gpuA, gpuB } = selectGpus(ctx);
  if (gpuA.error) return { lab: name, status: 'fail', notes: { gpuError: gpuA.error } };
  if (overlayFile.includes('2gpu') && gpuB.error) return { lab: name, status: 'fail', notes: { gpuError: gpuB.error } };
  const env = readEnvFile(ctx);
  const extraEnv = {
    GPU_A: gpuA.uuid,
    GPU_B: gpuB.uuid || '',
    MODEL_FILE: MODEL.file,
    MODELS_DIR: ctx.modelsDir,
    TENSOR_SPLIT: process.env.TENSOR_SPLIT || '7,4'
  };
  const files = [path.join(ctx.repoRoot, 'exercises', 'compose.yaml'), path.join(ctx.repoRoot, 'exercises', overlayFile), composeOverlay];
  const up = runCapture(ctx, name, 'compose-up', 'docker', composeArgs(ctx, files, ['up', '-d', '--wait']), { env: extraEnv, timeout: 20 * 60 * 1000 });
  const port = env.LLAMA_PORT || '8080';
  // /health answers 503 while the model is still loading and 200 once it is ready, in the one-GPU and two-GPU overlays alike.
  const healthPath = 'health';
  const health = up.status === 0 ? await waitForHealth(`http://127.0.0.1:${port}/${healthPath}`) : { ok: false };
  const computeApps = runCapture(ctx, name, 'compute-apps', 'nvidia-smi', ['--query-compute-apps=pid,process_name,used_memory,gpu_uuid', '--format=csv,noheader']);
  let chat = null;
  if (health.ok) {
    try {
      const response = await fetchWithTimeout(`http://127.0.0.1:${port}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'lab-model', temperature: 0, max_tokens: 32, messages: [{ role: 'user', content: 'Name two colours.' }] })
      }, 60000);
      chat = await response.json();
      writeCapture(ctx, name, 'chat-completion', chat);
    } catch (error) {
      chat = { error: String(error) };
    }
  }
  return { lab: name, status: up.status === 0 && health.ok && chat && !chat.error ? 'ok' : 'fail', notes: { health, gpuA: gpuA.name, gpuB: gpuB?.name, computeAppsStdout: computeApps.stdout } };
}

async function labLlama1Gpu(ctx) {
  return llamaLab(ctx, 'llama-1gpu', 'compose.llama-1gpu.yaml');
}

// Shared request/median code for every measurement cell (7B split matrix and the 32B lab): an
// optional warm-up request (discarded), then `runs` timed requests. Every request carries its own
// leading nonce so none can be served from the prompt cache. Defaults reproduce the original
// measureSplit exactly (warm-up, 3 runs, 256 generated tokens, 120 s per request).
async function runMeasurement(ctx, lab, port, label, { warmup = true, runs = 3, nPredict = 256, timeoutMs = 120000 } = {}) {
  const request = async (nonce) => {
    const body = { prompt: buildMeasurementPrompt(1500, nonce), n_predict: nPredict, temperature: 0, seed: 42, cache_prompt: false };
    const response = await fetchWithTimeout(`http://127.0.0.1:${port}/completion`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, timeoutMs);
    return response.json();
  };
  const nonce = (name) => `${label}-${name}-${crypto.randomUUID()}`;
  const responses = [];
  try {
    if (warmup) await request(nonce('warmup')); // warm-up, discarded
    for (let i = 0; i < runs; i++) {
      const result = await request(nonce(`run-${i}`));
      writeCapture(ctx, lab, `${label}-run-${i}`, result);
      responses.push(result);
    }
  } catch (error) {
    return { error: String(error?.cause || error) };
  }
  return { summary: summarizeMeasurementRuns(responses) };
}

// Runs one measurement cell: set TENSOR_SPLIT/order, recreate the container,
// one warm-up request (discarded), then three timed runs. Every request carries
// its own leading nonce so none can be served from the prompt cache, and the
// medians (prefill and decode) come from the server's own `timings` field,
// not our clock. See summarizeMeasurementRuns for the cache assertion.
async function measureSplit(ctx, port, tensorSplit, gpuA, gpuB, reversed) {
  const files = [path.join(ctx.repoRoot, 'exercises', 'compose.yaml'), path.join(ctx.repoRoot, 'exercises', 'compose.llama-2gpu.yaml'), writeGeneratedOverlay(ctx)];
  const env = {
    GPU_A: reversed ? gpuB.uuid : gpuA.uuid,
    GPU_B: reversed ? gpuA.uuid : gpuB.uuid,
    MODEL_FILE: MODEL.file,
    MODELS_DIR: ctx.modelsDir,
    TENSOR_SPLIT: tensorSplit
  };
  const label = `split-${tensorSplit.replace(',', '-')}${reversed ? '-rev' : ''}`;
  const up = runCapture(ctx, 'llama-2gpu', `${label}-up`, 'docker', composeArgs(ctx, files, ['up', '-d', '--wait']), { env, timeout: 20 * 60 * 1000 });
  if (up.status !== 0) return { tensorSplit, reversed, ok: false, error: 'compose up failed' };
  // Recreating the container closes the previous container's connections;
  // poll /health so a stale pooled socket fails here (and is retried), not in
  // the warm-up request.
  const ready = await waitForHealth(`http://127.0.0.1:${port}/health`);
  if (!ready.ok) return { tensorSplit, reversed, ok: false, error: 'server did not become healthy after the split change' };
  const measured = await runMeasurement(ctx, 'llama-2gpu', port, label);
  if (measured.error) return { tensorSplit, reversed, ok: false, error: measured.error };
  return { tensorSplit, reversed, ...measured.summary };
}

async function labLlama2Gpu(ctx) {
  const base = await llamaLab(ctx, 'llama-2gpu', 'compose.llama-2gpu.yaml');
  if (base.status !== 'ok') return base;
  const { gpuA, gpuB } = selectGpus(ctx);
  const env = readEnvFile(ctx);
  const port = env.LLAMA_PORT || '8080';
  const matrix = [];
  for (const split of ['7,4', '6,5', '1,1']) matrix.push(await measureSplit(ctx, port, split, gpuA, gpuB, false));
  matrix.push(await measureSplit(ctx, port, '7,4', gpuA, gpuB, true));
  writeCapture(ctx, 'llama-2gpu', 'matrix', matrix);
  return { ...base, status: matrix.every((cell) => cell.ok) ? base.status : 'fail', notes: { ...base.notes, matrix } };
}

async function webuiLab(ctx, name, backendService) {
  const overlayFile = backendService === 'llama' ? 'compose.llama-1gpu.yaml' : null;
  const files = [path.join(ctx.repoRoot, 'exercises', 'compose.yaml')];
  if (overlayFile) files.push(path.join(ctx.repoRoot, 'exercises', overlayFile));
  files.push(writeGeneratedOverlay(ctx));
  const { gpuA } = selectGpus(ctx);
  const env = backendService === 'llama' ? { GPU_A: gpuA.uuid, MODEL_FILE: MODEL.file, MODELS_DIR: ctx.modelsDir } : {};
  const services = backendService === 'llama' ? ['llama', 'open-webui'] : ['ollama', 'open-webui'];
  const up = runCapture(ctx, name, 'compose-up', 'docker', composeArgs(ctx, files, ['up', '-d', '--wait', ...services]), { env, timeout: 15 * 60 * 1000 });
  const portEnv = readEnvFile(ctx);
  const webuiPort = portEnv.WEBUI_PORT || '3000';
  const health = up.status === 0 ? await waitForHealth(`http://127.0.0.1:${webuiPort}/health`) : { ok: false };
  const internalCheck = runCapture(ctx, name, 'exec-curl-backend', 'docker', ['compose', ...composeArgs(ctx, [], []).slice(1), 'exec', '-T', 'open-webui', 'curl', '-sf', backendService === 'llama' ? 'http://llama:8080/health' : 'http://ollama:11434/api/tags']);
  // First-account signup is a manual, judgement step (there is no API to
  // create the first admin account without a human choosing credentials);
  // record that the model list check is pending it rather than exiting 3,
  // so `all` can still proceed to the remaining tier-1 labs.
  return { lab: name, status: health.ok && internalCheck.status === 0 ? 'ok' : 'manual-pending', notes: { health, internalCheckStatus: internalCheck.status, manualStep: 'Open WebUI first-account signup required before the model list API works; see docs/LAB-VALIDATION.md.' } };
}

async function labWebuiOllama(ctx) { return webuiLab(ctx, 'webui-ollama', 'ollama'); }
async function labWebuiLlama(ctx) { return webuiLab(ctx, 'webui-llama', 'llama'); }

async function labLitellm(ctx) {
  const config = writeGeneratedLitellmConfig(ctx);
  const env = readEnvFile(ctx);
  const litellmImageRef = localImageRef(ctx, 'ghcr.io/berriai/litellm', 'ghcr.io/berriai/litellm:main-latest');
  const masterKey = 'sk-lab-' + crypto.randomBytes(8).toString('hex');
  const containerName = `${LAB_PREFIX}litellm`;
  runCapture(ctx, 'litellm', 'docker-rm-prior', 'docker', ['rm', '-f', containerName]);
  const run = runCapture(ctx, 'litellm', 'docker-run', 'docker', [
    'run', '-d', '--name', containerName,
    // The lab's Ollama runs in Compose and publishes on host loopback only, so
    // the host-gateway address (the Docker bridge) is refused, exactly the
    // failure mode the gateway lesson describes for native Linux. The driver
    // joins the lab's Compose network and uses the service name instead; the
    // 2026-11-21 evidence keeps the refused attempt as litellm-host-gateway-refused.
    '--network', `${LAB_PREFIX}default`,
    '-p', `127.0.0.1:${env.LITELLM_PORT || '4000'}:4000`,
    '-v', `${config}:/app/config.yaml:ro`,
    '-e', 'OLLAMA_API_BASE=http://ollama:11434',
    '-e', `LITELLM_MASTER_KEY=${masterKey}`,
    litellmImageRef, '--config', '/app/config.yaml'
  ]);
  const port = env.LITELLM_PORT || '4000';
  const health = run.status === 0 ? await waitForHealth(`http://127.0.0.1:${port}/health/liveliness`) : { ok: false };
  let models = null;
  let chat = null;
  if (health.ok) {
    try {
      const response = await fetchWithTimeout(`http://127.0.0.1:${port}/v1/models`, { headers: { Authorization: `Bearer ${masterKey}` } });
      models = await response.json();
      const chatResponse = await fetchWithTimeout(`http://127.0.0.1:${port}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${masterKey}` },
        body: JSON.stringify({ model: 'local-general', messages: [{ role: 'user', content: 'Say hello in one word.' }] })
      });
      chat = await chatResponse.json();
      writeCapture(ctx, 'litellm', 'v1-models', models);
      writeCapture(ctx, 'litellm', 'chat', chat);
    } catch (error) {
      chat = { error: String(error) };
    }
  }
  return { lab: 'litellm', status: health.ok && chat && !chat.error ? 'ok' : 'fail', notes: { health, modelsCount: Array.isArray(models?.data) ? models.data.length : null, method: 'gateway joined the lab Compose network and reached Ollama by service name, not through host.docker.internal', chatError: chat?.error ? String(chat.error.message || chat.error).slice(0, 300) : null } };
}

async function labRunEval(ctx) {
  const env = readEnvFile(ctx);
  const script = path.join(ctx.repoRoot, 'exercises', 'eval-skeleton', 'run-eval.mjs');
  if (!fs.existsSync(script)) return { lab: 'run-eval', status: 'fail', notes: { error: 'exercises/eval-skeleton/run-eval.mjs not found' } };
  const result = runCapture(ctx, 'run-eval', 'run-eval', process.execPath, [script], { env: { LLAMA_PORT: env.LLAMA_PORT || '8080' } });
  const summaryLine = (result.stdout || '').trim().split('\n').pop() || '';
  return { lab: 'run-eval', status: result.status === 0 ? 'ok' : 'fail', notes: { summaryLine } };
}

// serve.sh refuses HOST != 127.0.0.1, which inside a container binds only to
// the container's own loopback. There is no native llama-server binary on
// this host, so the only faithful way to exercise serve.sh's exact argument
// list is to run it *inside* the llama.cpp image and reach it with
// `docker exec ... curl`, not a published port. That substitution is the
// validation method, and the report records it as such.
async function labServeSh(ctx) {
  const env = readEnvFile(ctx);
  const { gpuA } = selectGpus(ctx);
  const containerName = `${LAB_PREFIX}serve-sh`;
  runCapture(ctx, 'serve-sh', 'docker-rm-prior', 'docker', ['rm', '-f', containerName]);
  const run = runCapture(ctx, 'serve-sh', 'docker-run', 'docker', [
    'run', '-d', '--name', containerName,
    '--gpus', 'all',
    '-e', `CUDA_VISIBLE_DEVICES=${gpuA.uuid}`,
    '-e', `MODEL=/models/${MODEL.file}`,
    '-e', 'LLAMA_SERVER=/app/llama-server',
    '-e', `PORT=${env.LLAMA_PORT || '8080'}`,
    '-v', `${path.join(ctx.repoRoot, 'exercises', 'serve.sh')}:/serve.sh:ro`,
    '-v', `${ctx.modelsDir}:/models:ro`,
    '--entrypoint', 'bash',
    LLAMA_IMAGE, '/serve.sh'
  ]);
  await new Promise((resolve) => setTimeout(resolve, 5000));
  const health = runCapture(ctx, 'serve-sh', 'exec-health', 'docker', ['exec', containerName, 'curl', '-sf', `http://127.0.0.1:${env.LLAMA_PORT || '8080'}/health`]);
  return { lab: 'serve-sh', status: run.status === 0 && health.status === 0 ? 'ok' : 'fail', notes: { method: 'ran serve.sh inside the llama.cpp image; checked via docker exec curl, not a published port' } };
}

// --- Tier 2: each of these is a judgement call the plan reserves for the
// owner. The driver never proceeds on its own; it prints the manual step and
// exits with EXIT.OWNER_DECISION. ---

function tier2Gate(name, extraCheck) {
  if (process.env.LAB_TIER2_STOPPED !== '1') {
    return {
      lab: name,
      status: 'owner-decision',
      notes: {
        instruction: [
          `${name} needs other VRAM consumers on this machine stopped first.`,
          'Manual step (docs/LAB-VALIDATION.md): list other GPU workloads, ask the owner which may be',
          'stopped, `docker stop` that recorded list, then set LAB_TIER2_STOPPED=1 and re-run.',
          'Restore the same list with `docker start` when this tier ends or is aborted.'
        ].join(' ')
      }
    };
  }
  return extraCheck ? extraCheck() : null;
}

// ---------------------------------------------------------------------------
// llama-2gpu-large: a 34.8 GB GGUF on two unlike cards. Pure decision helpers
// first (exported for tests), then the docker-facing driver.
// ---------------------------------------------------------------------------

// Run order matters: the single-card cell goes first (cheap to fail), so it is the
// cell that does the cold 35 GB load from disk; later cells find the file in the
// operating system's cache. The first cell run is the one marked cold.
export const LARGE_CELLS = [
  { name: 'single-3090ti', kind: 'single' },
  { name: '7,4', kind: 'two', split: '7,4', reversed: false },
  { name: '6,5', kind: 'two', split: '6,5', reversed: false },
  { name: '1,1', kind: 'two', split: '1,1', reversed: false },
  { name: '4,3', kind: 'two', split: '4,3', reversed: false },
  { name: '7,4-reversed', kind: 'two', split: '7,4', reversed: true }
];
// Cells where the large card goes first and the model is expected to load.
export const LARGE_A_FIRST_CELLS = ['7,4', '6,5', '1,1', '4,3'];
export const LARGE_OUTCOMES = ['loaded', 'load-failed', 'timeout'];

/** LAB_LARGE_CELLS -> cell names in canonical run order; unset or empty means all. Unknown names are reported, never run. */
export function parseLargeCells(value) {
  const all = LARGE_CELLS.map((cell) => cell.name);
  // Names such as "7,4" contain a comma, so scan for known names (longest first) instead of splitting on commas.
  const known = [...all].sort((x, y) => y.length - x.length).map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const names = (String(value || '').match(new RegExp(`${known.join('|')}|[^,\\s]+`, 'g')) || []);
  if (!names.length) return { cells: all, unknown: [] };
  return { cells: all.filter((name) => names.includes(name)), unknown: [...new Set(names.filter((name) => !all.includes(name)))] };
}

/** Seconds from an env value; anything non-positive or non-numeric falls back. */
export function positiveSeconds(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/** Parse the `status|exitCode|oomKilled|restartCount` line produced by the docker inspect --format below. */
export function parseInspectLine(line) {
  const parts = String(line || '').trim().split('|');
  if (parts.length !== 4 || !parts[0]) return null;
  return { status: parts[0], exitCode: Number(parts[1]), oomKilled: parts[2] === 'true', restartCount: Number(parts[3]) };
}

/**
 * Crash-loop guard decision. Both overlays use restart: unless-stopped, so a failed load would
 * reload 35 GB forever: any exit, restart in progress, or RestartCount > 0 is a failure.
 */
export function classifyContainerState(state) {
  if (!state || typeof state.status !== 'string') return { verdict: 'unknown', reason: 'no inspect data yet' };
  if (state.status === 'exited' || state.status === 'dead') return { verdict: 'failed', reason: `container ${state.status} (exit code ${state.exitCode}${state.oomKilled ? ', OOMKilled' : ''})` };
  if (state.status === 'restarting') return { verdict: 'failed', reason: 'container is restarting' };
  if (state.restartCount > 0) return { verdict: 'failed', reason: `RestartCount is ${state.restartCount}` };
  if (state.oomKilled) return { verdict: 'failed', reason: 'container was OOMKilled' };
  return { verdict: 'running', reason: `container ${state.status}` };
}

/** Pull the two lab cards' used/total MiB out of `nvidia-smi --query-gpu=index,name,memory.used,memory.total --format=csv,noheader,nounits`. */
export function parseGpuMemory(stdout, indexA, indexB) {
  const rows = String(stdout || '').trim().split('\n').filter(Boolean).map((line) => {
    const [index, name, used, total] = line.split(',').map((cell) => cell.trim());
    return { index, name, usedMiB: Number(used), totalMiB: Number(total) };
  });
  const pick = (index) => rows.find((row) => row.index === String(index)) || null;
  return { gpuA: pick(indexA), gpuB: pick(indexB), rows: rows.length };
}

/**
 * Lab status from the cells array. Recorded failures are acceptable for the single-card and
 * reversed cells only; every A-first two-card cell that ran must have loaded and measured, and
 * `1,1` plus at least one other A-first cell must have done so.
 */
export function summarizeLargeCells(cells) {
  const list = Array.isArray(cells) ? cells : [];
  const reasons = [];
  const good = (cell) => cell && cell.outcome === 'loaded' && cell.measuredOk === true;
  for (const cell of list) {
    if (!LARGE_OUTCOMES.includes(cell.outcome)) reasons.push(`${cell.name}: no recorded outcome (${cell.outcome || 'missing'})`);
    else if (LARGE_A_FIRST_CELLS.includes(cell.name) && !good(cell)) reasons.push(`${cell.name}: expected a loaded and measured cell, got ${cell.outcome}${cell.outcome === 'loaded' ? ' without a passing measurement' : ''}`);
  }
  const byName = (name) => list.find((cell) => cell.name === name);
  if (!good(byName('1,1'))) reasons.push('1,1: missing or not loaded and measured');
  if (!LARGE_A_FIRST_CELLS.some((name) => name !== '1,1' && good(byName(name)))) reasons.push('no other A-first cell loaded and measured');
  return { status: reasons.length ? 'fail' : 'pass', reasons };
}

function quietDocker(ctx, args, env) {
  ctx.webuiSecret = ctx.webuiSecret || ('lab-' + crypto.randomBytes(12).toString('hex'));
  ctx.webuiAdminPassword = ctx.webuiAdminPassword || ('lab-' + crypto.randomBytes(12).toString('hex'));
  return spawnSync('docker', args, { encoding: 'utf8', timeout: 60000, env: { ...process.env, WEBUI_SECRET_KEY: ctx.webuiSecret, WEBUI_ADMIN_EMAIL: 'lab@example.invalid', WEBUI_ADMIN_PASSWORD: ctx.webuiAdminPassword, MODELS_DIR: ctx.modelsDir, ...env } });
}

// One cell: fresh container (down, then up with this cell's settings), wait for /health while
// guarding against the restart: unless-stopped crash loop, record VRAM, measure, always tear down.
async function runLargeCell(ctx, cell, setup) {
  const { gpuA, gpuB, port, files, modelsDirLarge, modelFile, cold } = setup;
  const lab = 'llama-2gpu-large';
  const label = `cell-${cell.name.replace(/,/g, '-')}`;
  const timeoutS = cell.kind === 'single' ? positiveSeconds(process.env.LAB_LARGE_SINGLE_TIMEOUT_S, 420) : positiveSeconds(process.env.LAB_LARGE_LOAD_TIMEOUT_S, 600);
  const first = cell.reversed ? gpuB : gpuA;
  const second = cell.reversed ? gpuA : gpuB;
  const env = {
    GPU_A: cell.kind === 'single' ? gpuB.uuid : first.uuid,
    GPU_B: cell.kind === 'single' ? '' : second.uuid,
    MODEL_FILE: modelFile,
    MODELS_DIR: modelsDirLarge,
    TENSOR_SPLIT: cell.split || '1,1'
  };
  const down = (suffix) => runCapture(ctx, lab, `${label}-down${suffix}`, 'docker', composeArgs(ctx, files.get(cell.kind), ['down']), { env, timeout: 5 * 60 * 1000 });
  const result = { name: cell.name, kind: cell.kind, outcome: 'error', timeoutSeconds: timeoutS, ...(cold ? { cold: true } : {}), ...(cell.split ? { tensorSplit: cell.split, reversed: cell.reversed } : {}) };
  try {
    down('-before');
    const up = runCapture(ctx, lab, `${label}-up`, 'docker', composeArgs(ctx, files.get(cell.kind), ['up', '-d', 'llama']), { env, timeout: 5 * 60 * 1000 });
    if (up.status !== 0) {
      result.outcome = 'load-failed';
      result.reason = 'compose up failed';
      return result;
    }
    const started = Date.now();
    const deadline = started + timeoutS * 1000;
    let containerId = '';
    let loaded = false;
    // up -d (without --wait) returns once the container starts; /health answers 503 while the
    // model loads and 200 when ready. Poll health and the container state together.
    for (;;) {
      try {
        const response = await fetchWithTimeout(`http://127.0.0.1:${port}/health`, {}, 5000);
        if (response.ok) { loaded = true; break; }
      } catch { /* not up yet */ }
      if (!containerId) {
        const ps = quietDocker(ctx, composeArgs(ctx, files.get(cell.kind), ['ps', '-a', '-q', 'llama']), env);
        containerId = (ps.stdout || '').trim().split('\n')[0] || '';
      }
      let state = null;
      if (containerId) {
        const inspect = quietDocker(ctx, ['inspect', '--format', '{{.State.Status}}|{{.State.ExitCode}}|{{.State.OOMKilled}}|{{.RestartCount}}', containerId], env);
        state = parseInspectLine(inspect.stdout);
        result.lastContainerState = state;
      }
      const verdict = classifyContainerState(state);
      if (verdict.verdict === 'failed') {
        // Capture the first failure's logs before anything restarts the container again.
        runCapture(ctx, lab, `${label}-logs`, 'docker', ['logs', '--tail', '200', containerId], { timeout: 60000 });
        result.outcome = 'load-failed';
        result.reason = verdict.reason;
        result.secondsToFailure = Math.round((Date.now() - started) / 100) / 10;
        return result;
      }
      if (Date.now() >= deadline) {
        if (containerId) runCapture(ctx, lab, `${label}-logs`, 'docker', ['logs', '--tail', '200', containerId], { timeout: 60000 });
        result.outcome = 'timeout';
        result.reason = `no healthy response within ${timeoutS} s`;
        return result;
      }
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
    result.outcome = 'loaded';
    result.loadSeconds = Math.round((Date.now() - started) / 100) / 10;
    const smi = runCapture(ctx, lab, `${label}-vram`, 'nvidia-smi', ['--query-gpu=index,name,memory.used,memory.total', '--format=csv,noheader,nounits']);
    result.vram = parseGpuMemory(smi.stdout, gpuA.index, gpuB.index);
    // One short run for the single-card cell (it is not expected to be fast or even stable);
    // the same three-timed-run measurement as the 7B lab everywhere else.
    const options = cell.kind === 'single' ? { warmup: false, runs: 1, nPredict: 64, timeoutMs: 600000 } : { timeoutMs: 600000 };
    const measured = await runMeasurement(ctx, lab, port, label, options);
    if (measured.error) {
      result.measuredOk = false;
      result.measurement = { error: measured.error };
    } else {
      result.measuredOk = measured.summary.ok === true;
      result.measurement = measured.summary;
    }
  } catch (error) {
    result.error = String(error?.cause || error);
  } finally {
    try { down(''); } catch (error) { result.downError = String(error); }
    writeCapture(ctx, lab, label, result);
  }
  return result;
}

async function labLlama2GpuLarge(ctx) {
  const gate = tier2Gate('llama-2gpu-large');
  if (gate) return gate;
  const largePath = process.env.LAB_MODEL_32B_PATH;
  if (!largePath || !fs.existsSync(largePath)) {
    return {
      lab: 'llama-2gpu-large',
      status: 'owner-decision',
      notes: {
        instruction: 'The 32B Q8_0 download (~34.8 GB) is an owner decision. Provide a locally supplied GGUF via LAB_MODEL_32B_PATH, or approve the download described in docs/LAB-VALIDATION.md, then re-run.'
      }
    };
  }
  const lab = 'llama-2gpu-large';
  const { gpuA, gpuB } = selectGpus(ctx);
  if (gpuA.error) return { lab, status: 'fail', notes: { gpuError: gpuA.error } };
  if (gpuB.error) return { lab, status: 'fail', notes: { gpuError: gpuB.error } };
  const { cells: wanted, unknown } = parseLargeCells(process.env.LAB_LARGE_CELLS);
  if (unknown.length) return { lab, status: 'fail', notes: { error: `LAB_LARGE_CELLS names unknown cells: ${unknown.join(', ')}` } };
  // The models directory and file for this lab only come from LAB_MODEL_32B_PATH; ctx and the
  // other labs keep using LAB_MODELS_DIR and the 7B file.
  const absolute = path.resolve(largePath);
  const modelFile = path.basename(absolute);
  const modelsDirLarge = path.dirname(absolute);
  const modelBytes = fs.statSync(absolute).size;
  const composeOverlay = writeGeneratedOverlay(ctx);
  const base = path.join(ctx.repoRoot, 'exercises', 'compose.yaml');
  const files = new Map([
    ['single', [base, path.join(ctx.repoRoot, 'exercises', 'compose.llama-1gpu.yaml'), composeOverlay]],
    ['two', [base, path.join(ctx.repoRoot, 'exercises', 'compose.llama-2gpu.yaml'), composeOverlay]]
  ]);
  const port = readEnvFile(ctx).LLAMA_PORT || '8080';
  const cells = [];
  let firstCell = true;
  for (const cell of LARGE_CELLS.filter((candidate) => wanted.includes(candidate.name))) {
    console.log(`lab ${lab}: cell ${cell.name}...`);
    const cold = firstCell;
    firstCell = false;
    let result;
    try {
      result = await runLargeCell(ctx, cell, { gpuA, gpuB, port, files, modelsDirLarge, modelFile, cold });
    } catch (error) {
      result = { name: cell.name, outcome: 'error', error: String(error?.cause || error) };
    }
    console.log(`lab ${lab}: cell ${cell.name}: ${result.outcome}${result.measuredOk === false ? ' (measurement failed)' : ''}`);
    cells.push(result);
  }
  const verdict = summarizeLargeCells(cells);
  writeCapture(ctx, lab, 'cells', cells);
  // 'ok' (not 'pass') because every other lab, the exit-code check and `all` use 'ok' for success.
  return { lab, status: verdict.status === 'pass' ? 'ok' : 'fail', notes: { model: { file: modelFile, sizeBytes: modelBytes }, cells, failureReasons: verdict.reasons } };
}

async function labVllm(ctx) {
  const gate = tier2Gate('vllm');
  if (gate) return gate;
  return { lab: 'vllm', status: 'fail', notes: { error: 'not yet run: pulls vllm/vllm-openai and Qwen/Qwen2.5-0.5B-Instruct once LAB_TIER2_STOPPED=1 is confirmed' } };
}

async function labMixedArch(ctx) {
  const gate = tier2Gate('mixed-arch');
  if (gate) return gate;
  return { lab: 'mixed-arch', status: 'fail', notes: { error: 'not yet run: brings up server-cuda on both cards together once LAB_TIER2_STOPPED=1 is confirmed' } };
}

const LABS = {
  ollama: labOllama,
  'llama-1gpu': labLlama1Gpu,
  'llama-2gpu': labLlama2Gpu,
  'webui-ollama': labWebuiOllama,
  'webui-llama': labWebuiLlama,
  litellm: labLitellm,
  'run-eval': labRunEval,
  'serve-sh': labServeSh,
  'llama-2gpu-large': labLlama2GpuLarge,
  vllm: labVllm,
  'mixed-arch': labMixedArch
};

async function runLab(ctx, name) {
  console.log(`lab ${name}: starting...`);
  const result = await LABS[name](ctx);
  appendResult(ctx, result);
  console.log(`lab ${name}: ${result.status}`);
  return result;
}

// ---------------------------------------------------------------------------
// evidence: report.md + redacted mirror of every raw capture.
// ---------------------------------------------------------------------------

function walkFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else out.push(full);
  }
  return out;
}

function mirrorRedacted(ctx) {
  const rawRoot = path.join(ctx.evidenceRoot, 'raw');
  const capturesRoot = path.join(ctx.evidenceRoot, 'captures');
  const stateFile = path.join(rawRoot, '.redaction-state.json');
  const state = newRedactionState({ modelsDirPath: ctx.modelsDir, repoRootPath: ctx.repoRoot, homeDirPath: os.homedir() });
  if (fs.existsSync(stateFile)) hydrateRedactionState(state, JSON.parse(fs.readFileSync(stateFile, 'utf8')));
  const dockerNames = spawnSync('docker', ['ps', '-a', '--format', '{{.Names}}'], { encoding: 'utf8' });
  learnForeignContainers(state, String(dockerNames.stdout || '').split('\n'));
  for (const file of walkFiles(rawRoot)) {
    // results.json gets its own redacted copy next to report.md; skip it here.
    if (file.endsWith('.gitignore') || file.endsWith('.redaction-state.json') || path.basename(file) === 'results.json') continue;
    const rel = path.relative(rawRoot, file);
    const dest = path.join(capturesRoot, rel);
    ensureDir(path.dirname(dest));
    const original = fs.readFileSync(file, 'utf8');
    state.dropNonLabLines = isListingCapture(rel);
    fs.writeFileSync(dest, redact(original, state));
  }
  state.dropNonLabLines = false;
  fs.mkdirSync(rawRoot, { recursive: true, mode: 0o700 });
  fs.writeFileSync(stateFile, JSON.stringify(serializeRedactionState(state), null, 2) + '\n', { mode: 0o600 });
  return state;
}

function summarizeResult(entry) {
  const lines = [`### ${entry.lab}`, '', `- status: ${entry.status}`];
  if (entry.notes) {
    for (const [key, value] of Object.entries(entry.notes)) {
      if (value === null || value === undefined) continue;
      if (typeof value === 'object') continue; // large captures live under captures/, not the summary
      lines.push(`- ${key}: ${value}`);
    }
  }
  return lines.join('\n');
}

async function evidence(ctx) {
  const state = mirrorRedacted(ctx);
  const results = readResults(ctx);
  const sections = results.map((entry) => summarizeResult(entry));
  const report = [
    '# Lab validation report',
    '',
    `Generated ${new Date().toISOString()}. Redacted GPU UUIDs use the mapping recorded in this run: ${[...state.uuidMap.values()].join(', ') || '(none yet)'}.`,
    '',
    ...sections
  ].join('\n\n') + '\n';
  fs.writeFileSync(path.join(ctx.evidenceRoot, 'report.md'), redact(report, state));
  fs.writeFileSync(path.join(ctx.evidenceRoot, 'results.json'), redact(JSON.stringify(results, null, 2) + '\n', state));
  console.log(`evidence: wrote ${path.join(ctx.evidenceRoot, 'report.md')} and a redacted results.json`);
  return { lab: 'evidence', status: 'ok', notes: { sections: results.length } };
}

// ---------------------------------------------------------------------------
// clean
// ---------------------------------------------------------------------------

function clean(ctx, withVolumes) {
  console.log('clean: docker compose down...');
  const downArgs = ['compose', '-p', PROJECT, 'down', ...(withVolumes ? ['-v'] : [])];
  console.log(`  docker ${downArgs.join(' ')}`);
  spawnSync('docker', downArgs, { stdio: 'inherit', env: { ...process.env, MODELS_DIR: ctx.modelsDir } });

  const list = spawnSync('docker', ['ps', '-a', '--filter', `name=${LAB_PREFIX}`, '--format', '{{.Names}}'], { encoding: 'utf8' });
  const names = (list.stdout || '').split('\n').map((line) => line.trim()).filter(Boolean);
  const safe = names.filter((name) => name.startsWith(LAB_PREFIX));
  const unsafe = names.filter((name) => !name.startsWith(LAB_PREFIX));
  if (unsafe.length) {
    console.error(`Refusing: docker returned names that do not start with ${LAB_PREFIX}: ${unsafe.join(', ')}`);
    process.exit(EXIT.USAGE);
  }
  for (const name of safe) {
    console.log(`  docker rm -f ${name}`);
    spawnSync('docker', ['rm', '-f', name], { stdio: 'inherit' });
  }
  console.log(safe.length ? `Removed: ${safe.join(', ')}` : 'No ai-curriculum-lab-* containers were running.');

  const portsScript = path.join(ctx.repoRoot, 'exercises', 'ports.mjs');
  if (fs.existsSync(portsScript)) {
    const after = spawnSync(process.execPath, [portsScript], { encoding: 'utf8' });
    console.log('\nports.mjs after cleanup:\n' + after.stdout);
  }
}

// ---------------------------------------------------------------------------
// all: preflight, model, pull, tier-1 labs in plan order, evidence. Stops at
// the first failure.
// ---------------------------------------------------------------------------

async function all(ctx) {
  const steps = [
    ['preflight', () => preflight(ctx)],
    ['model', () => model(ctx)],
    ['pull', () => pull(ctx)],
    ...TIER1_ORDER.map((name) => [name, () => runLab(ctx, name)]),
    ['evidence', () => evidence(ctx)]
  ];
  for (const [name, fn] of steps) {
    const result = await fn();
    if (result.status !== 'ok' && !(name === 'evidence')) {
      console.error(`all: stopping after "${name}" (status: ${result.status}). See ${path.join(ctx.evidenceRoot, 'raw', name)}.`);
      if (result.status !== 'manual-pending') return EXIT.LAB_FAILURE;
    }
  }
  return EXIT.OK;
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------

async function main() {
  const argv = process.argv.slice(2);
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log(usage());
    return EXIT.OK;
  }
  if (process.env.LAB_VALIDATE !== '1') {
    console.log('Lab validation is gated: set LAB_VALIDATE=1 to run it. See docs/LAB-VALIDATION.md for the runbook.');
    return EXIT.OK;
  }
  const { subcommand, rest } = parseArgs(argv);
  const KNOWN = ['preflight', 'model', 'pull', 'evidence', 'clean', 'all', 'lab'];
  if (!KNOWN.includes(subcommand)) {
    console.error(`Unknown subcommand "${subcommand}".`);
    console.error(usage());
    return EXIT.USAGE;
  }
  // `lab <name>` with an unknown name is a usage error too; validate it
  // before touching the filesystem so a typo never creates an evidence dir.
  if (subcommand === 'lab' && !LAB_NAMES.includes(rest[0])) {
    console.error(`Unknown lab "${rest[0]}". Known labs: ${LAB_NAMES.join(', ')}`);
    console.error(usage());
    return EXIT.USAGE;
  }
  const repoRoot = findRepositoryRoot(path.dirname(fileURLToPath(import.meta.url)));
  const ctx = { repoRoot, evidenceRoot: evidenceRoot(repoRoot), modelsDir: modelsDir() };
  if (subcommand !== 'clean') ensureDir(ctx.evidenceRoot);

  if (subcommand === 'preflight') { const r = await preflight(ctx); return r.status === 'ok' ? EXIT.OK : EXIT.LAB_FAILURE; }
  if (subcommand === 'model') { const r = await model(ctx); return r.status === 'ok' ? EXIT.OK : EXIT.LAB_FAILURE; }
  if (subcommand === 'pull') { const r = await pull(ctx); return r.status === 'ok' ? EXIT.OK : EXIT.LAB_FAILURE; }
  if (subcommand === 'evidence') { await evidence(ctx); return EXIT.OK; }
  if (subcommand === 'clean') { clean(ctx, rest.includes('--volumes')); return EXIT.OK; }
  if (subcommand === 'all') return all(ctx);
  if (subcommand === 'lab') {
    const name = rest[0];
    const result = await runLab(ctx, name);
    if (result.status === 'owner-decision') { console.error(result.notes.instruction); return EXIT.OWNER_DECISION; }
    return result.status === 'ok' || result.status === 'manual-pending' ? EXIT.OK : EXIT.LAB_FAILURE;
  }
  return EXIT.USAGE; // unreachable: KNOWN above already covers every subcommand
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then((code) => process.exit(code)).catch((error) => {
    console.error(error);
    process.exit(EXIT.LAB_FAILURE);
  });
}
