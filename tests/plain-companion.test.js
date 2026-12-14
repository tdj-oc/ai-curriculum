// The plain-language companion (data/course-data-plain-companion.js) and its pairing with the canonical
// lessons. Tests 1-7 follow the companion spec; the rest cover scripts/plain-companion.mjs on a
// temporary fixture repository and the app.js renderer.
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
  'data/course-data-flow-examples.js', 'data/course-data-figures.js', 'data/course-data-resources.js', 'data/course-data-quiz-bank.js', 'data/course-data-plain-companion.js', 'data/course-data-lens-examples.js'
];
const lib = () => import(pathToFileURL(path.join(root, 'scripts', 'lib', 'plain-companion.mjs')).href);
const script = () => import(pathToFileURL(path.join(root, 'scripts', 'plain-companion.mjs')).href);

function loadAll(withApp) {
  const sandbox = { window: {} };
  for (const filename of ['data/persona-data.js', ...COURSE_FILES, ...(withApp ? ['app.js'] : [])]) {
    vm.runInNewContext(fs.readFileSync(path.join(root, filename), 'utf8'), sandbox, { filename });
  }
  return sandbox.window;
}
const companionSource = () => fs.readFileSync(path.join(root, 'data/course-data-plain-companion.js'), 'utf8');
const show = (list, limit = 40) => list.slice(0, limit).join('\n  ') + (list.length > limit ? `\n  … and ${list.length - limit} more` : '');

test('fingerprint matches the reference FNV-1a vectors', () => {
  const course = loadAll(false).LOCAL_AI_COURSE;
  assert.equal(course.sectionFingerprint({ title: 't', body: 'b' }), '0221b335');
  assert.equal(course.sectionFingerprint({ title: '', body: '' }), '501b124f');
  assert.equal(course.sectionFingerprint({ title: 'Ä€😀', body: '<p>x</p>', reviewedAt: '2026-11-15' }), '31dda95e');
  const section = course.modules[0].sections[1];
  assert.notEqual(course.sectionFingerprint(section), course.sectionFingerprint({ ...section, reviewedAt: '2099-01-01' }), 're-dating a lesson must change its fingerprint');
  const withDiagram = course.modules.flatMap((module) => module.sections).find((candidate) => candidate.diagram);
  assert.ok(withDiagram, 'the course has at least one lesson with a diagram');
  assert.notEqual(course.sectionFingerprint(withDiagram), course.sectionFingerprint({ ...withDiagram, diagram: { ...withDiagram.diagram, edited: true } }), 'editing a diagram or its data trace must change the fingerprint, because companion entries quote numbers from traces');
});

test('1. every lesson has a companion entry, every module an intro, and there are no orphans or duplicates', async () => {
  const { auditCompanion } = await lib();
  const found = auditCompanion(loadAll(false).LOCAL_AI_COURSE, companionSource());
  assert.deepEqual(found.duplicates, [], `Duplicate ids or keys:\n  ${show(found.duplicates)}`);
  assert.deepEqual(found.missingIntro, [], `Modules without a companion intro in data/course-data-plain-companion.js:\n  ${show(found.missingIntro)}`);
  assert.deepEqual(found.missing, [], `Lessons without a companion entry (${found.missing.length}). Write each entry (AGENTS.md, "Plain-language companion"), or import the writers' files with \`node scripts/plain-companion.mjs import <dir> --fingerprints <json>\`, then stamp new entries:\n  ${show(found.missing)}`);
  assert.deepEqual(found.orphans, [], `Companion entries whose lesson no longer exists; remove or move them:\n  ${show(found.orphans)}`);
});

test('2. every companion entry was stamped against the current lesson text', async () => {
  const { auditCompanion, stampHint } = await lib();
  const found = auditCompanion(loadAll(false).LOCAL_AI_COURSE);
  const stale = found.stale.map((item) => `${item.id} ("${item.title}") changed: basedOn ${item.basedOn}, now ${item.current}. ${stampHint(item.id)}. See \`node scripts/plain-companion.mjs stale\`.`);
  assert.deepEqual(stale, [], `Stale companion entries:\n  ${show(stale)}`);
});

test('3. companion entries have the specified shape', async () => {
  const { auditCompanion } = await lib();
  const found = auditCompanion(loadAll(false).LOCAL_AI_COURSE);
  const problems = found.shape.map((item) => `${item.id}: ${item.problems.join('; ')}`);
  assert.deepEqual(problems, [], `Shape problems:\n  ${show(problems)}`);
});

test('4. companion text is readable plain text (mean <= 16 words, no sentence over 28, no HTML)', async () => {
  const { auditCompanion } = await lib();
  const found = auditCompanion(loadAll(false).LOCAL_AI_COURSE);
  const problems = found.readability.map((item) => `${item.id}: ${item.problems.join('; ')}`);
  assert.deepEqual(problems, [], `Readability problems (shorten or split the sentences; write numbers so the naive splitter is fair):\n  ${show(problems)}`);
});

test('module intros meet the same readability limits as entries', async () => {
  const { auditCompanion } = await lib();
  const found = auditCompanion(loadAll(false).LOCAL_AI_COURSE);
  const problems = found.introReadability.map((item) => `${item.id}: ${item.problems.join('; ')}`);
  assert.deepEqual(problems, [], `Module intros to shorten (two or three short sentences):\n  ${show(problems)}`);
});

test('the shared sentence splitter and readability rule behave as documented', async () => {
  const { splitSentences, countWords, readabilityProblems } = await lib();
  assert.deepEqual(splitSentences('One two. Three 0.5 four? Yes!'), ['One two', 'Three 0', '5 four', 'Yes']);
  assert.equal(countWords('A model — one file — ships'), 5);
  const long = Array.from({ length: 30 }, (_, index) => 'word' + index).join(' ') + '.';
  const ok = { plain: ['Short one here.', 'Another short one.'], analogy: { picture: 'A picture.', maps: [['a', 'b'], ['c', 'd']], breaks: 'It breaks here.' } };
  assert.deepEqual(readabilityProblems(ok), []);
  assert.ok(readabilityProblems({ ...ok, plain: [long, 'Short.'] }).some((problem) => /sentence of 30 words/.test(problem)));
  assert.ok(readabilityProblems({ ...ok, tryIt: 'Use <b>bold</b>.' }).some((problem) => /HTML/.test(problem)));
  assert.ok(readabilityProblems({ ...ok, words: [['a &amp; b', 'x']] }).some((problem) => /entity/.test(problem)));
});

test('every companion entry has a tryIt (required, non-empty text)', async () => {
  const course = loadAll(false).LOCAL_AI_COURSE;
  const missing = [];
  for (const [moduleId, record] of Object.entries(course.plainCompanion.modules)) {
    for (const [sectionId, entry] of Object.entries(record.sections)) {
      if (typeof entry.tryIt !== 'string' || !entry.tryIt.trim()) missing.push(moduleId + '/' + sectionId);
    }
  }
  assert.deepEqual(missing, [], `Entries without tryIt (${missing.length}); write one small thing the learner can do or notice:\n  ${show(missing)}`);
});

test('tryIt is a range problem: import accepts a draft without it, check and the shape rule report it', async () => {
  const { entryShapeProblems } = await lib();
  const { tryIt, ...withoutTryIt } = writerEntry();
  const shape = entryShapeProblems({ basedOn: '00000000', ...withoutTryIt });
  assert.deepEqual(shape.structural, []);
  assert.ok(shape.range.some((problem) => /tryIt is required/.test(problem)));
  assert.deepEqual(entryShapeProblems({ basedOn: '00000000', ...writerEntry() }), { structural: [], range: [] });
  assert.ok(entryShapeProblems({ basedOn: '00000000', ...writerEntry({ tryIt: '  ' }) }).range.some((problem) => /tryIt/.test(problem)));
});

test('idea and sketch are required: a missing one is reported by the shape rule, an invalid one is structural', async () => {
  const { entryShapeProblems } = await lib();
  const { idea, ...withoutIdea } = writerEntry();
  assert.ok(entryShapeProblems({ basedOn: '00000000', ...withoutIdea }).range.some((problem) => /idea is required/.test(problem)));
  const { sketch, ...withoutSketch } = writerEntry();
  assert.ok(entryShapeProblems({ basedOn: '00000000', ...withoutSketch }).range.some((problem) => /sketch is required/.test(problem)));
  assert.ok(entryShapeProblems({ basedOn: '00000000', ...writerEntry({ idea: '  ' }) }).structural.some((problem) => /idea must be non-empty/.test(problem)));
});

test('picture families: no module repeats a family in more than two section pictures unless it says "Same ... as before"', async () => {
  const { pictureFamilyProblems } = await lib();
  const course = loadAll(false).LOCAL_AI_COURSE;
  const problems = pictureFamilyProblems(course.plainCompanion).map((item) => `${item.moduleId}: ${item.family} in ${item.sections.join(', ')}`);
  assert.deepEqual(problems, [], `Repeated picture families (vary the picture, or begin it "Same ... as before"):\n  ${show(problems)}`);
});

test('picture-family guard matches whole words and honours "Same ... as before"', async () => {
  const { pictureFamilyProblems, PICTURE_FAMILIES } = await lib();
  const kitchen = PICTURE_FAMILIES['restaurant/kitchen/chef'];
  const shop = PICTURE_FAMILIES['shop/till/customer'];
  const office = PICTURE_FAMILIES['office/help desk/clerk'];
  for (const word of ['workshop', 'official', 'until', 'cookie', 'tillage', 'officer']) {
    assert.ok(!kitchen.test(word) && !shop.test(word) && !office.test(word), `"${word}" must not match a family`);
  }
  assert.ok(kitchen.test('A busy Kitchen.') && kitchen.test('the waiter') && shop.test('A shop with one till') && shop.test('Each Customer') && office.test('a help desk') && office.test('A new hire'));
  const mod = (pictures) => ({ modules: { m: { sections: Object.fromEntries(pictures.map((picture, index) => ['s' + index, { analogy: { picture } }])) } } });
  assert.deepEqual(pictureFamilyProblems(mod(['A kitchen.', 'A chef.'])), [], 'two is allowed');
  const three = pictureFamilyProblems(mod(['A kitchen.', 'A chef.', 'A restaurant.']));
  assert.equal(three.length, 1);
  assert.deepEqual(three[0].sections, ['s0', 's1', 's2']);
  assert.deepEqual(pictureFamilyProblems(mod(['A kitchen.', 'A chef.', 'Same kitchen as before, with a new order.'])), [], 'a "Same ... as before" picture is not counted');
  assert.deepEqual(pictureFamilyProblems(mod(['A workshop.', 'An official.', 'Wait until noon.', 'A shop.', 'A till.'])), []);
  assert.equal(pictureFamilyProblems(mod(['A shop.', 'A till.', 'A customer.', 'A kitchen.'])).length, 1, 'families are counted separately');
});

test('5. lessons with a learner-run command block carry an askFirst note', async () => {
  const { auditCompanion } = await lib();
  const found = auditCompanion(loadAll(false).LOCAL_AI_COURSE);
  assert.deepEqual(found.askFirst, [], `These lessons have the learner run something but their companion entry has no askFirst (ask the adult who owns the computer or account first, and why):\n  ${show(found.askFirst)}`);
});

test('askFirst rule: a learner-run <pre> command requires it; a mention or an in-browser calculator does not', async () => {
  const { needsAskFirst } = await lib();
  const module = { level: 'Advanced' };
  assert.equal(needsAskFirst(module, { body: '<p>Never paste an API key or install a random Docker image.</p>' }), false);
  assert.equal(needsAskFirst(module, { body: '<pre><code>{"role":"user"}</code></pre>' }), false);
  assert.equal(needsAskFirst(module, { body: '<pre><code>docker run --rm hello</code></pre>' }), true);
  assert.equal(needsAskFirst(module, { body: '<pre><code>curl -s http://127.0.0.1:8080/health</code></pre>' }), true);
  assert.equal(needsAskFirst(module, { body: '<p>No commands.</p>', lab: { controls: [] } }), false);
});

test('6. the claims test also scans the companion file', () => {
  const claims = fs.readFileSync(path.join(root, 'tests', 'claims.test.js'), 'utf8');
  assert.match(claims, /data\/course-data-plain-companion\.js/);
  assert.match(claims, /plainCompanion/);
});

test('7. every loader lists the companion after the quiz bank and before app.js', async () => {
  const after = (text, label) => {
    const bank = text.indexOf('data/course-data-quiz-bank.js');
    const companion = text.indexOf('data/course-data-plain-companion.js');
    assert.ok(bank >= 0 && companion > bank, `${label}: data/course-data-plain-companion.js must follow data/course-data-quiz-bank.js`);
    const app = text.indexOf('app.js', companion);
    if (text.includes("'app.js'") || text.includes('"app.js"')) assert.ok(app > companion, `${label}: app.js must follow the companion`);
  };
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  after(html, 'index.html');
  assert.match(html, /<script src="data\/course-data-plain-companion\.js" defer><\/script>\s*<script src="data\/course-data-lens-examples\.js" defer><\/script>\s*<script src="app\.js" defer><\/script>/);
  after(fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), 'sw.js');
  const { courseFiles } = await import(pathToFileURL(path.join(root, 'scripts', 'lib', 'load-course.mjs')).href);
  assert.deepEqual(courseFiles, COURSE_FILES, 'scripts/lib/load-course.mjs courseFiles');
  const { publicFiles } = await import(pathToFileURL(path.join(root, 'scripts', 'build-scorm.mjs')).href);
  assert.ok(publicFiles.includes('data/course-data-plain-companion.js'), 'SCORM and cartridge exports ship the companion');
  for (const file of ['.github/workflows/pages.yml', 'docs/PUBLISHING.md']) {
    assert.match(fs.readFileSync(path.join(root, file), 'utf8'), /test -f _site\/data\/course-data-plain-companion\.js/, `${file} checks the deployed companion`);
  }
  for (const file of fs.readdirSync(path.join(root, 'tests')).filter((name) => name.endsWith('.test.js') && name !== 'plain-companion.test.js')) {
    const text = fs.readFileSync(path.join(root, 'tests', file), 'utf8');
    if (/'data\/course-data-quiz-bank\.js'\s*[,\]]/.test(text)) {
      const lists = text.match(/'data\/course-data-quiz-bank\.js'\s*[,\]][^\n]*/g);
      for (const line of lists) assert.match(line, /'data\/course-data-quiz-bank\.js', 'data\/course-data-plain-companion\.js'/, `tests/${file} loads the course files without the companion`);
    }
  }
});

// ---- scripts/plain-companion.mjs on a temporary fixture repository --------------------------------

const FIXTURE_COURSE = `window.LOCAL_AI_COURSE = { modules: [
  { id: 'alpha', level: 'Foundation', sections: [
    { id: 'primer', title: 'Alpha terms', body: '<p>Terms.</p>' },
    { id: 'one', title: 'Alpha one', body: '<p>BODY_ONE</p>' } ] },
  { id: 'beta', level: 'Applied', sections: [
    { id: 'primer', title: 'Beta terms', body: '<p>Terms.</p>' },
    { id: 'lab', title: 'Beta lab', body: '<pre><code>docker run --rm hello</code></pre>' } ] }
] };`;
function writerEntry(extra) {
  return { idea: 'Small steps add up.', sketch: { form: 'flow', title: 'Three steps', caption: 'One leads to the next.', items: [{ label: 'One' }, { label: 'Two' }, { label: 'Three' }] }, plain: ['This is a short paragraph.', 'Here is another short one.'], analogy: { picture: 'A school timetable.', maps: [['period', 'step'], ['bell', 'signal']], breaks: 'A timetable is fixed; this is not.' }, words: [['term', 'a plain meaning']], tryIt: 'Count the bells today.', ...extra };
}
const fixtureDirs = [];
test.after(() => { for (const dir of fixtureDirs) fs.rmSync(dir, { recursive: true, force: true }); });
function makeFixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'plain-companion-'));
  fixtureDirs.push(dir);
  fs.mkdirSync(path.join(dir, "data"));
  fs.writeFileSync(path.join(dir, 'data/persona-data.js'), 'window.AI_CURRICULUM_PERSONAS = { profiles: [] };\n');
  for (const file of COURSE_FILES.slice(1, -2)) fs.writeFileSync(path.join(dir, file), '/* fixture */\n');
  fs.writeFileSync(path.join(dir, 'data/course-data.js'), FIXTURE_COURSE.replace('BODY_ONE', 'Original lesson.'));
  const writers = path.join(dir, 'writers');
  fs.mkdirSync(writers);
  fs.writeFileSync(path.join(writers, 'alpha.json'), JSON.stringify({ moduleId: 'alpha', intro: 'Alpha is about one thing. It matters.', sections: { primer: writerEntry(), one: writerEntry({ tryIt: 'Count the bells today.' }) } }, null, 1));
  fs.writeFileSync(path.join(writers, 'beta.json'), JSON.stringify({ moduleId: 'beta', intro: 'Beta is a lab. You run one thing.', sections: { primer: writerEntry(), lab: writerEntry({ askFirst: 'Ask the adult who owns the computer first, because this installs software.' }) } }, null, 1));
  return { dir, writers };
}
function run(dir, ...args) {
  const result = spawnSync(process.execPath, [path.join(root, 'scripts', 'plain-companion.mjs'), '--root', dir, ...args], { encoding: 'utf8' });
  return { status: result.status, out: result.stdout + result.stderr };
}
async function fixtureFingerprints(dir) {
  const { renderCompanionSource } = await lib();
  const { loadCourseWithCompanion } = await script();
  const course = loadCourseWithCompanion(dir, renderCompanionSource([]));
  return Object.fromEntries(course.modules.map((module) => [module.id, Object.fromEntries(module.sections.map((section) => [section.id, course.sectionFingerprint(section)]))]));
}

test('script: import assembles a deterministic, stamped data file and check passes', async () => {
  const { dir, writers } = makeFixture();
  const prints = path.join(writers, 'fingerprints-at-dump.json');
  fs.writeFileSync(prints, JSON.stringify(await fixtureFingerprints(dir)));
  const first = run(dir, 'import', writers, '--fingerprints', prints);
  assert.equal(first.status, 0, first.out);
  const generated = fs.readFileSync(path.join(dir, 'data/course-data-plain-companion.js'), 'utf8');
  assert.equal(run(dir, 'import', writers, '--fingerprints', prints).status, 0);
  assert.equal(fs.readFileSync(path.join(dir, 'data/course-data-plain-companion.js'), 'utf8'), generated, 'import is deterministic');
  assert.ok(generated.indexOf('"alpha"') < generated.indexOf('"beta"'), 'modules in course order');
  assert.match(generated, /^ {12}"basedOn": "[0-9a-f]{8}",$/m, 'one readable field per line');
  const check = run(dir, 'check');
  assert.equal(check.status, 0, check.out);
  assert.match(check.out, /4 lessons in 2 modules/);
});

test('script: import refuses writer files with basedOn, unknown sections, or duplicate keys', async () => {
  const { dir, writers } = makeFixture();
  const prints = path.join(writers, 'fingerprints-at-dump.json');
  fs.writeFileSync(prints, JSON.stringify(await fixtureFingerprints(dir)));
  fs.writeFileSync(path.join(writers, 'alpha.json'), '{"moduleId":"alpha","intro":"Hi there.","sections":{"primer":' + JSON.stringify(writerEntry()) + ',"primer":' + JSON.stringify(writerEntry()) + ',"ghost":' + JSON.stringify(writerEntry({ basedOn: 'deadbeef' })) + '}}');
  const result = run(dir, 'import', writers, '--fingerprints', prints);
  assert.equal(result.status, 1);
  assert.match(result.out, /duplicate key sections\.primer/);
  assert.match(result.out, /"ghost" is not a lesson/);
  assert.ok(!fs.existsSync(path.join(dir, 'data/course-data-plain-companion.js')), 'nothing written on refusal');
});

test('script: a lesson change makes its entry stale, stamp fixes only that entry, and there is no --all', async () => {
  const { dir, writers } = makeFixture();
  const prints = path.join(writers, 'fingerprints-at-dump.json');
  fs.writeFileSync(prints, JSON.stringify(await fixtureFingerprints(dir)));
  assert.equal(run(dir, 'import', writers, '--fingerprints', prints).status, 0);
  fs.writeFileSync(path.join(dir, 'data/course-data.js'), FIXTURE_COURSE.replace('BODY_ONE', 'Changed lesson.'));
  const check = run(dir, 'check');
  assert.equal(check.status, 1);
  assert.match(check.out, /alpha\/one/);
  assert.match(check.out, /stamp alpha\/one/);
  assert.doesNotMatch(check.out, /alpha\/primer/);
  const stale = run(dir, 'stale');
  assert.match(stale.out, /Changed lesson\./);
  assert.match(stale.out, /This is a short paragraph\./);
  assert.equal(run(dir, 'stamp', '--all').status, 2);
  const before = fs.readFileSync(path.join(dir, 'data/course-data-plain-companion.js'), 'utf8').split('\n');
  const stamped = run(dir, 'stamp', 'alpha/one', 'beta/primer');
  assert.equal(stamped.status, 0, stamped.out);
  assert.match(stamped.out, /Stamped 1: alpha\/one/);
  assert.match(stamped.out, /Already current: beta\/primer/);
  const after = fs.readFileSync(path.join(dir, 'data/course-data-plain-companion.js'), 'utf8').split('\n');
  const changed = after.map((line, index) => line !== before[index] ? index : -1).filter((index) => index >= 0);
  assert.equal(changed.length, 1, 'exactly one line changes');
  assert.match(after[changed[0]], /"basedOn"/);
  const owner = after.slice(0, changed[0]).reverse().find((line) => /^ {10}"/.test(line));
  assert.match(owner, /"one"/, 'the changed line belongs to alpha/one, not another primer');
  assert.equal(run(dir, 'check').status, 0);
});

test('script: check reports missing entries, orphans, and a missing askFirst', async () => {
  const { dir, writers } = makeFixture();
  const prints = path.join(writers, 'fingerprints-at-dump.json');
  fs.writeFileSync(prints, JSON.stringify(await fixtureFingerprints(dir)));
  fs.writeFileSync(path.join(writers, 'beta.json'), JSON.stringify({ moduleId: 'beta', intro: 'Beta is a lab.', sections: { primer: writerEntry(), lab: writerEntry() } }));
  fs.rmSync(path.join(writers, 'alpha.json'));
  assert.equal(run(dir, 'import', writers, '--fingerprints', prints).status, 0);
  fs.writeFileSync(path.join(dir, 'data/course-data.js'), FIXTURE_COURSE.replace('BODY_ONE', 'x').replace("{ id: 'primer', title: 'Beta terms', body: '<p>Terms.</p>' },", ''));
  const check = run(dir, 'check');
  assert.equal(check.status, 1);
  assert.match(check.out, /Modules without an intro \(1\):\n {2}- alpha/);
  assert.match(check.out, /alpha\/primer/);
  assert.match(check.out, /Orphan[^\n]*\n {2}- beta\/primer/);
  assert.match(check.out, /no askFirst note \(1\):\n {2}- beta\/lab/);
});

// ---- app.js renderer and search ----------------------------------------------------------------

function rendererFixture() {
  const win = loadAll(true);
  const course = win.LOCAL_AI_COURSE;
  const internals = win.LOCAL_AI_COURSE_INTERNALS;
  const module = course.modules[0];
  course.plainCompanion = { version: 1, audience: 'Ages 13 to 15', modules: { [module.id]: { intro: 'Intro <script>alert(1)</script>', sections: {
    primer: { basedOn: '00000000', plain: ['First "quoted" & <b>raw</b>.', 'Second.'], analogy: { picture: 'A <i>picture</i>.', maps: [['bell', 'signal'], ['period', 'step']], breaks: 'It breaks.' }, words: [['term', 'meaning']], tryIt: 'Try <this>.', askFirst: 'Ask first <now>.' },
    [module.sections[1].id]: { basedOn: '00000000', plain: ['One.', 'Two.'], analogy: { picture: 'P.', maps: [['a', 'b'], ['c', 'd']], breaks: 'B.' } }
  } } } };
  const steps = Array.from(internals.moduleSteps(module));
  const teen = win.AI_CURRICULUM_PERSONAS.profiles.find((profile) => profile.id === 'teenager');
  const other = win.AI_CURRICULUM_PERSONAS.profiles.find((profile) => profile.id === 'software-engineer');
  return { win, course, internals, module, steps, teen, other };
}

test('renderer: open section for the teenager lens, closed details otherwise, escaped, no inline style', () => {
  const { internals, module, steps, teen, other } = rendererFixture();
  assert.equal(teen.plainCompanion, 'open', 'the teenager lens opts in through serializable data');
  assert.equal(other.plainCompanion, undefined);
  const open = internals.plainCompanionMarkup(module, steps[0], teen);
  assert.match(open, /^<section class="plain-companion is-open" aria-labelledby="plain-companion-title">/);
  assert.match(open, /<h2 id="plain-companion-title">Plain-language version<\/h2>/);
  assert.match(open, /Written for ages 13 to 15\./);
  assert.match(open, /<h2 class="plain-companion-divider">The full lesson<\/h2>$/);
  assert.match(open, /<p class="plain-companion-intro">Intro &lt;script&gt;alert\(1\)&lt;\/script&gt;<\/p>/, 'the module intro leads on the primer step');
  assert.ok(open.indexOf('plain-companion-intro') < open.indexOf('First'), 'intro before the paragraphs');
  // Order: the module intro leads on the primer step, then the analogy (picture, mapping, where it
  // stops working), then the plain paragraphs, words, the ask-first boundary, and the try-it step it guards.
  const order = ['plain-companion-intro', '<h3>Picture it like this</h3>', 'plain-companion-map', 'Where the picture stops working', '<h3>In plain words</h3>', 'First', '<h3>Words to know</h3>', 'Ask first', 'plain-companion-adult', '<h3>Try it</h3>', 'plain-companion-divider'];
  const positions = order.map((needle) => open.indexOf(needle));
  assert.ok(positions.every((position) => position >= 0), `every part is present: ${JSON.stringify(positions)}`);
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b), 'the analogy comes before the plain paragraphs');
  assert.match(open, /First &quot;quoted&quot; &amp; &lt;b&gt;raw&lt;\/b&gt;\./);
  assert.match(open, /<dl class="plain-companion-map"><div><dt><span class="plain-companion-label">In the picture<\/span>bell<\/dt><dd><span class="plain-companion-label">In the lesson<\/span>signal<\/dd><\/div>/);
  assert.match(open, /Where the picture stops working/);
  assert.match(open, /<h3>Words to know<\/h3>/);
  assert.match(open, /<h3>Try it<\/h3><p>Try &lt;this&gt;\.<\/p>/);
  const adult = open.match(/<p class="plain-companion-adult">([^<]*)<\/p>/);
  assert.ok(adult && adult[1].split(/\s+/).length <= 28, 'one fixed adult line of at most 28 words follows the ask-first note');
  assert.match(adult[1], /warnings/);
  assert.doesNotMatch(internals.plainCompanionMarkup(module, steps[1], teen), /plain-companion-adult/, 'no ask-first note, no adult line');
  assert.match(open, /<aside class="callout warning plain-companion-ask"><h3>Ask first<\/h3>/);
  assert.doesNotMatch(open, /<script|<b>|<i>|style=/);

  for (const profile of [null, other]) {
    const closed = internals.plainCompanionMarkup(module, steps[0], profile);
    assert.match(closed, /^<details class="plain-companion"><summary>Plain-language version with an analogy \(written for ages 13 to 15\)<\/summary>/);
    assert.doesNotMatch(closed, /<details[^>]* open/);
    assert.match(closed, /<h2 id="plain-companion-title" class="sr-only">Plain-language version<\/h2>/, 'the closed form keeps the heading for assistive tech; the summary is its visible label');
    assert.ok(closed.indexOf('Picture it like this') < closed.indexOf('In plain words'), 'the same analogy-first order when closed');
    assert.ok(closed.indexOf('Ask first') < closed.indexOf('<h3>Try it</h3>'), 'the ask-first note sits before the step it guards, in the closed form too');
    assert.doesNotMatch(closed, /The full lesson|style=/);
  }
  const lesson = internals.plainCompanionMarkup(module, steps[1], teen);
  assert.doesNotMatch(lesson, /plain-companion-intro|Words to know|Try it|Ask first/, 'optional parts and the intro appear only when present');
});

test('renderer: nothing for quiz steps, missing entries, or the print view', () => {
  const { course, internals, module, steps, teen } = rendererFixture();
  assert.equal(internals.plainCompanionMarkup(module, steps.at(-1), teen), '', 'quiz step');
  assert.equal(internals.plainCompanionMarkup(module, steps[2], teen), '', 'a lesson without an entry renders nothing');
  assert.equal(internals.plainCompanionMarkup(course.modules[1], Array.from(internals.moduleSteps(course.modules[1]))[0], teen), '');
  delete course.plainCompanion;
  assert.equal(internals.plainCompanionMarkup(module, steps[0], teen), '', 'no companion data renders nothing');
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const printView = app.slice(app.indexOf('function renderPrintView'), app.indexOf('\n  }\n', app.indexOf('function renderPrintView')));
  assert.doesNotMatch(printView, /plainCompanion/, 'the print view stays the canonical record');
  const courseStep = app.slice(app.indexOf('function renderCourseStep'), app.indexOf('\n  }\n', app.indexOf('function renderCourseStep')));
  assert.match(courseStep, /lessonBodyMarkup\(module, step, profile, body\)/, 'the lesson page body goes through lessonBodyMarkup');
  const bodyBuilder = app.slice(app.indexOf('function lessonBodyMarkup'), app.indexOf('\n  }\n', app.indexOf('function lessonBodyMarkup')));
  assert.match(bodyBuilder, /var companion = plainCompanionMarkup\(module, step, profile\);/, 'which places the companion before the full lesson');
  assert.match(bodyBuilder, /return companion \+ fullLesson;/);
});

test('search: companion text finds lessons, counts more for the teenager lens, and never changes lesson-only scores', () => {
  const win = loadAll(false);
  const catalog = win.AI_CURRICULUM_PERSONAS;
  const teen = catalog.profiles.find((profile) => profile.id === 'teenager');
  const other = catalog.profiles.find((profile) => profile.id === 'software-engineer');
  const entries = [
    { moduleId: 'x', title: 'hallucination', context: '', terms: [], text: 'a model can produce a confident wrong answer. hallucination' },
    { moduleId: 'y', title: 'grounding', context: '', terms: [], text: 'grounding with citations', plain: 'sometimes it makes things up with total confidence' },
    { moduleId: 'z', title: 'zeta', context: '', terms: [], text: 'unrelated text' }
  ];
  const teenHits = catalog.rankSections(entries, 'confidence', teen);
  assert.deepEqual(JSON.stringify(teenHits.map((hit) => hit.index)), '[1]');
  const otherHits = catalog.rankSections(entries, 'confidence', other);
  assert.deepEqual(JSON.stringify(otherHits.map((hit) => hit.index)), '[1]');
  assert.ok(teenHits[0].score > otherHits[0].score, 'the teenager lens weights companion text higher');
  const withoutPlain = entries.map(({ plain, ...rest }) => rest);
  const base = catalog.rankSections(withoutPlain, 'hallucination', other).map((hit) => [hit.index, hit.score]);
  const withPlain = catalog.rankSections(entries.map((entry, index) => index === 0 ? entry : { ...entry, plain: 'nothing relevant' }), 'hallucination', other).map((hit) => [hit.index, hit.score]);
  assert.equal(JSON.stringify(withPlain), JSON.stringify(base));
  const course = win.LOCAL_AI_COURSE;
  assert.equal(typeof course.plainCompanionText, 'function');
  assert.equal(course.plainCompanionText('no-such-module', 'primer'), '');
});

test('script: check reports a picture family used in more than two section pictures of a module', async () => {
  const { dir, writers } = makeFixture();
  const course = `window.LOCAL_AI_COURSE = { modules: [ { id: 'alpha', level: 'Foundation', sections: [
    { id: 'primer', title: 'A', body: '<p>x</p>' }, { id: 'two', title: 'B', body: '<p>x</p>' }, { id: 'three', title: 'C', body: '<p>x</p>' } ] } ] };`;
  fs.writeFileSync(path.join(dir, 'data/course-data.js'), course);
  for (const file of fs.readdirSync(writers)) fs.rmSync(path.join(writers, file));
  const picture = (text) => writerEntry({ analogy: { picture: text, maps: [['a', 'b'], ['c', 'd']], breaks: 'It breaks here.' } });
  const sections = { primer: picture('A busy kitchen.'), two: picture('A chef at work.'), three: picture('A small restaurant.') };
  fs.writeFileSync(path.join(writers, 'alpha.json'), JSON.stringify({ moduleId: 'alpha', intro: 'Alpha is short. It is one thing.', sections }));
  const prints = path.join(writers, 'fp.json');
  fs.writeFileSync(prints, JSON.stringify({ alpha: await (async () => { const all = await fixtureFingerprints(dir); return all.alpha; })() }));
  assert.equal(run(dir, 'import', writers, '--fingerprints', prints).status, 0);
  const failing = run(dir, 'check');
  assert.equal(failing.status, 1);
  assert.match(failing.out, /Picture families[\s\S]*alpha: restaurant\/kitchen\/chef in primer, two, three/);
  sections.three = picture('Same kitchen as before, now with a new order.');
  fs.writeFileSync(path.join(writers, 'alpha.json'), JSON.stringify({ moduleId: 'alpha', intro: 'Alpha is short. It is one thing.', sections }));
  assert.equal(run(dir, 'import', writers, '--fingerprints', prints).status, 0);
  assert.equal(run(dir, 'check').status, 0, 'a "Same ... as before" picture is not counted');
});

test('script: import keeps the big idea and sketch in field order; check counts them; stale shows them', async () => {
  const { dir, writers } = makeFixture();
  const sketch = { form: 'flow', title: 'Three steps', caption: 'One leads to the next.', items: [{ label: 'One' }, { label: 'Two' }, { label: 'Three' }] };
  fs.writeFileSync(path.join(writers, 'alpha.json'), JSON.stringify({ moduleId: 'alpha', intro: 'Alpha is about one thing. It matters.', sections: { primer: writerEntry(), one: writerEntry({ idea: 'Small steps add up.', sketch }) } }));
  const prints = path.join(writers, 'fingerprints-at-dump.json');
  fs.writeFileSync(prints, JSON.stringify(await fixtureFingerprints(dir)));
  const imported = run(dir, 'import', writers, '--fingerprints', prints);
  assert.equal(imported.status, 0, imported.out);
  const generated = fs.readFileSync(path.join(dir, 'data/course-data-plain-companion.js'), 'utf8');
  const keys = ['"basedOn"', '"idea"', '"sketch"', '"plain"', '"analogy"', '"words"', '"tryIt"'].map((key) => generated.indexOf(key, generated.indexOf('"one": {')));
  assert.deepEqual(keys, [...keys].sort((a, b) => a - b), 'basedOn, idea, sketch, plain, analogy, words, tryIt');
  const check = run(dir, 'check');
  assert.equal(check.status, 0, check.out);
  assert.match(check.out, /4 with a big idea, 4 with a sketch/);
  fs.writeFileSync(path.join(dir, 'data/course-data.js'), FIXTURE_COURSE.replace('BODY_ONE', 'Changed lesson.'));
  const stale = run(dir, 'stale');
  assert.match(stale.out, /\[idea\] Small steps add up\./);
  assert.match(stale.out, /\[sketch\] Three steps \(flow\)/);
  assert.match(stale.out, /\[sketch\] Caption: One leads to the next\./);
  const before = fs.readFileSync(path.join(dir, 'data/course-data-plain-companion.js'), 'utf8').split('\n');
  const stamped = run(dir, 'stamp', 'alpha/one');
  assert.equal(stamped.status, 0, stamped.out);
  const after = fs.readFileSync(path.join(dir, 'data/course-data-plain-companion.js'), 'utf8').split('\n');
  const changed = after.map((line, index) => (line !== before[index] ? index : -1)).filter((index) => index >= 0);
  assert.equal(changed.length, 1, 'stamping an entry with a sketch changes only its basedOn line');
  assert.match(after[changed[0]], /"basedOn"/);
  assert.equal(run(dir, 'check').status, 0);
});

test('script: a figure-only lesson change makes its entry stale, and stale prints the lesson figure as text', async () => {
  const { dir, writers } = makeFixture();
  const { renderFiguresSource } = await import(pathToFileURL(path.join(root, 'scripts', 'lib', 'figures.mjs')).href);
  const figure = (caption) => ({ form: 'flow', title: 'Bells in order', caption, items: [{ label: 'First bell' }, { label: 'Second bell', note: 'lunch starts' }, { label: 'Last bell' }] });
  fs.writeFileSync(path.join(dir, 'data/course-data-figures.js'), renderFiguresSource([['alpha', [['one', figure('The original caption.')]]]]));
  const prints = path.join(writers, 'fingerprints-at-dump.json');
  fs.writeFileSync(prints, JSON.stringify(await fixtureFingerprints(dir)));
  assert.equal(run(dir, 'import', writers, '--fingerprints', prints).status, 0);
  assert.equal(run(dir, 'check').status, 0, 'current before the figure changes');
  // Only the figure caption changes: the lesson body is identical, so the figure lines are the only visible change.
  fs.writeFileSync(path.join(dir, 'data/course-data-figures.js'), renderFiguresSource([['alpha', [['one', figure('An edited caption.')]]]]));
  const stale = run(dir, 'stale');
  assert.equal(stale.status, 1);
  assert.match(stale.out, /alpha\/one/);
  assert.doesNotMatch(stale.out, /alpha\/primer/);
  assert.match(stale.out, /\[figure\] Bells in order \(flow\)/);
  assert.match(stale.out, /\[figure\] 2\. Second bell — lunch starts/);
  assert.match(stale.out, /\[figure\] Caption: An edited caption\./);
});
