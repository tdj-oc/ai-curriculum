const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');

/*
 * Versioned 2026 product and specification names. A lesson that names one of these states a
 * fact that can go stale, so its section must carry an ISO `reviewedAt` date that the page shows
 * as "checked on". FUTURE EDITORS: when you add a lesson that names a new versioned product,
 * model, or specification revision (for example a new model generation or a new protocol date),
 * add that name here so the test keeps protecting it. Do not add names that appear as stable
 * examples (such as Qwen2.5-Coder, Mistral-7B, "OpenAI-compatible", or DeepSeek-R1).
 */
const VERSIONED_PRODUCT_TERMS = [
  'Fable 5.2', 'Fable 5.1', 'Opus 5.5', 'Sonnet 5.5', 'Haiku 5.5', 'GPT-6', 'Gemini 4', 'Argon',
  'Kimi K3', 'DeepSeek V4', 'Gemma 4', 'Qwen3.8', '2026-07-28', 'Muse Spark',
  'Mistral Large 4', 'Managed Agents', 'Agents API', 'Mythos 5', 'Astra', 'GPT-5.6', 'Terra', 'Luna', 'Mythos', 'Gemini Interactions', 'Mistral Small 4',
  'Grok Bot', 'Grok Build', 'Antigravity', 'ChatGPT Work', 'OpenCode', 'OpenClaw', 'Hermes Agent', 'Gemini Task', 'Claude in Chrome', 'Claude Tag', 'OpenHands', 'Aider', 'Jules', 'Goose', 'Gemini CLI'
];

function loadCourse() {
  const sandbox = { window: {} };
  for (const filename of ['data/course-data.js', 'data/course-data-practical.js', 'data/course-data-advanced.js', 'data/course-data-hosting-labs.js', 'data/course-data-hardware-practicals.js', 'data/course-data-primers.js', 'data/course-data-math-notes.js', 'data/course-data-flow-examples.js', 'data/course-data-figures.js', 'data/course-data-resources.js', 'data/course-data-quiz-bank.js', 'data/course-data-plain-companion.js', 'data/course-data-lens-examples.js']) {
    const source = fs.readFileSync(path.join(root, filename), 'utf8');
    vm.runInNewContext(source, sandbox, { filename });
  }
  return sandbox.window.LOCAL_AI_COURSE;
}

function sectionText(section) {
  const parts = [section.body || ''];
  if (section.table) {
    for (const row of section.table.rows || []) parts.push(...row.map(String));
  }
  if (section.callout) parts.push(section.callout.body || '');
  return parts.join('\n');
}

test('every section that names a versioned 2026 product carries a parseable reviewedAt date', () => {
  const lowered = VERSIONED_PRODUCT_TERMS.map((term) => ({ term, needle: term.toLowerCase() }));
  const missing = [];
  let checked = 0;
  for (const module of loadCourse().modules) {
    for (const section of module.sections) {
      const text = sectionText(section).toLowerCase();
      const hits = lowered.filter(({ needle }) => text.includes(needle)).map(({ term }) => term);
      if (!hits.length) continue;
      checked += 1;
      const stamp = String(section.reviewedAt || '');
      const valid = /^\d{4}-\d{2}-\d{2}$/.test(stamp) && Number.isFinite(Date.parse(stamp));
      if (!valid) missing.push(`${module.id}/${section.id} names ${hits.join(', ')} but reviewedAt is ${JSON.stringify(section.reviewedAt)}`);
    }
  }
  assert.ok(checked >= 10, `expected at least 10 sections to name a versioned product, found ${checked}`);
  assert.deepEqual(missing, [], `sections naming versioned products need an ISO reviewedAt:\n${missing.join('\n')}`);
});

test('no [VERIFY] marker survives in any course data file', () => {
  const files = fs.readdirSync(path.join(root, "data")).filter((name) => /^course-data.*\.js$/.test(name));
  assert.ok(files.length >= 10, 'expected the course data files to be found');
  const offenders = files.filter((name) => fs.readFileSync(path.join(root, "data", name), 'utf8').includes('[VERIFY]'));
  assert.deepEqual(offenders, [], `unresolved [VERIFY] markers in: ${offenders.join(', ')}`);
});
