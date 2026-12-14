// Shared rules for the per-lens worked examples (course-data-lens-examples.js).
// scripts/lens-examples.mjs and tests/lens-examples.test.js both use these functions, so the
// repository check and the test suite cannot drift apart. The fingerprint is the companion's
// (course.sectionFingerprint in course-data-plain-companion.js): one rule decides when a lesson changed.
import { allStrings, markupProblems } from './plain-companion.mjs';

export const LENS_EXAMPLES_FILE = 'data/course-data-lens-examples.js';

// The lenses that get one worked example per recommended module. Two lenses are excluded on purpose:
//   - `teenager` is served by the plain-language companion (course-data-plain-companion.js), which opens
//     above every lesson for that lens, so a second example per module would compete with it.
//   - `accessible-mobile-learner` is an access lens (narrow screens, keyboard, assistive technology),
//     not an audience with its own subject matter, so it has nothing module-specific to demonstrate.
export const COVERED_LENSES = [
  'first-time-learner', 'university-student', 'software-engineer', 'agent-builder', 'local-ai-operator',
  'systems-learner', 'product-manager', 'security-reviewer', 'instructor-editor'
];

export const WRITER_FIELDS = ['sectionId', 'title', 'input', 'action', 'output', 'meaning'];
export const EXAMPLE_FIELDS = ['sectionId', 'basedOn', 'title', 'input', 'action', 'output', 'meaning'];
export const TEXT_FIELDS = ['title', 'input', 'action', 'output', 'meaning'];
export const LIMITS = { min: 18, title: 90, body: 340 };

function isText(value) { return typeof value === 'string' && value.trim().length > 0; }

// Structural problems are type errors (import refuses them); range problems are lengths and markup
// (import accepts a draft with a warning, check and the tests report them).
export function exampleShapeProblems(example, { requireBasedOn = true } = {}) {
  const structural = [];
  const range = [];
  if (!example || typeof example !== 'object' || Array.isArray(example)) return { structural: ['example is not an object'], range };
  for (const key of Object.keys(example)) if (!EXAMPLE_FIELDS.includes(key)) structural.push(`unknown field "${key}"`);
  if (!isText(example.sectionId)) structural.push('sectionId must be non-empty text');
  if (requireBasedOn && !/^[0-9a-f]{8}$/.test(example.basedOn || '')) structural.push('basedOn must be an 8-character hex fingerprint');
  for (const key of TEXT_FIELDS) {
    if (!isText(example[key])) { structural.push(`${key} must be non-empty text`); continue; }
    const length = example[key].trim().length;
    const max = key === 'title' ? LIMITS.title : LIMITS.body;
    if (length < LIMITS.min) range.push(`${key} has ${length} characters (at least ${LIMITS.min})`);
    if (length > max) range.push(`${key} has ${length} characters (at most ${max})`);
  }
  range.push(...markupProblems(allStrings(TEXT_FIELDS.map((key) => example[key]).filter((value) => typeof value === 'string'))));
  return { structural, range };
}

export function stampHint(id) {
  return `re-read the example against the changed lesson, update it, then run \`node scripts/lens-examples.mjs stamp ${id}\``;
}

// course.lensExamples and course.sectionFingerprint come from the loaded data files; profiles come from
// data/persona-data.js. Pure. Lens/module/section ids are reported as "lens/module".
export function auditLensExamples(course, profiles, lensIds = COVERED_LENSES) {
  const data = (course && course.lensExamples) || {};
  const found = { unknownLenses: [], orphanModules: [], missing: [], badSection: [], stale: [], shape: [] };
  const byId = new Map(profiles.map((profile) => [profile.id, profile]));
  const modules = new Map(course.modules.map((module) => [module.id, module]));
  for (const lensId of Object.keys(data)) {
    if (!lensIds.includes(lensId) || !byId.has(lensId)) found.unknownLenses.push(lensId);
  }
  for (const lensId of lensIds) {
    const profile = byId.get(lensId);
    if (!profile) { found.unknownLenses.push(lensId + ' (covered but not in data/persona-data.js)'); continue; }
    const path = profile.recommendedModules || [];
    const block = data[lensId] || {};
    for (const moduleId of Object.keys(block)) {
      if (!modules.has(moduleId)) found.orphanModules.push(`${lensId}/${moduleId} (not a course module)`);
      else if (!path.includes(moduleId)) found.orphanModules.push(`${lensId}/${moduleId} (not in this lens's recommendedModules)`);
    }
    for (const moduleId of path) {
      const module = modules.get(moduleId);
      if (!module) continue;
      const id = `${lensId}/${moduleId}`;
      const example = block[moduleId];
      if (!example) { found.missing.push(id); continue; }
      const shape = exampleShapeProblems(example);
      if (shape.structural.length || shape.range.length) found.shape.push({ id, problems: [...shape.structural, ...shape.range] });
      const section = module.sections.find((candidate) => candidate.id === example.sectionId);
      if (!section) { found.badSection.push(`${id}: sectionId "${example.sectionId}" is not a lesson of ${moduleId}`); continue; }
      const current = course.sectionFingerprint(section);
      if (example.basedOn !== current) found.stale.push({ id, sectionId: section.id, basedOn: example.basedOn, current, title: section.title });
    }
  }
  return found;
}

export function auditFailed(found) {
  return Object.values(found).some((list) => list.length);
}

// ---- Generated source ------------------------------------------------------------------------

export const DATA_START = '  course.lensExamples = {';
export const DATA_END = '  };';
const q = (value) => JSON.stringify(value);

// lenses: [[lensId, [[moduleId, example], ...]], ...] already in persona-data order, modules in course order.
export function renderLensExamplesSource(lenses) {
  const lines = [
    '/* Per-lens worked examples: one example per module on each covered learning lens\'s recommended path.',
    '   Generated by `node scripts/lens-examples.mjs import`, then maintained by hand.',
    '   Pairing rule (AGENTS.md): when you change, add or remove a lesson, re-read its ages 13 to 15 companion',
    '   entry AND any lens example anchored to that lesson (`node scripts/lens-examples.mjs stale`), update them,',
    '   then stamp exactly those: `node scripts/lens-examples.mjs stamp <lens-id>/<module-id>`. Never bulk re-stamp.',
    '   tests/lens-examples.test.js fails while an example is missing, orphaned or stale.',
    '   Every string is plain text (no HTML, no entities); app.js escapes it. */',
    '(function () {',
    "  'use strict';",
    '  var course = window.LOCAL_AI_COURSE;',
    '  if (!course) return;',
    '',
    '  // One searchable string for the lens example anchored to this lesson, shared by the browser search box',
    '  // (app.js) and the repository search script. Empty when the lens has no example on that lesson.',
    '  // Fingerprints use course.sectionFingerprint from course-data-plain-companion.js, which loads first.',
    '  course.lensExampleText = function (lensId, moduleId, sectionId) {',
    '    var byLens = course.lensExamples && course.lensExamples[lensId];',
    '    var example = byLens && byLens[moduleId];',
    "    if (!example || example.sectionId !== sectionId) return '';",
    "    return [example.title, example.input, example.action, example.output, example.meaning].join(' ');",
    '  };',
    '',
    DATA_START
  ];
  const pad = ' '.repeat(8);
  lenses.forEach(([lensId, modules], lensIndex) => {
    lines.push('    ' + q(lensId) + ': {');
    modules.forEach(([moduleId, example], moduleIndex) => {
      lines.push('      ' + q(moduleId) + ': {');
      EXAMPLE_FIELDS.forEach((field, fieldIndex) => lines.push(pad + q(field) + ': ' + q(example[field]) + (fieldIndex < EXAMPLE_FIELDS.length - 1 ? ',' : '')));
      lines.push('      }' + (moduleIndex < modules.length - 1 ? ',' : ''));
    });
    lines.push('    }' + (lensIndex < lenses.length - 1 ? ',' : ''));
  });
  lines.push(DATA_END, '}());', '');
  return lines.join('\n');
}

// Rewrites the basedOn value of each named example (targets: Map "lens/module" -> fingerprint), leaving
// every other character unchanged. Relies on the generated layout: lens key at 4 spaces, module key at 6,
// field lines at 8.
export function stampSource(source, targets) {
  const lines = source.split('\n');
  const remaining = new Map(targets);
  let lensId = null;
  let moduleId = null;
  let inData = false;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (!inData) { if (line === DATA_START) inData = true; continue; }
    if (line === DATA_END) break;
    let match = line.match(/^ {4}"([^"]+)": \{$/);
    if (match) { lensId = match[1]; moduleId = null; continue; }
    match = line.match(/^ {6}"([^"]+)": \{$/);
    if (match) { moduleId = match[1]; continue; }
    match = line.match(/^( {8}"basedOn": ")([0-9a-f]*)(".*)$/);
    if (match && lensId && moduleId) {
      const id = lensId + '/' + moduleId;
      if (remaining.has(id)) { lines[index] = match[1] + remaining.get(id) + match[3]; remaining.delete(id); }
    }
  }
  return { source: lines.join('\n'), notFound: [...remaining.keys()] };
}
