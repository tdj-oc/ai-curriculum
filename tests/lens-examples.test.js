// The per-lens worked examples (data/course-data-lens-examples.js), scripts/lens-examples.mjs, and the
// app.js renderer and search that use them. Real-data tests check coverage and currency; script tests
// run on a temporary fixture repository so no fixture content ever lands in the data file.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const root = path.resolve(__dirname, '..');
const COURSE_FILES = [
  'data/course-data.js', 'data/course-data-practical.js', 'data/course-data-advanced.js', 'data/course-data-hosting-labs.js',
  'data/course-data-hardware-practicals.js', 'data/course-data-primers.js', 'data/course-data-math-notes.js',
  'data/course-data-flow-examples.js', 'data/course-data-figures.js', 'data/course-data-resources.js', 'data/course-data-quiz-bank.js', 'data/course-data-plain-companion.js',
  'data/course-data-lens-examples.js'
];
const lib = () => import(pathToFileURL(path.join(root, 'scripts', 'lib', 'lens-examples.mjs')).href);
const companionLib = () => import(pathToFileURL(path.join(root, 'scripts', 'lib', 'plain-companion.mjs')).href);
const show = (list, limit = 40) => list.slice(0, limit).join('\n  ') + (list.length > limit ? `\n  … and ${list.length - limit} more` : '');

// A minimal stand-in for the one DOM call the search index makes (HTML to text); no other DOM is used.
const textDocument = { createElement: () => ({ set innerHTML(html) { this.textContent = String(html).replace(/<[^>]*>/g, ''); } }) };
// `afterLoad` globals are added once every file has run, so app.js does not try to initialise a page.
function loadAll(withApp, afterLoad = {}) {
  const sandbox = { window: {} };
  for (const filename of ['data/persona-data.js', ...COURSE_FILES, ...(withApp ? ['app.js'] : [])]) {
    vm.runInNewContext(fs.readFileSync(path.join(root, filename), 'utf8'), sandbox, { filename });
  }
  Object.assign(sandbox, afterLoad);
  return sandbox.window;
}
function audit(win) {
  return lib().then(({ auditLensExamples }) => auditLensExamples(win.LOCAL_AI_COURSE, win.AI_CURRICULUM_PERSONAS.profiles));
}

// ---- real data -----------------------------------------------------------------------------------

test('covered lenses are an explicit list of nine, excluding the teenager and accessible-mobile lenses', async () => {
  const { COVERED_LENSES } = await lib();
  assert.deepEqual(COVERED_LENSES, ['first-time-learner', 'university-student', 'software-engineer', 'agent-builder', 'local-ai-operator', 'systems-learner', 'product-manager', 'security-reviewer', 'instructor-editor']);
  const ids = loadAll(false).AI_CURRICULUM_PERSONAS.profiles.map((profile) => profile.id);
  for (const id of COVERED_LENSES) assert.ok(ids.includes(id), `${id} is a lens in data/persona-data.js`);
  assert.ok(!COVERED_LENSES.includes('teenager') && !COVERED_LENSES.includes('accessible-mobile-learner'));
  const source = fs.readFileSync(path.join(root, 'scripts', 'lib', 'lens-examples.mjs'), 'utf8');
  assert.match(source, /teenager[\s\S]{0,200}plain-language companion/, 'the exclusion is explained next to the list');
  assert.match(source, /accessible-mobile-learner[\s\S]{0,200}access lens/);
});

test('coverage: every covered lens has an example for every module in its recommendedModules', async () => {
  const found = await audit(loadAll(false));
  const grouped = found.missing.map((id) => id);
  assert.deepEqual(grouped, [], `Missing lens examples (${grouped.length}). Write them, then \`node scripts/lens-examples.mjs import <dir> --fingerprints <json>\`:\n  ${show(grouped)}`);
});

test('every example is anchored to a lesson of its module, and no lens or module id is an orphan', async () => {
  const found = await audit(loadAll(false));
  assert.deepEqual(found.badSection, [], `Bad sectionId:\n  ${show(found.badSection)}`);
  assert.deepEqual(found.unknownLenses, [], `Unknown lens ids:\n  ${show(found.unknownLenses)}`);
  assert.deepEqual(found.orphanModules, [], `Orphan modules:\n  ${show(found.orphanModules)}`);
});

test('every example was stamped against the current lesson text', async () => {
  const { stampHint } = await lib();
  const found = await audit(loadAll(false));
  const stale = found.stale.map((item) => `${item.id}: basedOn ${item.basedOn}, lesson now ${item.current}. ${stampHint(item.id)}. See \`node scripts/lens-examples.mjs stale\`.`);
  assert.deepEqual(stale, [], `Stale lens examples:\n  ${show(stale)}`);
});

test('every example has the specified fields, field limits, and plain text only', async () => {
  const found = await audit(loadAll(false));
  const problems = found.shape.map((item) => `${item.id}: ${item.problems.join('; ')}`);
  assert.deepEqual(problems, [], `Shape problems:\n  ${show(problems)}`);
});

test('shape rule: required fields, 18-character minimum, title 90 and others 340 maximum, no markup, no basedOn from writers', async () => {
  const { exampleShapeProblems, LIMITS } = await lib();
  const good = { sectionId: 'primer', basedOn: '0123abcd', title: 'A title long enough here', input: 'x'.repeat(30), action: 'y'.repeat(30), output: 'z'.repeat(30), meaning: 'm'.repeat(30) };
  assert.deepEqual(exampleShapeProblems(good), { structural: [], range: [] });
  assert.deepEqual(LIMITS, { min: 18, title: 90, body: 340 });
  assert.ok(exampleShapeProblems({ ...good, title: 'x'.repeat(91) }).range.some((p) => /title has 91/.test(p)));
  assert.deepEqual(exampleShapeProblems({ ...good, title: 'x'.repeat(90), input: 'x'.repeat(340) }).range, []);
  assert.ok(exampleShapeProblems({ ...good, input: 'x'.repeat(341) }).range.some((p) => /input has 341/.test(p)));
  assert.ok(exampleShapeProblems({ ...good, output: 'x'.repeat(17) }).range.some((p) => /output has 17/.test(p)));
  assert.ok(exampleShapeProblems({ ...good, meaning: 'Use <b>bold</b> text here' }).range.some((p) => /HTML/.test(p)));
  assert.ok(exampleShapeProblems({ ...good, meaning: 'Fish &amp; chips are a meal' }).range.some((p) => /entity/.test(p)));
  assert.ok(exampleShapeProblems({ ...good, extra: 'x' }).structural.some((p) => /unknown field "extra"/.test(p)));
  assert.ok(exampleShapeProblems({ ...good, action: undefined }).structural.some((p) => /action must be non-empty text/.test(p)));
  assert.ok(exampleShapeProblems({ ...good, basedOn: 'nope' }).structural.some((p) => /basedOn/.test(p)));
  assert.deepEqual(exampleShapeProblems({ ...good, basedOn: undefined }, { requireBasedOn: false }), { structural: [], range: [] });
});

test('the data file is generated in the documented shape and exposes lensExampleText', () => {
  const win = loadAll(false);
  const course = win.LOCAL_AI_COURSE;
  assert.equal(typeof course.lensExamples, 'object');
  assert.equal(typeof course.lensExampleText, 'function');
  course.lensExamples = { 'software-engineer': { alpha: { sectionId: 'one', basedOn: '00000000', title: 'T', input: 'I', action: 'A', output: 'O', meaning: 'M' } } };
  assert.equal(course.lensExampleText('software-engineer', 'alpha', 'one'), 'T I A O M');
  assert.equal(course.lensExampleText('software-engineer', 'alpha', 'two'), '', 'a different lesson of the module has no text');
  assert.equal(course.lensExampleText('agent-builder', 'alpha', 'one'), '', 'another lens has no text');
  assert.equal(course.lensExampleText('software-engineer', 'beta', 'one'), '');
  assert.equal(course.lensExampleText('nobody', 'x', 'y'), '');
});

test('every loader lists the lens examples after the companion and before app.js, and every export ships it', async () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(html, /<script src="data\/course-data-plain-companion\.js" defer><\/script>\s*<script src="data\/course-data-lens-examples\.js" defer><\/script>\s*<script src="app\.js" defer><\/script>/);
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.ok(sw.indexOf('data/course-data-plain-companion.js') < sw.indexOf('data/course-data-lens-examples.js') && sw.indexOf('data/course-data-lens-examples.js') < sw.indexOf("'app.js'"), 'sw.js cache list order');
  const { courseFiles } = await import(pathToFileURL(path.join(root, 'scripts', 'lib', 'load-course.mjs')).href);
  assert.deepEqual(courseFiles, COURSE_FILES, 'scripts/lib/load-course.mjs courseFiles');
  const { publicFiles } = await import(pathToFileURL(path.join(root, 'scripts', 'build-scorm.mjs')).href);
  assert.ok(publicFiles.includes('data/course-data-lens-examples.js'), 'SCORM and cartridge exports ship the lens examples');
  for (const file of ['.github/workflows/pages.yml', 'docs/PUBLISHING.md']) {
    assert.match(fs.readFileSync(path.join(root, file), 'utf8'), /test -f _site\/data\/course-data-lens-examples\.js/, `${file} checks the deployed file`);
  }
  for (const file of fs.readdirSync(path.join(root, 'tests')).filter((name) => name.endsWith('.test.js') && !['plain-companion.test.js', 'lens-examples.test.js'].includes(name))) {
    const text = fs.readFileSync(path.join(root, 'tests', file), 'utf8');
    for (const line of text.match(/'data\/course-data-quiz-bank\.js'\s*[,\]][^\n]*/g) || []) {
      assert.match(line, /'data\/course-data-plain-companion\.js', 'data\/course-data-lens-examples\.js'/, `tests/${file} loads the course files without the lens examples`);
    }
  }
  assert.match(fs.readFileSync(path.join(root, 'tests', 'claims.test.js'), 'utf8'), /lensExamples/, 'the claims test scans the lens examples');
});

// ---- scripts/lens-examples.mjs on a temporary fixture repository -----------------------------------

const FIXTURE_COURSE = `window.LOCAL_AI_COURSE = { modules: [
  { id: 'alpha', level: 'Foundation', sections: [
    { id: 'primer', title: 'Alpha terms', body: '<p>Terms.</p>' },
    { id: 'one', title: 'Alpha one', body: '<p>BODY_ONE</p>' } ] },
  { id: 'beta', level: 'Applied', sections: [
    { id: 'primer', title: 'Beta terms', body: '<p>Terms.</p>' },
    { id: 'lab', title: 'Beta lab', body: '<p>Lab.</p>' } ] }
] };`;
const FIXTURE_PROFILES = [
  ...['first-time-learner', 'university-student', 'software-engineer', 'agent-builder', 'local-ai-operator', 'systems-learner', 'product-manager', 'security-reviewer', 'instructor-editor'].map((id) => ({ id, recommendedModules: id === 'product-manager' ? ['alpha'] : ['alpha', 'beta'] })),
  { id: 'teenager', recommendedModules: ['alpha', 'beta'] },
  { id: 'accessible-mobile-learner', recommendedModules: ['alpha'] }
];
function exampleFor(lensId, moduleId, sectionId) {
  return { sectionId, title: `${lensId} example in ${moduleId}`, input: `Input for ${lensId} in ${moduleId}`, action: `Action for ${lensId} in ${moduleId}`, output: `Output for ${lensId} in ${moduleId}`, meaning: `Meaning for ${lensId} in ${moduleId}` };
}
const ANCHOR = { alpha: 'one', beta: 'lab' };
function writerFile(lensId) {
  const profile = FIXTURE_PROFILES.find((candidate) => candidate.id === lensId) || FIXTURE_PROFILES[0];
  return { lensId, modules: Object.fromEntries(profile.recommendedModules.map((moduleId) => [moduleId, exampleFor(lensId, moduleId, ANCHOR[moduleId])])) };
}
const fixtureDirs = [];
test.after(() => { for (const dir of fixtureDirs) fs.rmSync(dir, { recursive: true, force: true }); });
async function makeFixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lens-examples-'));
  fixtureDirs.push(dir);
  fs.mkdirSync(path.join(dir, "data"));
  fs.writeFileSync(path.join(dir, 'data/persona-data.js'), `window.AI_CURRICULUM_PERSONAS = { profiles: ${JSON.stringify(FIXTURE_PROFILES)} };\n`);
  for (const file of COURSE_FILES.slice(1, -2)) fs.writeFileSync(path.join(dir, file), '/* fixture */\n');
  const { renderCompanionSource } = await companionLib();
  fs.writeFileSync(path.join(dir, 'data/course-data-plain-companion.js'), renderCompanionSource([]));
  fs.writeFileSync(path.join(dir, 'data/course-data.js'), FIXTURE_COURSE.replace('BODY_ONE', 'Original lesson.'));
  const writers = path.join(dir, 'writers');
  fs.mkdirSync(writers);
  for (const profile of FIXTURE_PROFILES.slice(0, 9)) fs.writeFileSync(path.join(writers, profile.id + '.json'), JSON.stringify(writerFile(profile.id), null, 1));
  const prints = path.join(writers, 'fingerprints.json');
  const sandbox = { window: {} };
  for (const file of ['data/persona-data.js', 'data/course-data.js', 'data/course-data-plain-companion.js']) vm.runInNewContext(fs.readFileSync(path.join(dir, file), 'utf8'), sandbox);
  const course = sandbox.window.LOCAL_AI_COURSE;
  fs.writeFileSync(prints, JSON.stringify(Object.fromEntries(course.modules.map((module) => [module.id, Object.fromEntries(module.sections.map((section) => [section.id, course.sectionFingerprint(section)]))]))));
  return { dir, writers, prints };
}
function run(dir, ...args) {
  const result = spawnSync(process.execPath, [path.join(root, 'scripts', 'lens-examples.mjs'), '--root', dir, ...args], { encoding: 'utf8' });
  return { status: result.status, out: result.stdout + result.stderr };
}
const dataFile = (dir) => path.join(dir, 'data/course-data-lens-examples.js');

test('script: import assembles a deterministic, stamped data file in persona and course order, and check passes', async () => {
  const { dir, writers, prints } = await makeFixture();
  const first = run(dir, 'import', writers, '--fingerprints', prints);
  assert.equal(first.status, 0, first.out);
  const generated = fs.readFileSync(dataFile(dir), 'utf8');
  assert.equal(run(dir, 'import', writers, '--fingerprints', prints).status, 0);
  assert.equal(fs.readFileSync(dataFile(dir), 'utf8'), generated, 'import is deterministic');
  assert.ok(generated.indexOf('"first-time-learner"') < generated.indexOf('"university-student"') && generated.indexOf('"security-reviewer"') < generated.indexOf('"instructor-editor"'), 'lenses in persona-data order');
  assert.ok(!generated.includes('"teenager"') && !generated.includes('"accessible-mobile-learner"'));
  const firstLens = generated.slice(generated.indexOf('"first-time-learner"'), generated.indexOf('"university-student"'));
  assert.ok(firstLens.indexOf('"alpha"') < firstLens.indexOf('"beta"'), 'modules in course order');
  assert.match(generated, /^ {8}"basedOn": "[0-9a-f]{8}",$/m, 'one readable field per line');
  const check = run(dir, 'check');
  assert.equal(check.status, 0, check.out);
  assert.match(check.out, /17 examples/);
});

test('script: import in a different file order and with a missing lens keeps existing examples for lenses without a file', async () => {
  const { dir, writers, prints } = await makeFixture();
  assert.equal(run(dir, 'import', writers, '--fingerprints', prints).status, 0);
  const before = fs.readFileSync(dataFile(dir), 'utf8');
  const partial = path.join(dir, 'partial');
  fs.mkdirSync(partial);
  const changed = writerFile('agent-builder');
  changed.modules.alpha.title = 'A rewritten title for alpha';
  fs.writeFileSync(path.join(partial, 'agent-builder.json'), JSON.stringify(changed));
  const result = run(dir, 'import', partial, '--fingerprints', prints);
  assert.equal(result.status, 0, result.out);
  assert.match(result.out, /Kept existing examples for 8 lens/);
  const after = fs.readFileSync(dataFile(dir), 'utf8');
  assert.match(after, /A rewritten title for alpha/);
  assert.equal(after.replace('A rewritten title for alpha', 'agent-builder example in alpha'), before, 'only the imported lens changed');
});

test('script: import on an empty directory writes an empty, valid data file', async () => {
  const { dir, prints } = await makeFixture();
  const empty = path.join(dir, 'empty');
  fs.mkdirSync(empty);
  assert.equal(run(dir, 'import', empty, '--fingerprints', prints).status, 0);
  const sandbox = { window: { LOCAL_AI_COURSE: {} } };
  vm.runInNewContext(fs.readFileSync(dataFile(dir), 'utf8'), sandbox);
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.window.LOCAL_AI_COURSE.lensExamples)), {});
});

test('script: import refuses basedOn, unknown fields, unknown lens or module or section, excluded lenses, and duplicate keys', async () => {
  const { dir, writers, prints } = await makeFixture();
  const refuse = (name, content, pattern) => {
    const sub = fs.mkdtempSync(path.join(dir, 'refuse-'));
    fs.writeFileSync(path.join(sub, name), typeof content === 'string' ? content : JSON.stringify(content));
    const result = run(dir, 'import', sub, '--fingerprints', prints);
    assert.equal(result.status, 1, result.out);
    assert.match(result.out, pattern);
    assert.ok(!fs.existsSync(dataFile(dir)), 'nothing written on refusal');
  };
  const withEntry = (patch) => { const file = writerFile('agent-builder'); Object.assign(file.modules.alpha, patch); return file; };
  refuse('agent-builder.json', withEntry({ basedOn: 'deadbeef' }), /writers must not set basedOn/);
  refuse('agent-builder.json', withEntry({ extra: 'x' }), /unknown field "extra"/);
  refuse('agent-builder.json', withEntry({ sectionId: 'ghost' }), /sectionId "ghost" is not a lesson of alpha/);
  refuse('agent-builder.json', { lensId: 'agent-builder', modules: { ghost: exampleFor('agent-builder', 'ghost', 'one') } }, /unknown module "ghost"/);
  refuse('agent-builder.json', { ...writerFile('agent-builder'), extra: 1 }, /unknown top-level field "extra"/);
  refuse('agent-builder.json', writerFile('security-reviewer'), /lensId is "security-reviewer", expected agent-builder/);
  refuse('nobody.json', writerFile('nobody'), /"nobody" is not a covered lens \(unknown lens id\)/);
  refuse('teenager.json', writerFile('teenager'), /"teenager" is not a covered lens \(excluded on purpose/);
  refuse('agent-builder.json', withEntry({ title: undefined }), /title must be non-empty text/);
  const one = JSON.stringify(exampleFor('agent-builder', 'alpha', 'one'));
  refuse('agent-builder.json', `{"lensId":"agent-builder","modules":{"alpha":${one},"alpha":${one}}}`, /duplicate key modules\.alpha/);
  refuse('agent-builder.json', '{ not json', /invalid JSON/);
  fs.writeFileSync(path.join(writers, 'no-print.json'), '{}');
  const noPrint = path.join(dir, 'no-print');
  fs.mkdirSync(noPrint);
  fs.writeFileSync(path.join(noPrint, 'agent-builder.json'), JSON.stringify(writerFile('agent-builder')));
  const missingPrint = path.join(dir, 'fp-missing.json');
  fs.writeFileSync(missingPrint, '{}');
  const result = run(dir, 'import', noPrint, '--fingerprints', missingPrint);
  assert.equal(result.status, 1);
  assert.match(result.out, /no fingerprint for alpha\/one/);
});

test('script: import accepts a draft with range problems as warnings, and check then reports them', async () => {
  const { dir, prints } = await makeFixture();
  const sub = path.join(dir, 'draft');
  fs.mkdirSync(sub);
  const file = writerFile('agent-builder');
  file.modules.alpha.input = 'too short';
  file.modules.beta.meaning = 'Has <b>markup</b> inside of it';
  fs.writeFileSync(path.join(sub, 'agent-builder.json'), JSON.stringify(file));
  const imported = run(dir, 'import', sub, '--fingerprints', prints);
  assert.equal(imported.status, 0, imported.out);
  assert.match(imported.out, /input has 9 characters/);
  const check = run(dir, 'check');
  assert.equal(check.status, 1);
  assert.match(check.out, /agent-builder\/alpha: input has 9 characters/);
  assert.match(check.out, /agent-builder\/beta: .*HTML/);
  assert.match(check.out, /Missing examples[\s\S]*first-time-learner: alpha, beta/);
});

test('script: a lesson change makes its example stale, stamp fixes only that example, and there is no stamp-all or stamp-by-lens', async () => {
  const { dir, writers, prints } = await makeFixture();
  assert.equal(run(dir, 'import', writers, '--fingerprints', prints).status, 0);
  fs.writeFileSync(path.join(dir, 'data/course-data.js'), FIXTURE_COURSE.replace('BODY_ONE', 'Changed lesson.'));
  const check = run(dir, 'check');
  assert.equal(check.status, 1);
  assert.match(check.out, /agent-builder\/alpha/);
  assert.match(check.out, /stamp agent-builder\/alpha/);
  assert.doesNotMatch(check.out, /agent-builder\/beta/);
  const stale = run(dir, 'stale');
  assert.match(stale.out, /Changed lesson\./);
  assert.match(stale.out, /\[input\] Input for agent-builder in alpha/);
  assert.equal(run(dir, 'stamp', '--all').status, 2);
  assert.equal(run(dir, 'stamp', 'agent-builder').status, 2, 'no stamp-by-lens');
  assert.equal(run(dir, 'stamp', '--lens', 'agent-builder').status, 2);
  assert.equal(run(dir, 'stamp').status, 2);
  assert.equal(run(dir, 'stamp', 'nobody/alpha').status, 2);
  const before = fs.readFileSync(dataFile(dir), 'utf8').split('\n');
  const stamped = run(dir, 'stamp', 'agent-builder/alpha', 'agent-builder/beta');
  assert.equal(stamped.status, 0, stamped.out);
  assert.match(stamped.out, /Stamped 1: agent-builder\/alpha/);
  assert.match(stamped.out, /Already current: agent-builder\/beta/);
  const after = fs.readFileSync(dataFile(dir), 'utf8').split('\n');
  const changed = after.map((line, index) => line !== before[index] ? index : -1).filter((index) => index >= 0);
  assert.equal(changed.length, 1, 'exactly one line changes');
  assert.match(after[changed[0]], /"basedOn"/);
  const lensLine = after.slice(0, changed[0]).reverse().find((line) => /^ {4}"/.test(line));
  assert.match(lensLine, /"agent-builder"/, 'the changed line belongs to agent-builder, not another lens with the same module');
  assert.equal(run(dir, 'stale').status, 1, 'the other lenses are still stale');
  for (const profile of FIXTURE_PROFILES.slice(0, 9)) if (profile.id !== 'agent-builder') assert.equal(run(dir, 'stamp', `${profile.id}/alpha`).status, 0);
  assert.equal(run(dir, 'check').status, 0);
});

test('script: check reports orphan lens and module ids, a bad sectionId, and examples off the lens path', async () => {
  const { dir, writers, prints } = await makeFixture();
  assert.equal(run(dir, 'import', writers, '--fingerprints', prints).status, 0);
  let source = fs.readFileSync(dataFile(dir), 'utf8');
  source = source.replace('"product-manager": {', '"product-manager": {\n      "beta": {\n        "sectionId": "lab",\n        "basedOn": "00000000",\n        "title": "x",\n        "input": "x",\n        "action": "x",\n        "output": "x",\n        "meaning": "x"\n      },')
    .replace('"sectionId": "one"', '"sectionId": "ghost"')
    .replace('  course.lensExamples = {', '  course.lensExamples = {\n    "teenager": {},');
  fs.writeFileSync(dataFile(dir), source);
  const check = run(dir, 'check');
  assert.equal(check.status, 1);
  assert.match(check.out, /Lens ids that are not covered lenses[\s\S]*- teenager/);
  assert.match(check.out, /product-manager\/beta \(not in this lens's recommendedModules\)/);
  assert.match(check.out, /sectionId "ghost" is not a lesson of alpha/);
});

test('script: duplicate keys in the data file are reported by check', async () => {
  const { dir, writers, prints } = await makeFixture();
  assert.equal(run(dir, 'import', writers, '--fingerprints', prints).status, 0);
  const source = fs.readFileSync(dataFile(dir), 'utf8').replace('"first-time-learner": {', '"first-time-learner": {}, "first-time-learner": {');
  fs.writeFileSync(dataFile(dir), source);
  const check = run(dir, 'check');
  assert.equal(check.status, 1);
  assert.match(check.out, /Duplicate keys[\s\S]*first-time-learner/);
});

// ---- app.js renderer and search ------------------------------------------------------------------

function rendererFixture(extra) {
  const win = loadAll(true, extra);
  const course = win.LOCAL_AI_COURSE;
  const internals = win.LOCAL_AI_COURSE_INTERNALS;
  const lens = win.AI_CURRICULUM_PERSONAS.profiles.find((profile) => profile.id === 'software-engineer');
  const module = course.modules.find((candidate) => candidate.id === lens.example.moduleId);
  const steps = Array.from(internals.moduleSteps(module));
  const anchor = steps.find((step) => step.type === 'lesson' && step.id !== 'primer');
  const otherModule = course.modules.find((candidate) => candidate.id !== module.id && !(win.AI_CURRICULUM_PERSONAS.profiles.some((profile) => profile.example && profile.example.moduleId === candidate.id)));
  course.lensExamples = { [lens.id]: { [module.id]: { sectionId: anchor.id, basedOn: '00000000', title: 'Lens <i>title</i> & more', input: 'In "put" <b>x</b>', action: 'Action text', output: 'Output text', meaning: 'Meaning text' } } };
  return { win, course, internals, lens, module, steps, anchor, otherModule };
}

test('renderer: the lens example shows only on its anchored lesson, escaped, instead of the profile example', () => {
  const { internals, lens, module, steps, anchor } = rendererFixture();
  const shown = internals.personaExampleMarkup(lens, module, anchor);
  assert.match(shown, /^<section class="persona-example" aria-labelledby="persona-example-title"><p class="eyebrow">Practical example for this learning lens<\/p><h2 id="persona-example-title">Lens &lt;i&gt;title&lt;\/i&gt; &amp; more<\/h2><div class="persona-example-grid">/);
  assert.match(shown, /<div><span>Input<\/span><p>In &quot;put&quot; &lt;b&gt;x&lt;\/b&gt;<\/p><\/div>/);
  for (const label of ['Action', 'Output', 'Meaning']) assert.match(shown, new RegExp(`<span>${label}</span>`));
  assert.doesNotMatch(shown, /<i>|<b>|style=/);
  const blocks = steps.map((step) => internals.personaExampleMarkup(lens, module, step)).filter(Boolean);
  assert.equal(blocks.length, 1, 'exactly one example block across the whole module');
  assert.equal(internals.personaExampleMarkup(lens, module, steps[0]), '', 'the primer shows no example when the lens example is anchored elsewhere');
  assert.equal(internals.personaExampleMarkup(lens, module, steps.at(-1)), '', 'quiz step');
  assert.equal(internals.personaExampleMarkup(null, module, anchor), '', 'no lens');
});

test('renderer: a lens without an entry for the module falls back to profile.example on the primer; a lens example anchored to the primer works', () => {
  const { win, course, internals, lens, otherModule } = rendererFixture();
  // A module this lens has no entry for: nothing, because profile.example is for lens.example.moduleId only.
  const otherSteps = Array.from(internals.moduleSteps(otherModule));
  assert.equal(otherSteps.map((step) => internals.personaExampleMarkup(lens, otherModule, step)).filter(Boolean).length, 0);
  // Remove the lens entries: profile.example returns on the module's primer.
  course.lensExamples = {};
  const module = course.modules.find((candidate) => candidate.id === lens.example.moduleId);
  const steps = Array.from(internals.moduleSteps(module));
  const primer = internals.personaExampleMarkup(lens, module, steps[0]);
  assert.match(primer, new RegExp('<h2 id="persona-example-title">' + lens.example.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/&/g, '&amp;')));
  assert.equal(steps.map((step) => internals.personaExampleMarkup(lens, module, step)).filter(Boolean).length, 1);
  delete course.lensExamples;
  assert.ok(internals.personaExampleMarkup(lens, module, steps[0]), 'no lens-example data at all still falls back');
  // An example anchored to the primer.
  course.lensExamples = { [lens.id]: { [module.id]: { sectionId: 'primer', basedOn: '00000000', title: 'Primer anchored', input: 'i', action: 'a', output: 'o', meaning: 'm' } } };
  assert.match(internals.personaExampleMarkup(lens, module, steps[0]), /Primer anchored/);
  assert.doesNotMatch(internals.personaExampleMarkup(lens, module, steps[0]), new RegExp(lens.example.title.slice(0, 20).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.ok(win);
});

test('renderer: app.js keeps the example markup free of inline styles and out of the print view', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const fn = app.slice(app.indexOf('function personaExampleMarkup'), app.indexOf('function personaGuideMarkup'));
  assert.doesNotMatch(fn, /style=/);
  assert.match(fn, /lensExamples/);
  const printView = app.slice(app.indexOf('function renderPrintView'), app.indexOf('\n  }\n', app.indexOf('function renderPrintView')));
  assert.doesNotMatch(printView, /lensExample|personaExample/);
});

test('search: the active lens finds its own example text; other lenses and no lens are unaffected', () => {
  const { internals, lens, module, anchor, course } = rendererFixture({ document: textDocument });
  const token = 'zebrafishquartz';
  course.lensExamples[lens.id][module.id].meaning = `The ${token} appears only in this example.`;
  const hits = () => Array.from(internals.searchCourseEntries(token)).map((hit) => `${hit.module.id}/${hit.step.id}`);
  internals.state.personaId = lens.id;
  assert.deepEqual(hits(), [`${module.id}/${anchor.id}`], 'found in its own lens, on the anchored lesson only');
  internals.state.personaId = 'agent-builder';
  assert.deepEqual(hits(), [], 'another lens does not index it');
  internals.state.personaId = '';
  assert.deepEqual(hits(), [], 'no lens does not index it');
  const scores = (query) => internals.searchCourseEntries(query).map((hit) => [hit.module.id, hit.step.id, hit.personaScore]);
  for (const personaId of ['', 'agent-builder']) {
    internals.state.personaId = personaId;
    const withData = JSON.stringify(scores('tokens attention memory'));
    const saved = course.lensExamples;
    course.lensExamples = {};
    assert.equal(JSON.stringify(scores('tokens attention memory')), withData, `scores unchanged for "${personaId || 'no lens'}"`);
    course.lensExamples = saved;
  }
  const source = fs.readFileSync(path.join(root, '.claude', 'skills', 'audit-ai-curriculum-personas', 'scripts', 'search-course.mjs'), 'utf8');
  assert.match(source, /lensExampleText/, 'the repository search script indexes the lens example too');
});

test('script: a figure-only lesson change makes its examples stale, and stale prints the lesson figure as text', async () => {
  const { dir, writers, prints } = await makeFixture();
  const { renderFiguresSource } = await import(pathToFileURL(path.join(root, 'scripts', 'lib', 'figures.mjs')).href);
  const figure = (caption) => ({ form: 'flow', title: 'Bells in order', caption, items: [{ label: 'First bell' }, { label: 'Second bell', note: 'lunch starts' }, { label: 'Last bell' }] });
  assert.equal(run(dir, 'import', writers, '--fingerprints', prints).status, 0);
  assert.equal(run(dir, 'check').status, 0);
  // Adding a figure to alpha/one leaves the lesson body as it was; only the figure lines show the change.
  fs.writeFileSync(path.join(dir, 'data/course-data-figures.js'), renderFiguresSource([['alpha', [['one', figure('An edited caption.')]]]]));
  const stale = run(dir, 'stale');
  assert.equal(stale.status, 1);
  assert.match(stale.out, /agent-builder\/alpha — lesson one/);
  assert.doesNotMatch(stale.out, /\/beta — /, 'examples anchored to other lessons stay current');
  assert.match(stale.out, /Original lesson\./);
  assert.match(stale.out, /\[figure\] Bells in order \(flow\)/);
  assert.match(stale.out, /\[figure\] 2\. Second bell — lunch starts/);
  assert.match(stale.out, /\[figure\] Caption: An edited caption\./);
  assert.ok(stale.out.indexOf('[figure] Caption') < stale.out.indexOf('LENS EXAMPLE:'), 'the figure is printed with the lesson, before the example');
});
