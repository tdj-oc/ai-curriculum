#!/usr/bin/env node
// Maintains the plain-language companion (data/course-data-plain-companion.js) and its pairing with the
// canonical lessons. See AGENTS.md ("Plain-language companion") and docs in the companion file.
//
//   node scripts/plain-companion.mjs [check]                     missing, orphan, stale, shape, readability, askFirst; exit 1 if any
//   node scripts/plain-companion.mjs stale                       each stale entry with the current lesson text beside it
//   node scripts/plain-companion.mjs stamp <module>/<section> …  re-stamp named entries AFTER re-reading them
//   node scripts/plain-companion.mjs stamp --module <id>         re-stamp every entry of one module (same rule)
//   node scripts/plain-companion.mjs import <dir> --fingerprints <json>
//                                                                assemble the data file from per-module writer JSON
// Every subcommand accepts --root <dir> (default: this repository). There is deliberately no stamp --all.
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { findRepositoryRoot, personaFile, courseFiles } from './lib/load-course.mjs';
import {
  COMPANION_FILE, auditCompanion, auditFailed, duplicateJsonKeys, entryShapeProblems, readabilityProblems, renderCompanionSource, stampHint, stampSource
} from './lib/plain-companion.mjs';
import { figureTextLines } from './lib/figures.mjs';

function loadFiles(root, files) {
  const sandbox = { window: {} };
  for (const filename of files) vm.runInNewContext(fs.readFileSync(path.join(root, filename), 'utf8'), sandbox, { filename });
  return sandbox.window.LOCAL_AI_COURSE;
}

// The canonical course without the companion (import must work before the companion file exists).
export function loadCanonicalCourse(root) {
  return loadFiles(root, [personaFile, ...courseFiles.filter((file) => file !== COMPANION_FILE && file !== 'data/course-data-lens-examples.js')]);
}
export function loadCourseWithCompanion(root, companionSource) {
  const course = loadCanonicalCourse(root);
  const sandbox = { window: { LOCAL_AI_COURSE: course } };
  vm.runInNewContext(companionSource ?? fs.readFileSync(path.join(root, COMPANION_FILE), 'utf8'), sandbox, { filename: COMPANION_FILE });
  return course;
}

function stripHtml(value) {
  return String(value || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&[a-z]+;|&#\d+;/gi, (entity) => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"' }[entity] || ' ')).replace(/\s+/g, ' ').trim();
}

export function formatAudit(found) {
  const out = [];
  const list = (title, items, render = (item) => item) => {
    if (!items.length) return;
    out.push(`${title} (${items.length}):`);
    for (const item of items) out.push('  - ' + render(item));
  };
  list('Duplicate ids or keys (fix these first)', found.duplicates);
  list('Modules without an intro', found.missingIntro);
  list('Lessons without a companion entry (write one: see AGENTS.md, then stamp it)', found.missing);
  list('Orphan companion entries (the lesson no longer exists: remove or move the entry)', found.orphans);
  list('Stale entries (the lesson changed since the entry was stamped)', found.stale, (item) => `${item.id} "${item.title}": basedOn ${item.basedOn}, lesson now ${item.current}; ${stampHint(item.id)}`);
  list('Shape problems', found.shape, (item) => `${item.id}: ${item.problems.join('; ')}`);
  list('Readability problems (mean <= 16 words, no sentence over 28, plain text only)', found.readability, (item) => `${item.id}: ${item.problems.join('; ')}`);
  list('Module intros over the same readability limits', found.introReadability, (item) => `${item.id}: ${item.problems.join('; ')}`);
  list('Lessons with a learner-run command block but no askFirst note', found.askFirst);
  list('Picture families used in more than two section pictures of a module (vary the picture, or say "Same ... as before")', found.pictureFamilies, (item) => `${item.moduleId}: ${item.family} in ${item.sections.join(', ')}`);
  return out.join('\n');
}

export function runCheck(root) {
  const source = fs.readFileSync(path.join(root, COMPANION_FILE), 'utf8');
  const course = loadCourseWithCompanion(root, source);
  const found = auditCompanion(course, source);
  const entries = course.modules.reduce((sum, module) => sum + module.sections.length, 0);
  const all = Object.values(course.plainCompanion.modules || {}).flatMap((record) => Object.values(record.sections || {}));
  const counts = `${all.filter((entry) => entry.idea).length} with a big idea, ${all.filter((entry) => entry.sketch).length} with a sketch`;
  if (!auditFailed(found)) return { ok: true, text: `Plain-language companion OK: ${entries} lessons in ${course.modules.length} modules, every entry current (${counts}).` };
  return { ok: false, text: formatAudit(found) };
}

export function runStale(root) {
  const course = loadCourseWithCompanion(root);
  const found = auditCompanion(course);
  if (!found.stale.length) return { ok: true, text: 'No stale companion entries.' };
  const out = [];
  for (const item of found.stale) {
    const [moduleId, sectionId] = item.id.split('/');
    const module = course.modules.find((candidate) => candidate.id === moduleId);
    const section = module.sections.find((candidate) => candidate.id === sectionId);
    const entry = course.plainCompanion.modules[moduleId].sections[sectionId];
    out.push('='.repeat(78), `${item.id} — ${section.title} (basedOn ${item.basedOn}, lesson now ${item.current})`, '-'.repeat(78), 'CURRENT LESSON:');
    out.push(stripHtml(section.body));
    if (section.callout) out.push(`[callout] ${section.callout.title || ''}: ${section.callout.body || ''}`);
    if (section.table) for (const row of section.table.rows || []) out.push('[table] ' + row.map(stripHtml).join(' | '));
    if (section.reviewedAt) out.push(`[reviewedAt] ${section.reviewedAt}`);
    if (section.figure) for (const line of figureTextLines(section.figure)) out.push(`[figure] ${line}`);
    out.push('-'.repeat(78), 'COMPANION ENTRY:');
    if (entry.idea) out.push(`[idea] ${entry.idea}`);
    if (entry.sketch) for (const line of figureTextLines(entry.sketch)) out.push(`[sketch] ${line}`);
    out.push(...entry.plain, `[picture] ${entry.analogy.picture}`);
    for (const pair of entry.analogy.maps) out.push(`[maps] ${pair[0]} -> ${pair[1]}`);
    out.push(`[breaks] ${entry.analogy.breaks}`);
    for (const pair of entry.words || []) out.push(`[words] ${pair[0]}: ${pair[1]}`);
    if (entry.tryIt) out.push(`[tryIt] ${entry.tryIt}`);
    if (entry.askFirst) out.push(`[askFirst] ${entry.askFirst}`);
    out.push('', `When the entry is faithful to the current lesson: ${stampHint(item.id)}`);
  }
  return { ok: false, text: out.join('\n') };
}

export function runStamp(root, args) {
  if (args.includes('--all')) throw new Error('There is no stamp --all: re-read each changed lesson and stamp only the entries you reviewed.');
  const course = loadCourseWithCompanion(root);
  const ids = [];
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === '--module') {
      const moduleId = args[++index];
      const module = course.modules.find((candidate) => candidate.id === moduleId);
      if (!module) throw new Error(`Unknown module: ${moduleId}`);
      ids.push(...module.sections.map((section) => moduleId + '/' + section.id));
    } else if (/^[^/\s]+\/[^/\s]+$/.test(args[index])) ids.push(args[index]);
    else throw new Error(`Expected <module-id>/<section-id> or --module <id>, got: ${args[index]}`);
  }
  if (!ids.length) throw new Error('Name the entries to stamp: stamp <module-id>/<section-id> … or stamp --module <id>.');
  const targets = new Map();
  const unchanged = [];
  for (const id of ids) {
    const [moduleId, sectionId] = id.split('/');
    const module = course.modules.find((candidate) => candidate.id === moduleId);
    const section = module && module.sections.find((candidate) => candidate.id === sectionId);
    if (!section) throw new Error(`No canonical lesson ${id}.`);
    const record = course.plainCompanion.modules[moduleId];
    const entry = record && record.sections && record.sections[sectionId];
    if (!entry) throw new Error(`No companion entry for ${id}: write it first, then stamp it.`);
    const current = course.sectionFingerprint(section);
    if (entry.basedOn === current) unchanged.push(id); else targets.set(id, current);
  }
  if (!targets.size) return { ok: true, text: `Already current: ${unchanged.join(', ')}` };
  const file = path.join(root, COMPANION_FILE);
  const before = fs.readFileSync(file, 'utf8');
  const { source, notFound } = stampSource(before, targets);
  if (notFound.length) throw new Error(`Could not locate the basedOn line for: ${notFound.join(', ')}. Restore the generated layout or edit basedOn by hand.`);
  // Refuse to write unless exactly the targeted basedOn values changed.
  const after = loadCourseWithCompanion(root, source).plainCompanion;
  const previous = course.plainCompanion;
  for (const [moduleId, record] of Object.entries(previous.modules)) {
    for (const [sectionId, entry] of Object.entries(record.sections)) {
      const id = moduleId + '/' + sectionId;
      const now = after.modules[moduleId].sections[sectionId].basedOn;
      const expected = targets.has(id) ? targets.get(id) : entry.basedOn;
      if (now !== expected) throw new Error(`Stamp verification failed at ${id} (got ${now}, expected ${expected}); nothing was written.`);
    }
  }
  fs.writeFileSync(file, source);
  return { ok: true, text: `Stamped ${targets.size}: ${[...targets.keys()].join(', ')}` + (unchanged.length ? `\nAlready current: ${unchanged.join(', ')}` : '') };
}

export function runImport(root, dir, fingerprintFile) {
  const course = loadCanonicalCourse(root);
  const fingerprints = JSON.parse(fs.readFileSync(fingerprintFile, 'utf8'));
  const existingPath = path.join(root, COMPANION_FILE);
  let existing = { modules: {} };
  if (fs.existsSync(existingPath)) {
    try { existing = loadCourseWithCompanion(root).plainCompanion || existing; } catch { existing = { modules: {} }; }
  }
  const errors = [];
  const warnings = [];
  const modulesOut = [];
  const imported = [];
  const kept = [];
  const missing = [];
  const known = new Set(course.modules.map((module) => module.id));
  // Writer files are named <module-id>.json; a two-digit prefix (08-sampling.json) is also accepted.
  const fileFor = new Map();
  for (const name of fs.readdirSync(dir).filter((file) => file.endsWith('.json')).sort()) {
    if (path.resolve(dir, name) === path.resolve(fingerprintFile)) continue;
    const id = name.slice(0, -5).replace(/^\d{1,2}-/, '');
    if (!known.has(id)) { warnings.push(`${name}: not a course module; ignored`); continue; }
    const exact = name === id + '.json';
    if (fileFor.has(id)) {
      const other = path.basename(fileFor.get(id));
      if (exact) fileFor.set(id, path.join(dir, name));
      warnings.push(`${id}: both ${other} and ${name} exist; using ${exact ? name : other}`);
      continue;
    }
    fileFor.set(id, path.join(dir, name));
  }
  for (const module of course.modules) {
    const ids = module.sections.map((section) => section.id);
    ids.forEach((id, index) => { if (ids.indexOf(id) !== index) errors.push(`${module.id}/${id}: section id appears twice in the canonical course`); });
    const file = fileFor.get(module.id);
    if (!file) {
      const previous = existing.modules[module.id];
      if (previous) {
        kept.push(module.id);
        modulesOut.push([module.id, { intro: previous.intro, sections: module.sections.filter((s) => previous.sections[s.id]).map((s) => [s.id, previous.sections[s.id]]) }]);
      } else missing.push(module.id);
      continue;
    }
    let data;
    const raw = fs.readFileSync(file, 'utf8');
    try { data = JSON.parse(raw); } catch (error) { errors.push(`${path.basename(file)}: invalid JSON (${error.message})`); continue; }
    for (const key of duplicateJsonKeys(raw)) errors.push(`${path.basename(file)}: duplicate key ${key} (JSON keeps only the last one)`);
    if (data.moduleId !== module.id && data.moduleId !== path.basename(file, '.json')) errors.push(`${path.basename(file)}: moduleId is ${JSON.stringify(data.moduleId)}, expected ${module.id}`);
    if (typeof data.intro !== 'string' || !data.intro.trim()) errors.push(`${module.id}.json: intro must be non-empty text`);
    for (const key of Object.keys(data)) if (!['moduleId', 'intro', 'sections'].includes(key)) errors.push(`${module.id}.json: unknown top-level field "${key}"`);
    const sections = data.sections && typeof data.sections === 'object' ? data.sections : {};
    const prints = fingerprints[module.id] || {};
    for (const sectionId of Object.keys(sections)) {
      if (!module.sections.some((section) => section.id === sectionId)) errors.push(`${module.id}.json: section "${sectionId}" is not a lesson of this module`);
      else if (!/^[0-9a-f]{8}$/.test(prints[sectionId] || '')) errors.push(`${module.id}.json: no dump-time fingerprint for "${sectionId}" in ${path.basename(fingerprintFile)}`);
    }
    const rows = [];
    for (const section of module.sections) {
      const entry = sections[section.id];
      const id = module.id + '/' + section.id;
      if (!entry) { warnings.push(`${id}: no entry in ${module.id}.json`); continue; }
      if ('basedOn' in entry) errors.push(`${id}: writers must not set basedOn (import sets it from the fingerprint file)`);
      const stamped = { basedOn: prints[section.id], ...entry };
      const shape = entryShapeProblems(stamped);
      for (const problem of shape.structural) errors.push(`${id}: ${problem}`);
      for (const problem of [...shape.range, ...readabilityProblems(entry)]) warnings.push(`${id}: ${problem}`);
      if (!shape.structural.length) {
        const words = entry.words && entry.words.length ? entry.words : undefined;
        rows.push([section.id, { basedOn: prints[section.id], idea: entry.idea, sketch: entry.sketch, plain: entry.plain, analogy: { picture: entry.analogy.picture, maps: entry.analogy.maps, breaks: entry.analogy.breaks }, words, tryIt: entry.tryIt, askFirst: entry.askFirst }]);
      }
    }
    imported.push(module.id);
    modulesOut.push([module.id, { intro: data.intro, sections: rows }]);
  }
  if (errors.length) return { ok: false, text: `Import refused; nothing was written.\n${errors.map((e) => '  - ' + e).join('\n')}` };
  fs.writeFileSync(existingPath, renderCompanionSource(modulesOut));
  const lines = [`Imported ${imported.length} module(s): ${imported.join(', ') || 'none'}`];
  if (kept.length) lines.push(`Kept existing entries for ${kept.length} module(s) without a file: ${kept.join(', ')}`);
  if (missing.length) lines.push(`Missing (no file, no existing entries) ${missing.length}: ${missing.join(', ')}`);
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
