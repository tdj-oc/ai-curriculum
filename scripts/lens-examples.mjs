#!/usr/bin/env node
// Maintains the per-lens worked examples (data/course-data-lens-examples.js) and their pairing with the
// canonical lessons. See AGENTS.md ("Per-lens worked examples") and the header of the data file.
//
//   node scripts/lens-examples.mjs [check]                       missing, orphan, stale, shape; exit 1 if any
//   node scripts/lens-examples.mjs stale                         each stale example with the current lesson text beside it
//   node scripts/lens-examples.mjs stamp <lens>/<module> …       re-stamp named examples AFTER re-reading them
//   node scripts/lens-examples.mjs import <dir> --fingerprints <json>
//                                                                assemble the data file from per-lens writer JSON
// Every subcommand accepts --root <dir> (default: this repository). There is deliberately no stamp --all
// and no stamp-by-lens: each example is re-read against its lesson, then stamped by name.
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { findRepositoryRoot, personaFile, courseFiles } from './lib/load-course.mjs';
import { duplicateJsonKeys } from './lib/plain-companion.mjs';
import { figureTextLines } from './lib/figures.mjs';
import {
  COVERED_LENSES, DATA_END, DATA_START, LENS_EXAMPLES_FILE, WRITER_FIELDS, auditFailed, auditLensExamples, exampleShapeProblems,
  renderLensExamplesSource, stampHint, stampSource
} from './lib/lens-examples.mjs';

function loadFiles(root, files) {
  const sandbox = { window: {} };
  for (const filename of files) vm.runInNewContext(fs.readFileSync(path.join(root, filename), 'utf8'), sandbox, { filename });
  return sandbox.window;
}

// The course without the lens examples (import must work before the data file has content).
export function loadCanonicalCourse(root) {
  return loadFiles(root, [personaFile, ...courseFiles.filter((file) => file !== LENS_EXAMPLES_FILE)]).LOCAL_AI_COURSE;
}
export function loadCourseWithLensExamples(root, source) {
  const window = loadFiles(root, [personaFile, ...courseFiles.filter((file) => file !== LENS_EXAMPLES_FILE)]);
  vm.runInNewContext(source ?? fs.readFileSync(path.join(root, LENS_EXAMPLES_FILE), 'utf8'), { window }, { filename: LENS_EXAMPLES_FILE });
  return { course: window.LOCAL_AI_COURSE, profiles: window.AI_CURRICULUM_PERSONAS.profiles };
}

function stripHtml(value) {
  return String(value || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&[a-z]+;|&#\d+;/gi, (entity) => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"' }[entity] || ' ')).replace(/\s+/g, ' ').trim();
}

function duplicateKeysIn(source) {
  const start = source.indexOf(DATA_START);
  const end = source.indexOf('\n' + DATA_END, start);
  if (start < 0 || end <= start) return [];
  return duplicateJsonKeys(source.slice(start + DATA_START.length - 1, end + DATA_END.length));
}

function groupByLens(ids) {
  const groups = new Map();
  for (const id of ids) {
    const [lensId, ...rest] = id.split('/');
    if (!groups.has(lensId)) groups.set(lensId, []);
    groups.get(lensId).push(rest.join('/'));
  }
  return [...groups].map(([lensId, modules]) => `${lensId}: ${modules.join(', ')}`);
}

export function formatAudit(found, duplicates = []) {
  const out = [];
  const list = (title, items, render = (item) => item) => {
    if (!items.length) return;
    out.push(`${title} (${items.length}):`);
    for (const item of items) out.push('  - ' + render(item));
  };
  list('Duplicate keys in ' + LENS_EXAMPLES_FILE + ' (fix these first; the later one silently wins)', duplicates);
  list('Lens ids that are not covered lenses', found.unknownLenses);
  list('Orphan examples (remove or move them)', found.orphanModules);
  list('Missing examples, grouped by lens (write one per module on the lens path, then import)', found.missing, (item) => item);
  list('Examples whose sectionId is not a lesson of the module', found.badSection);
  list('Stale examples (the lesson changed since the example was stamped)', found.stale, (item) => `${item.id} (lesson ${item.sectionId} "${item.title}"): basedOn ${item.basedOn}, lesson now ${item.current}; ${stampHint(item.id)}`);
  list('Shape problems', found.shape, (item) => `${item.id}: ${item.problems.join('; ')}`);
  return out.join('\n');
}

export function runCheck(root) {
  const source = fs.readFileSync(path.join(root, LENS_EXAMPLES_FILE), 'utf8');
  const { course, profiles } = loadCourseWithLensExamples(root, source);
  const found = auditLensExamples(course, profiles);
  const duplicates = duplicateKeysIn(source);
  if (!auditFailed(found) && !duplicates.length) {
    const count = Object.values(course.lensExamples || {}).reduce((sum, block) => sum + Object.keys(block).length, 0);
    return { ok: true, text: `Lens examples OK: ${count} examples across ${COVERED_LENSES.length} lenses, every example current.` };
  }
  const grouped = { ...found, missing: groupByLens(found.missing) };
  return { ok: false, text: formatAudit(grouped, duplicates) };
}

export function runStale(root) {
  const { course, profiles } = loadCourseWithLensExamples(root);
  const found = auditLensExamples(course, profiles);
  if (!found.stale.length) return { ok: true, text: 'No stale lens examples.' };
  const out = [];
  for (const item of found.stale) {
    const [lensId, moduleId] = item.id.split('/');
    const module = course.modules.find((candidate) => candidate.id === moduleId);
    const section = module.sections.find((candidate) => candidate.id === item.sectionId);
    const example = course.lensExamples[lensId][moduleId];
    out.push('='.repeat(78), `${item.id} — lesson ${item.sectionId} "${section.title}" (basedOn ${item.basedOn}, lesson now ${item.current})`, '-'.repeat(78), 'CURRENT LESSON:');
    out.push(stripHtml(section.body));
    if (section.callout) out.push(`[callout] ${section.callout.title || ''}: ${section.callout.body || ''}`);
    if (section.table) for (const row of section.table.rows || []) out.push('[table] ' + row.map(stripHtml).join(' | '));
    if (section.reviewedAt) out.push(`[reviewedAt] ${section.reviewedAt}`);
    // The lesson figure is part of the fingerprint, so a figure-only edit must be visible here too.
    if (section.figure) for (const line of figureTextLines(section.figure)) out.push(`[figure] ${line}`);
    out.push('-'.repeat(78), 'LENS EXAMPLE:', `[title] ${example.title}`, `[input] ${example.input}`, `[action] ${example.action}`, `[output] ${example.output}`, `[meaning] ${example.meaning}`);
    out.push('', `When the example is faithful to the current lesson: ${stampHint(item.id)}`);
  }
  return { ok: false, text: out.join('\n') };
}

export function runStamp(root, args) {
  if (args.includes('--all')) throw new Error('There is no stamp --all: re-read each changed lesson and stamp only the examples you reviewed.');
  const ids = [];
  for (const arg of args) {
    if (!/^[^/\s-][^/\s]*\/[^/\s]+$/.test(arg)) throw new Error(`Expected <lens-id>/<module-id>, got: ${arg}. There is no stamp-by-lens and no stamp --all.`);
    ids.push(arg);
  }
  if (!ids.length) throw new Error('Name the examples to stamp: stamp <lens-id>/<module-id> …');
  const { course } = loadCourseWithLensExamples(root);
  const targets = new Map();
  const unchanged = [];
  for (const id of ids) {
    const [lensId, moduleId] = id.split('/');
    const module = course.modules.find((candidate) => candidate.id === moduleId);
    const example = course.lensExamples && course.lensExamples[lensId] && course.lensExamples[lensId][moduleId];
    if (!module) throw new Error(`No course module ${moduleId} in ${id}.`);
    if (!example) throw new Error(`No lens example for ${id}: write it first, then stamp it.`);
    const section = module.sections.find((candidate) => candidate.id === example.sectionId);
    if (!section) throw new Error(`The example ${id} is anchored to "${example.sectionId}", which is not a lesson of ${moduleId}; fix sectionId first.`);
    const current = course.sectionFingerprint(section);
    if (example.basedOn === current) unchanged.push(id); else targets.set(id, current);
  }
  if (!targets.size) return { ok: true, text: `Already current: ${unchanged.join(', ')}` };
  const file = path.join(root, LENS_EXAMPLES_FILE);
  const before = fs.readFileSync(file, 'utf8');
  const { source, notFound } = stampSource(before, targets);
  if (notFound.length) throw new Error(`Could not locate the basedOn line for: ${notFound.join(', ')}. Restore the generated layout or edit basedOn by hand.`);
  // Refuse to write unless exactly the targeted basedOn values changed.
  const after = loadCourseWithLensExamples(root, source).course.lensExamples;
  for (const [lensId, block] of Object.entries(course.lensExamples)) {
    for (const [moduleId, example] of Object.entries(block)) {
      const id = lensId + '/' + moduleId;
      const now = after[lensId][moduleId].basedOn;
      const expected = targets.has(id) ? targets.get(id) : example.basedOn;
      if (now !== expected) throw new Error(`Stamp verification failed at ${id} (got ${now}, expected ${expected}); nothing was written.`);
    }
  }
  fs.writeFileSync(file, source);
  return { ok: true, text: `Stamped ${targets.size}: ${[...targets.keys()].join(', ')}` + (unchanged.length ? `\nAlready current: ${unchanged.join(', ')}` : '') };
}

export function runImport(root, dir, fingerprintFile) {
  const { course, profiles } = loadCourseWithLensExamples(root, renderLensExamplesSource([]));
  const fingerprints = JSON.parse(fs.readFileSync(fingerprintFile, 'utf8'));
  const existingPath = path.join(root, LENS_EXAMPLES_FILE);
  let existing = {};
  if (fs.existsSync(existingPath)) {
    try { existing = loadCourseWithLensExamples(root).course.lensExamples || {}; } catch { existing = {}; }
  }
  const errors = [];
  const warnings = [];
  const imported = [];
  const kept = [];
  const moduleOrder = course.modules.map((module) => module.id);
  const profileIds = new Set(profiles.map((profile) => profile.id));
  const fileFor = new Map();
  for (const name of fs.readdirSync(dir).filter((file) => file.endsWith('.json')).sort()) {
    if (path.resolve(dir, name) === path.resolve(fingerprintFile)) continue;
    const id = name.slice(0, -5);
    if (!COVERED_LENSES.includes(id)) errors.push(`${name}: "${id}" is not a covered lens (${profileIds.has(id) ? 'excluded on purpose, see scripts/lib/lens-examples.mjs' : 'unknown lens id'})`);
    else fileFor.set(id, path.join(dir, name));
  }
  const lensesOut = [];
  for (const profile of profiles) {
    if (!COVERED_LENSES.includes(profile.id)) continue;
    const file = fileFor.get(profile.id);
    let block = {};
    if (!file) {
      block = existing[profile.id] || {};
      if (Object.keys(block).length) kept.push(profile.id);
    } else {
      const name = path.basename(file);
      let data;
      const raw = fs.readFileSync(file, 'utf8');
      try { data = JSON.parse(raw); } catch (error) { errors.push(`${name}: invalid JSON (${error.message})`); continue; }
      for (const key of duplicateJsonKeys(raw)) errors.push(`${name}: duplicate key ${key} (JSON keeps only the last one)`);
      if (!data || typeof data !== 'object' || Array.isArray(data)) { errors.push(`${name}: top level must be an object`); continue; }
      if (data.lensId !== profile.id) errors.push(`${name}: lensId is ${JSON.stringify(data.lensId)}, expected ${profile.id}`);
      for (const key of Object.keys(data)) if (!['lensId', 'modules'].includes(key)) errors.push(`${name}: unknown top-level field "${key}"`);
      const modules = data.modules && typeof data.modules === 'object' && !Array.isArray(data.modules) ? data.modules : null;
      if (!modules) { errors.push(`${name}: modules must be an object keyed by module id`); continue; }
      for (const [moduleId, entry] of Object.entries(modules)) {
        const id = `${profile.id}/${moduleId}`;
        const module = course.modules.find((candidate) => candidate.id === moduleId);
        if (!module) { errors.push(`${name}: unknown module "${moduleId}"`); continue; }
        if (!(profile.recommendedModules || []).includes(moduleId)) warnings.push(`${id}: not in this lens's recommendedModules; check will report it as an orphan`);
        if (entry && typeof entry === 'object' && 'basedOn' in entry) errors.push(`${id}: writers must not set basedOn (import sets it from the fingerprint file)`);
        if (entry && typeof entry === 'object') for (const key of Object.keys(entry)) if (!WRITER_FIELDS.includes(key) && key !== 'basedOn') errors.push(`${id}: unknown field "${key}"`);
        const section = entry && typeof entry.sectionId === 'string' && module.sections.find((candidate) => candidate.id === entry.sectionId);
        if (!section) { errors.push(`${id}: sectionId ${JSON.stringify(entry && entry.sectionId)} is not a lesson of ${moduleId}`); continue; }
        const print = (fingerprints[moduleId] || {})[section.id];
        if (!/^[0-9a-f]{8}$/.test(print || '')) { errors.push(`${id}: no fingerprint for ${moduleId}/${section.id} in ${path.basename(fingerprintFile)}`); continue; }
        const stamped = { sectionId: entry.sectionId, basedOn: print, title: entry.title, input: entry.input, action: entry.action, output: entry.output, meaning: entry.meaning };
        const shape = exampleShapeProblems(stamped);
        for (const problem of shape.structural) errors.push(`${id}: ${problem}`);
        for (const problem of shape.range) warnings.push(`${id}: ${problem}`);
        if (!shape.structural.length) block[moduleId] = stamped;
      }
      imported.push(profile.id);
    }
    lensesOut.push([profile.id, moduleOrder.filter((moduleId) => block[moduleId]).map((moduleId) => [moduleId, block[moduleId]])]);
  }
  if (errors.length) return { ok: false, text: `Import refused; nothing was written.\n${errors.map((e) => '  - ' + e).join('\n')}` };
  fs.writeFileSync(existingPath, renderLensExamplesSource(lensesOut.filter(([, modules]) => modules.length)));
  const lines = [`Imported ${imported.length} lens(es): ${imported.join(', ') || 'none'}`];
  if (kept.length) lines.push(`Kept existing examples for ${kept.length} lens(es) without a file: ${kept.join(', ')}`);
  if (warnings.length) lines.push(`Warnings (${warnings.length}):`, ...warnings.map((w) => '  - ' + w));
  return { ok: true, text: lines.join('\n') };
}

function main(argv) {
  const args = [...argv];
  let root = null;
  const rootIndex = args.indexOf('--root');
  if (rootIndex >= 0) { root = path.resolve(args[rootIndex + 1]); args.splice(rootIndex, 2); }
  root = root || findRepositoryRoot(path.dirname(fileURLToPath(import.meta.url)));
  const command = args.shift() || 'check';
  if (command === 'check') return runCheck(root);
  if (command === 'stale') return runStale(root);
  if (command === 'stamp') return runStamp(root, args);
  if (command === 'import') {
    const dir = args.shift();
    const fpIndex = args.indexOf('--fingerprints');
    if (!dir || fpIndex < 0 || !args[fpIndex + 1]) throw new Error('Usage: import <dir> --fingerprints <json>');
    return runImport(root, path.resolve(dir), path.resolve(args[fpIndex + 1]));
  }
  throw new Error(`Unknown command: ${command}. Use check, stale, stamp or import.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = main(process.argv.slice(2));
    (result.ok ? console.log : console.error)(result.text);
    process.exit(result.ok ? 0 : 1);
  } catch (error) {
    console.error(error.message);
    process.exit(2);
  }
}
