// Shared rules for the plain-language companion (course-data-plain-companion.js).
// scripts/plain-companion.mjs and tests/plain-companion.test.js both use these functions, so the
// repository check and the test suite cannot drift apart. The fingerprint itself lives in the
// companion data file (course.sectionFingerprint) because the browser, tests and scripts share it.

import { figureLines, figureProblems } from './figures.mjs';

export const COMPANION_FILE = 'data/course-data-plain-companion.js';
export const READABILITY = { meanWords: 16, maxWords: 28 };
// idea (one sentence, "The big idea") and sketch (a small figure, scripts/lib/figures.mjs in teen mode)
// are required on every entry, like tryIt (a range problem: import accepts a draft, check and the tests report it).
export const IDEA_MAX_WORDS = 22;
export const SECTION_KEYS = ['basedOn', 'idea', 'sketch', 'plain', 'analogy', 'words', 'tryIt', 'askFirst'];
const ANALOGY_KEYS = ['picture', 'maps', 'breaks'];

// The one sentence splitter. It is deliberately naive and matches what the writers were told:
// every ".", "?" or "!" ends a sentence (so "0.5" splits in two). Each string is split on its own.
export function splitSentences(text) {
  return String(text || '').split(/[.?!]+/).map((part) => part.trim()).filter((part) => countWords(part) > 0);
}

// A word is a whitespace-separated token that contains a letter or a digit ("—" alone is not a word).
export function countWords(sentence) {
  return String(sentence || '').split(/\s+/).filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
}

// The prose strings of one entry that the readability rule measures. Mapping pairs and word
// definitions are phrases, not sentences, so they are checked for markup but not for length.
export function proseStrings(entry) {
  if (!entry || typeof entry !== 'object') return [];
  const analogy = entry.analogy || {};
  const sketch = entry.sketch && typeof entry.sketch === 'object' ? entry.sketch : {};
  return [entry.idea, sketch.caption, ...(Array.isArray(entry.plain) ? entry.plain : []), analogy.picture, analogy.breaks, entry.tryIt, entry.askFirst]
    .filter((value) => typeof value === 'string' && value.length);
}

export function allStrings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((item) => allStrings(item, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((item) => allStrings(item, out));
  return out;
}

export function readabilityStats(strings) {
  const sentences = strings.flatMap(splitSentences);
  const counts = sentences.map(countWords);
  const total = counts.reduce((sum, value) => sum + value, 0);
  let longestIndex = -1;
  counts.forEach((value, index) => { if (longestIndex < 0 || value > counts[longestIndex]) longestIndex = index; });
  return {
    sentences: sentences.length,
    mean: sentences.length ? total / sentences.length : 0,
    longest: longestIndex < 0 ? 0 : counts[longestIndex],
    longestSentence: longestIndex < 0 ? '' : sentences[longestIndex],
    overLimit: sentences.filter((sentence) => countWords(sentence) > READABILITY.maxWords)
  };
}

const TAG = /<\/?[A-Za-z][^>]*>/;
const ENTITY = /&(?:#\d+|#x[0-9a-f]+|[a-z][a-z0-9]*);/i;
export function markupProblems(strings) {
  return strings.filter((text) => TAG.test(text) || ENTITY.test(text)).map((text) => 'contains HTML or an entity: "' + text.slice(0, 80) + '"');
}

export function readabilityProblems(entry) {
  const problems = [];
  const stats = readabilityStats(proseStrings(entry));
  if (stats.mean > READABILITY.meanWords) problems.push(`mean sentence length ${stats.mean.toFixed(1)} words (limit ${READABILITY.meanWords})`);
  for (const sentence of stats.overLimit) problems.push(`sentence of ${countWords(sentence)} words (limit ${READABILITY.maxWords}): "${sentence.slice(0, 90)}…"`);
  problems.push(...markupProblems(allStrings(entry)));
  return problems;
}

function isText(value) { return typeof value === 'string' && value.trim().length > 0; }
function isPairList(value) { return Array.isArray(value) && value.every((pair) => Array.isArray(pair) && pair.length === 2 && pair.every(isText)); }

// Structural problems are type errors (import refuses them); range problems are counts outside the
// spec (import accepts them, check and the test report them).
export function entryShapeProblems(entry, { requireBasedOn = true } = {}) {
  const structural = [];
  const range = [];
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return { structural: ['entry is not an object'], range };
  for (const key of Object.keys(entry)) if (!SECTION_KEYS.includes(key)) structural.push(`unknown field "${key}"`);
  if (requireBasedOn && !/^[0-9a-f]{8}$/.test(entry.basedOn || '')) structural.push('basedOn must be an 8-character hex fingerprint');
  if (entry.idea === undefined) range.push('idea is required (one sentence, the big idea of the lesson)');
  else {
    if (!isText(entry.idea)) structural.push('idea must be non-empty text');
    else {
      if (countWords(entry.idea) > IDEA_MAX_WORDS) range.push(`idea has ${countWords(entry.idea)} words (at most ${IDEA_MAX_WORDS})`);
      if (splitSentences(entry.idea).length > 1) range.push('idea must be one sentence');
    }
  }
  if (entry.sketch === undefined) range.push('sketch is required (a small figure of the lesson)');
  else for (const problem of figureProblems(entry.sketch, 'teen')) structural.push('sketch: ' + problem);
  if (!Array.isArray(entry.plain) || !entry.plain.every(isText)) structural.push('plain must be an array of non-empty strings');
  else if (entry.plain.length < 2 || entry.plain.length > 5) range.push(`plain has ${entry.plain.length} paragraphs (2-5)`);
  const analogy = entry.analogy;
  if (!analogy || typeof analogy !== 'object' || Array.isArray(analogy)) structural.push('analogy must be an object');
  else {
    for (const key of Object.keys(analogy)) if (!ANALOGY_KEYS.includes(key)) structural.push(`unknown analogy field "${key}"`);
    if (!isText(analogy.picture)) structural.push('analogy.picture must be non-empty text');
    if (!isText(analogy.breaks)) structural.push('analogy.breaks must be non-empty text');
    if (!isPairList(analogy.maps)) structural.push('analogy.maps must be a list of [picture, lesson] text pairs');
    else if (analogy.maps.length < 2 || analogy.maps.length > 5) range.push(`analogy.maps has ${analogy.maps.length} pairs (2-5)`);
  }
  if (entry.words !== undefined) {
    if (!isPairList(entry.words)) structural.push('words must be a list of [term, meaning] text pairs');
    else if (entry.words.length > 5) range.push(`words has ${entry.words.length} pairs (0-5)`);
  }
  // tryIt is required (a range problem, so import still accepts a draft and check/tests report it).
  if (entry.tryIt === undefined) range.push('tryIt is required (one small thing the learner can do or notice)');
  else if (!isText(entry.tryIt)) range.push('tryIt must be non-empty text');
  if (entry.askFirst !== undefined && !isText(entry.askFirst)) structural.push('askFirst must be non-empty text when present');
  return { structural, range };
}

// Spec test 5 (as amended by the course owner's coordinator, 2026-11-15). askFirst is required only
// when the learner is asked to run something: the section body holds a command block (<pre>) that
// contains a learner-run command. An interactive `lab` object is an in-browser calculator: nothing is
// installed or run on the computer, so it does not count. A lesson that merely
// mentions Docker, installing, an account or an API key (for example in a warning) does not need it.
// Having askFirst where it is not required is always allowed.
export const LEARNER_COMMAND = /\b(docker|ollama|llama-server|vllm|hf download|pip install|git clone|git init|sudo|openssl|curl|node |litellm)\b/;
export function needsAskFirst(module, section) {
  const blocks = String(section.body || '').match(/<pre\b[\s\S]*?<\/pre>/gi) || [];
  return blocks.some((block) => LEARNER_COMMAND.test(block.replace(/<[^>]+>/g, ' ')));
}

// Duplicate keys vanish silently in JSON.parse and in a JS object literal (the last one wins), so the
// writers' files and the companion source are scanned as text. Returns ["path.key", ...] duplicates.
export function duplicateJsonKeys(text) {
  const duplicates = [];
  const stack = [];
  let index = 0;
  let pendingKey = null;
  const skipString = () => {
    let out = '';
    index += 1;
    while (index < text.length && text[index] !== '"') {
      if (text[index] === '\\') { out += text[index + 1]; index += 2; } else { out += text[index]; index += 1; }
    }
    index += 1;
    return out;
  };
  while (index < text.length) {
    const character = text[index];
    if (character === '"') {
      const value = skipString();
      const top = stack[stack.length - 1];
      let next = index;
      while (/\s/.test(text[next] || '')) next += 1;
      if (top && top.type === 'object' && text[next] === ':') {
        if (top.keys.has(value)) duplicates.push([...stack.map((frame) => frame.name).filter(Boolean), value].join('.'));
        top.keys.add(value);
        pendingKey = value;
      }
      continue;
    }
    if (character === '{' || character === '[') { stack.push({ type: character === '{' ? 'object' : 'array', keys: new Set(), name: pendingKey }); pendingKey = null; }
    else if (character === '}' || character === ']') stack.pop();
    else if (character === ',') pendingKey = null;
    index += 1;
  }
  return duplicates;
}

// Picture families: analogies drawn from the same everyday setting get repetitive inside one module.
// No family may appear in more than two section pictures of a module unless the picture says it is the
// same one as before ("Same kitchen as before"). Matched on analogy.picture, whole words, any case.
export const PICTURE_FAMILIES = {
  'restaurant/kitchen/chef': /\b(restaurants?|kitchens?|chefs?|waiters?|cooks?)\b/i,
  'shop/till/customer': /\b(shops?|shopkeepers?|(the|a) till|tills|customers?|cashiers?)\b/i,
  'office/help desk/clerk': /\b(offices?|help desks?|clerks?|receptionists?|employees?|new hires?)\b/i
};
export const PICTURE_FAMILY_LIMIT = 2;
export const SAME_AS_BEFORE = /\bsame\b[^.]*\bas before\b/i;

// companion: course.plainCompanion. Returns [{ moduleId, family, sections: [sectionId, ...] }] for every
// module and family that exceeds the limit.
export function pictureFamilyProblems(companion) {
  const problems = [];
  for (const [moduleId, record] of Object.entries((companion && companion.modules) || {})) {
    for (const [family, pattern] of Object.entries(PICTURE_FAMILIES)) {
      const hits = Object.entries((record && record.sections) || {})
        .filter(([, entry]) => {
          const picture = entry && entry.analogy && entry.analogy.picture;
          return typeof picture === 'string' && pattern.test(picture) && !SAME_AS_BEFORE.test(picture);
        })
        .map(([sectionId]) => sectionId);
      if (hits.length > PICTURE_FAMILY_LIMIT) problems.push({ moduleId, family, sections: hits });
    }
  }
  return problems;
}

export function stampHint(id) {
  return `re-read the companion entry against the changed lesson, update it, then run \`node scripts/plain-companion.mjs stamp ${id}\``;
}

// Every finding about the loaded course and its companion, grouped by kind. Pure: takes the loaded
// course (whose plainCompanion and sectionFingerprint come from the companion file).
export function auditCompanion(course, companionSource) {
  const companion = (course && course.plainCompanion) || { modules: {} };
  const fingerprint = course.sectionFingerprint;
  const found = { duplicates: [], missingIntro: [], missing: [], orphans: [], stale: [], shape: [], readability: [], introReadability: [], askFirst: [], pictureFamilies: [] };
  const known = new Map(course.modules.map((module) => [module.id, module]));
  for (const module of course.modules) {
    const ids = module.sections.map((section) => section.id);
    ids.forEach((id, index) => { if (ids.indexOf(id) !== index) found.duplicates.push(module.id + '/' + id + ' (twice in the canonical course)'); });
    const record = companion.modules[module.id];
    if (!record || !isText(record.intro)) found.missingIntro.push(module.id);
    else {
      // Beyond the spec's per-entry rule: the module intro is measured with the same splitter and limits.
    const introProblems = readabilityProblems({ plain: [record.intro] });
      if (introProblems.length) found.introReadability.push({ id: module.id, problems: introProblems });
    }
    for (const section of module.sections) {
      const id = module.id + '/' + section.id;
      const entry = record && record.sections && record.sections[section.id];
      if (!entry) { found.missing.push(id); continue; }
      const current = fingerprint(section);
      if (entry.basedOn !== current) found.stale.push({ id, basedOn: entry.basedOn, current, title: section.title });
      const shape = entryShapeProblems(entry);
      if (shape.structural.length || shape.range.length) found.shape.push({ id, problems: [...shape.structural, ...shape.range] });
      const readable = readabilityProblems(entry);
      if (readable.length) found.readability.push({ id, problems: readable });
      if (needsAskFirst(module, section) && !isText(entry.askFirst)) found.askFirst.push(id);
    }
  }
  if (typeof companionSource === 'string') {
    const start = companionSource.indexOf(DATA_START);
    const end = companionSource.indexOf('\n' + DATA_END, start);
    if (start >= 0 && end > start) {
      const literal = companionSource.slice(start + DATA_START.length - 1, end + DATA_END.length);
      for (const key of duplicateJsonKeys(literal)) found.duplicates.push(key + ' (duplicate key in ' + COMPANION_FILE + '; the later one silently wins)');
    }
  }
  for (const [moduleId, record] of Object.entries(companion.modules || {})) {
    const module = known.get(moduleId);
    if (!module) { found.orphans.push(moduleId + ' (whole module)'); continue; }
    for (const sectionId of Object.keys((record && record.sections) || {})) {
      if (!module.sections.some((section) => section.id === sectionId)) found.orphans.push(moduleId + '/' + sectionId);
    }
  }
  found.pictureFamilies = pictureFamilyProblems(companion);
  return found;
}

export function auditFailed(found) {
  return Object.values(found).some((list) => list.length);
}

// ---- Generated source ------------------------------------------------------------------------

const q = (value) => JSON.stringify(value);
function pairLines(pairs, indent) {
  return pairs.map((pair, index) => indent + '[' + q(pair[0]) + ', ' + q(pair[1]) + ']' + (index < pairs.length - 1 ? ',' : ''));
}
function sectionLines(sectionId, entry, last) {
  const pad = ' '.repeat(12);
  const fields = [];
  fields.push([pad + '"basedOn": ' + q(entry.basedOn)]);
  if (entry.idea !== undefined) fields.push([pad + '"idea": ' + q(entry.idea)]);
  if (entry.sketch !== undefined) {
    const sketch = figureLines(entry.sketch, 12);
    sketch[0] = pad + '"sketch": ' + sketch[0];
    fields.push(sketch);
  }
  fields.push([pad + '"plain": [', ...entry.plain.map((text, index) => pad + '  ' + q(text) + (index < entry.plain.length - 1 ? ',' : '')), pad + ']']);
  fields.push([pad + '"analogy": {', pad + '  "picture": ' + q(entry.analogy.picture) + ',', pad + '  "maps": [', ...pairLines(entry.analogy.maps, pad + '    '), pad + '  ],', pad + '  "breaks": ' + q(entry.analogy.breaks), pad + '}']);
  if (entry.words && entry.words.length) fields.push([pad + '"words": [', ...pairLines(entry.words, pad + '  '), pad + ']']);
  if (entry.tryIt) fields.push([pad + '"tryIt": ' + q(entry.tryIt)]);
  if (entry.askFirst) fields.push([pad + '"askFirst": ' + q(entry.askFirst)]);
  const lines = [' '.repeat(10) + q(sectionId) + ': {'];
  fields.forEach((field, index) => {
    if (index < fields.length - 1) field[field.length - 1] += ',';
    lines.push(...field);
  });
  lines.push(' '.repeat(10) + '}' + (last ? '' : ','));
  return lines;
}

export const DATA_START = '  course.plainCompanion = {';
export const DATA_END = '  };';

// modules: [[moduleId, { intro, sections: [[sectionId, entry], ...] }], ...] in course order.
export function renderCompanionSource(modules) {
  const lines = [
    '/* Plain-language companion for learners aged 13 to 15: one entry per canonical lesson.',
    '   Generated by `node scripts/plain-companion.mjs import`, then maintained by hand.',
    '   Pairing rule (AGENTS.md): when you change, add or remove a lesson, re-read its entry here against',
    '   the new lesson text, update it, then run `node scripts/plain-companion.mjs stamp <module-id>/<section-id>`.',
    '   Never bulk re-stamp. tests/plain-companion.test.js fails while an entry is missing, orphaned or stale.',
    '   Every string is plain text (no HTML, no entities); app.js escapes it. */',
    '(function () {',
    "  'use strict';",
    '  var course = window.LOCAL_AI_COURSE;',
    '  if (!course) return;',
    '',
    '  // FNV-1a 32-bit over the canonical lesson fields the companion paraphrases, including reviewedAt, so',
    '  // re-dating a lesson\'s facts also asks for a look at its companion entry. 8 lowercase hex characters.',
    '  // A lesson figure (course-data-figures.js) joins only when present, so lessons without one keep their print.',
    '  course.sectionFingerprint = function (section) {',
    '    var parts = [section.title, section.body, section.table || null, section.callout || null, section.equations || null, section.lab || null, section.diagram || null, section.reviewedAt || null];',
    '    if (section.figure) parts.push(section.figure);',
    '    var text = JSON.stringify(parts);',
    '    var hash = 0x811c9dc5;',
    '    for (var i = 0; i < text.length; i++) { hash ^= text.charCodeAt(i); hash = Math.imul(hash, 0x01000193) >>> 0; }',
    "    return ('0000000' + hash.toString(16)).slice(-8);",
    '  };',
    '',
    '  // One searchable string per lesson, shared by the browser search box (app.js) and the repository',
    '  // search script, so both index the companion the same way. The primer also carries the module intro.',
    '  course.plainCompanionText = function (moduleId, sectionId) {',
    '    var record = course.plainCompanion && course.plainCompanion.modules[moduleId];',
    "    var entry = record && record.sections && record.sections[sectionId];",
    "    if (!entry) return '';",
    '    var analogy = entry.analogy || {};',
    '    var sketch = entry.sketch || {};',
    "    var parts = [sectionId === 'primer' ? record.intro : '', entry.idea, sketch.title, sketch.caption].concat(entry.plain || [], analogy.picture, analogy.breaks, entry.tryIt, entry.askFirst);",
    '    (sketch.items || []).forEach(function (item) { parts.push(item.label, item.note); });',
    '    (sketch.columns ? [sketch.columns] : []).concat(sketch.rows || []).forEach(function (row) { parts = parts.concat(row); });',
    '    (analogy.maps || []).concat(entry.words || []).forEach(function (pair) { parts = parts.concat(pair); });',
    "    return parts.filter(Boolean).join(' ');",
    '  };',
    '',
    DATA_START,
    '    "version": 1,',
    '    "audience": "Ages 13 to 15",',
    '    "modules": {'
  ];
  modules.forEach(([moduleId, record], moduleIndex) => {
    lines.push('      ' + q(moduleId) + ': {', '        "intro": ' + q(record.intro) + ',', '        "sections": {');
    record.sections.forEach(([sectionId, entry], sectionIndex) => lines.push(...sectionLines(sectionId, entry, sectionIndex === record.sections.length - 1)));
    lines.push('        }', '      }' + (moduleIndex < modules.length - 1 ? ',' : ''));
  });
  lines.push('    }', DATA_END, '}());', '');
  return lines.join('\n');
}

// Rewrites the basedOn value of each named entry in the companion source text, leaving every other
// character unchanged. targets: Map of "moduleId/sectionId" -> new fingerprint. Locates entries by
// the module key line, then the section key line inside it, then that entry's basedOn line.
export function stampSource(source, targets) {
  const lines = source.split('\n');
  const remaining = new Map(targets);
  let moduleId = null;
  let moduleIndent = -1;
  let sectionId = null;
  let sectionIndent = -1;
  const keyLine = /^(\s*)["']?([A-Za-z0-9_-]+)["']?\s*:\s*\{\s*$/;
  const basedOnLine = /^(\s*["']?basedOn["']?\s*:\s*)(["'])([0-9a-fA-F]*)\2(.*)$/;
  let inModules = false;
  let modulesIndent = -1;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const key = line.match(keyLine);
    if (!inModules) {
      if (key && key[2] === 'modules') { inModules = true; modulesIndent = key[1].length; }
      continue;
    }
    if (key) {
      const indent = key[1].length;
      if (moduleIndent < 0 || indent <= moduleIndent) {
        if (indent > modulesIndent) { moduleId = key[2]; moduleIndent = indent; sectionId = null; sectionIndent = -1; }
      } else if (key[2] !== 'sections' && key[2] !== 'analogy' && key[2] !== 'sketch' && (sectionIndent < 0 || indent <= sectionIndent)) {
        sectionId = key[2]; sectionIndent = indent;
      }
      continue;
    }
    const based = line.match(basedOnLine);
    if (based && moduleId && sectionId) {
      const id = moduleId + '/' + sectionId;
      if (remaining.has(id)) {
        lines[index] = based[1] + based[2] + remaining.get(id) + based[2] + based[4];
        remaining.delete(id);
      }
    }
  }
  return { source: lines.join('\n'), notFound: [...remaining.keys()] };
}
