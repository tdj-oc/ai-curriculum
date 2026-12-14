const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');

function loadData() {
  const sandbox = { window: {} };
  for (const filename of [
    'data/persona-data.js', 'data/course-data.js', 'data/course-data-practical.js', 'data/course-data-advanced.js',
    'data/course-data-hosting-labs.js', 'data/course-data-hardware-practicals.js', 'data/course-data-primers.js', 'data/course-data-math-notes.js',
    'data/course-data-flow-examples.js', 'data/course-data-figures.js', 'data/course-data-resources.js', 'data/course-data-quiz-bank.js', 'data/course-data-plain-companion.js', 'data/course-data-lens-examples.js'
  ]) vm.runInNewContext(fs.readFileSync(path.join(root, filename), 'utf8'), sandbox, { filename });
  return { catalog: sandbox.window.AI_CURRICULUM_PERSONAS, course: sandbox.window.LOCAL_AI_COURSE };
}

test('full course is the explicit default and ten broad lenses are optional', () => {
  const { catalog } = loadData();
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const selectable = catalog.profiles.filter((profile) => profile.selectable !== false);
  const ids = selectable.map((profile) => profile.id);

  assert.match(html, /<option value="">Full course — no learning lens<\/option>/);
  assert.equal(selectable.length, 10, 'keep enough coverage without an overwhelming persona menu');
  for (const required of [
    'first-time-learner', 'teenager', 'university-student', 'software-engineer',
    'agent-builder', 'local-ai-operator', 'systems-learner', 'product-manager',
    'security-reviewer', 'instructor-editor'
  ]) assert.ok(ids.includes(required), `missing selectable lens: ${required}`);
  assert.equal(catalog.profiles.find((profile) => profile.id === 'accessible-mobile-learner').selectable, false);
});

test('every persona path reuses valid modules in canonical order', () => {
  const { catalog, course } = loadData();
  const moduleIds = course.modules.map((module) => module.id);
  const moduleIndex = new Map(moduleIds.map((id, index) => [id, index]));

  for (const profile of catalog.profiles) {
    assert.ok(profile.id && profile.name && profile.lens && profile.goal);
    assert.equal(new Set(profile.recommendedModules).size, profile.recommendedModules.length, `${profile.id} repeats a module`);
    for (const id of profile.recommendedModules) assert.ok(moduleIndex.has(id), `${profile.id} references unknown ${id}`);
    const positions = Array.from(profile.recommendedModules, (id) => moduleIndex.get(id));
    assert.deepEqual(positions, [...positions].sort((left, right) => left - right), `${profile.id} changes prerequisite order`);
    for (const id of profile.condensedModules) assert.ok(profile.recommendedModules.includes(id), `${profile.id} condenses an off-path module`);
  }
});

test('each selectable lens has assumptions, search signals, and one data-bearing practical example', () => {
  const { catalog } = loadData();
  for (const profile of catalog.profiles.filter((candidate) => candidate.selectable !== false)) {
    assert.ok(profile.assumedKnowledge.length >= 2, `${profile.id} needs explicit assumptions`);
    assert.ok(profile.signals.length >= 6, `${profile.id} needs discoverability language`);
    assert.ok(profile.example && profile.recommendedModules.includes(profile.example.moduleId));
    for (const field of ['title', 'input', 'action', 'output', 'meaning']) {
      assert.ok(profile.example[field].length >= 18, `${profile.id} example needs a useful ${field}`);
    }
  }
});

test('the application changes path and emphasis without duplicating course data or progress', () => {
  const source = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(source, /function activeModules\(\)/);
  assert.match(source, /profile\.recommendedModules/);
  assert.match(source, /personaScore/);
  assert.match(source, /ai-curriculum-learning-lens-v1/);
  assert.match(source, /local-ai-course-progress-v1/);
  assert.doesNotMatch(source, /persona.*progressKey\s*=/i);
});

test('every lens declares which quiz levels it presents and only the instructor lens reveals the answer key', () => {
  const { catalog } = loadData();
  for (const profile of catalog.profiles) {
    assert.ok(Array.isArray(profile.quizLevels) && profile.quizLevels.length > 0, `${profile.id} needs quizLevels`);
    for (const level of profile.quizLevels) assert.ok(['core', 'stretch', 'expert'].includes(level), `${profile.id} has unknown quiz level ${level}`);
    assert.ok(profile.quizLevels.includes('core'), `${profile.id} must always present core questions`);
    assert.equal(Boolean(profile.quizAnswerKey), profile.id === 'instructor-editor', `${profile.id} must not reveal the answer key`);
  }
});

test('search data is serializable and shared by the browser search and the repository script', () => {
  const { catalog } = loadData();
  const data = JSON.parse(JSON.stringify(catalog.search));
  assert.ok(data.stopWords.includes('how') && data.stopWords.includes('it') && data.stopWords.includes('my'));
  for (const [phrase, terms] of Object.entries(data.synonyms)) {
    assert.equal(phrase, phrase.toLowerCase());
    assert.ok(Array.isArray(terms) && terms.length > 0 && terms.every((term) => typeof term === 'string'));
  }
  for (const phrase of ['remember', 'make things up', 'private', 'fast enough', 'model file', 'talk to it', 'cost']) assert.ok(data.synonyms[phrase], `missing learner phrase: ${phrase}`);

  // Stopwords make no group; a phrase from the map becomes one group that also searches its course terms.
  assert.deepEqual([...catalog.searchGroups('how is the kv cache for my it').map((group) => group.label)], ['kv', 'cache']);
  const groups = catalog.searchGroups('how do I make things up');
  assert.deepEqual([...groups.map((group) => group.label)], ['make things up']);
  assert.ok(groups[0].alternatives.includes('hallucination'));

  const source = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(source, /AI_CURRICULUM_PERSONAS/);
  assert.match(source, /rankSections\(/, 'the in-app search must use the shared ranking');
});
