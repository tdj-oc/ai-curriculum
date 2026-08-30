const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');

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
  assert.equal(result['compression vs FP16'], '4.0×');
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
  assert.equal(capability['maximum tool calls'], '16');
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
  assert.equal(result['ceiling per sequence'], '18.8 tok/s');
});

test('diagram rendering binds concrete data and respects branch-aware trace order', () => {
  const traceSandbox = { window: {} };
  for (const filename of [
    'course-data.js', 'course-data-practical.js', 'course-data-advanced.js',
    'course-data-hosting-labs.js', 'course-data-hardware-practicals.js',
    'course-data-primers.js', 'course-data-math-notes.js',
    'course-data-flow-examples.js', 'course-data-resources.js', 'app.js'
  ]) {
    vm.runInNewContext(fs.readFileSync(path.resolve(__dirname, '..', filename), 'utf8'), traceSandbox, { filename });
  }
  const harnesses = traceSandbox.window.LOCAL_AI_COURSE.modules.find((module) => module.id === 'harnesses');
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
    'course-data.js', 'course-data-practical.js', 'course-data-advanced.js',
    'course-data-hosting-labs.js', 'course-data-hardware-practicals.js', 'course-data-primers.js', 'course-data-math-notes.js',
    'course-data-flow-examples.js', 'course-data-resources.js', 'app.js'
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
      { answer: 1, options: ['A', 'B', 'C'] },
      { answer: 0, options: ['A', 'B', 'C'] },
      { answer: 2, options: ['A', 'B', 'C'] }
    ]
  };
  const answers = { 'demo:0': 1, 'demo:1': 2, 'demo:2': 9, 'other:0': 0 };
  assert.deepEqual({ ...internals.quizResultFor(module, answers) }, { answered: 2, correct: 1, total: 3 });

  const record = { ...internals.quizRecordFor(module, answers, 3, '2026-08-30T12:00:00.000Z') };
  assert.deepEqual(record, {
    moduleId: 'demo', attempt: 3, answered: 2, correct: 1, total: 3, updatedAt: '2026-08-30T12:00:00.000Z'
  });
  assert.equal('question' in record, false);
  assert.equal('options' in record, false);
});

test('stored quiz history rejects impossible or unknown result shapes', () => {
  const normalize = sandbox.window.LOCAL_AI_COURSE_INTERNALS.normalizeQuizRecord;
  const module = { id: 'demo', quiz: [{ options: ['A', 'B'], answer: 0 }] };
  assert.deepEqual({ ...normalize({ moduleId: 'wrong', attempt: 1, answered: 1, correct: 1, total: 99, updatedAt: '2026-08-30T12:00:00.000Z' }, module) }, {
    moduleId: 'demo', attempt: 1, answered: 1, correct: 1, total: 1, updatedAt: '2026-08-30T12:00:00.000Z'
  });
  assert.equal(normalize({ attempt: 0, answered: 1, correct: 1 }, module), null);
  assert.equal(normalize({ attempt: 1, answered: 2, correct: 1 }, module), null);
  assert.equal(normalize({ attempt: 1, answered: 1, correct: 2 }, module), null);
});
