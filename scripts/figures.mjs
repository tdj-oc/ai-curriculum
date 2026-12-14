#!/usr/bin/env node
// Static figures (data/course-data-figures.js) and the companion's big idea and sketch. See AGENTS.md and
// scripts/lib/figures.mjs (the shared validator and serializer).
//
//   node scripts/figures.mjs check                          every lesson figure and companion sketch; exit 1 on any problem
//   node scripts/figures.mjs check-draft <file.json>        validate one per-module draft; read-only; exit 1 on any problem
//   node scripts/figures.mjs import-draft <file.json> [--figures-only|--companion-only]
//                                                            check, then write the draft's figures and companion entries
//
// A draft is { "moduleId": "...", "figures": { "<section-id>": figure | null }, "companion": { "<section-id>":
// { idea, sketch, plain, analogy, words, tryIt, askFirst } } }; either part may be absent. A section the draft
// does not name is left as it is; a null figure removes that lesson's figure. import-draft keeps each companion
// entry's existing basedOn: it never stamps (stamping stays `node scripts/plain-companion.mjs stamp <id>`).
// Every subcommand accepts --root <dir> (default: this repository).
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { findRepositoryRoot, personaFile, courseFiles } from './lib/load-course.mjs';
import { FIGURES_FILE, collectFigures, figureProblems, renderFiguresSource } from './lib/figures.mjs';
import {
  COMPANION_FILE, allStrings, countWords, duplicateJsonKeys, entryShapeProblems, markupProblems, needsAskFirst,
  pictureFamilyProblems, proseStrings, readabilityStats, renderCompanionSource, splitSentences
} from './lib/plain-companion.mjs';

// Stricter limits for drafts only (the teen view rewrite); the loaded course is held to the general rules.
export const DRAFT_LIMITS = { plainWords: 140, meanWords: 14, maxWords: 24, wordPairs: 4 };
const DRAFT_KEYS = ['moduleId', 'figures', 'companion'];

// Loads the course in browser order; overrides maps a file name to replacement source text.
export function loadCourseWith(root, overrides = {}) {
  const sandbox = { window: {} };
  for (const filename of [personaFile, ...courseFiles]) {
    const source = filename in overrides ? overrides[filename] : fs.readFileSync(path.join(root, filename), 'utf8');
    vm.runInNewContext(source, sandbox, { filename });
  }
  return sandbox.window.LOCAL_AI_COURSE;
}

export function runCheck(root) {
  const course = loadCourseWith(root);
  const problems = [];
  let figures = 0;
  let sketches = 0;
  for (const module of course.modules) {
    const record = course.plainCompanion && course.plainCompanion.modules[module.id];
    for (const section of module.sections) {
      const id = module.id + '/' + section.id;
      if (section.figure) { figures += 1; for (const problem of figureProblems(section.figure, 'lesson')) problems.push(`${id} figure: ${problem}`); }
      const entry = record && record.sections && record.sections[section.id];
      if (entry && entry.sketch) { sketches += 1; for (const problem of figureProblems(entry.sketch, 'teen')) problems.push(`${id} sketch: ${problem}`); }
    }
  }
  if (problems.length) return { ok: false, text: problems.join('\n') };
  return { ok: true, text: `Figures OK: ${figures} lesson figure(s), ${sketches} companion sketch(es).` };
}

function isObject(value) { return value && typeof value === 'object' && !Array.isArray(value); }

// Every problem with one draft, as plain lines "<where>: <problem>". parts limits the check to the
// figures or the companion part (import-draft --figures-only / --companion-only).
export function draftProblems(course, draft, raw, parts = { figures: true, companion: true }) {
  const problems = [];
  if (typeof raw === 'string') for (const key of duplicateJsonKeys(raw)) problems.push(`duplicate key ${key} (JSON keeps only the last one)`);
  if (!isObject(draft)) return [...problems, 'a draft must be a JSON object'];
  for (const key of Object.keys(draft)) if (!DRAFT_KEYS.includes(key)) problems.push(`unknown top-level field "${key}"`);
  const module = course.modules.find((candidate) => candidate.id === draft.moduleId);
  if (!module) return [...problems, `moduleId ${JSON.stringify(draft.moduleId)} is not a course module`];
  const lesson = (sectionId) => module.sections.find((section) => section.id === sectionId);
  if (parts.figures && draft.figures !== undefined) {
    if (!isObject(draft.figures)) problems.push('figures must be an object of <section-id>: figure or null');
    else for (const [sectionId, figure] of Object.entries(draft.figures)) {
      const where = `${module.id}/${sectionId} figure`;
      if (!lesson(sectionId)) { problems.push(`${where}: "${sectionId}" is not a lesson of ${module.id}`); continue; }
      if (figure === null) continue;
      for (const problem of figureProblems(figure, 'lesson')) problems.push(`${where}: ${problem}`);
    }
  }
  if (parts.companion && draft.companion !== undefined) {
    const record = course.plainCompanion && course.plainCompanion.modules[module.id];
    if (!isObject(draft.companion)) problems.push('companion must be an object of <section-id>: entry');
    else {
      for (const [sectionId, entry] of Object.entries(draft.companion)) {
        const where = `${module.id}/${sectionId} companion`;
        const section = lesson(sectionId);
        if (!section) { problems.push(`${where}: "${sectionId}" is not a lesson of ${module.id}`); continue; }
        if (!isObject(entry)) { problems.push(`${where}: the entry must be an object`); continue; }
        if ('basedOn' in entry) problems.push(`${where}: drafts must not set basedOn (import keeps the current one; stamping is separate)`);
        // Each problem is reported once: the draft's own "idea/sketch is required in a draft" lines replace
        // the shape rule's, and the stricter draft sentence limits below replace the general readability
        // limits (only the general markup check is kept).
        const shape = entryShapeProblems({ ...entry, basedOn: '00000000' });
        const draftOwned = /^(idea|sketch) is required \(/;
        for (const problem of [...shape.structural, ...shape.range.filter((problem) => !draftOwned.test(problem))]) problems.push(`${where}: ${problem}`);
        for (const problem of markupProblems(allStrings(entry))) problems.push(`${where}: ${problem}`);
        if (entry.idea === undefined) problems.push(`${where}: idea is required in a draft (one sentence, "The big idea")`);
        if (entry.sketch === undefined) problems.push(`${where}: sketch is required in a draft (a small figure)`);
        if (Array.isArray(entry.plain)) {
          const total = entry.plain.reduce((sum, paragraph) => sum + countWords(paragraph), 0);
          if (total > DRAFT_LIMITS.plainWords) problems.push(`${where}: plain has ${total} words (a draft has at most ${DRAFT_LIMITS.plainWords})`);
        }
        const stats = readabilityStats(proseStrings(entry));
        if (stats.mean > DRAFT_LIMITS.meanWords) problems.push(`${where}: mean sentence length ${stats.mean.toFixed(1)} words (a draft has at most ${DRAFT_LIMITS.meanWords})`);
        for (const sentence of proseStrings(entry).flatMap(splitSentences).filter((part) => countWords(part) > DRAFT_LIMITS.maxWords)) {
          problems.push(`${where}: sentence of ${countWords(sentence)} words (a draft has at most ${DRAFT_LIMITS.maxWords}): "${sentence.slice(0, 80)}…"`);
        }
        if (Array.isArray(entry.words) && entry.words.length > DRAFT_LIMITS.wordPairs) problems.push(`${where}: words has ${entry.words.length} pairs (a draft has at most ${DRAFT_LIMITS.wordPairs})`);
        const current = record && record.sections && record.sections[sectionId];
        if (current && typeof current.askFirst === 'string' && current.askFirst.trim() && !(typeof entry.askFirst === 'string' && entry.askFirst.trim())) {
          problems.push(`${where}: the current entry has an askFirst note; the draft must keep one`);
        } else if (needsAskFirst(module, section) && !(typeof entry.askFirst === 'string' && entry.askFirst.trim())) {
          problems.push(`${where}: the lesson has a learner-run command block, so askFirst is required`);
        }
      }
      // The module's pictures after the draft is applied: no everyday-setting family more than twice.
      const merged = { modules: { [module.id]: { sections: { ...((record && record.sections) || {}), ...draft.companion } } } };
      for (const item of pictureFamilyProblems(merged)) problems.push(`${module.id} companion: picture family ${item.family} in ${item.sections.join(', ')} (vary the picture, or say "Same ... as before")`);
    }
  }
  return problems;
}

function readDraft(file) {
  const raw = fs.readFileSync(file, 'utf8');
  let draft;
  try { draft = JSON.parse(raw); } catch (error) { return { raw, draft: null, error: `invalid JSON (${error.message})` }; }
  return { raw, draft, error: null };
}

export function runCheckDraft(root, file) {
  const { raw, draft, error } = readDraft(file);
  if (error) return { ok: false, text: `${path.basename(file)}: ${error}` };
  const course = loadCourseWith(root);
  const problems = draftProblems(course, draft, raw);
  if (problems.length) return { ok: false, text: problems.join('\n') };
  const figures = draft.figures ? Object.keys(draft.figures).length : 0;
  const entries = draft.companion ? Object.keys(draft.companion).length : 0;
  return { ok: true, text: `Draft OK: ${draft.moduleId}: ${figures} figure(s), ${entries} companion entr${entries === 1 ? 'y' : 'ies'}.` };
}

// Writes through a temporary file in the same directory and a rename, so a reader never sees half a file.
function writeAtomic(file, text) {
  const temp = path.join(path.dirname(file), '.' + path.basename(file) + '.' + process.pid + '.tmp');
  fs.writeFileSync(temp, text);
  fs.renameSync(temp, file);
}

export function runImportDraft(root, file, mode = 'both') {
  const parts = { figures: mode !== 'companion-only', companion: mode !== 'figures-only' };
  const { raw, draft, error } = readDraft(file);
  if (error) return { ok: false, text: `Import refused; nothing was written.\n  - ${path.basename(file)}: ${error}` };
  const course = loadCourseWith(root);
  const problems = draftProblems(course, draft, raw, parts);
  if (problems.length) return { ok: false, text: `Import refused; nothing was written.\n${problems.map((problem) => '  - ' + problem).join('\n')}` };
  const module = course.modules.find((candidate) => candidate.id === draft.moduleId);
  const overrides = {};
  const lines = [];
  if (parts.figures && draft.figures) {
    const existing = new Map(collectFigures(course).map(([moduleId, sections]) => [moduleId, new Map(sections)]));
    const mine = existing.get(module.id) || new Map();
    let set = 0;
    let removed = 0;
    for (const [sectionId, figure] of Object.entries(draft.figures)) {
      if (figure === null) { if (mine.delete(sectionId)) removed += 1; } else { mine.set(sectionId, figure); set += 1; }
    }
    existing.set(module.id, mine);
    const ordered = course.modules
      .map((candidate) => [candidate.id, candidate.sections.filter((section) => existing.get(candidate.id) && existing.get(candidate.id).has(section.id)).map((section) => [section.id, existing.get(candidate.id).get(section.id)])])
      .filter(([, sections]) => sections.length);
    overrides[FIGURES_FILE] = renderFiguresSource(ordered);
    lines.push(`Figures for ${module.id}: ${set} set, ${removed} removed.`);
  }
  if (parts.companion && draft.companion) {
    const companion = course.plainCompanion || { modules: {} };
    const warnings = [];
    const modulesOut = course.modules.filter((candidate) => companion.modules[candidate.id] || candidate.id === module.id).map((candidate) => {
      const record = companion.modules[candidate.id] || { intro: '', sections: {} };
      const sections = candidate.sections.map((section) => {
        let entry = record.sections && record.sections[section.id];
        if (candidate.id === module.id && draft.companion[section.id]) {
          const basedOn = entry && entry.basedOn ? entry.basedOn : '00000000';
          if (!entry) warnings.push(`${candidate.id}/${section.id} had no entry: basedOn set to 00000000, so it shows as stale until it is stamped`);
          entry = { basedOn, ...draft.companion[section.id] };
        }
        return entry ? [section.id, entry] : null;
      }).filter(Boolean);
      return [candidate.id, { intro: record.intro, sections }];
    });
    overrides[COMPANION_FILE] = renderCompanionSource(modulesOut);
    lines.push(`Companion entries for ${module.id}: ${Object.keys(draft.companion).length} replaced (basedOn kept; nothing stamped).`, ...warnings.map((warning) => '  - ' + warning));
  }
  if (!Object.keys(overrides).length) return { ok: true, text: `Nothing to import from ${path.basename(file)}.` };
  // Refuse to write anything that would not load.
  try { loadCourseWith(root, overrides); } catch (loadError) { return { ok: false, text: `Import refused; the new files would not load (${loadError.message}). Nothing was written.` }; }
  for (const [filename, text] of Object.entries(overrides)) {
    const target = path.join(root, filename);
    if (fs.existsSync(target) && fs.readFileSync(target, 'utf8') === text) { lines.push(`${filename}: unchanged.`); continue; }
    writeAtomic(target, text);
    lines.push(`${filename}: written.`);
  }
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
  if (command === 'check-draft' || command === 'import-draft') {
    const file = args.find((arg) => !arg.startsWith('--'));
    if (!file) throw new Error(`Usage: ${command} <file.json>${command === 'import-draft' ? ' [--figures-only|--companion-only]' : ''}`);
    if (command === 'check-draft') return runCheckDraft(root, path.resolve(file));
    const figuresOnly = args.includes('--figures-only');
    const companionOnly = args.includes('--companion-only');
    if (figuresOnly && companionOnly) throw new Error('Use at most one of --figures-only and --companion-only.');
    const unknown = args.filter((arg) => arg.startsWith('--') && arg !== '--figures-only' && arg !== '--companion-only');
    if (unknown.length) throw new Error(`Unknown option: ${unknown.join(' ')}`);
    return runImportDraft(root, path.resolve(file), figuresOnly ? 'figures-only' : companionOnly ? 'companion-only' : 'both');
  }
  throw new Error(`Unknown command: ${command}. Use check, check-draft or import-draft.`);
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
