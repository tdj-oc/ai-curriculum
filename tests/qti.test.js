// Tests for scripts/export-qti.mjs (QTI 3.0 export). CommonJS, like the other tests; the target
// script is ESM, so its pure exports are reached with a dynamic import() of a file:// URL.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const root = path.resolve(__dirname, '..');
const node = process.execPath;
const scriptPath = path.join(root, 'scripts', 'export-qti.mjs');

function run(args) {
  return spawnSync(node, [scriptPath, ...args], { encoding: 'utf8' });
}

function mkTmp(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function loadModule() {
  return import(pathToFileURL(scriptPath).href);
}

function listFiles(dir, base = dir) {
  const found = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...listFiles(full, base));
    else found.push(path.relative(base, full).split(path.sep).join('/'));
  }
  return found;
}

// --- Dependency-free well-formedness check ----------------------------------
// This proves the XML is balanced, well-escaped markup that any XML parser could tokenize; it is
// NOT schema validation. It does not know the QTI 3.0 information model and cannot verify element
// order, cardinality, or attribute types — only that the tags nest correctly and no raw `<` or
// unescaped `&` appears in text or attribute content.
function assertWellFormed(xml, label) {
  const body = xml.replace(/^<\?xml[^>]*\?>\s*/, '');
  const tagPattern = /<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[\w:.-]+="[^"<]*")*)\s*(\/?)>/g;
  const stack = [];
  let lastIndex = 0;
  let match;
  while ((match = tagPattern.exec(body))) {
    assertTextOk(body.slice(lastIndex, match.index), label);
    lastIndex = tagPattern.lastIndex;
    const [, closing, name, , selfClose] = match;
    if (closing) {
      const top = stack.pop();
      assert.equal(top, name, `${label}: mismatched closing tag </${name}>, expected </${top}>`);
    } else if (!selfClose) {
      stack.push(name);
    }
  }
  assertTextOk(body.slice(lastIndex), label);
  assert.equal(stack.length, 0, `${label}: unclosed tag(s): ${stack.join(', ')}`);
  // The whole document must have been consumed as tags/text with nothing left unmatched, i.e.
  // every '<' in the source began a tag the pattern recognised.
  assert.doesNotMatch(body, /<(?![A-Za-z_/?])/, `${label}: a '<' was not part of a recognizable tag`);
}

function assertTextOk(text, label) {
  assert.doesNotMatch(text, /</, `${label}: unescaped '<' in text content`);
  const bad = text.match(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/);
  assert.equal(bad, null, `${label}: unescaped '&' in text content near ${bad && bad.index}`);
}

function correctValuesFor(xml, responseId) {
  const declPattern = new RegExp(`<qti-response-declaration identifier="${responseId}"[^>]*>([\\s\\S]*?)</qti-response-declaration>`);
  const declMatch = xml.match(declPattern);
  assert.ok(declMatch, `missing response declaration for ${responseId}`);
  return [...declMatch[1].matchAll(/<qti-value>([^<]*)<\/qti-value>/g)].map((entry) => entry[1]);
}

function indexOf(identifier) {
  return Number(identifier.slice(identifier.lastIndexOf('-') + 1));
}

// --- Synthetic questions, one per type, used for well-formedness + round-trip ----

const fakeModule = { id: 'demo-module', title: 'Demo module' };

const synthetic = {
  'multiple-choice': {
    id: 'demo-mc', type: 'multiple-choice', level: 'core', bloom: 'remember',
    question: 'Pick the right one.',
    options: ['Alpha', 'Beta', 'Gamma', 'Delta'],
    answer: 2,
    optionNotes: ['Not this: a', 'Not this: b', 'Correct: c', 'Not this: d'],
    explanation: 'Gamma is correct because of reasons.',
    source: { moduleId: 'demo-module', sectionId: 'primer', objective: 0 }
  },
  'multi-select': {
    id: 'demo-ms', type: 'multi-select', level: 'stretch', bloom: 'analyze',
    question: 'Pick every correct one.',
    options: ['One', 'Two', 'Three', 'Four', 'Five'],
    answer: [0, 2, 4],
    optionNotes: ['Correct: a', 'Not this: b', 'Correct: c', 'Not this: d', 'Correct: e'],
    explanation: 'One, three, and five hold.',
    source: { moduleId: 'demo-module', sectionId: 'primer', objective: 1 }
  },
  numeric: {
    id: 'demo-num', type: 'numeric', level: 'core', bloom: 'apply',
    question: 'Compute the value.',
    answer: { value: 12.5, tolerance: 0.15, unit: 'GB' },
    explanation: 'Multiply and divide as shown.',
    source: { moduleId: 'demo-module', sectionId: 'worked', objective: 1 }
  },
  ordering: {
    id: 'demo-order', type: 'ordering', level: 'core', bloom: 'understand',
    question: 'Put these in order.',
    options: ['Third step', 'Fourth step', 'First step', 'Second step'],
    answer: [2, 3, 0, 1],
    explanation: 'This is the correct sequence.',
    source: { moduleId: 'demo-module', sectionId: 'block', objective: 0 }
  },
  matching: {
    id: 'demo-match', type: 'matching', level: 'core', bloom: 'remember',
    question: 'Match the pairs.',
    options: { left: ['Left A', 'Left B', 'Left C'], right: ['Right 1', 'Right 2', 'Right 3', 'Right 4'] },
    answer: [2, 0, 3],
    explanation: 'Each left item maps as shown.',
    source: { moduleId: 'demo-module', sectionId: 'primer', objective: 0 }
  },
  scenario: {
    id: 'demo-scenario', type: 'scenario', level: 'expert', bloom: 'evaluate',
    question: 'What should the team do, and why?',
    scenario: 'A team faces a constraint that forces a choice.',
    scenarioCode: 'echo "example command"',
    options: ['Do X', 'Do Y', 'Do Z'],
    answer: 1,
    optionNotes: ['Not this: a', 'Correct: b', 'Not this: c'],
    reasons: ['Reason one', 'Reason two', 'Reason three'],
    reasonAnswer: 2,
    reasonNotes: ['Not this: r1', 'Not this: r2', 'Correct: r3'],
    explanation: 'Y is correct for reason three.',
    source: { moduleId: 'demo-module', sectionId: 'tradeoffs', objective: 2 }
  }
};

// A question designed to exercise xml escaping: & < > " ' and an accented character.
const escapingQuestion = {
  id: 'demo-escaping', type: 'multiple-choice', level: 'core', bloom: 'remember',
  question: 'Which option uses "quotes", <angle brackets>, an ampersand & an accent (café)?',
  options: ['A "quoted" & <bracketed> café option', 'Plain option two', 'Plain option three', 'Plain option four'],
  answer: 0,
  optionNotes: ['Correct: has "quotes", <brackets>, & café accents', 'Not this: b', 'Not this: c', 'Not this: d'],
  explanation: 'The correct option contains "quotes", <brackets>, an ampersand & café.',
  source: { moduleId: 'demo-module', sectionId: 'primer', objective: 0 }
};

test('every question type produces well-formed XML', async () => {
  const mod = await loadModule();
  for (const [type, question] of Object.entries(synthetic)) {
    const item = mod.itemFor(fakeModule, question);
    assertWellFormed(item.xml, type);
    assert.equal(item.type, type);
  }
});

test('XML escaping is correct for & < > " and an accented character', async () => {
  const mod = await loadModule();
  const item = mod.itemFor(fakeModule, escapingQuestion);
  assertWellFormed(item.xml, 'escaping');
  // The raw characters must not appear un-escaped inside the stem text.
  assert.ok(item.xml.includes('café'), 'accented character should pass through unescaped');
  assert.ok(item.xml.includes('&quot;quotes&quot;'), 'quotes must be escaped as entities');
  assert.ok(item.xml.includes('&lt;angle brackets&gt;'), 'angle brackets must be escaped as entities');
  assert.ok(item.xml.includes('an ampersand &amp;'), 'ampersand must be escaped as an entity');
});

test('the correct response survives the round trip for every type', async () => {
  const mod = await loadModule();

  const mc = mod.itemFor(fakeModule, synthetic['multiple-choice']);
  assert.equal(indexOf(correctValuesFor(mc.xml, 'RESPONSE')[0]), synthetic['multiple-choice'].answer);

  const ms = mod.itemFor(fakeModule, synthetic['multi-select']);
  const msIndexes = correctValuesFor(ms.xml, 'RESPONSE').map(indexOf).sort((a, b) => a - b);
  assert.deepEqual(msIndexes, synthetic['multi-select'].answer);

  const numeric = mod.itemFor(fakeModule, synthetic.numeric);
  const numericValue = Number(correctValuesFor(numeric.xml, 'RESPONSE')[0]);
  assert.equal(numericValue, synthetic.numeric.answer.value);
  assert.match(numeric.xml, /tolerance="0\.15"/);

  const ordering = mod.itemFor(fakeModule, synthetic.ordering);
  const orderedIndexes = correctValuesFor(ordering.xml, 'RESPONSE').map(indexOf);
  assert.deepEqual(orderedIndexes, synthetic.ordering.answer);

  const matching = mod.itemFor(fakeModule, synthetic.matching);
  const pairs = correctValuesFor(matching.xml, 'RESPONSE').map((value) => value.split(' '));
  const byLeft = {};
  for (const [left, right] of pairs) byLeft[indexOf(left)] = indexOf(right);
  const reconstructed = synthetic.matching.options.left.map((_, index) => byLeft[index]);
  assert.deepEqual(reconstructed, synthetic.matching.answer);

  const scenario = mod.itemFor(fakeModule, synthetic.scenario);
  assert.equal(indexOf(correctValuesFor(scenario.xml, 'RESPONSE_ACTION')[0]), synthetic.scenario.answer);
  assert.equal(indexOf(correctValuesFor(scenario.xml, 'RESPONSE_REASON')[0]), synthetic.scenario.reasonAnswer);
});

test('the whole canonical bank exports without throwing and produces a well-formed sample of every type', async () => {
  const mod = await loadModule();
  const { findRepositoryRoot, loadCourse } = await import(pathToFileURL(path.join(root, 'scripts', 'lib', 'load-course.mjs')).href);
  const { questionType } = await import(pathToFileURL(path.join(root, 'scripts', 'lib', 'quiz-invariants.mjs')).href);
  const course = loadCourse(findRepositoryRoot(root));

  const seenTypes = new Set();
  let total = 0;
  for (const module of course.modules) {
    for (const question of module.quiz || []) {
      const item = mod.itemFor(module, question);
      total += 1;
      if (!seenTypes.has(questionType(question))) {
        assertWellFormed(item.xml, `${module.id}/${question.id}`);
        seenTypes.add(questionType(question));
      }
    }
  }
  assert.equal(total, 578, 'the canonical bank is documented as 578 questions; update this if the bank grows');
  assert.deepEqual([...seenTypes].sort(), ['matching', 'multi-select', 'multiple-choice', 'numeric', 'ordering', 'scenario']);
});

// --- CLI ----------------------------------------------------------------------

test('--help exits 0 and --bogus exits 2', () => {
  const help = run(['--help']);
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /Usage: node scripts\/export-qti\.mjs/);

  const bogus = run(['--bogus']);
  assert.equal(bogus.status, 2);

  const missingOut = run([]);
  assert.equal(missingOut.status, 2);
  assert.match(missingOut.stderr, /--out/);
});

test('CLI writes an item per question, a test file, and a manifest that lists exactly the written files', () => {
  const tmp = mkTmp('qti-export-');
  try {
    const result = run(['--out', tmp, '--module', 'mental-model']);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Wrote \d+ QTI 3\.0 items/);

    const writtenFiles = listFiles(tmp).sort();
    const manifest = fs.readFileSync(path.join(tmp, 'imsmanifest.xml'), 'utf8');
    assertWellFormed(manifest, 'manifest');

    const hrefs = [...manifest.matchAll(/<file href="([^"]+)"\/>/g)].map((entry) => entry[1]).sort();
    assert.deepEqual(hrefs, writtenFiles.filter((file) => file !== 'imsmanifest.xml'));

    const testXml = fs.readFileSync(path.join(tmp, 'assessment-test.xml'), 'utf8');
    assertWellFormed(testXml, 'assessment-test');
    assert.match(testXml, /qti-assessment-section identifier="section-mental-model"/);

    const itemFiles = writtenFiles.filter((file) => file.startsWith('items/'));
    assert.ok(itemFiles.length > 0);
    for (const file of itemFiles) assertWellFormed(fs.readFileSync(path.join(tmp, file), 'utf8'), file);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('--module narrows the export to a single module', () => {
  const all = mkTmp('qti-export-all-');
  const narrowed = mkTmp('qti-export-one-');
  try {
    const allResult = run(['--out', all]);
    assert.equal(allResult.status, 0, allResult.stderr);
    const oneResult = run(['--out', narrowed, '--module', 'mental-model']);
    assert.equal(oneResult.status, 0, oneResult.stderr);

    const allFiles = listFiles(all).filter((file) => file.startsWith('items/'));
    const oneFiles = listFiles(narrowed).filter((file) => file.startsWith('items/'));
    assert.ok(oneFiles.length < allFiles.length, 'a single module must produce fewer item files than the whole bank');
    assert.ok(oneFiles.every((file) => file.startsWith('items/mental-model/')));
  } finally {
    fs.rmSync(all, { recursive: true, force: true });
    fs.rmSync(narrowed, { recursive: true, force: true });
  }
});

test('an unknown module is a usage error (exit 2)', () => {
  const tmp = mkTmp('qti-export-bad-');
  try {
    const result = run(['--out', tmp, '--module', 'not-a-real-module']);
    assert.equal(result.status, 2);
    assert.match(result.stderr, /Unknown module/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// The child elements of qti-assessment-item are an ordered xs:sequence, so an item can be perfectly
// well-formed XML and still be rejected by a conforming importer for putting one in the wrong place.
// This order is transcribed from AssessmentItemDType in the official schema, imsqti_asiv3p0_v1p0.xsd
// (fetched from https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/ on 2026-09-13). It exists
// because an earlier version of the exporter nested qti-modal-feedback inside qti-item-body, which
// the well-formedness checks above could not detect.
const ASSESSMENT_ITEM_CHILD_ORDER = [
  'qti-context-declaration',
  'qti-response-declaration',
  'qti-outcome-declaration',
  'qti-template-declaration',
  'qti-template-processing',
  'qti-assessment-stimulus-ref',
  'qti-companion-materials-info',
  'qti-stylesheet',
  'qti-item-body',
  'qti-catalog-info',
  'qti-response-processing',
  'qti-modal-feedback'
];

// Top-level children only: walks the item, tracking depth, and records a tag name each time depth
// returns to 1. Ignores self-closing tags' nesting and the XML declaration.
function topLevelChildren(xml) {
  const body = xml.replace(/<\?xml[^>]*\?>/, '');
  const children = [];
  let depth = 0;
  for (const match of body.matchAll(/<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>/g)) {
    const [, closing, name, attrs, selfClose] = match;
    if (name === 'qti-assessment-item') { depth += closing ? -1 : 1; continue; }
    if (closing) { depth -= 1; continue; }
    if (depth === 1) children.push(name);
    if (!selfClose && !/\/$/.test(attrs)) depth += 1;
  }
  return children;
}

test('every emitted item orders its child elements as the QTI 3.0 schema sequence requires', () => {
  const out = mkTmp('qti-order-');
  try {
    const result = run(['--out', out]);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    const itemFiles = [];
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith('.xml')) itemFiles.push(full);
      }
    };
    walk(path.join(out, 'items'));
    assert.ok(itemFiles.length > 400, `expected the whole bank, got ${itemFiles.length} items`);
    for (const file of itemFiles) {
      const xml = fs.readFileSync(file, 'utf8');
      const children = topLevelChildren(xml);
      const ranks = children.map((name) => ASSESSMENT_ITEM_CHILD_ORDER.indexOf(name));
      children.forEach((name, index) => {
        assert.ok(ranks[index] >= 0, `${file}: <${name}> is not a permitted child of qti-assessment-item`);
      });
      const sorted = [...ranks].sort((a, b) => a - b);
      assert.deepEqual(ranks, sorted, `${file}: child elements out of schema order -> ${children.join(', ')}`);
      // The order check above cannot see a nested element, because a qti-modal-feedback inside the
      // body never appears as a top-level child at all. Inspect the body's own content directly.
      const bodyMatch = /<qti-item-body>([\s\S]*?)<\/qti-item-body>/.exec(xml);
      assert.ok(bodyMatch, `${file}: expected a qti-item-body`);
      assert.ok(
        !bodyMatch[1].includes('<qti-modal-feedback'),
        `${file}: qti-modal-feedback must follow qti-response-processing, not sit inside qti-item-body`
      );
    }
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
});
