#!/usr/bin/env node
// Dependency-free syntax gate: node --check on every course/tooling script, bash -n on shell scripts.
// Run directly (node scripts/check-syntax.mjs) or via `pnpm check`.
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { findRepositoryRoot, personaFile, courseFiles } from './lib/load-course.mjs';

const EXTRA_ROOT_FILES = ['app.js', 'lms-adapters.js', 'sw.js'];
const JS_EXTENSIONS = ['.mjs', '.js'];

function walk(dir, extensions) {
  const found = [];
  if (!fs.existsSync(dir)) return found;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...walk(full, extensions));
    else if (extensions.includes(path.extname(entry.name))) found.push(full);
  }
  return found;
}

export function collectJsFiles(root) {
  const files = new Set();
  for (const name of [personaFile, ...courseFiles, ...EXTRA_ROOT_FILES]) files.add(path.join(root, name));
  for (const dir of ['scripts', 'exercises']) for (const file of walk(path.join(root, dir), JS_EXTENSIONS)) files.add(file);
  const skillsDir = path.join(root, '.claude', 'skills');
  if (fs.existsSync(skillsDir)) {
    for (const entry of fs.readdirSync(skillsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      for (const file of walk(path.join(skillsDir, entry.name, 'scripts'), JS_EXTENSIONS)) files.add(file);
    }
  }
  return [...files].filter((file) => fs.existsSync(file)).sort();
}

export function collectShellFiles(root) {
  return walk(path.join(root, 'exercises'), ['.sh']).sort();
}

export function hasBash() {
  const result = spawnSync('bash', ['--version'], { stdio: 'ignore' });
  return !result.error;
}

export function checkSyntax(root) {
  const results = [];
  for (const file of collectJsFiles(root)) {
    const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    results.push({ file: path.relative(root, file), ok: result.status === 0, output: String(result.stderr || '').trim() });
  }
  if (hasBash()) {
    for (const file of collectShellFiles(root)) {
      const result = spawnSync('bash', ['-n', file], { encoding: 'utf8' });
      results.push({ file: path.relative(root, file), ok: result.status === 0, output: String(result.stderr || '').trim() });
    }
  }
  return results;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = findRepositoryRoot(path.dirname(fileURLToPath(import.meta.url)));
  const results = checkSyntax(root);
  let failed = 0;
  for (const result of results) {
    console.log((result.ok ? 'OK   ' : 'FAIL ') + result.file);
    if (!result.ok) {
      failed += 1;
      if (result.output) console.error(result.output);
    }
  }
  console.log(`${results.length} file(s) checked, ${failed} failure(s).`);
  process.exit(failed ? 1 : 0);
}
