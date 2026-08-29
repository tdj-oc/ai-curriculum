const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');

function loadCourse() {
  const sandbox = { window: {} };
  for (const filename of ['course-data.js', 'course-data-practical.js', 'course-data-advanced.js']) {
    const source = fs.readFileSync(path.join(root, filename), 'utf8');
    vm.runInNewContext(source, sandbox, { filename });
  }
  return sandbox.window.LOCAL_AI_COURSE;
}

test('the static shell exposes every interaction hook', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const requiredIds = [
    'app', 'courseNav', 'navProgress', 'globalProgress', 'searchInput',
    'searchResults', 'themeToggle', 'menuToggle', 'sidebar', 'continueBtn',
    'courseOverview', 'moduleView', 'moduleContent', 'prevModule', 'nextModule',
    'markComplete', 'resetProgress', 'commandPalette', 'paletteInput',
    'paletteResults', 'paletteClose', 'moduleGrid', 'sidebarScrim'
  ];
  for (const id of requiredIds) assert.match(html, new RegExp(`id=["']${id}["']`), `missing #${id}`);
});

test('curriculum is broad, ordered, and structurally complete', () => {
  const course = loadCourse();
  assert.ok(course && Array.isArray(course.modules));
  assert.ok(course.modules.length >= 25, 'expected the full 25-module learning path');
  const ids = new Set();
  course.modules.forEach((module, index) => {
    assert.equal(module.number, index + 1, `${module.id} number is out of order`);
    assert.ok(module.id && !ids.has(module.id), `duplicate module id: ${module.id}`);
    ids.add(module.id);
    assert.ok(module.title && module.summary && module.duration && module.level);
    assert.ok(module.objectives.length >= 3, `${module.id} needs objectives`);
    assert.ok(module.sections.length >= 3, `${module.id} needs depth`);
    assert.ok(module.takeaways.length >= 3, `${module.id} needs takeaways`);
    assert.ok(module.quiz.length >= 3, `${module.id} needs a real knowledge check`);
  });
});

test('every quiz has valid choices, one in-range answer, and an explanation', () => {
  const course = loadCourse();
  for (const module of course.modules) {
    for (const question of module.quiz) {
      assert.ok(question.question.length > 8);
      assert.ok(question.options.length >= 3);
      assert.ok(Number.isInteger(question.answer));
      assert.ok(question.answer >= 0 && question.answer < question.options.length);
      assert.ok(question.explanation.length > 12);
    }
  }
});

test('the requested concepts appear in substantive curriculum content', () => {
  const text = JSON.stringify(loadCourse()).toLowerCase();
  const topics = [
    'tensor', 'transformer', 'residual', 'tokenization', 'rope', 'attention',
    'prefill', 'decode', 'kv cache', 'paged attention', 'sampling', 'quantization',
    'gguf', 'memory bandwidth', 'llama.cpp', 'ollama', 'vllm', 'litellm',
    'agentic', 'rag', 'speculative', 'concurrency', 'observability', 'harness',
    'agents.md', 'skill', 'command', 'model context protocol', 'context window',
    'recall', 'reasoning', 'thinking', 'lora', 'custom model', 'checksum',
    'troubleshooting', 'recall@k', 'mixture-of-experts', 'multimodal', 'capstone',
    'cross-entropy', 'backpropagation', 'adamw', 'distillation', 'cosine', 'bm25',
    'reranking', 'flashattention', 'numa', 'roofline'
  ];
  for (const topic of topics) assert.ok(text.includes(topic), `missing topic: ${topic}`);
});

test('course includes equations, diagrams, labs, and comparison tables', () => {
  const sections = loadCourse().modules.flatMap((module) => module.sections);
  assert.ok(sections.filter((section) => section.equations?.length).length >= 6);
  assert.ok(sections.filter((section) => section.diagram).length >= 8);
  assert.ok(sections.filter((section) => section.lab).length >= 3);
  assert.ok(sections.filter((section) => section.table).length >= 5);
});

test('every module teaches through at least one explicit practical example', () => {
  for (const module of loadCourse().modules) {
    assert.match(JSON.stringify(module), /Practical example:/i, `${module.id} needs a practical example`);
  }
});

test('application selectors and script order agree with the static shell', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const ids = [...app.matchAll(/\$\('#([A-Za-z][\w-]*)'\)/g)].map((match) => match[1]);
  for (const id of new Set(ids)) assert.match(html, new RegExp(`id=["']${id}["']`), `app.js expects missing #${id}`);
  assert.ok(html.indexOf('course-data.js') < html.indexOf('course-data-practical.js'));
  assert.ok(html.indexOf('course-data-practical.js') < html.indexOf('course-data-advanced.js'));
  assert.ok(html.indexOf('course-data-advanced.js') < html.indexOf('app.js'));
  assert.doesNotMatch(html, /<(?:script|link)[^>]+(?:src|href)=["']https?:/i, 'course must not require remote assets');
});

test('accessibility semantics cover progress and search controls', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(html, /role="progressbar"[^>]+aria-valuemin="0"[^>]+aria-valuemax="100"/);
  assert.match(html, /id="searchInput"[^>]+aria-controls="searchResults"[^>]+aria-expanded="false"/);
  assert.match(html, /id="searchResults"[^>]+role="region"/);
  assert.match(html, /id="commandPalette"[^>]+aria-modal="true"/);
});
