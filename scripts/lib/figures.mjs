// Static figures: one optional picture per lesson (course-data-figures.js) and one optional sketch per
// plain-language companion entry (course-data-plain-companion.js). A figure is plain, serialisable data;
// app.js (renderFigure) draws it as semantic HTML and CSS. This file holds the one validator every caller
// shares (tests/figures.test.js, the companion shape check, scripts/figures.mjs) and the one serializer
// both generated data files use, so a regenerated file is byte-for-byte stable.
//
// Deliberately imports nothing from the companion library, which imports this file.

export const FIGURES_FILE = 'data/course-data-figures.js';
export const FORMS = ['flow', 'cycle', 'compare', 'stack', 'scale', 'grid'];
export const FIGURE_KEYS = ['form', 'title', 'caption', 'items', 'loop', 'ends', 'columns', 'rows', 'marks'];
export const ITEM_KEYS = ['label', 'note', 'value', 'display', 'mark'];
// Item counts per form (lesson mode). The teen sketch is further capped by TEEN_LIMITS.
export const ITEM_RANGE = { flow: [3, 7], cycle: [3, 7], scale: [3, 7], compare: [2, 6], stack: [2, 7] };
export const GRID_RANGE = { columns: [2, 7], rows: [1, 7] };
export const LESSON_LIMITS = { titleChars: 60, markedItems: 2 };
export const TEEN_LIMITS = { items: 5, gridColumns: 4, gridRows: 4, labelChars: 24, noteChars: 40, captionWords: 30 };

const ENTITY = /&(?:#\d+|#x[0-9a-f]+|[a-z][a-z0-9]*);/i;
const isText = (value) => typeof value === 'string' && value.trim().length > 0;
const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);
const words = (text) => String(text || '').split(/\s+/).filter((token) => /[\p{L}\p{N}]/u.test(token)).length;

function strings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((item) => strings(item, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((item) => strings(item, out));
  return out;
}

// Plain messages, empty when the figure is valid. mode is 'lesson' (a lesson figure) or 'teen' (a
// companion sketch: the lesson rules plus TEEN_LIMITS).
export function figureProblems(figure, mode = 'lesson') {
  const problems = [];
  if (!figure || typeof figure !== 'object' || Array.isArray(figure)) return ['figure must be an object'];
  for (const key of Object.keys(figure)) if (!FIGURE_KEYS.includes(key)) problems.push(`unknown figure field "${key}"`);
  const form = figure.form;
  if (!FORMS.includes(form)) problems.push(`form must be one of ${FORMS.join(', ')} (got ${JSON.stringify(form)})`);
  if (!isText(figure.title)) problems.push('title is required (non-empty text)');
  else if (figure.title.length > LESSON_LIMITS.titleChars) problems.push(`title has ${figure.title.length} characters (at most ${LESSON_LIMITS.titleChars})`);
  if (!isText(figure.caption)) problems.push('caption is required (non-empty text: what the picture means)');
  for (const text of strings(figure)) {
    if (/[<>]/.test(text) || ENTITY.test(text)) problems.push(`contains "<", ">" or an HTML entity: "${text.slice(0, 60)}"`);
  }
  const teen = mode === 'teen';
  if (teen && isText(figure.caption) && words(figure.caption) > TEEN_LIMITS.captionWords) problems.push(`caption has ${words(figure.caption)} words (a sketch caption has at most ${TEEN_LIMITS.captionWords})`);
  const checkLabel = (text, where) => {
    if (teen && typeof text === 'string' && text.length > TEEN_LIMITS.labelChars) problems.push(`${where} has ${text.length} characters (a sketch label has at most ${TEEN_LIMITS.labelChars})`);
  };

  if (form === 'grid') {
    for (const key of ['items', 'loop', 'ends']) if (key in figure) problems.push(`"${key}" is not used by a grid`);
    const columns = figure.columns;
    const rows = figure.rows;
    if (!Array.isArray(columns) || !columns.every((cell) => typeof cell === 'string')) problems.push('columns must be a list of text cells');
    else {
      const [low, high] = GRID_RANGE.columns;
      if (columns.length < low || columns.length > high) problems.push(`grid has ${columns.length} columns (${low} to ${high})`);
      if (teen && columns.length > TEEN_LIMITS.gridColumns) problems.push(`a sketch grid has at most ${TEEN_LIMITS.gridColumns} columns (got ${columns.length})`);
      if (columns.slice(1).some((cell) => !isText(cell))) problems.push('every column header after the first needs text');
      columns.forEach((cell, index) => checkLabel(cell, `column ${index + 1}`));
    }
    if (!Array.isArray(rows) || !rows.every((row) => Array.isArray(row) && row.every((cell) => typeof cell === 'string'))) problems.push('rows must be a list of rows of text cells');
    else {
      const [low, high] = GRID_RANGE.rows;
      if (rows.length < low || rows.length > high) problems.push(`grid has ${rows.length} rows (${low} to ${high})`);
      if (teen && rows.length > TEEN_LIMITS.gridRows) problems.push(`a sketch grid has at most ${TEEN_LIMITS.gridRows} rows (got ${rows.length})`);
      rows.forEach((row, index) => {
        if (Array.isArray(columns) && row.length !== columns.length) problems.push(`row ${index + 1} has ${row.length} cells; columns has ${columns.length}`);
        if (!isText(row[0])) problems.push(`row ${index + 1} needs a header (its first cell)`);
        row.forEach((cell, cellIndex) => checkLabel(cell, `row ${index + 1} cell ${cellIndex + 1}`));
      });
    }
    if ('marks' in figure) {
      const marks = figure.marks;
      if (!Array.isArray(marks) || !marks.every((mark) => Array.isArray(mark) && mark.length === 2 && mark.every(Number.isInteger))) problems.push('marks must be a list of [rowIndex, columnIndex] pairs');
      else {
        const seen = new Set();
        marks.forEach(([row, column]) => {
          const rowCount = Array.isArray(rows) ? rows.length : 0;
          const columnCount = Array.isArray(columns) ? columns.length : 0;
          if (row < 0 || row >= rowCount || column < 1 || column >= columnCount) problems.push(`mark [${row}, ${column}] is outside the grid (row 0 to ${rowCount - 1}, column 1 to ${columnCount - 1}; column 0 is the row header)`);
          if (seen.has(row + ':' + column)) problems.push(`mark [${row}, ${column}] is listed twice`);
          seen.add(row + ':' + column);
        });
      }
    }
    return problems;
  }

  for (const key of ['columns', 'rows', 'marks']) if (key in figure) problems.push(`"${key}" is only used by a grid`);
  if ('loop' in figure && form !== 'cycle') problems.push('"loop" is only used by a cycle');
  if ('loop' in figure && !isText(figure.loop)) problems.push('loop must be non-empty text when present');
  if ('ends' in figure && form !== 'scale') problems.push('"ends" is only used by a scale');
  if ('ends' in figure && !(Array.isArray(figure.ends) && figure.ends.length === 2 && figure.ends.every(isText))) problems.push('ends must be two non-empty texts [low end, high end]');
  const items = figure.items;
  if (!Array.isArray(items)) { problems.push('items must be a list'); return problems; }
  const range = ITEM_RANGE[form];
  if (range && (items.length < range[0] || items.length > range[1])) problems.push(`a ${form} has ${range[0]} to ${range[1]} items (got ${items.length})`);
  if (teen && items.length > TEEN_LIMITS.items) problems.push(`a sketch has at most ${TEEN_LIMITS.items} items (got ${items.length})`);
  let marked = 0;
  let withValue = 0;
  items.forEach((item, index) => {
    const where = `item ${index + 1}`;
    if (!item || typeof item !== 'object' || Array.isArray(item)) { problems.push(`${where} must be an object`); return; }
    for (const key of Object.keys(item)) if (!ITEM_KEYS.includes(key)) problems.push(`${where}: unknown field "${key}"`);
    if (!isText(item.label)) problems.push(`${where} needs a label`);
    else checkLabel(item.label, `${where} label`);
    if ('note' in item && !isText(item.note)) problems.push(`${where}: note must be non-empty text when present`);
    if (teen && typeof item.note === 'string' && item.note.length > TEEN_LIMITS.noteChars) problems.push(`${where} note has ${item.note.length} characters (a sketch note has at most ${TEEN_LIMITS.noteChars})`);
    if ('display' in item && !isText(item.display)) problems.push(`${where}: display must be non-empty text when present`);
    if ('value' in item) {
      withValue += 1;
      if (!isNumber(item.value)) problems.push(`${where}: value must be a finite number`);
      else if ((form === 'compare' || form === 'stack') && item.value < 0) problems.push(`${where}: value must not be negative`);
    }
    if ('mark' in item) {
      if (item.mark !== true) problems.push(`${where}: mark must be true when present`);
      else {
        marked += 1;
        // A figure never relies on colour alone: the note is the visible text cue for a marked item.
        if (!isText(item.note)) problems.push(`${where} is marked, so it needs a note saying why`);
      }
    }
  });
  if (marked > LESSON_LIMITS.markedItems) problems.push(`${marked} items are marked (at most ${LESSON_LIMITS.markedItems})`);
  if (form === 'compare') {
    if (items.some((item) => item && !isNumber(item.value))) problems.push('every compare item needs a numeric value');
    else if (!items.some((item) => item.value > 0)) problems.push('a compare needs at least one positive value');
  }
  if (form === 'stack' && withValue && withValue !== items.length) problems.push('stack values are all-or-none');
  if (form === 'stack' && withValue === items.length && items.length && !items.some((item) => isNumber(item.value) && item.value > 0)) problems.push('a stack with values needs at least one positive value');
  return problems;
}

// ---- Serializer ------------------------------------------------------------------------------------
// Fixed key order so a loaded file re-renders byte for byte. One field per line; items and grid rows
// one per line.

const q = (value) => JSON.stringify(value);
function inlineObject(object, keys) {
  const parts = keys.filter((key) => object[key] !== undefined).map((key) => q(key) + ': ' + q(object[key]));
  return '{ ' + parts.join(', ') + ' }';
}
function inlineList(list) { return '[' + list.map(q).join(', ') + ']'; }

// Returns the lines of one figure object, opening brace on the first line (no key), closing brace last.
export function figureLines(figure, indent) {
  const pad = ' '.repeat(indent);
  const inner = pad + '  ';
  const fields = [];
  for (const key of ['form', 'title', 'caption']) if (figure[key] !== undefined) fields.push([inner + q(key) + ': ' + q(figure[key])]);
  if (figure.items !== undefined) {
    fields.push([inner + '"items": [', ...figure.items.map((item, index) => inner + '  ' + inlineObject(item, ITEM_KEYS) + (index < figure.items.length - 1 ? ',' : '')), inner + ']']);
  }
  if (figure.loop !== undefined) fields.push([inner + '"loop": ' + q(figure.loop)]);
  if (figure.ends !== undefined) fields.push([inner + '"ends": ' + inlineList(figure.ends)]);
  if (figure.columns !== undefined) fields.push([inner + '"columns": ' + inlineList(figure.columns)]);
  if (figure.rows !== undefined) {
    fields.push([inner + '"rows": [', ...figure.rows.map((row, index) => inner + '  ' + inlineList(row) + (index < figure.rows.length - 1 ? ',' : '')), inner + ']']);
  }
  if (figure.marks !== undefined) fields.push([inner + '"marks": [' + figure.marks.map(inlineList).join(', ') + ']']);
  const lines = ['{'];
  fields.forEach((field, index) => {
    if (index < fields.length - 1) field[field.length - 1] += ',';
    lines.push(...field);
  });
  lines.push(pad + '}');
  return lines;
}

// modules: [[moduleId, [[sectionId, figure], ...]], ...] in course order.
export function renderFiguresSource(modules) {
  const lines = [
    '/* Static figures for lessons: at most one picture per lesson, drawn by app.js (renderFigure) as plain',
    '   HTML and CSS. Generated by `node scripts/figures.mjs import-draft <file>`, which keeps modules and',
    '   lessons in course order; it may also be edited by hand. Every string is plain text (no HTML, no',
    '   entities); app.js escapes it. `node scripts/figures.mjs check` validates every figure (rules in',
    '   scripts/lib/figures.mjs). A figure is part of its lesson\'s fingerprint, so adding or changing one',
    '   makes that lesson\'s companion entry and anchored lens examples stale until they are re-read and stamped. */',
    '(function () {',
    "  'use strict';",
    '',
    '  var course = window.LOCAL_AI_COURSE;',
    "  if (!course || !Array.isArray(course.modules)) throw new Error('Load all curriculum data before course-data-figures.js');",
    '',
    '  var figures = {'
  ];
  modules.forEach(([moduleId, sections], moduleIndex) => {
    lines.push('    ' + q(moduleId) + ': {');
    sections.forEach(([sectionId, figure], sectionIndex) => {
      const body = figureLines(figure, 6);
      body[0] = '      ' + q(sectionId) + ': ' + body[0];
      if (sectionIndex < sections.length - 1) body[body.length - 1] += ',';
      lines.push(...body);
    });
    lines.push('    }' + (moduleIndex < modules.length - 1 ? ',' : ''));
  });
  lines.push(
    '  };',
    '',
    '  Object.keys(figures).forEach(function (moduleId) {',
    '    var module = course.modules.find(function (candidate) { return candidate.id === moduleId; });',
    "    if (!module) throw new Error('Unknown module in course-data-figures.js: ' + moduleId);",
    '    Object.keys(figures[moduleId]).forEach(function (sectionId) {',
    '      var section = module.sections.find(function (candidate) { return candidate.id === sectionId; });',
    "      if (!section) throw new Error('Unknown lesson in course-data-figures.js: ' + moduleId + '/' + sectionId);",
    '      section.figure = figures[moduleId][sectionId];',
    '    });',
    '  });',
    '}());',
    ''
  );
  return lines.join('\n');
}

// Every lesson figure of a loaded course, in course order: [[moduleId, [[sectionId, figure], ...]], ...].
export function collectFigures(course) {
  return course.modules
    .map((module) => [module.id, module.sections.filter((section) => section.figure).map((section) => [section.id, section.figure])])
    .filter(([, sections]) => sections.length);
}

// The figure as plain text lines, for exports and the stale views: title and form, items, loop or ends,
// grid rows, then the caption.
export function figureTextLines(figure) {
  const out = [`${figure.title} (${figure.form})`];
  const valueText = (item) => (item.display !== undefined ? item.display : (item.value !== undefined ? String(item.value) : ''));
  (figure.items || []).forEach((item, index) => {
    const value = valueText(item);
    out.push(`${index + 1}. ${item.label}${value ? ': ' + value : ''}${item.note ? ' — ' + item.note : ''}${item.mark ? ' (highlighted)' : ''}`);
  });
  if (figure.form === 'cycle') out.push(`Then: ${figure.loop || 'Repeat'} (back to ${(figure.items && figure.items[0] && figure.items[0].label) || 'the first step'})`);
  if (figure.ends) out.push(`Scale from ${figure.ends[0]} to ${figure.ends[1]}`);
  if (figure.columns) out.push(figure.columns.join(' | '));
  (figure.rows || []).forEach((row) => out.push(row.join(' | ')));
  out.push(`Caption: ${figure.caption}`);
  return out;
}
