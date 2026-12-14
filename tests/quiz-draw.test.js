const crypto = require('node:crypto');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const test = require('node:test');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');

async function loadCourseLib() {
  return import(pathToFileURL(path.join(root, 'scripts', 'lib', 'load-course.mjs')).href);
}

async function loadQuizInvariants() {
  return import(pathToFileURL(path.join(root, 'scripts', 'lib', 'quiz-invariants.mjs')).href);
}

// A minimal question object is enough to exercise quizDraw: it only reads id, level, and
// source.objective. Every fixture below omits fields (options, answer, type, ...) the draw engine
// itself never looks at.
function question(id, level, objective, extra) {
  const base = { id: id, level: level };
  if (objective !== undefined) base.source = { objective: objective };
  return Object.assign(base, extra || {});
}

test('quizDraw is deterministic for the same module, attempt, and levels', async () => {
  const { findRepositoryRoot, loadCourse } = await loadCourseLib();
  const course = loadCourse(findRepositoryRoot(root));
  const module = {
    id: 'demo-determinism',
    quizPresented: 8,
    quiz: [
      question('o0-a', 'core', 0), question('o0-b', 'core', 0), question('o0-c', 'stretch', 0), question('o0-d', 'expert', 0),
      question('o1-a', 'core', 1), question('o1-b', 'core', 1), question('o1-c', 'stretch', 1), question('o1-d', 'expert', 1),
      question('o2-a', 'core', 2), question('o2-b', 'core', 2), question('o2-c', 'stretch', 2), question('o2-d', 'expert', 2)
    ]
  };
  const first = course.quizDraw(module, 3, null).map((q) => q.id);
  const second = course.quizDraw(module, 3, null).map((q) => q.id);
  assert.deepEqual(first, second, 'the same module, attempt, and levels must draw the exact same questions in the exact same order');
});

test('a pool larger than the presented count draws a different subset across attempts', async () => {
  const { findRepositoryRoot, loadCourse } = await loadCourseLib();
  const course = loadCourse(findRepositoryRoot(root));
  const module = {
    id: 'demo-attempts',
    quizPresented: 8,
    quiz: [
      question('o0-a', 'core', 0), question('o0-b', 'core', 0), question('o0-c', 'stretch', 0), question('o0-d', 'expert', 0),
      question('o1-a', 'core', 1), question('o1-b', 'core', 1), question('o1-c', 'stretch', 1), question('o1-d', 'expert', 1),
      question('o2-a', 'core', 2), question('o2-b', 'core', 2), question('o2-c', 'stretch', 2), question('o2-d', 'expert', 2)
    ]
  };
  assert.equal(module.quiz.length, 12);
  const draws = [1, 2, 3, 4, 5].map((attempt) => course.quizDraw(module, attempt, null).map((q) => q.id).sort().join(','));
  for (const draw of draws) assert.equal(draw.split(',').length, 8, 'every attempt still presents exactly 8 questions');
  const distinctDraws = new Set(draws);
  assert.ok(distinctDraws.size > 1, 'at least two of the five attempts must draw a different set of questions from the 12-question pool');
});

test('every objective present in the filtered pool is covered by every draw', async () => {
  const { findRepositoryRoot, loadCourse } = await loadCourseLib();
  const course = loadCourse(findRepositoryRoot(root));
  const module = {
    id: 'demo-coverage',
    quizPresented: 8,
    quiz: [
      question('o0-a', 'core', 0), question('o0-b', 'core', 0), question('o0-c', 'stretch', 0), question('o0-d', 'expert', 0),
      question('o1-a', 'core', 1), question('o1-b', 'core', 1), question('o1-c', 'stretch', 1), question('o1-d', 'expert', 1),
      question('o2-a', 'core', 2), question('o2-b', 'core', 2), question('o2-c', 'stretch', 2), question('o2-d', 'expert', 2)
    ]
  };
  for (let attempt = 1; attempt <= 20; attempt += 1) {
    const draw = course.quizDraw(module, attempt, null);
    const objectives = new Set(draw.map((q) => q.source.objective));
    assert.deepEqual([...objectives].sort(), [0, 1, 2], `attempt ${attempt} (no lens) must cover every objective`);
    const coreDraw = course.quizDraw(module, attempt, ['core']);
    const coreObjectives = new Set(coreDraw.map((q) => q.source.objective));
    assert.deepEqual([...coreObjectives].sort(), [0, 1, 2], `attempt ${attempt} (core lens) must still cover every objective, since every objective has a core question`);
  }
});

test('a one-question objective is always included, and the draw never exceeds what an objective can supply', async () => {
  const { findRepositoryRoot, loadCourse } = await loadCourseLib();
  const course = loadCourse(findRepositoryRoot(root));
  // Objective 0 has only one question in the whole pool; objective 1 has eleven. A naive equal or
  // careless split could try to allocate more than one slot to objective 0, which does not exist —
  // the draw must always-include that single question rather than drop it or duplicate it.
  const quiz = [question('thin-0', 'core', 0)];
  for (let index = 0; index < 11; index += 1) quiz.push(question('rich-1-' + index, index % 3 === 0 ? 'stretch' : 'core', 1));
  const module = { id: 'demo-thin-objective', quizPresented: 8, quiz: quiz };
  for (let attempt = 1; attempt <= 20; attempt += 1) {
    const draw = course.quizDraw(module, attempt, null);
    assert.equal(draw.length, 8, `attempt ${attempt} must present exactly 8 questions`);
    assert.ok(draw.some((q) => q.id === 'thin-0'), `attempt ${attempt} must always include objective 0's only question`);
    const ids = draw.map((q) => q.id);
    assert.equal(new Set(ids).size, ids.length, `attempt ${attempt} must not draw the same question twice`);
  }
});

test('the level-floor correction adds a stretch question when a naive top-N draw would omit one', async () => {
  const { findRepositoryRoot, loadCourse } = await loadCourseLib();
  const course = loadCourse(findRepositoryRoot(root));
  const quiz = [];
  for (let index = 0; index < 20; index += 1) quiz.push(question('core-' + index, 'core'));
  quiz.push(question('the-only-stretch', 'stretch'));
  const module = { id: 'demo-level-floor', quizPresented: 8, quiz: quiz };
  let sawStretch = 0;
  for (let attempt = 1; attempt <= 20; attempt += 1) {
    const draw = course.quizDraw(module, attempt, null);
    assert.equal(draw.length, 8);
    const stretchCount = draw.filter((q) => q.level === 'stretch').length;
    const coreCount = draw.filter((q) => q.level === 'core').length;
    assert.ok(stretchCount >= 1, `attempt ${attempt} must include the one stretch question the pool can supply`);
    assert.ok(coreCount >= 3, `attempt ${attempt} must keep at least three core questions while fixing the stretch minimum`);
    if (stretchCount >= 1) sawStretch += 1;
  }
  assert.equal(sawStretch, 20, 'the level-floor pass must succeed on every attempt, not just a lucky few');
});

test('a pool with no stretch question at all is left with zero stretch, without looping or throwing', async () => {
  const { findRepositoryRoot, loadCourse } = await loadCourseLib();
  const course = loadCourse(findRepositoryRoot(root));
  const quiz = [];
  for (let index = 0; index < 10; index += 1) quiz.push(question('core-only-' + index, 'core'));
  const module = { id: 'demo-no-stretch-available', quizPresented: 8, quiz: quiz };
  const draw = course.quizDraw(module, 1, null);
  assert.equal(draw.length, 8);
  assert.equal(draw.filter((q) => q.level === 'stretch').length, 0, 'the level floor cannot manufacture a level the pool never had');
});

test('options are never reordered: quizDraw returns the same question object references, never copies', async () => {
  const { findRepositoryRoot, loadCourse } = await loadCourseLib();
  const course = loadCourse(findRepositoryRoot(root));
  const pool = [
    question('q1', 'core', 0, { options: ['a', 'b', 'c'] }),
    question('q2', 'core', 0, { options: ['a', 'b', 'c'] }),
    question('q3', 'stretch', 1, { options: ['a', 'b', 'c'] }),
    question('q4', 'expert', 1, { options: ['a', 'b', 'c'] })
  ];
  const module = { id: 'demo-references', quizPresented: 4, quiz: pool };
  const draw = course.quizDraw(module, 1, null);
  assert.equal(draw.length, 4);
  for (const drawn of draw) {
    const original = pool.find((candidate) => candidate.id === drawn.id);
    assert.equal(drawn, original, 'the drawn question must be the exact same object, not a clone');
    assert.equal(drawn.options, original.options, 'the options array reference (and therefore its order) must never change');
  }
});

test('when the presented count equals the pool size, the draw returns every pool question (only the order may vary)', async () => {
  const { findRepositoryRoot, loadCourse } = await loadCourseLib();
  const course = loadCourse(findRepositoryRoot(root));
  const pool = [
    question('a', 'core', 0), question('b', 'core', 0), question('c', 'stretch', 1), question('d', 'expert', 1)
  ];
  const module = { id: 'demo-presented-equals-pool', quizPresented: 4, quiz: pool };
  const draw = course.quizDraw(module, 7, null);
  // Array.from (this realm's, not the sandboxed course object's) turns the returned array into a
  // plain native array before comparing, since quizDraw's array literals belong to the vm context
  // data/course-data-quiz-bank.js was loaded into and deepEqual treats cross-realm arrays as unequal.
  assert.deepEqual(Array.from(draw, (q) => q.id).sort(), Array.from(pool, (q) => q.id).sort(), 'every pool question must appear exactly once');
  assert.equal(draw.length, pool.length);
});

test('the lens composition formula scales the draw count to the level-filtered pool', async () => {
  const { findRepositoryRoot, loadCourse } = await loadCourseLib();
  const course = loadCourse(findRepositoryRoot(root));
  const quiz = [
    question('o0-a', 'core', 0), question('o0-b', 'core', 0), question('o0-c', 'stretch', 0), question('o0-d', 'core', 0),
    question('o1-a', 'core', 1), question('o1-b', 'core', 1), question('o1-c', 'stretch', 1), question('o1-d', 'core', 1),
    question('o2-a', 'core', 2), question('o2-b', 'core', 2), question('o2-c', 'stretch', 2), question('o2-d', 'core', 2)
  ];
  const module = { id: 'demo-composition', quizPresented: 8, quiz: quiz };
  // drawCount = min(pool.length, ceil(presented * pool.length / module.quiz.length))
  // core-only: pool=9 (3 per objective), ceil(8*9/12) = ceil(6) = 6
  assert.equal(course.quizDraw(module, 1, ['core']).length, 6);
  // core+stretch: pool=12 (the whole pool), ceil(8*12/12) = 8
  assert.equal(course.quizDraw(module, 1, ['core', 'stretch']).length, 8);
  // a level absent from the pool (expert) falls back to the whole pool, same as no lens at all
  assert.equal(course.quizDraw(module, 1, ['expert']).length, course.quizDraw(module, 1, null).length);
});

test('quizDraw on the real, loaded course presents exactly quizPresentedCount questions for every module, for attempts 1 through 5', async () => {
  const { findRepositoryRoot, loadCourse } = await loadCourseLib();
  const course = loadCourse(findRepositoryRoot(root));
  assert.ok(course.modules.length > 0);
  for (const module of course.modules) {
    const expected = course.quizPresentedCount(module);
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      const draw = course.quizDraw(module, attempt, null);
      assert.equal(draw.length, expected, `${module.id} attempt ${attempt} should present ${expected} questions`);
      assert.equal(new Set(draw.map((q) => q.id)).size, draw.length, `${module.id} attempt ${attempt} must not repeat a question`);
      for (const drawnQuestion of draw) assert.ok(module.quiz.includes(drawnQuestion), `${module.id} attempt ${attempt} must only draw from its own pool`);
    }
  }
});

test('validateQuizBank warns (strict mode) about two same-objective questions whose stems read as near-duplicates', async () => {
  const { findRepositoryRoot, loadCourse } = await loadCourseLib();
  const { validateQuizBank } = await loadQuizInvariants();
  const course = loadCourse(findRepositoryRoot(root));
  const duplicateModule = {
    id: 'demo-near-duplicates',
    objectives: ['Explain what happens when the KV cache runs out of room during generation'],
    sections: [{ id: 'kv-limits' }],
    quiz: [
      { id: 'q1', question: 'What happens when the KV cache runs out of memory during generation?', source: { moduleId: 'demo-near-duplicates', sectionId: 'kv-limits', objective: 0 } },
      { id: 'q2', question: 'What happens when the KV cache runs out of space during generation?', source: { moduleId: 'demo-near-duplicates', sectionId: 'kv-limits', objective: 0 } }
    ]
  };
  const report = validateQuizBank({ modules: [duplicateModule], quizDraw: course.quizDraw, quizPresentedCount: course.quizPresentedCount }, { strict: true });
  const duplicateWarnings = report.warnings.filter((warning) => warning.includes('near-duplicate'));
  assert.equal(duplicateWarnings.length, 1, 'the two near-identical stems in the same objective should raise exactly one near-duplicate warning');
  assert.match(duplicateWarnings[0], /q2.*near-duplicate of q1/);

  const distinctModule = {
    id: 'demo-distinct-stems',
    objectives: ['Explain two unrelated ideas'],
    sections: [{ id: 'a' }],
    quiz: [
      { id: 'r1', question: 'What happens when the KV cache runs out of memory during generation?', source: { moduleId: 'demo-distinct-stems', sectionId: 'a', objective: 0 } },
      { id: 'r2', question: 'Why does quantizing weights to 4 bits change perplexity on a held-out set?', source: { moduleId: 'demo-distinct-stems', sectionId: 'a', objective: 0 } }
    ]
  };
  const distinctReport = validateQuizBank({ modules: [distinctModule], quizDraw: course.quizDraw, quizPresentedCount: course.quizPresentedCount }, { strict: true });
  assert.equal(distinctReport.warnings.filter((warning) => warning.includes('near-duplicate')).length, 0, 'genuinely different stems must not be flagged');
});

// --- per-browser draw salt (optional 4th argument; see docs/QUIZ-POOL.md) ---

function saltFixtureModule(id) {
  return {
    id: id,
    quizPresented: 8,
    quiz: [
      question('o0-a', 'core', 0), question('o0-b', 'core', 0), question('o0-c', 'stretch', 0), question('o0-d', 'expert', 0),
      question('o1-a', 'core', 1), question('o1-b', 'core', 1), question('o1-c', 'stretch', 1), question('o1-d', 'expert', 1),
      question('o2-a', 'core', 2), question('o2-b', 'core', 2), question('o2-c', 'stretch', 2), question('o2-d', 'expert', 2)
    ]
  };
}

test('an omitted, empty, or non-string salt draws exactly what the unsalted draw always drew', async () => {
  const { findRepositoryRoot, loadCourse } = await loadCourseLib();
  const course = loadCourse(findRepositoryRoot(root));
  const module = saltFixtureModule('demo-salt-absent');
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    const baseline = course.quizDraw(module, attempt, null).map((q) => q.id);
    assert.deepEqual(course.quizDraw(module, attempt, null, '').map((q) => q.id), baseline, 'an empty salt must be the unsalted draw');
    assert.deepEqual(course.quizDraw(module, attempt, null, undefined).map((q) => q.id), baseline, 'undefined must be the unsalted draw');
    assert.deepEqual(course.quizDraw(module, attempt, null, 42).map((q) => q.id), baseline, 'a non-string salt is ignored, never coerced');
  }
});

test('the same salt reproduces a draw and different salts draw different first attempts', async () => {
  const { findRepositoryRoot, loadCourse } = await loadCourseLib();
  const course = loadCourse(findRepositoryRoot(root));
  const module = saltFixtureModule('demo-salt-varies');
  const withA = course.quizDraw(module, 1, null, 'aaaaaaaaaaaaaaaa').map((q) => q.id);
  assert.deepEqual(course.quizDraw(module, 1, null, 'aaaaaaaaaaaaaaaa').map((q) => q.id), withA, 'the same salt, module, attempt, and levels must reproduce the draw exactly (a reload mid-attempt)');
  // Over a handful of salts the first attempt must not always be the same 8 of 12: that is the whole
  // point of the salt. Sorted ids are compared so ordering differences alone do not count.
  const salts = ['aaaaaaaaaaaaaaaa', 'bbbbbbbbbbbbbbbb', '0123456789abcdef', 'fedcba9876543210', 'deadbeefdeadbeef', '00000000ffffffff'];
  const sets = new Set(salts.map((salt) => course.quizDraw(module, 1, null, salt).map((q) => q.id).sort().join(',')));
  assert.ok(sets.size > 1, 'six different salts must produce at least two different first-attempt question sets');
});

test('every strict draw invariant still holds for random salts across the real course, every lens, and attempts 1-10', async () => {
  const { findRepositoryRoot, loadCourse } = await loadCourseLib();
  const { validateQuizBank } = await loadQuizInvariants();
  const course = loadCourse(findRepositoryRoot(root));
  const personaSandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'data/persona-data.js'), 'utf8'), personaSandbox, { filename: 'data/persona-data.js' });
  const personas = personaSandbox.window.AI_CURRICULUM_PERSONAS;
  const personaQuizLevels = (personas.profiles || []).map((profile) => profile.quizLevels).filter(Array.isArray);
  assert.ok(personaQuizLevels.length > 0, 'the persona catalog must supply lens level sets');
  // The salt only changes hash inputs; objective coverage, the level floors, type diversity, and the
  // exact count are structural guarantees of the algorithm and must survive ANY salt. Run the
  // validator's own simulation, with the draw bound to a salt, over many random salts.
  for (let round = 0; round < 12; round += 1) {
    const salt = crypto.randomBytes(8).toString('hex');
    const salted = {
      modules: course.modules,
      quizPresentedCount: course.quizPresentedCount,
      quizDrawCount: course.quizDrawCount,
      quizDraw: (module, attempt, levels) => course.quizDraw(module, attempt, levels, salt)
    };
    const report = validateQuizBank(salted, { strict: true, personaQuizLevels, simulateAttempts: 10 });
    assert.deepEqual(report.errors, [], `salt ${salt} broke a strict draw invariant:\n${report.errors.join('\n')}`);
    for (const module of course.modules) {
      for (const levels of [null, ...personaQuizLevels]) {
        assert.equal(course.quizDraw(module, 1, levels, salt).length, course.quizDrawCount(module, levels), `salt ${salt}: quizDrawCount must still equal the salted draw length for ${module.id} ${JSON.stringify(levels)}`);
      }
    }
  }
});
