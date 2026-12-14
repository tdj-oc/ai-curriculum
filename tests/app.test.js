const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');

// Must match the XAPI_EXT namespace constant in lms-adapters.js.
const XAPI_EXT = 'https://tdj-oc.github.io/ai-curriculum/xapi/';
const source = fs.readFileSync(path.resolve(__dirname, '..', 'app.js'), 'utf8');
const sandbox = { window: { LOCAL_AI_COURSE: { modules: [] } } };
vm.runInNewContext(source, sandbox, { filename: 'app.js' });
const calculate = sandbox.window.LOCAL_AI_COURSE_INTERNALS.calculateLabMetrics;

function metrics(values) {
  return Object.fromEntries(Array.from(calculate(values), (entry) => Array.from(entry)));
}

test('weight-memory lab computes raw size and quantization ratio', () => {
  const result = metrics({ params: 7, bits: 4 });
  assert.equal(result['raw weights'], '3.50 GB');
  assert.equal(result['smaller than the 16-bit original by'], '4.0×');
});

test('course time formatter reports hours and remaining minutes', () => {
  const internals = sandbox.window.LOCAL_AI_COURSE_INTERNALS;
  assert.equal(internals.formatCourseDuration(2090), '34h 50m');
  assert.equal(internals.formatCourseDuration(120), '2h');
});

test('KV lab implements the exact K+V layer/head/context formula', () => {
  const result = metrics({ layers: 32, 'kv-heads': 8, 'head-dim': 128, context: 8192, bytes: 2, concurrency: 1 });
  assert.equal(result['KV per token'], '128 KiB');
  assert.equal(result['active KV total'], '1.00 GiB');
});

test('context lab accounts for every budget category and reports overflow', () => {
  const fitting = metrics({ system: 500, history: 2000, retrieval: 1500, output: 1000, window: 8192 });
  assert.equal(fitting['budget used'], '5,000 tokens');
  assert.equal(fitting.headroom, '3,192 tokens');
  const overflow = metrics({ system: 1000, history: 4000, retrieval: 3000, output: 2000, window: 8192 });
  assert.equal(overflow['over budget'], '1,808 tokens');
});

test('capability and adapter labs produce scenario-specific metrics', () => {
  const capability = metrics({ references: 3, tools: 2, steps: 8 });
  assert.equal(capability['at most (tool calls)'], '16');
  const adapter = metrics({ 'training-samples': 1000, epochs: 3, 'adapter-rank': 16 });
  assert.equal(adapter['sample exposures'], '3,000');
  assert.notEqual(adapter['overfit signal'], 'exploratory');
});

test('temperature lab visibly sharpens a fixed logit distribution', () => {
  const low = Number(metrics({ temperature: 0.3 })['top-token probability'].replace('%', ''));
  const high = Number(metrics({ temperature: 1.5 })['top-token probability'].replace('%', ''));
  assert.ok(low > high);
});

test('first-run, evaluation, and architecture labs use their own decision rules', () => {
  const firstRun = metrics({ verified: 1, template: 1, stop: 0, bound: 1 });
  assert.equal(firstRun['gates passed'], '3 / 4');
  assert.equal(firstRun['next gate'], 'cancel path');

  const evaluation = metrics({ n: 100, base: 92, candidate: 89 });
  assert.equal(evaluation['baseline pass rate'], '92.0%');
  assert.equal(evaluation['quality delta'], '-3.0 points');
  const invalidEvaluation = metrics({ n: 20, base: 92, candidate: 89 });
  assert.equal(invalidEvaluation['input error'], 'passes exceed cases');
  assert.equal(invalidEvaluation['baseline pass rate'], undefined);

  const architecture = metrics({ vision: 1, embedding: 0, stream: 1, capacity: 0 });
  assert.equal(architecture['candidate families'], 'VLM + decoder');
});

test('training and RAG labs calculate effective work and retrieval fan-out', () => {
  const training = metrics({ examples: 10_000, batch: 8, accumulation: 4, epochs: 3 });
  assert.equal(training['effective batch'], '32 examples');
  assert.equal(training['optimizer steps'], '939');
  assert.equal(training['sample exposures'], '30,000');

  const rag = metrics({ documents: 500, 'chunks-per-doc': 6, 'top-k': 20, 'rerank-k': 5 });
  assert.equal(rag['indexed chunks'], '3,000');
  assert.equal(rag['reranked into context'], '5');
});

test('performance lab separates aggregate bandwidth ceiling from per-sequence share', () => {
  const result = metrics({ 'model-size': 8, bandwidth: 800, utilization: 75, concurrency: 4 });
  assert.equal(result['bandwidth ceiling'], '75.0 tok/s');
  assert.equal(result['if requests take turns (no batching), each gets'], '18.8 tok/s');
});

test('diagram rendering binds concrete data and respects branch-aware trace order', () => {
  const traceSandbox = { window: {} };
  for (const filename of [
    'data/course-data.js', 'data/course-data-practical.js', 'data/course-data-advanced.js',
    'data/course-data-hosting-labs.js', 'data/course-data-hardware-practicals.js',
    'data/course-data-primers.js', 'data/course-data-math-notes.js',
    'data/course-data-flow-examples.js', 'data/course-data-figures.js', 'data/course-data-resources.js', 'data/course-data-quiz-bank.js', 'data/course-data-plain-companion.js', 'data/course-data-lens-examples.js', 'app.js'
  ]) {
    vm.runInNewContext(fs.readFileSync(path.resolve(__dirname, '..', filename), 'utf8'), traceSandbox, { filename });
  }
  const harnesses = traceSandbox.window.LOCAL_AI_COURSE.modules.find((module) => module.id === 'harness-instructions-mcp');
  const mcp = harnesses.sections.find((section) => section.id === 'mcp').diagram;
  const rendered = traceSandbox.window.LOCAL_AI_COURSE_INTERNALS.renderDiagram(mcp, 'mcp');
  assert.match(rendered, /data-flow-order="0,1,2,3,5,4"/);
  assert.match(rendered, /Practical example with data/);
  assert.match(rendered, /data-trace-input="[^"]+"/);
  assert.match(rendered, /data-trace-action="[^"]+"/);
  assert.match(rendered, /data-trace-output="[^"]+"/);
  const staticTrace = rendered.slice(rendered.indexOf('<ol class="diagram-key">'));
  assert.ok(staticTrace.indexOf('Audit boundary') < staticTrace.indexOf('Model'), 'static trace should follow the actual join before the model');
});

test('lesson routes move from terms through lessons, quiz, and the next module', () => {
  const routeSandbox = { window: {} };
  for (const filename of [
    'data/course-data.js', 'data/course-data-practical.js', 'data/course-data-advanced.js',
    'data/course-data-hosting-labs.js', 'data/course-data-hardware-practicals.js', 'data/course-data-primers.js', 'data/course-data-math-notes.js',
    'data/course-data-flow-examples.js', 'data/course-data-figures.js', 'data/course-data-resources.js', 'data/course-data-quiz-bank.js', 'data/course-data-plain-companion.js', 'data/course-data-lens-examples.js', 'app.js'
  ]) {
    vm.runInNewContext(fs.readFileSync(path.resolve(__dirname, '..', filename), 'utf8'), routeSandbox, { filename });
  }
  const course = routeSandbox.window.LOCAL_AI_COURSE;
  const internals = routeSandbox.window.LOCAL_AI_COURSE_INTERNALS;
  const first = course.modules[0];
  const second = course.modules[1];
  const firstSteps = Array.from(internals.moduleSteps(first));

  assert.equal(firstSteps[0].id, 'primer');
  assert.equal(firstSteps[0].type, 'lesson');
  assert.equal(firstSteps.at(-1).type, 'quiz');
  assert.equal(internals.stepRoute(first, firstSteps[0]), '#/module/mental-model/lesson/primer');
  assert.equal(internals.stepRoute(first, firstSteps.at(-1)), '#/module/mental-model/quiz');

  const legacy = internals.parseCourseRoute('#/module/mental-model');
  assert.equal(legacy.step.id, 'primer', 'legacy module routes should open terms first');
  const lesson = internals.parseCourseRoute('#/module/mental-model/lesson/pipeline');
  assert.equal(lesson.step.id, 'pipeline');
  assert.equal(internals.parseCourseRoute('#/module/mental-model/quiz').step.type, 'quiz');
  assert.equal(internals.parseSiteRoute('#/privacy').viewId, 'privacyView');
  assert.equal(internals.parseSiteRoute('#/skills/').headingId, 'skillsTitle');
  assert.equal(internals.parseSiteRoute('#/module/mental-model'), null);

  const quizAfterLastLesson = internals.adjacentCourseStep(first, firstSteps.at(-2), 1);
  assert.equal(quizAfterLastLesson.step.type, 'quiz');
  const nextModule = internals.adjacentCourseStep(first, firstSteps.at(-1), 1);
  assert.equal(nextModule.module.id, second.id);
  assert.equal(nextModule.step.id, 'primer');
  const priorQuiz = internals.adjacentCourseStep(second, Array.from(internals.moduleSteps(second))[0], -1);
  assert.equal(priorQuiz.module.id, first.id);
  assert.equal(priorQuiz.step.type, 'quiz');
});

test('lesson shortcuts require a deliberate modifier chord and preserve browser history keys', () => {
  const shortcutDirection = sandbox.window.LOCAL_AI_COURSE_INTERNALS.lessonShortcutDirection;
  const shortcut = (key, overrides = {}) => shortcutDirection({
    key,
    altKey: true,
    shiftKey: true,
    ctrlKey: false,
    metaKey: false,
    repeat: false,
    ...overrides
  });

  assert.equal(shortcut('ArrowLeft'), -1);
  assert.equal(shortcut('ArrowRight'), 1);
  assert.equal(shortcut('ArrowLeft', { shiftKey: false }), 0, 'Alt+Left remains available for browser history');
  assert.equal(shortcut('ArrowRight', { repeat: true }), 0, 'holding the chord must not skip several lessons');
  assert.equal(shortcut('ArrowRight', { metaKey: true }), 0);
});

test('shortcut labels match the learner operating system without changing the keys', () => {
  const labels = sandbox.window.LOCAL_AI_COURSE_INTERNALS.platformShortcutLabels;
  assert.deepEqual({ ...labels('Win32', 0) }, { command: 'Ctrl K', alternate: 'Alt' });
  assert.deepEqual({ ...labels('Linux x86_64', 0) }, { command: 'Ctrl K', alternate: 'Alt' });
  assert.deepEqual({ ...labels('MacIntel', 0) }, { command: '⌘ K', alternate: 'Option' });
  assert.deepEqual({ ...labels('iPhone', 5) }, { command: '⌘ K', alternate: 'Option' });
});

test('quiz result records count valid saved answers without storing question text', () => {
  const internals = sandbox.window.LOCAL_AI_COURSE_INTERNALS;
  const module = {
    id: 'demo',
    quiz: [
      { id: 'q1', answer: 1, options: ['A', 'B', 'C'] },
      { id: 'q2', answer: 0, options: ['A', 'B', 'C'] },
      { id: 'q3', answer: 2, options: ['A', 'B', 'C'] }
    ]
  };
  const answers = { 'demo:q1': 1, 'demo:q2': 2, 'demo:q3': 9, 'demo:q9': 0, 'other:q1': 0 };
  assert.deepEqual({ ...internals.quizResultFor(module, answers) }, { answered: 2, correct: 1, total: 3 });
  assert.deepEqual({ ...internals.quizResultFor(module, answers, [module.quiz[0]]) }, { answered: 1, correct: 1, total: 1 }, 'a lens can present a subset');

  const record = { ...internals.quizRecordFor(module, answers, 3, '2026-08-30T12:00:00.000Z') };
  assert.deepEqual(record, {
    moduleId: 'demo', attempt: 3, answered: 2, correct: 1, total: 3, updatedAt: '2026-08-30T12:00:00.000Z', levels: ''
  });
  assert.equal('question' in record, false);
  assert.equal('options' in record, false);
});

test('modulePassed applies the existing 80% completion rule to the current record or any history entry', () => {
  const internals = sandbox.window.LOCAL_AI_COURSE_INTERNALS;
  const withQuiz = { id: 'a', quiz: [{ id: 'q1' }, { id: 'q2' }] };
  const noQuiz = { id: 'b', quiz: [] };

  assert.equal(internals.modulePassed(noQuiz, {}, []), true, 'a module without quiz questions is always passed');
  assert.equal(internals.modulePassed(withQuiz, {}, []), false, 'no attempt at all is not passed');
  assert.equal(internals.modulePassed(withQuiz, { a: { moduleId: 'a', attempt: 1, answered: 2, correct: 1, total: 2 } }, []), false, 'below 80% does not pass');
  assert.equal(internals.modulePassed(withQuiz, { a: { moduleId: 'a', attempt: 1, answered: 1, correct: 1, total: 2 } }, []), false, 'an incomplete attempt does not pass even at 100% of what was answered');
  assert.equal(internals.modulePassed(withQuiz, { a: { moduleId: 'a', attempt: 1, answered: 2, correct: 2, total: 2 } }, []), true, '100% passes');
  assert.equal(internals.modulePassed(withQuiz, {}, [{ moduleId: 'a', attempt: 1, answered: 2, correct: 2, total: 2 }]), true, 'a passing history entry counts even without a current record');
  assert.equal(
    internals.modulePassed(withQuiz, { a: { moduleId: 'a', attempt: 2, answered: 1, correct: 0, total: 2 } }, [{ moduleId: 'a', attempt: 1, answered: 2, correct: 2, total: 2 }]),
    true,
    'a later failed retry does not erase an earlier pass, matching "retries are allowed and expected"'
  );
});

test('firstUnpassedModuleIndex finds the earliest gate in an ordered module list', () => {
  const internals = sandbox.window.LOCAL_AI_COURSE_INTERNALS;
  const a = { id: 'a', quiz: [{ id: 'q1' }] };
  const b = { id: 'b', quiz: [{ id: 'q1' }] };
  const c = { id: 'c', quiz: [] };
  const list = [a, b, c];

  assert.equal(internals.firstUnpassedModuleIndex(list, {}, []), 0, 'the first module gates everything after it until passed');
  assert.equal(internals.firstUnpassedModuleIndex(list, { a: { moduleId: 'a', attempt: 1, answered: 1, correct: 1, total: 1 } }, []), 1);
  assert.equal(
    internals.firstUnpassedModuleIndex(list, { a: { moduleId: 'a', attempt: 1, answered: 1, correct: 1, total: 1 }, b: { moduleId: 'b', attempt: 1, answered: 1, correct: 1, total: 1 } }, []),
    -1,
    'passing every quiz-bearing module (module c has none) leaves nothing gated'
  );
  assert.equal(internals.firstUnpassedModuleIndex([], {}, []), -1, 'an empty list has nothing to gate');
});

test('renderQuizQuestion embeds per-option and per-reason notes statically for CSS to reveal once graded', () => {
  const internals = sandbox.window.LOCAL_AI_COURSE_INTERNALS;
  const mcQuestion = {
    id: 'q1', question: 'Which option is correct?', answer: 1, options: ['Wrong one', 'Right one', 'Also wrong'],
    optionNotes: ['Not this: it skips the check.', 'Correct: it applies the check every time.', 'Not this: it only works sometimes.']
  };
  const markup = internals.renderQuizQuestion(mcQuestion, 0, 'demo', {});
  assert.equal((markup.match(/class="quiz-option-note"/g) || []).length, 3, 'every option with a note gets a note element');
  assert.match(markup, /Correct: it applies the check every time\./);
  assert.match(markup, /Not this: it skips the check\./);

  const scenario = {
    id: 'q2', type: 'scenario', question: 'What should you do?', scenario: 'A production incident is unfolding and needs a decision.',
    options: ['Roll back', 'Push forward'], answer: 0,
    optionNotes: ['Correct: rolling back restores a known-good state.', 'Not this: pushing forward risks compounding the incident.'],
    reasons: ['It is faster', 'It is reversible'], reasonAnswer: 1,
    reasonNotes: ['Not this: speed is not the deciding factor here.', 'Correct: reversibility is what makes rollback the safe default.']
  };
  const scenarioMarkup = internals.renderQuizQuestion(scenario, 0, 'demo', {});
  assert.equal((scenarioMarkup.match(/class="quiz-option-note"/g) || []).length, 4, 'both the action tier and the reason tier get notes');
  assert.match(scenarioMarkup, /Correct: reversibility is what makes rollback the safe default\./);

  const noNotesMarkup = internals.renderQuizQuestion({ id: 'q3', question: 'A plain question here?', answer: 0, options: ['a', 'b', 'c'] }, 0, 'demo', {});
  assert.doesNotMatch(noNotesMarkup, /quiz-option-note/, 'a question without optionNotes renders no note elements');
});

test('a graded quiz card renders its own bottom navigation row for restore and Show all', () => {
  const internals = sandbox.window.LOCAL_AI_COURSE_INTERNALS;
  const module = {
    id: 'demo',
    quiz: [
      { id: 'q1', question: 'First question?', answer: 0, options: ['A', 'B'] },
      { id: 'q2', question: 'Second question?', answer: 1, options: ['A', 'B'] }
    ]
  };
  const markup = internals.renderQuiz(module);
  assert.equal((markup.match(/class="quiz-bottom-nav"/g) || []).length, 2, 'every question card gets its own bottom row, present from the start');
  assert.equal((markup.match(/class="quiz-bottom-nav"[^>]* hidden>/g) || []).length, 2, 'the bottom row stays hidden until the question is graded');
  assert.match(markup, /class="quiz-bottom-nav"[^]*?data-quiz-action="next"/, 'the bottom row reuses the stepper Next action');
  assert.match(markup, /Next question/, 'the first question is not the last, so its bottom Next reads "Next question"');
  const lastCard = markup.slice(markup.lastIndexOf('data-question="1"'));
  assert.match(lastCard, /data-quiz-action="prev"/, 'a later question also gets a bottom Previous control');
  assert.match(lastCard, />Finish</, 'the last question\'s bottom row reads Finish');
});

test('renderQuiz shows one question at a time with a stepper and keeps every fieldset in the DOM', () => {
  const internals = sandbox.window.LOCAL_AI_COURSE_INTERNALS;
  const module = {
    id: 'demo',
    quiz: [
      { id: 'q1', question: 'First question?', answer: 0, options: ['A', 'B'] },
      { id: 'q2', question: 'Second question?', answer: 1, options: ['A', 'B'] },
      { id: 'q3', question: 'Third question?', answer: 0, options: ['A', 'B'] }
    ]
  };
  const markup = internals.renderQuiz(module);
  const fieldsetCount = (markup.match(/<fieldset class="quiz-question/g) || []).length;
  assert.equal(fieldsetCount, 3, 'every question stays in the DOM for restore and grading logic');
  const hiddenCount = (markup.match(/<fieldset class="quiz-question[^>]* hidden>/g) || []).length;
  assert.equal(hiddenCount, 2, 'only the first question is visible by default');
  assert.match(markup, /class="quiz-stepper" data-quiz-total="3"/);
  assert.match(markup, /Question 1 of 3/);
  assert.match(markup, /data-quiz-action="prev" disabled/, 'previous is disabled on question 1');
  assert.match(markup, /data-quiz-action="jump" data-quiz-jump="0"/);
  assert.match(markup, /data-quiz-action="jump" data-quiz-jump="2"/);
  assert.match(markup, /data-quiz-action="show-all"/);
});

test('stored quiz history rejects impossible or unknown result shapes', () => {
  const normalize = sandbox.window.LOCAL_AI_COURSE_INTERNALS.normalizeQuizRecord;
  const module = { id: 'demo', quiz: [{ id: 'a', options: ['A', 'B'], answer: 0 }, { id: 'b', options: ['A', 'B'], answer: 1 }] };
  assert.deepEqual({ ...normalize({ moduleId: 'wrong', attempt: 1, answered: 1, correct: 1, total: 99, updatedAt: '2026-08-30T12:00:00.000Z' }, module) }, {
    moduleId: 'demo', attempt: 1, answered: 1, correct: 1, total: 2, updatedAt: '2026-08-30T12:00:00.000Z', levels: ''
  });
  assert.equal(normalize({ attempt: 1, answered: 1, correct: 1, total: 1 }, module).total, 1, 'a smaller presented total is preserved');
  assert.equal(normalize({ attempt: 0, answered: 1, correct: 1 }, module), null);
  assert.equal(normalize({ attempt: 1, answered: 3, correct: 1 }, module), null);
  assert.equal(normalize({ attempt: 1, answered: 1, correct: 2 }, module), null);
});

test('a stored record clamps to the presented count, not the (possibly larger) question pool', () => {
  // Once a module's pool grows past its presented count (see docs/QUIZ-POOL.md), an old record must
  // still be clamped to what one attempt actually shows, never to the whole pool.
  const fullSandbox = loadFullSandbox();
  const internals = fullSandbox.window.LOCAL_AI_COURSE_INTERNALS;
  const quiz = [];
  for (let index = 0; index < 12; index += 1) quiz.push({ id: 'q' + index, options: ['A', 'B'], answer: 0 });
  const module = { id: 'demo-pool-clamp', quizPresented: 8, quiz };
  assert.equal(internals.presentedCountFor(module), 8);
  assert.equal(internals.normalizeQuizRecord({ attempt: 1, answered: 8, correct: 8, total: 12 }, module).total, 8, 'a total claiming the whole 12-question pool clamps down to the 8 presented');
  assert.equal(internals.normalizeQuizRecord({ attempt: 1, answered: 8, correct: 8, total: 8 }, module).total, 8, 'a total matching the presented count is preserved');
  assert.equal(internals.normalizeQuizRecord({ attempt: 1, answered: 5, correct: 5, total: 5 }, module).total, 5, 'a smaller presented total (an earlier lens) is preserved');
});

test('the quiz intro names the presented count and, once the pool exceeds it, notes that a new attempt may draw differently', () => {
  const fullSandbox = loadFullSandbox();
  const internals = fullSandbox.window.LOCAL_AI_COURSE_INTERNALS;
  const quiz = [];
  for (let index = 0; index < 12; index += 1) quiz.push({ id: 'q' + index, question: 'Question number ' + index + '?', options: ['A', 'B', 'C'], answer: 0 });

  const grownPool = { id: 'demo-intro-grown-pool', quizPresented: 8, quiz };
  const grownMarkup = internals.renderQuiz(grownPool);
  assert.match(grownMarkup, /8 questions\./, 'the intro reports how many questions this attempt presents, not the size of the pool');
  assert.match(grownMarkup, /A new attempt may draw a different set of questions from this module.s question pool\./, 'once the pool exceeds the presented count, the intro says a new attempt can differ');

  const samePool = { id: 'demo-intro-same-pool', quizPresented: 12, quiz };
  const sameMarkup = internals.renderQuiz(samePool);
  assert.match(sameMarkup, /12 questions\./);
  assert.doesNotMatch(sameMarkup, /A new attempt may draw a different set/, 'when the pool equals the presented count there is nothing to note about future attempts');
});

test('stored quiz values are validated per question type and never accept text', () => {
  const internals = sandbox.window.LOCAL_AI_COURSE_INTERNALS;
  const valid = internals.isValidQuizValue;
  const mc = { options: ['A', 'B', 'C'], answer: 1 };
  assert.equal(valid(mc, 1), true);
  assert.equal(valid(mc, 3), false);
  assert.equal(valid(mc, '1'), false);
  const multi = { type: 'multi-select', options: ['A', 'B', 'C', 'D'], answer: [0, 2] };
  assert.equal(valid(multi, [2, 0]), true);
  assert.equal(valid(multi, [0, 0]), false);
  assert.equal(valid(multi, '[0,2]'), false);
  const numeric = { type: 'numeric', answer: { value: 5, tolerance: 0.05, unit: 'GiB' } };
  assert.equal(valid(numeric, { value: 4.98 }), true);
  assert.equal(valid(numeric, { value: 'five' }), false);
  assert.equal(valid(numeric, 5), false);
  const ordering = { type: 'ordering', options: ['a', 'b', 'c'], answer: [2, 0, 1] };
  assert.equal(valid(ordering, [1, 2, 0]), true);
  assert.equal(valid(ordering, [1, 1, 0]), false);
  const matching = { type: 'matching', options: { left: ['l1', 'l2'], right: ['r1', 'r2', 'r3'] }, answer: [0, 2] };
  assert.equal(valid(matching, [2, 0]), true);
  assert.equal(valid(matching, [0]), false);
  const scenario = { type: 'scenario', scenario: 's', options: ['x', 'y', 'z'], answer: 0, reasons: ['p', 'q', 'r'], reasonAnswer: 2 };
  assert.equal(valid(scenario, { answer: 0, reason: 2 }), true);
  assert.equal(valid(scenario, { answer: 0 }), false);
  for (const question of [mc, multi, numeric, ordering, matching, scenario]) {
    assert.equal(valid(question, 'text a learner typed'), false);
    assert.equal(valid(question, null), false);
  }
});

test('grading is objective for every question type', () => {
  const grade = sandbox.window.LOCAL_AI_COURSE_INTERNALS.gradeQuizAnswer;
  assert.equal(grade({ options: ['A', 'B', 'C'], answer: 1 }, 1).correct, true);
  assert.equal(grade({ options: ['A', 'B', 'C'], answer: 1 }, 0).correct, false);
  assert.equal(grade({ options: ['A', 'B', 'C'], answer: 1 }, 'B').answered, false);
  const multi = { type: 'multi-select', options: ['A', 'B', 'C', 'D'], answer: [0, 2] };
  assert.equal(grade(multi, [2, 0]).correct, true);
  const partial = grade(multi, [0, 3]);
  assert.equal(partial.correct, false);
  assert.deepEqual(JSON.parse(JSON.stringify(partial.detail)), { missed: [2], wrong: [3] });
  const numeric = { type: 'numeric', answer: { value: 5, tolerance: 0.05, unit: 'GiB' } };
  assert.equal(grade(numeric, { value: 5.05 }).correct, true);
  assert.equal(grade(numeric, { value: 5.06 }).correct, false);
  const ordering = { type: 'ordering', options: ['a', 'b', 'c'], answer: [2, 0, 1] };
  assert.equal(grade(ordering, [2, 0, 1]).correct, true);
  assert.equal(grade(ordering, [0, 1, 2]).correct, false);
  const matching = { type: 'matching', options: { left: ['l1', 'l2'], right: ['r1', 'r2', 'r3'] }, answer: [0, 2] };
  assert.deepEqual(JSON.parse(JSON.stringify(grade(matching, [0, 1]).detail.perLeft)), [true, false]);
  const scenario = { type: 'scenario', scenario: 's', options: ['x', 'y', 'z'], answer: 0, reasons: ['p', 'q', 'r'], reasonAnswer: 2 };
  const wrongReason = grade(scenario, { answer: 0, reason: 1 });
  assert.equal(wrongReason.correct, false);
  assert.deepEqual(JSON.parse(JSON.stringify(wrongReason.detail)), { answerCorrect: true, reasonCorrect: false });
});

test('version 1 progress migrates index-keyed answers to stable question ids and drops invalid values', () => {
  const internals = sandbox.window.LOCAL_AI_COURSE_INTERNALS;
  const modules = [{ id: 'demo', quiz: [{ id: 'first', options: ['A', 'B'], answer: 0 }, { id: 'second', options: ['A', 'B', 'C'], answer: 2 }] }];
  const legacy = {
    done: { demo: true },
    answers: { 'demo:0': 1, 'demo:1': 5, 'demo:7': 0, 'ghost:0': 0, 'demo:1x': 'text' },
    results: { demo: { moduleId: 'demo', attempt: 1, answered: 1, correct: 0, total: 2, updatedAt: '2026-08-30T12:00:00.000Z' } },
    history: [{ moduleId: 'demo', attempt: 1, answered: 1, correct: 0, total: 2, updatedAt: '2026-08-30T12:00:00.000Z' }],
    attempts: { demo: 1 },
    position: { moduleId: 'demo', stepKey: 'quiz' }
  };
  const migrated = JSON.parse(JSON.stringify(internals.migrateProgressV1(legacy, modules)));
  assert.equal(migrated.version, 2);
  assert.deepEqual(migrated.answers, { 'demo:first': 1 });
  assert.deepEqual(migrated.done, { demo: true });
  assert.equal(migrated.history.length, 1);
  assert.deepEqual(migrated.position, { moduleId: 'demo', stepKey: 'quiz' });
  assert.deepEqual(JSON.parse(JSON.stringify(internals.migrateProgressV1(null, modules).answers)), {});
  assert.deepEqual(JSON.parse(JSON.stringify(internals.pruneQuizAnswers({ 'demo:first': 1, 'demo:second': 'B', 'demo:missing': 0 }, modules))), { 'demo:first': 1 });
});

test('per-step time estimates share the module duration and never fall below five minutes', () => {
  const internals = sandbox.window.LOCAL_AI_COURSE_INTERNALS;
  const module = {
    id: 'demo', duration: '60 min', quiz: [{ id: 'a', options: ['x', 'y', 'z'], answer: 0 }],
    sections: [{ id: 'primer', title: 'Terms', body: '<p>' + 'word '.repeat(900) + '</p>' }, { id: 'short', title: 'Short', body: '<p>brief</p>' }]
  };
  const steps = Array.from(internals.moduleSteps(module));
  const minutes = steps.map((step) => internals.estimateStepMinutes(module, step));
  assert.ok(minutes.every((value) => value >= 5 && value % 5 === 0));
  assert.ok(minutes[0] > minutes[1], 'a long lesson takes longer than a one-line lesson');
});

test('routes include printable module and course views and the glossary', () => {
  const internals = sandbox.window.LOCAL_AI_COURSE_INTERNALS;
  assert.equal(internals.parseSiteRoute('#/glossary').id, 'glossary');
  assert.equal(internals.parseSiteRoute('#/print').print, true);
  assert.equal(internals.parseSiteRoute('#/nothing'), null);
});

test('moduleCard caches its markup by module + lens + done, invalidating whenever either changes', () => {
  const internals = sandbox.window.LOCAL_AI_COURSE_INTERNALS;
  const module = { id: 'demo-card', number: 1, title: 'Demo module', summary: 'A demo module summary.', duration: '10 min', level: 'core', sections: [{ id: 'primer', title: 'Terms' }] };
  const profileA = { id: 'lens-a', recommendedModules: ['demo-card'], moduleFocus: { 'demo-card': 'Focus for lens A' } };
  const profileB = { id: 'lens-b', recommendedModules: [] };

  const sizeBefore = Object.keys(internals.moduleCardCache).length;
  const first = internals.moduleCard(module, null, false);
  assert.equal(Object.keys(internals.moduleCardCache).length, sizeBefore + 1, 'a new (module, profile, done) combination adds one cache entry');

  const second = internals.moduleCard(module, null, false);
  assert.equal(second, first, 'an identical call returns the same markup');
  assert.equal(Object.keys(internals.moduleCardCache).length, sizeBefore + 1, 'an identical call must hit the cache instead of adding a new entry');

  const done = internals.moduleCard(module, null, true);
  assert.notEqual(done, first, 'marking the module done must change the markup');
  assert.match(done, /class="module-card complete"/);
  assert.doesNotMatch(first, /complete/);

  const withProfileA = internals.moduleCard(module, profileA, false);
  const withProfileB = internals.moduleCard(module, profileB, false);
  assert.notEqual(withProfileA, withProfileB, 'a different lens must change the markup (recommended vs reference badge)');
  assert.match(withProfileA, /Recommended/);
  assert.match(withProfileA, /Focus for lens A/);
  assert.match(withProfileB, /Reference/);
  assert.notEqual(withProfileA, first, 'selecting a lens must change the markup versus no lens');
});

test('glossaryEntries is memoized: repeated calls return the exact same array instead of rebuilding it', () => {
  const fullSandbox = loadFullSandbox();
  const internals = fullSandbox.window.LOCAL_AI_COURSE_INTERNALS;
  const first = internals.glossaryEntries();
  const second = internals.glossaryEntries();
  assert.strictEqual(first, second, 'course data never changes at runtime, so the same cached array must come back');
});

test('quizDrawCount matches the length quizDraw actually returns for every module, lens, and attempt', () => {
  const fullSandbox = loadFullSandbox();
  const course = fullSandbox.window.LOCAL_AI_COURSE;
  const catalog = fullSandbox.window.AI_CURRICULUM_PERSONAS;
  const uniqueLevelSets = new Map();
  uniqueLevelSets.set('null', null);
  for (const profile of catalog.profiles) {
    if (Array.isArray(profile.quizLevels) && profile.quizLevels.length) uniqueLevelSets.set(JSON.stringify(profile.quizLevels), profile.quizLevels);
  }
  const levelSets = Array.from(uniqueLevelSets.values());
  assert.ok(levelSets.length > 1, 'the persona catalog must contribute at least one level-filtered lens to exercise this path');
  for (const module of course.modules) {
    for (const levels of levelSets) {
      for (let attempt = 1; attempt <= 5; attempt += 1) {
        const drawn = course.quizDraw(module, attempt, levels);
        const count = course.quizDrawCount(module, levels);
        assert.equal(count, drawn.length, `module ${module.id}, levels ${JSON.stringify(levels)}, attempt ${attempt}`);
      }
    }
  }
});

test('renderNavigation only rebuilds the sidebar markup when its visible inputs actually change', () => {
  const app = fs.readFileSync(path.resolve(__dirname, '..', 'app.js'), 'utf8');
  assert.match(app, /var navigationSignature = null;/);
  assert.match(app, /if \(signature !== navigationSignature\)/, 'the nav rebuild must be gated on a signature comparison, not run unconditionally');
  assert.match(app, /'\|' \+ state\.current \+ '\|' \+ state\.step \+ '\|' \+ lockIndex \+ '\|' \+ \(pathOnly \? 1 : 0\)/, 'the signature must include the current step, not just the current module, since it feeds the active item\'s href');
});

test('renderPersonaControls skips redundant re-renders when the profile, path-only, and full-detail state is unchanged', () => {
  const app = fs.readFileSync(path.resolve(__dirname, '..', 'app.js'), 'utf8');
  assert.match(app, /var personaControlsSignature = null;/);
  assert.match(app, /if \(signature === personaControlsSignature\) return;/);
});

test('a service worker update reloads the page once, but only announces itself while a quiz page might have unsaved answers', () => {
  const app = fs.readFileSync(path.resolve(__dirname, '..', 'app.js'), 'utf8');
  assert.match(app, /var hadController = Boolean\(navigator\.serviceWorker\.controller\)/);
  assert.match(app, /addEventListener\('controllerchange'/);
  assert.match(app, /if \(!hadController\) \{ hadController = true; return; \}/, 'the very first install must not be treated as an update');
  assert.match(app, /if \(window\.__aiCurriculumReloadedForUpdate\) return;/, 'a reload must never loop');
  assert.match(app, /if \(state\.step === 'quiz'\)/, 'a quiz page must not be silently reloaded out from under unsaved answers');
  assert.match(app, /The course was updated; reload to get the latest lessons\./);
  assert.match(app, /window\.__aiCurriculumReloadedForUpdate = true;/);
});

function loadFullSandbox() {
  const fullSandbox = { window: {} };
  for (const filename of [
    'data/persona-data.js', 'data/course-data.js', 'data/course-data-practical.js', 'data/course-data-advanced.js',
    'data/course-data-hosting-labs.js', 'data/course-data-hardware-practicals.js', 'data/course-data-primers.js', 'data/course-data-math-notes.js',
    'data/course-data-flow-examples.js', 'data/course-data-figures.js', 'data/course-data-resources.js', 'data/course-data-quiz-bank.js', 'data/course-data-plain-companion.js', 'data/course-data-lens-examples.js', 'app.js'
  ]) {
    vm.runInNewContext(fs.readFileSync(path.resolve(__dirname, '..', filename), 'utf8'), fullSandbox, { filename });
  }
  return fullSandbox;
}

test('cheat sheet routes parse and their content is derived from course data, not hand-duplicated', () => {
  const fullSandbox = loadFullSandbox();
  const internals = fullSandbox.window.LOCAL_AI_COURSE_INTERNALS;
  const course = fullSandbox.window.LOCAL_AI_COURSE;

  for (const kind of ['kv-formula', 'commands', 'security']) {
    const route = internals.parseSiteRoute('#/cheatsheet/' + kind);
    assert.equal(route.id, 'cheatsheet');
    assert.equal(route.cheatsheet, kind);
    assert.equal(route.viewId, 'cheatsheetView');
    assert.ok(internals.cheatsheetMeta[kind].title.length > 0);
  }
  assert.equal(internals.parseSiteRoute('#/cheatsheet/unknown-kind'), null, 'only the three defined cheat sheets are routable');

  const kvModule = course.modules.find((module) => module.id === 'kv');
  const kvSection = kvModule.sections.find((section) => section.id === 'formula');
  const kvMarkup = internals.kvFormulaCheatsheetMarkup();
  assert.match(kvMarkup, /equation-card/, 'the KV cheat sheet reuses the real equation renderer');
  assert.ok(kvMarkup.includes(kvSection.equations[0].latex), 'the formula itself is pulled from course data, not retyped');
  assert.match(kvMarkup, /#\/module\/kv\/lesson\/formula/, 'links back to the full lesson');

  const commandMarkup = internals.commandCheatsheetMarkup();
  const expectedBlocks = ['local-setup', 'hardware-lanes', 'hosting-labs'].reduce((total, id) => {
    const module = course.modules.find((candidate) => candidate.id === id);
    return total + module.sections.reduce((sum, section) => sum + ((section.body.match(/class="command-example"/g) || []).length), 0);
  }, 0);
  assert.ok(expectedBlocks > 0, 'the fixture course must contain at least one command example to exercise this test');
  assert.equal((commandMarkup.match(/class="command-example"/g) || []).length, expectedBlocks, 'every command block from the three modules is reused verbatim');

  const securityItems = internals.securityCalloutItems();
  assert.ok(securityItems.length > 0);
  const securityMarkup = internals.securityCheatsheetMarkup();
  assert.equal((securityMarkup.match(/type="checkbox"/g) || []).length, securityItems.length, 'one checklist item per security callout in the course');
  for (const item of securityItems) assert.ok(securityMarkup.includes(item.callout.title), 'each security callout title is derived, not rewritten');
});

test('the "Am I ready?" checklist and lens preview render for every selectable lens without storing checkbox state', () => {
  const fullSandbox = loadFullSandbox();
  const internals = fullSandbox.window.LOCAL_AI_COURSE_INTERNALS;
  const catalog = fullSandbox.window.AI_CURRICULUM_PERSONAS;
  const glossary = internals.glossaryEntries();
  const selectable = catalog.profiles.filter((profile) => profile.selectable !== false);

  const sample = catalog.profiles.find((profile) => profile.id === 'systems-learner');
  const checklist = internals.readinessChecklistMarkup(sample, 'sample', glossary);
  assert.equal((checklist.match(/type="checkbox"/g) || []).length, sample.assumedKnowledge.length, 'one native checkbox per assumed-knowledge item');
  assert.doesNotMatch(checklist, /localStorage|checked="checked"|checked>/, 'the checklist is purely informational and starts unchecked');
  for (const item of sample.assumedKnowledge) assert.ok(checklist.includes(item), 'every assumed-knowledge phrase is rendered');

  const preview = internals.personaPreviewMarkup();
  assert.equal((preview.match(/data-persona-action="use-lens"/g) || []).length, selectable.length, 'every selectable lens gets a preview card before it is chosen');
  for (const profile of selectable) {
    assert.ok(preview.includes('data-persona-id="' + profile.id + '"'));
    assert.ok(preview.includes(profile.startingPoint), 'preview states who the lens is for');
  }
  assert.doesNotMatch(preview, /localStorage/, 'building the preview never touches storage');
});

test('LMS adapters do nothing without an LMS API or configuration, and report aggregates only when present', () => {
  const adapterSource = fs.readFileSync(path.resolve(__dirname, '..', 'lms-adapters.js'), 'utf8');
  function run(windowExtras) {
    const listeners = [];
    const win = { LOCAL_AI_COURSE_EVENTS: { subscribe: (fn) => listeners.push(fn) }, addEventListener() {}, location: { origin: 'https://example.test', pathname: '/course/' }, ...windowExtras };
    win.parent = win;
    vm.runInNewContext(adapterSource, { window: win, location: win.location, fetch: undefined, encodeURIComponent }, { filename: 'lms-adapters.js' });
    return { win, listeners };
  }
  assert.equal(run({}).listeners.length, 0, 'no adapter subscribes on the public site');
  const calls = [];
  const api = { LMSInitialize: () => 'true', LMSSetValue: (key, value) => { calls.push([key, value]); return 'true'; }, LMSCommit: () => 'true', LMSFinish: () => 'true' };
  const scorm = run({ API: api });
  assert.equal(scorm.listeners.length, 1);
  scorm.listeners[0]({ type: 'quiz-result', moduleId: 'kv', moduleTitle: 'KV', attempt: 1, answered: 8, correct: 7, total: 8, updatedAt: '2026-09-02T00:00:00.000Z' });
  assert.ok(calls.some(([key, value]) => key === 'cmi.core.score.raw' && value === '88'));
  assert.ok(calls.every(([key, value]) => !/question|prompt/i.test(key + value)), 'only aggregate values reach the LMS');
});

function sampleInteractions() {
  return [
    { id: 'mc1', moduleId: 'kv', type: 'multiple-choice', answered: true, response: 2, correct: true, objective: 0 },
    { id: 'ms1', moduleId: 'kv', type: 'multi-select', answered: true, response: [2, 0], correct: false, objective: 1 },
    { id: 'num1', moduleId: 'kv', type: 'numeric', answered: true, response: { value: 10.5 }, correct: true, objective: 2 },
    { id: 'ord1', moduleId: 'kv', type: 'ordering', answered: true, response: [2, 0, 1], correct: true, objective: 0 },
    { id: 'match1', moduleId: 'kv', type: 'matching', answered: true, response: [1, 0], correct: false, objective: 1 },
    { id: 'scen1', moduleId: 'kv', type: 'scenario', answered: true, response: { answer: 1, reason: 2 }, correct: true, objective: 2 },
    { id: 'unanswered1', moduleId: 'kv', type: 'multiple-choice', answered: false, response: null, correct: false, objective: null }
  ];
}

test('the SCORM 1.2 adapter maps quiz-interactions onto cmi.interactions.n.* with the 1.2 result vocabulary', () => {
  const adapterSource = fs.readFileSync(path.resolve(__dirname, '..', 'lms-adapters.js'), 'utf8');
  const calls = [];
  const api = { LMSInitialize: () => 'true', LMSSetValue: (key, value) => { calls.push([key, value]); return 'true'; }, LMSCommit: () => 'true', LMSFinish: () => 'true' };
  const win = { LOCAL_AI_COURSE_EVENTS: { subscribe: (fn) => (win.listener = fn) }, addEventListener() {}, location: { origin: 'https://example.test', pathname: '/course/' }, API: api };
  win.parent = win;
  vm.runInNewContext(adapterSource, { window: win, location: win.location, fetch: undefined, encodeURIComponent }, { filename: 'lms-adapters.js' });

  win.listener({ type: 'quiz-interactions', moduleId: 'kv', moduleTitle: 'KV', attempt: 3, updatedAt: '2026-09-02T00:00:00.000Z', levels: 'core,stretch', interactions: sampleInteractions() });

  const byKey = Object.fromEntries(calls);
  assert.equal(calls.filter(([key]) => /^cmi\.interactions\.\d+\.id$/.test(key)).length, 7, 'one interaction record per presented question');
  assert.equal(byKey['cmi.interactions.0.id'], 'mc1');
  assert.equal(byKey['cmi.interactions.0.type'], 'choice');
  assert.equal(byKey['cmi.interactions.0.student_response'], '2');
  assert.equal(byKey['cmi.interactions.0.result'], 'correct');
  assert.equal(byKey['cmi.interactions.1.type'], 'choice');
  assert.equal(byKey['cmi.interactions.1.student_response'], '0,2', 'multi-select response is sorted, comma-joined indices');
  assert.equal(byKey['cmi.interactions.1.result'], 'wrong', 'SCORM 1.2 uses "wrong", not "incorrect"');
  assert.equal(byKey['cmi.interactions.2.type'], 'numeric');
  assert.equal(byKey['cmi.interactions.2.student_response'], '10.5');
  assert.equal(byKey['cmi.interactions.3.type'], 'sequencing');
  assert.equal(byKey['cmi.interactions.3.student_response'], '2,0,1');
  assert.equal(byKey['cmi.interactions.4.type'], 'matching');
  assert.equal(byKey['cmi.interactions.4.student_response'], '0.1,1.0');
  assert.equal(byKey['cmi.interactions.5.type'], 'performance', 'scenario (answer + reason) has no dedicated SCORM 1.2 type, so it is reported as performance');
  assert.equal(byKey['cmi.interactions.5.student_response'], '1.2');
  assert.equal(byKey['cmi.interactions.6.result'], 'neutral', 'an unanswered question is neither correct nor wrong');
  assert.equal(byKey['cmi.interactions.6.student_response'], '');
  assert.ok(byKey['cmi.interactions.0.objectives.0.id'].includes('core,stretch'), 'the objective id carries the levels in effect for this attempt');
  assert.ok(calls.every(([key, value]) => !/question|prompt|scenario text|option/i.test(key + value)), 'no question or option text reaches the LMS');
});

test('the SCORM 2004 adapter maps quiz-interactions onto learner_response/result with the 2004 result vocabulary', () => {
  const adapterSource = fs.readFileSync(path.resolve(__dirname, '..', 'lms-adapters.js'), 'utf8');
  const calls = [];
  const api = { Initialize: () => 'true', SetValue: (key, value) => { calls.push([key, value]); return 'true'; }, Commit: () => 'true', Terminate: () => 'true' };
  const win = { LOCAL_AI_COURSE_EVENTS: { subscribe: (fn) => (win.listener = fn) }, addEventListener() {}, location: { origin: 'https://example.test', pathname: '/course/' }, API_1484_11: api };
  win.parent = win;
  vm.runInNewContext(adapterSource, { window: win, location: win.location, fetch: undefined, encodeURIComponent }, { filename: 'lms-adapters.js' });

  win.listener({ type: 'quiz-interactions', moduleId: 'kv', moduleTitle: 'KV', attempt: 1, updatedAt: '2026-09-02T00:00:00.000Z', levels: 'core', interactions: sampleInteractions() });

  const byKey = Object.fromEntries(calls);
  assert.equal(byKey['cmi.interactions.0.learner_response'], '2');
  assert.equal(byKey['cmi.interactions.0.result'], 'correct');
  assert.equal(byKey['cmi.interactions.1.result'], 'incorrect', 'SCORM 2004 uses "incorrect", not "wrong"');
  assert.equal(byKey['cmi.interactions.6.result'], 'neutral');
  assert.equal(calls.filter(([key]) => key.endsWith('.student_response')).length, 0, 'SCORM 2004 never writes the 1.2-only field name');
});

test('the xAPI adapter sends one cmi.interaction statement per presented question, with a response, success, and levels extension, and keeps the aggregate statement working', () => {
  const adapterSource = fs.readFileSync(path.resolve(__dirname, '..', 'lms-adapters.js'), 'utf8');
  const sent = [];
  function fakeFetch(url, options) { sent.push({ url, body: JSON.parse(options.body) }); return Promise.resolve({ ok: true }); }
  const win = {
    LOCAL_AI_COURSE_EVENTS: { subscribe: (fn) => (win.listener = fn) },
    addEventListener() {},
    location: { origin: 'https://example.test', pathname: '/course/' },
    LOCAL_AI_COURSE_CONFIG: { xapi: { endpoint: 'https://lrs.example.test/xapi', actor: { mbox: 'mailto:learner@example.test' } } }
  };
  win.parent = win;
  vm.runInNewContext(adapterSource, { window: win, location: win.location, fetch: fakeFetch, encodeURIComponent }, { filename: 'lms-adapters.js' });

  win.listener({ type: 'quiz-result', moduleId: 'kv', moduleTitle: 'KV', attempt: 2, answered: 8, correct: 7, total: 8, updatedAt: '2026-09-02T00:00:00.000Z', levels: 'core,stretch' });
  win.listener({ type: 'quiz-interactions', moduleId: 'kv', moduleTitle: 'KV', attempt: 2, updatedAt: '2026-09-02T00:00:00.000Z', levels: 'core,stretch', interactions: sampleInteractions() });

  const aggregate = sent.find((statement) => statement.body.object.id.endsWith('#/module/kv'));
  assert.ok(aggregate, 'the existing aggregate quiz-result statement must still be sent');
  assert.equal(aggregate.body.verb.id, 'http://adlnet.gov/expapi/verbs/answered', 'the existing verb keeps working');
  assert.equal(aggregate.body.result.extensions[XAPI_EXT + 'levels'], 'core,stretch');

  const perQuestion = sent.filter((statement) => statement.body.object.id.includes('/interaction/'));
  assert.equal(perQuestion.length, 7, 'one statement per presented question');
  for (const statement of perQuestion) {
    assert.equal(statement.body.object.definition.type, 'http://adlnet.gov/expapi/activities/cmi.interaction');
  }
  const mc = perQuestion.find((statement) => statement.body.object.id.includes('/interaction/mc1'));
  assert.equal(mc.body.object.definition.interactionType, 'choice');
  assert.equal(mc.body.result.response, '2');
  assert.equal(mc.body.result.success, true);
  assert.equal(mc.body.result.extensions[XAPI_EXT + 'objective'], 0);
  assert.equal(mc.body.result.extensions[XAPI_EXT + 'levels'], 'core,stretch');

  const wrong = perQuestion.find((statement) => statement.body.object.id.includes('/interaction/ms1'));
  assert.equal(wrong.body.result.success, false);

  const unanswered = perQuestion.find((statement) => statement.body.object.id.includes('/interaction/unanswered1'));
  assert.equal(unanswered.body.result.completion, false);
  assert.ok(!('success' in unanswered.body.result), 'an unanswered question reports no success judgement');

  const raw = JSON.stringify(sent);
  assert.doesNotMatch(raw, /question|prompt|scenario text|option/i, 'no question or option text reaches the record store');
});

test('recordQuizResult emits a quiz-interactions event alongside the unchanged aggregate quiz-result event, one entry per presented question, correct for each of the six question types, with objective and levels', () => {
  const freshSandbox = { window: { LOCAL_AI_COURSE: { modules: [] } } };
  vm.runInNewContext(source, freshSandbox, { filename: 'app.js' });
  const internals = freshSandbox.window.LOCAL_AI_COURSE_INTERNALS;

  const module = {
    id: 'quiz-interactions-demo',
    title: 'Quiz Interactions Demo',
    quiz: [
      { id: 'mc1', type: 'multiple-choice', level: 'core', options: ['A', 'B', 'C', 'D'], answer: 2, source: { objective: 0 } },
      { id: 'ms1', type: 'multi-select', level: 'core', options: ['A', 'B', 'C', 'D'], answer: [0, 2], source: { objective: 1 } },
      { id: 'num1', type: 'numeric', level: 'core', answer: { value: 10, tolerance: 1, unit: 'ms' }, source: { objective: 2 } },
      { id: 'ord1', type: 'ordering', level: 'core', options: ['a', 'b', 'c'], answer: [2, 0, 1], source: { objective: 0 } },
      { id: 'match1', type: 'matching', level: 'core', options: { left: ['L1', 'L2'], right: ['R1', 'R2', 'R3'] }, answer: [1, 0], source: { objective: 1 } },
      { id: 'scen1', type: 'scenario', level: 'core', options: ['A', 'B'], answer: 1, reasons: ['r0', 'r1', 'r2'], reasonAnswer: 2, scenario: 'A learner pastes a private note into a chat session.', source: { objective: 2 } }
    ]
  };
  internals.state.answers[internals.quizAnswerKey(module.id, 'mc1')] = 2;
  internals.state.answers[internals.quizAnswerKey(module.id, 'ms1')] = [2, 0];
  internals.state.answers[internals.quizAnswerKey(module.id, 'num1')] = { value: 10.5 };
  internals.state.answers[internals.quizAnswerKey(module.id, 'ord1')] = [0, 1, 2]; // wrong order
  internals.state.answers[internals.quizAnswerKey(module.id, 'match1')] = [0, 0]; // wrong: only one pair matches
  // 'scen1' is left unanswered.

  const events = [];
  freshSandbox.window.LOCAL_AI_COURSE_EVENTS.subscribe((event) => events.push(event));
  internals.recordQuizResult(module);

  const aggregate = events.find((event) => event.type === 'quiz-result');
  assert.ok(aggregate, 'the aggregate quiz-result event must still fire');
  assert.equal(aggregate.total, 6);
  assert.equal(aggregate.answered, 5);

  const detail = events.find((event) => event.type === 'quiz-interactions');
  assert.ok(detail, 'a quiz-interactions event must fire');
  assert.equal(detail.moduleId, module.id);
  assert.equal(detail.levels, 'core');
  assert.equal(detail.interactions.length, module.quiz.length, 'one entry per presented question');

  const byId = Object.fromEntries(detail.interactions.map((item) => [item.id, item]));
  assert.equal(byId.mc1.type, 'multiple-choice'); assert.equal(byId.mc1.correct, true); assert.equal(byId.mc1.objective, 0);
  assert.equal(byId.ms1.type, 'multi-select'); assert.equal(byId.ms1.correct, true); assert.equal(byId.ms1.objective, 1);
  assert.equal(byId.num1.type, 'numeric'); assert.equal(byId.num1.correct, true); assert.equal(byId.num1.objective, 2);
  assert.equal(byId.ord1.type, 'ordering'); assert.equal(byId.ord1.correct, false, 'the stored order does not match the answer key');
  assert.equal(byId.match1.type, 'matching'); assert.equal(byId.match1.correct, false);
  assert.equal(byId.scen1.type, 'scenario'); assert.equal(byId.scen1.answered, false); assert.equal(byId.scen1.correct, false); assert.equal(byId.scen1.response, null);

  const raw = JSON.stringify(detail);
  assert.doesNotMatch(raw, /pastes a private note|learner pastes/i, 'question and scenario text must never be reported');
});

function freshInternals() {
  const box = { window: { LOCAL_AI_COURSE: { modules: [] } } };
  vm.runInNewContext(source, box, { filename: 'app.js' });
  return { box, internals: box.window.LOCAL_AI_COURSE_INTERNALS };
}
function choiceQuestion(id) { return { id, type: 'multiple-choice', level: 'core', options: ['A', 'B'], answer: 0, source: { objective: 0 } }; }

test('a recorded pass is never replaced by a non-passing record for the same attempt, so a redraw cannot re-lock the module', () => {
  const { internals } = freshInternals();
  const module = { id: 'keep-pass', title: 'Keep pass', quiz: ['q1', 'q2', 'q3', 'q4', 'q5'].map(choiceQuestion) };
  module.quiz.forEach((question) => { internals.state.answers[internals.quizAnswerKey(module.id, question.id)] = 0; });
  internals.recordQuizResult(module);
  assert.equal(internals.modulePassed(module, internals.state.results, internals.state.history), true);
  // A different draw (here: one more unanswered question) yields a non-passing record for the same attempt.
  module.quiz.push(choiceQuestion('q6'));
  internals.recordQuizResult(module);
  assert.equal(internals.state.results[module.id].answered, 5, 'the in-progress display still reflects the new draw');
  assert.equal(internals.state.results[module.id].total, 6);
  assert.equal(internals.state.history.length, 1);
  assert.equal(internals.state.history[0].total, 5, 'the pass stays in history');
  assert.equal(internals.modulePassed(module, internals.state.results, internals.state.history), true, 'the module stays passed');
  assert.equal(internals.moduleFullPass(module, internals.state.results, internals.state.history), true, 'the full-pool pass survives as well');
});

test('a non-passing record is still replaced by a later record for the same attempt', () => {
  const { internals } = freshInternals();
  const module = { id: 'replace-fail', title: 'Replace fail', quiz: ['q1', 'q2'].map(choiceQuestion) };
  internals.state.answers[internals.quizAnswerKey(module.id, 'q1')] = 1;
  internals.recordQuizResult(module);
  internals.state.answers[internals.quizAnswerKey(module.id, 'q2')] = 0;
  internals.recordQuizResult(module);
  assert.equal(internals.state.history.length, 1);
  assert.equal(internals.state.history[0].answered, 2, 'a weaker earlier record is updated in place');
});

test('recordQuizResult reports only the question just answered when told which one, and the quiz-result event carries complete and passed', () => {
  const { box, internals } = freshInternals();
  const module = { id: 'one-event', title: 'One event', quiz: ['q1', 'q2', 'q3'].map(choiceQuestion) };
  const events = [];
  box.window.LOCAL_AI_COURSE_EVENTS.subscribe((event) => events.push(event));
  internals.state.answers[internals.quizAnswerKey(module.id, 'q1')] = 0;
  internals.recordQuizResult(module, 'q1');
  internals.state.answers[internals.quizAnswerKey(module.id, 'q2')] = 0;
  internals.recordQuizResult(module, 'q2');
  const details = events.filter((event) => event.type === 'quiz-interactions');
  assert.deepEqual(details.map((event) => event.interactions.map((item) => item.id)), [['q1'], ['q2']], 'each checked answer reports itself once, not the whole list');
  const results = events.filter((event) => event.type === 'quiz-result');
  assert.equal(results[0].complete, false);
  assert.equal(results[0].passed, false);
  internals.state.answers[internals.quizAnswerKey(module.id, 'q3')] = 0;
  internals.recordQuizResult(module, 'q3');
  const last = events.filter((event) => event.type === 'quiz-result').pop();
  assert.equal(last.complete, true);
  assert.equal(last.passed, true);
});

test('typed numeric answers accept a decimal comma and thousands groups, and reject anything that is not a plain number', () => {
  const { internals } = freshInternals();
  const parse = internals.parseQuizNumber;
  assert.equal(parse('1,5'), 1.5);
  assert.equal(parse('0,25'), 0.25);
  assert.equal(parse('1,2345'), 1.2345);
  assert.equal(parse('1,234'), 1234, 'three digits after one comma is a thousands group');
  assert.equal(parse('1,234,567'), 1234567);
  assert.equal(parse('1,234.5'), 1234.5);
  assert.equal(parse(' 12 '), 12);
  assert.equal(parse('-3.5'), -3.5);
  assert.equal(parse('1e3'), 1000);
  for (const bad of ['', 'abc', '0x10', '0b101', 'Infinity', '1,2,3', '12 ms', '1.2,5', '1,23,456']) {
    assert.ok(Number.isNaN(parse(bad)), `"${bad}" must not lock an answer`);
  }
});

test('print-all section ids are prefixed with the module id, while lesson pages keep the plain id', () => {
  const { internals } = freshInternals();
  const section = { id: 'primer', title: 'Primer', body: '<p>Terms.</p>' };
  const printed = internals.renderSection(section, 0, 'h3', false, 'kv');
  assert.match(printed, /id="section-kv-primer"/);
  const lesson = internals.renderSection(section, 0, 'h2', true);
  assert.match(lesson, /id="section-primer"/);
  assert.doesNotMatch(lesson, /section-undefined|section--/);
});

test('poolLevels reports every level present in a module\'s pool, and moduleFullPass requires an attempt at that exact full-pool standard', () => {
  const internals = sandbox.window.LOCAL_AI_COURSE_INTERNALS;
  const module = {
    id: 'levels-demo',
    quiz: [
      { id: 'c1', level: 'core', options: ['A', 'B'], answer: 0 },
      { id: 's1', level: 'stretch', options: ['A', 'B'], answer: 0 },
      { id: 'e1', level: 'expert', options: ['A', 'B'], answer: 0 }
    ]
  };
  assert.deepEqual([...internals.poolLevels(module)], ['core', 'stretch', 'expert']);

  const fullPass = { moduleId: 'levels-demo', attempt: 1, answered: 100, correct: 80, total: 100, levels: 'core,stretch,expert' };
  assert.equal(internals.modulePassed(module, { 'levels-demo': fullPass }, []), true, '80% passes gating');
  assert.equal(internals.moduleFullPass(module, { 'levels-demo': fullPass }, []), true, 'a full-pool attempt at exactly 80% has a full-course pass');

  const justBelow = { moduleId: 'levels-demo', attempt: 1, answered: 100, correct: 79, total: 100, levels: 'core,stretch,expert' };
  assert.equal(internals.modulePassed(module, { 'levels-demo': justBelow }, []), false, '79% does not pass gating');
  assert.equal(internals.moduleFullPass(module, { 'levels-demo': justBelow }, []), false, '79% has no full-course pass either');
});

test('a core-only lens attempt at 100% passes gating but has no full-course pass against the full question pool', () => {
  const internals = sandbox.window.LOCAL_AI_COURSE_INTERNALS;
  const module = {
    id: 'core-lens-demo',
    quiz: [
      { id: 'c1', level: 'core', options: ['A', 'B'], answer: 0 },
      { id: 's1', level: 'stretch', options: ['A', 'B'], answer: 0 },
      { id: 'e1', level: 'expert', options: ['A', 'B'], answer: 0 }
    ]
  };
  const coreOnlyAttempt = { moduleId: 'core-lens-demo', attempt: 1, answered: 3, correct: 3, total: 3, levels: 'core' };
  assert.equal(internals.modulePassed(module, { 'core-lens-demo': coreOnlyAttempt }, []), true, '100% on the presented (core-only) questions passes gating');
  assert.equal(internals.moduleFullPass(module, { 'core-lens-demo': coreOnlyAttempt }, []), false, 'a core-only attempt never earns a full-course pass');
});

test('a legacy quiz record saved before the levels field existed still passes gating but is never a full-course pass', () => {
  const internals = sandbox.window.LOCAL_AI_COURSE_INTERNALS;
  const module = { id: 'legacy-demo', quiz: [{ id: 'c1', level: 'core', options: ['A', 'B'], answer: 0 }] };
  const legacyRecord = { moduleId: 'legacy-demo', attempt: 1, answered: 1, correct: 1, total: 1 }; // no `levels` at all
  assert.equal(internals.modulePassed(module, { 'legacy-demo': legacyRecord }, []), true, 'a legacy 100% record still passes gating');
  assert.equal(internals.moduleFullPass(module, { 'legacy-demo': legacyRecord }, []), false, 'unknown levels can never satisfy the full-pool standard');
  assert.equal(internals.moduleFullPass(module, {}, [legacyRecord]), false, 'the same holds for a legacy record only found in history');
});

test('normalizeQuizRecord rejects a malformed levels value and stores an empty string instead of throwing or accepting it', () => {
  const normalize = sandbox.window.LOCAL_AI_COURSE_INTERNALS.normalizeQuizRecord;
  const module = { id: 'levels-validate', quiz: [{ id: 'a', options: ['A', 'B'], answer: 0 }, { id: 'b', options: ['A', 'B'], answer: 1 }] };
  const base = { attempt: 1, answered: 2, correct: 2, total: 2 };
  assert.equal(normalize({ ...base, levels: 'core' }, module).levels, 'core', 'a single known level is preserved');
  assert.equal(normalize({ ...base, levels: '' }, module).levels, '', 'an explicit empty string stays empty (unknown)');
  assert.equal(normalize({ ...base }, module).levels, '', 'a missing levels field becomes an empty string');
  assert.equal(normalize({ ...base, levels: 'core,bogus' }, module).levels, '', 'an unknown level id is rejected');
  assert.equal(normalize({ ...base, levels: 'core,core' }, module).levels, '', 'a duplicated level id is rejected');
  assert.equal(normalize({ ...base, levels: 'stretch,core' }, module).levels, '', 'levels out of canonical order are rejected');
  assert.equal(normalize({ ...base, levels: 123 }, module).levels, '', 'a non-string levels value is rejected');
  assert.equal(normalize({ ...base, levels: ['core'] }, module).levels, '', 'an array is rejected, not silently joined');
  assert.equal(normalize({ ...base, levels: null }, module).levels, '', 'null is rejected');
});

test('activeQuizLevels falls back to the full pool levels when the active lens would filter out every question, mirroring presentedQuizQuestions', () => {
  const personaSandbox = { window: { LOCAL_AI_COURSE: { modules: [] }, AI_CURRICULUM_PERSONAS: { profiles: [{ id: 'expert-only-lens', selectable: true, quizLevels: ['expert'] }], aliases: {} } } };
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname, '..', 'app.js'), 'utf8'), personaSandbox, { filename: 'app.js' });
  const internals = personaSandbox.window.LOCAL_AI_COURSE_INTERNALS;
  // This module's pool has no 'expert' question at all, so the expert-only lens's filter matches nothing.
  const module = {
    id: 'fallback-demo',
    quiz: [
      { id: 'c1', level: 'core', options: ['A', 'B'], answer: 0 },
      { id: 's1', level: 'stretch', options: ['A', 'B'], answer: 0 }
    ]
  };
  internals.state.personaId = 'expert-only-lens';
  assert.deepEqual([...internals.activeQuizLevels(module)], ['core', 'stretch'], 'the filter matched nothing, so the whole pool was actually in effect');

  internals.state.personaId = '';
  assert.deepEqual([...internals.activeQuizLevels(module)], ['core', 'stretch'], 'no lens selected means the whole pool is in effect');
});

test('courseCompletionMarkup reports three distinct completion states: full-course pass, passed-only, and incomplete', () => {
  const internals = sandbox.window.LOCAL_AI_COURSE_INTERNALS;
  const moduleA = { id: 'a', quiz: [{ id: 'a1', level: 'core', options: ['A', 'B'], answer: 0 }] };
  const moduleB = { id: 'b', quiz: [{ id: 'b1', level: 'core', options: ['A', 'B'], answer: 0 }] };
  const list = [moduleA, moduleB];

  const bothFullPass = {
    a: { moduleId: 'a', attempt: 1, answered: 1, correct: 1, total: 1, levels: 'core' },
    b: { moduleId: 'b', attempt: 1, answered: 1, correct: 1, total: 1, levels: 'core' }
  };
  const fullPassMarkup = internals.courseCompletionMarkup(list, bothFullPass, []);
  assert.match(fullPassMarkup, /Course complete/);
  assert.match(fullPassMarkup, /complete question set/, 'the full-course state says the complete question set was used');

  const passedButNotCertified = {
    a: { moduleId: 'a', attempt: 1, answered: 1, correct: 1, total: 1, levels: 'core' },
    b: { moduleId: 'b', attempt: 1, answered: 1, correct: 1, total: 1 } // legacy, no levels: passes gating but earns no full-course pass
  };
  const passedMarkup = internals.courseCompletionMarkup(list, passedButNotCertified, []);
  assert.match(passedMarkup, /Course complete/);
  assert.match(passedMarkup, /learning lens that shows part of the question set/, 'the passed-only state explains the lens gap in plain language');
  assert.match(passedMarkup, /1 of 2 modules have a full-course pass/, 'the passed-only state says how many modules have a full-course pass');

  const incomplete = {
    a: { moduleId: 'a', attempt: 1, answered: 1, correct: 1, total: 1, levels: 'core' }
  };
  const incompleteMarkup = internals.courseCompletionMarkup(list, incomplete, []);
  assert.match(incompleteMarkup, /Completion rule:/, 'the incomplete state keeps the existing completion-rule copy unchanged');
  assert.doesNotMatch(incompleteMarkup, /Course complete/);
});

test('moduleFullPass matches modulePassed\'s auto-pass for a module with an empty question pool', () => {
  const internals = sandbox.window.LOCAL_AI_COURSE_INTERNALS;
  const noQuiz = { id: 'empty-pool', quiz: [] };
  assert.equal(internals.modulePassed(noQuiz, {}, []), true);
  assert.equal(internals.moduleFullPass(noQuiz, {}, []), true, 'an empty pool must not diverge from modulePassed\'s existing auto-pass behaviour');
  assert.equal(internals.modulePassed(noQuiz, {}, []), internals.moduleFullPass(noQuiz, {}, []), 'the two must agree for this case');
});

test('the completion note counts a module passed in an earlier attempt, so full-course passes never exceed passed', () => {
  const { courseCompletionMarkup } = sandbox.window.LOCAL_AI_COURSE_INTERNALS;
  const quiz = [{ id: 'q1', level: 'core' }, { id: 'q2', level: 'stretch' }];
  const modules = [{ id: 'alpha', quiz }, { id: 'beta', quiz }];
  // Both modules were passed on the full pool earlier. Alpha was then retaken and scored badly, which
  // overwrites the current result but must not un-pass the module (gating never re-locks).
  const results = {
    alpha: { moduleId: 'alpha', attempt: 2, answered: 2, correct: 0, total: 2, levels: 'core,stretch', updatedAt: '' },
    beta: { moduleId: 'beta', attempt: 1, answered: 2, correct: 2, total: 2, levels: 'core,stretch', updatedAt: '' }
  };
  const history = [{ moduleId: 'alpha', attempt: 1, answered: 2, correct: 2, total: 2, levels: 'core,stretch', updatedAt: '' }];
  const markup = courseCompletionMarkup(modules, results, history);
  assert.match(markup, /complete question set/, 'a pass recorded in history must still count toward completion');
  assert.doesNotMatch(markup, /Completion rule/, 'the earlier pass must not drop the learner back to the incomplete state');
});
// A multi-unit package gives each module its own data model, but the course is a single-page app, so
// a learner can walk from the launched module into the next one without leaving this frame. The
// adapter must ignore events for a module it was not launched for, or the next module's score lands
// on the launched module's record and the per-module packaging is worthless.
test('the SCORM adapter only writes results for the module its package unit was launched for', () => {
  function driveScorm(hash) {
    const source = fs.readFileSync(path.resolve(__dirname, '..', 'lms-adapters.js'), 'utf8');
    const written = [];
    let handler = null;
    const api = {
      LMSInitialize: () => 'true', LMSFinish: () => 'true', LMSCommit: () => 'true',
      LMSSetValue: (key, value) => { written.push([key, value]); return 'true'; },
      LMSGetValue: () => '', LMSGetLastError: () => '0'
    };
    const loc = { hash, origin: 'https://lms.example.org', pathname: '/pkg/', href: 'https://lms.example.org/pkg/' + hash };
    const win = {
      API: api, location: loc, addEventListener() {},
      LOCAL_AI_COURSE_EVENTS: { subscribe: (fn) => { handler = fn; } }
    };
    const box = { window: win, location: loc, console, document: {}, fetch: () => Promise.resolve({}) };
    box.globalThis = box;
    vm.runInNewContext(source, box, { filename: 'lms-adapters.js' });
    return { written, fire: (event) => handler(event) };
  }

  const scoped = driveScorm('#/module/kv/lesson/primer');
  scoped.fire({ type: 'quiz-result', moduleId: 'kv', attempt: 1, answered: 2, correct: 2, total: 2, levels: 'core' });
  assert.ok(scoped.written.some(([key]) => key.startsWith('cmi.core.score')), 'the launched module must be recorded');

  const wrongModule = driveScorm('#/module/kv/lesson/primer');
  wrongModule.fire({ type: 'quiz-result', moduleId: 'sampling', attempt: 1, answered: 2, correct: 2, total: 2, levels: 'core' });
  assert.deepEqual(wrongModule.written, [], 'a different module navigated to in this frame must not overwrite this unit');

  const wrongInteractions = driveScorm('#/module/kv/lesson/primer');
  wrongInteractions.fire({
    type: 'quiz-interactions', moduleId: 'sampling', attempt: 1, levels: 'core',
    interactions: [{ id: 'q1', moduleId: 'sampling', type: 'multiple-choice', answered: true, response: 1, correct: true, objective: 0 }]
  });
  assert.deepEqual(wrongInteractions.written, [], 'interactions for another module must not be written either');

  // A package launched at the course root has no module in the address, so nothing is filtered and a
  // single-unit deployment keeps behaving exactly as it did before this scoping existed.
  const unscoped = driveScorm('');
  unscoped.fire({ type: 'quiz-result', moduleId: 'sampling', attempt: 1, answered: 2, correct: 2, total: 2, levels: 'core' });
  assert.ok(unscoped.written.length > 0, 'a root launch must still record every module');
});

function driveScorm2004(hash) {
  const adapterSource = fs.readFileSync(path.resolve(__dirname, '..', 'lms-adapters.js'), 'utf8');
  const written = [];
  let handler = null;
  const api = { Initialize: () => 'true', Terminate: () => 'true', Commit: () => 'true', SetValue: (key, value) => { written.push([key, value]); return 'true'; } };
  const loc = { hash, origin: 'https://lms.example.org', pathname: '/pkg/' };
  const win = { API_1484_11: api, location: loc, addEventListener() {}, LOCAL_AI_COURSE_EVENTS: { subscribe: (fn) => { handler = fn; } } };
  win.parent = win;
  vm.runInNewContext(adapterSource, { window: win, location: loc, fetch: undefined, encodeURIComponent }, { filename: 'lms-adapters.js' });
  const last = (key) => { const hits = written.filter(([name]) => name === key); return hits.length ? hits[hits.length - 1][1] : undefined; };
  return { written, last, fire: (event) => handler(event) };
}

test('SCORM 2004 reports passed or failed only for a finished attempt and never downgrades a reported pass', () => {
  const scorm = driveScorm2004('');
  const base = { type: 'quiz-result', moduleId: 'kv', attempt: 1, total: 5, levels: 'core' };
  scorm.fire({ ...base, answered: 1, correct: 0, complete: false, passed: false });
  assert.equal(scorm.last('cmi.success_status'), undefined, 'a partial result says nothing about success');
  scorm.fire({ ...base, answered: 5, correct: 2, complete: true, passed: false });
  assert.equal(scorm.last('cmi.success_status'), 'failed');
  scorm.fire({ ...base, answered: 5, correct: 5, complete: true, passed: true });
  assert.equal(scorm.last('cmi.success_status'), 'passed');
  const writesAfterPass = scorm.written.length;
  scorm.fire({ ...base, attempt: 2, answered: 1, correct: 0, complete: false, passed: false });
  scorm.fire({ ...base, attempt: 2, answered: 5, correct: 1, complete: true, passed: false });
  assert.equal(scorm.last('cmi.success_status'), 'passed', 'a retake never flips a reported pass to failed');
  assert.equal(scorm.written.length, writesAfterPass, 'a weaker retake does not overwrite the passing score');
});

test('a per-module SCO reports completion for its own module, not for the whole course', () => {
  const scoped = driveScorm2004('#/module/kv/lesson/primer');
  scoped.fire({ type: 'module-complete', moduleId: 'kv', moduleTitle: 'KV', completed: 1, total: 20, allComplete: false });
  assert.equal(scoped.last('cmi.completion_status'), 'completed');
  assert.equal(scoped.last('cmi.progress_measure'), '1.0000');
  const root = driveScorm2004('');
  root.fire({ type: 'module-complete', moduleId: 'kv', moduleTitle: 'KV', completed: 1, total: 20, allComplete: false });
  assert.equal(root.last('cmi.completion_status'), 'incomplete', 'a single-SCO package still reports the whole course');
  assert.equal(root.last('cmi.progress_measure'), '0.0500');
});

// --- per-browser quiz draw salt (see docs/QUIZ-POOL.md) ---

function memoryStorage(initial) {
  const store = new Map(Object.entries(initial || {}));
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => { store.set(key, String(value)); },
    removeItem: (key) => { store.delete(key); },
    dump: () => Object.fromEntries(store)
  };
}

function sandboxWithStorage(storage) {
  const box = { window: { LOCAL_AI_COURSE: { modules: [] } }, localStorage: storage };
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname, '..', 'app.js'), 'utf8'), box, { filename: 'app.js' });
  return box.window.LOCAL_AI_COURSE_INTERNALS;
}

test('the draw salt is made once, is 16 lowercase hex characters, and is saved in the v2 progress record', () => {
  const storage = memoryStorage();
  const internals = sandboxWithStorage(storage);
  const first = internals.quizDrawSalt();
  assert.match(first, /^[0-9a-f]{16}$/, 'the salt is 16 lowercase hex characters');
  assert.equal(internals.quizDrawSalt(), first, 'asking again returns the same salt');
  const saved = JSON.parse(storage.getItem('local-ai-course-progress-v2'));
  assert.equal(saved.version, 2);
  assert.equal(saved.salt, first, 'the salt is persisted alongside progress so a reload reproduces the same draw');
});

test('a reload reads the saved salt back, a malformed saved salt is replaced, and two browsers get different salts', () => {
  const storage = memoryStorage();
  const original = sandboxWithStorage(storage).quizDrawSalt();
  const reloaded = sandboxWithStorage(storage);
  reloaded.loadState();
  assert.equal(reloaded.quizDrawSalt(), original, 'a second load of the same storage keeps the same salt');

  const tampered = memoryStorage({ 'local-ai-course-progress-v2': JSON.stringify({ version: 2, done: {}, answers: {}, results: {}, history: [], attempts: {}, position: null, salt: 'not-hex-<script>' }) });
  const repaired = sandboxWithStorage(tampered);
  repaired.loadState();
  assert.equal(repaired.state.drawSalt, '', 'a malformed salt is not trusted on load');
  assert.match(repaired.quizDrawSalt(), /^[0-9a-f]{16}$/, 'and is replaced by a fresh one on first use');

  const other = sandboxWithStorage(memoryStorage()).quizDrawSalt();
  assert.notEqual(other, original, 'a different browser (different storage) gets a different salt');
});

test('presentedQuizQuestions mixes the salt into the draw, so two browsers see different first attempts and each reproduces its own', () => {
  const fullSandbox = loadFullSandbox();
  const internals = fullSandbox.window.LOCAL_AI_COURSE_INTERNALS;
  const course = fullSandbox.window.LOCAL_AI_COURSE;
  const module = course.modules.find((entry) => entry.quiz.length > course.quizPresentedCount(entry));
  assert.ok(module, 'at least one module must hold a pool larger than its presented count');
  internals.state.personaId = '';
  internals.state.drawSalt = 'aaaaaaaaaaaaaaaa';
  const browserA = internals.presentedQuizQuestions(module).map((q) => q.id);
  assert.deepEqual(browserA, course.quizDraw(module, 1, null, 'aaaaaaaaaaaaaaaa').map((q) => q.id), 'the presented set is the salted draw');
  assert.deepEqual(internals.presentedQuizQuestions(module).map((q) => q.id), browserA, 'the same browser reproduces its draw');
  internals.state.drawSalt = 'bbbbbbbbbbbbbbbb';
  const browserB = internals.presentedQuizQuestions(module).map((q) => q.id);
  assert.notDeepEqual(browserB.slice().sort(), browserA.slice().sort(), 'another browser draws a different first attempt for this module');
  assert.equal(browserB.length, browserA.length, 'both browsers are shown the same number of questions');
  assert.equal(internals.presentedQuizCount(module), browserA.length, 'the count helper agrees with the salted draw');
});

test('the salt never leaves the browser: no learning event or quiz record carries it', () => {
  const fullSandbox = loadFullSandbox();
  const internals = fullSandbox.window.LOCAL_AI_COURSE_INTERNALS;
  const course = fullSandbox.window.LOCAL_AI_COURSE;
  const events = [];
  fullSandbox.window.LOCAL_AI_COURSE_EVENTS.subscribe((event) => events.push(event));
  const module = course.modules[0];
  internals.state.personaId = '';
  const salt = internals.quizDrawSalt();
  const record = internals.recordQuizResult(module);
  assert.ok(events.length >= 2, 'recording a result emits the result and interactions events');
  const serialized = JSON.stringify(events) + JSON.stringify(record) + JSON.stringify(internals.state.history);
  assert.equal(serialized.includes(salt), false, 'the salt value must not appear in any emitted event, record, or history entry');
  assert.equal(JSON.stringify(events).includes('"salt"'), false, 'no event carries a salt field');
});

test('clearing course history discards the salt so a cleared browser draws afresh, while the theme and lens keys are untouched', () => {
  const source = fs.readFileSync(path.resolve(__dirname, '..', 'app.js'), 'utf8');
  const start = source.indexOf('function clearCourseHistory()');
  assert.ok(start > 0, 'clearCourseHistory must exist');
  const body = source.slice(start, source.indexOf('\n  }\n', start));
  assert.match(body, /state\.drawSalt = '';/, 'clearCourseHistory resets the draw salt with the rest of the history');
  assert.doesNotMatch(body, /themeKey|personaKey/, 'clearing history must not touch the theme or learning-lens preferences');
  // And the reset actually takes effect through the same storage path the button uses.
  const storage = memoryStorage();
  const internals = sandboxWithStorage(storage);
  const before = internals.quizDrawSalt();
  internals.state.drawSalt = '';
  internals.saveState();
  assert.equal(JSON.parse(storage.getItem('local-ai-course-progress-v2')).salt, '', 'the cleared salt is what gets saved');
  assert.notEqual(internals.quizDrawSalt(), before, 'the next draw uses a newly made salt');
});

// --- restructure: moved lessons, module origins, saved-progress migration ---
function fullWithStorage(storage) {
  const box = { window: {}, localStorage: storage };
  for (const filename of [
    'data/persona-data.js', 'data/course-data.js', 'data/course-data-practical.js', 'data/course-data-advanced.js',
    'data/course-data-hosting-labs.js', 'data/course-data-hardware-practicals.js', 'data/course-data-primers.js', 'data/course-data-math-notes.js',
    'data/course-data-flow-examples.js', 'data/course-data-figures.js', 'data/course-data-resources.js', 'data/course-data-quiz-bank.js', 'data/course-data-plain-companion.js', 'data/course-data-lens-examples.js', 'app.js'
  ]) {
    vm.runInNewContext(fs.readFileSync(path.resolve(__dirname, '..', filename), 'utf8'), box, { filename });
  }
  return { course: box.window.LOCAL_AI_COURSE, internals: box.window.LOCAL_AI_COURSE_INTERNALS };
}
const progressKey = 'local-ai-course-progress-v2';
function passingRecord(module, internals) {
  const total = internals.presentedCountFor(module); // a record's total cannot exceed one attempt's presented count
  return { moduleId: module.id, attempt: 1, answered: total, correct: total, total, levels: '', updatedAt: '2026-09-01T00:00:00.000Z' };
}

test('movedSections and moduleOrigins point at real modules and lessons', () => {
  const { course } = fullWithStorage(memoryStorage());
  const ids = new Set(course.modules.map((module) => module.id));
  const entries = Object.entries(course.movedSections);
  assert.equal(entries.length, 18);
  for (const [from, target] of entries) {
    const [oldId, sectionId] = from.split('/');
    assert.ok(ids.has(oldId), `${from}: source module exists`);
    assert.ok(ids.has(target), `${from}: target module exists`);
    assert.ok(course.modules.find((m) => m.id === target).sections.some((s) => s.id === sectionId), `${from}: target holds the lesson`);
    assert.ok(!course.modules.find((m) => m.id === oldId).sections.some((s) => s.id === sectionId), `${from}: source no longer holds it`);
  }
  for (const [moduleId, origin] of Object.entries(course.moduleOrigins)) {
    assert.ok(ids.has(moduleId) && ids.has(origin), `${moduleId} <- ${origin}`);
  }
  assert.equal(course.moduleOrigins['build-agent-harness'], 'first-local-program');
});

test('an old lesson link opens in the new module, an unknown lesson still falls back to the primer', () => {
  const { internals } = fullWithStorage(memoryStorage());
  const moved = internals.parseCourseRoute('#/module/serving/lesson/gateway-cache-lab');
  assert.equal(moved.module.id, 'gateway-labs');
  assert.equal(moved.step.id, 'gateway-cache-lab');
  assert.equal(moved.missingLesson, false);
  assert.equal(internals.stepRoute(moved.module, moved.step), '#/module/gateway-labs/lesson/gateway-cache-lab');
  const unknown = internals.parseCourseRoute('#/module/serving/lesson/no-such-lesson');
  assert.equal(unknown.module.id, 'serving');
  assert.equal(unknown.step.id, 'primer');
  assert.equal(unknown.missingLesson, true);
  assert.equal(internals.parseCourseRoute('#/module/serving/lesson/primer').module.id, 'serving', 'a lesson that did not move is untouched');
  assert.match(source, /function navigateFromHash[\s\S]+?replaceRoute\(canonical\)/, 'the canonical hash replaces, not pushes');
});

test('a saved resume position inside a moved lesson follows the lesson on load', () => {
  const storage = memoryStorage({ [progressKey]: JSON.stringify({ version: 2, done: {}, answers: {}, results: {}, history: [], attempts: {}, position: { moduleId: 'harnesses', stepKey: 'lesson:mcp' } }) });
  const { internals } = fullWithStorage(storage);
  internals.loadState();
  assert.deepEqual({ ...internals.state.position }, { moduleId: 'harness-instructions-mcp', stepKey: 'lesson:mcp' });
});

test('a record from before the restructure inherits passes once; a new or cleared learner gets none', () => {
  const probe = fullWithStorage(memoryStorage());
  const byId = (id) => probe.course.modules.find((module) => module.id === id);
  const old = { version: 2, done: {}, answers: {}, results: {}, attempts: {}, position: null,
    history: [passingRecord(byId('operations'), probe.internals), passingRecord(byId('harnesses'), probe.internals)] };
  const storage = memoryStorage({ [progressKey]: JSON.stringify(old) });
  const { internals } = fullWithStorage(storage);
  internals.loadState();
  assert.deepEqual(Array.from(internals.state.inheritedPasses).sort(), ['harness-instructions-mcp', 'observability-cost']);
  const saved = JSON.parse(storage.getItem(progressKey));
  assert.equal(saved.structure, 1);
  assert.deepEqual(saved.inherited.slice().sort(), ['harness-instructions-mcp', 'observability-cost']);
  const observability = probe.course.modules.find((m) => m.id === 'observability-cost');
  assert.equal(internals.modulePassed(observability, internals.state.results, internals.state.history), false, 'not counted as a passed knowledge check');
  assert.equal(internals.moduleUnlocked(observability, internals.state.results, internals.state.history), true, 'but gating treats it as unlocked');

  // The marker stops it rerunning: dropping an entry from a marked record does not bring it back.
  saved.inherited = [];
  const marked = fullWithStorage(memoryStorage({ [progressKey]: JSON.stringify(saved) }));
  marked.internals.loadState();
  assert.deepEqual(Array.from(marked.internals.state.inheritedPasses), []);

  // A brand-new learner (no record) gets nothing, and the first save carries the marker.
  const fresh = fullWithStorage(memoryStorage());
  fresh.internals.loadState();
  assert.deepEqual(Array.from(fresh.internals.state.inheritedPasses), []);
  fresh.internals.saveState();
  assert.equal(fresh.internals.state.structure, 1);

  // Clearing history empties the list and keeps the marker.
  const clearBody = source.slice(source.indexOf('function clearCourseHistory'), source.indexOf('function trapFocus'));
  assert.match(clearBody, /state\.inheritedPasses = \[\];\s+state\.structure = courseStructureVersion;/);
});

test('an inherited module with its own result is not re-inherited, and gating uses the unlocked rule', () => {
  const probe = fullWithStorage(memoryStorage());
  const byId = (id) => probe.course.modules.find((module) => module.id === id);
  const old = { version: 2, done: {}, answers: {}, attempts: {}, position: null, results: {},
    history: [passingRecord(byId('operations'), probe.internals), { ...passingRecord(byId('observability-cost'), probe.internals), correct: 0 }] };
  const { internals, course } = fullWithStorage(memoryStorage({ [progressKey]: JSON.stringify(old) }));
  internals.loadState();
  assert.ok(!Array.from(internals.state.inheritedPasses).includes('observability-cost'), 'a module with a result of its own keeps that result');
  internals.state.inheritedPasses.push('observability-cost');
  const list = [byId('operations'), byId('observability-cost')];
  assert.equal(internals.firstUnpassedModuleIndex(list, internals.state.results, internals.state.history), -1);
  assert.equal(course.modules.length > 0, true);
});

test('a raw table inside a lesson body is wrapped in a scrollable, labelled region', () => {
  const internals = sandbox.window.LOCAL_AI_COURSE_INTERNALS;
  const html = internals.renderSection({ id: 'demo', title: 'Price list', body: '<p>Before.</p><table><thead><tr><th>A</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table><p>After.</p>' }, 0, 'h2', false, '');
  assert.match(html, /<div class="table-wrap table-wrap-inline" tabindex="0" role="region" aria-label="Table in Price list"><table class="inline-table">/);
  assert.match(html, /<\/table><\/div><p>After\.<\/p>/);
  assert.equal((html.match(/table-wrap-inline/g) || []).length, 1);
  const plain = internals.renderSection({ id: 'demo', title: 'No table', body: '<p>Only prose.</p>' }, 0, 'h2', false, '');
  assert.ok(!plain.includes('table-wrap-inline'));
});
