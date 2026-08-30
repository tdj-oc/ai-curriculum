const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');

function loadCourse() {
  const sandbox = { window: {} };
  for (const filename of ['course-data.js', 'course-data-practical.js', 'course-data-advanced.js', 'course-data-hosting-labs.js', 'course-data-primers.js', 'course-data-math-notes.js', 'course-data-flow-examples.js']) {
    const source = fs.readFileSync(path.join(root, filename), 'utf8');
    vm.runInNewContext(source, sandbox, { filename });
  }
  return sandbox.window.LOCAL_AI_COURSE;
}

test('the static shell exposes every interaction hook', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(html, /<title>AI Curriculum — Interactive Course<\/title>/);
  assert.match(html, /<strong>AI Curriculum<\/strong>/);
  assert.doesNotMatch(html, /Local Models, Clearly|<strong>Local Models<\/strong>/);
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
    'reranking', 'flashattention', 'numa', 'roofline', 'docker compose',
    'open webui', 'reverse proxy', 'least privilege', 'hugging face', 'deepseek',
    'oh my pi', 'safetensors', 'approval mode', 'remote code'
  ];
  for (const topic of topics) assert.ok(text.includes(topic), `missing topic: ${topic}`);
});

test('only long multi-stage modules use parts and every lesson appears exactly once', () => {
  const course = loadCourse();
  const groupedIds = Array.from(course.modules.filter((module) => module.sectionGroups), (module) => module.id);
  assert.deepEqual(groupedIds, [
    'harnesses',
    'first-local-model',
    'learning-loss-gradients-adaptation',
    'rag-ingestion-grounded-answer'
  ]);

  for (const module of course.modules.filter((candidate) => candidate.sectionGroups)) {
    assert.ok(module.sections.length >= 7, `${module.id} should only be grouped when it is long enough to benefit`);
    const lessonIds = Array.from(module.sections).filter((section) => section.id !== 'primer').map((section) => section.id);
    const groupedLessonIds = Array.from(module.sectionGroups).flatMap((group) => {
      assert.ok(group.id && group.title.length >= 12 && group.summary.length >= 45, `${module.id} needs plain-language part labels`);
      assert.ok(group.sections.length >= 2, `${module.id}/${group.id} is too small to justify a part`);
      return Array.from(group.sections);
    });
    assert.deepEqual(groupedLessonIds, lessonIds, `${module.id} parts must preserve the lesson order`);
    assert.equal(new Set(groupedLessonIds).size, lessonIds.length, `${module.id} parts must cover each lesson once`);
  }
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
  assert.ok(html.indexOf('course-data-advanced.js') < html.indexOf('course-data-hosting-labs.js'));
  assert.ok(html.indexOf('course-data-hosting-labs.js') < html.indexOf('course-data-primers.js'));
  assert.ok(html.indexOf('course-data-primers.js') < html.indexOf('course-data-math-notes.js'));
  assert.ok(html.indexOf('course-data-math-notes.js') < html.indexOf('course-data-flow-examples.js'));
  assert.ok(html.indexOf('course-data-flow-examples.js') < html.indexOf('app.js'));
  assert.doesNotMatch(html, /<(?:script|link)[^>]+(?:src|href)=["']https?:/i, 'course must not require remote assets');
});

test('accessibility semantics cover progress and search controls', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(html, /role="progressbar"[^>]+aria-valuemin="0"[^>]+aria-valuemax="100"/);
  assert.match(html, /id="searchInput"[^>]+aria-controls="searchResults"[^>]+aria-expanded="false"/);
  assert.match(html, /id="searchResults"[^>]+role="region"/);
  assert.match(html, /id="commandPalette"[^>]+aria-modal="true"/);
});

test('every module defines its vocabulary before objectives and deeper mechanics', () => {
  const course = loadCourse();
  for (const module of course.modules) {
    const primer = module.sections[0];
    assert.equal(primer.id, 'primer', `${module.id} must start with a term primer`);
    assert.ok(primer.body.length >= 250, `${module.id} primer needs explanatory depth`);
    assert.deepEqual(Array.from(primer.table.headers), ['Term', 'Meaning', 'Concrete example']);
    assert.ok(primer.table.rows.length >= 7, `${module.id} primer needs broad vocabulary coverage`);
    for (const row of primer.table.rows) {
      assert.equal(row.length, 3);
      assert.ok(row[0].length >= 2 && row[1].length >= 20 && row[2].length >= 10, `${module.id} has a shallow term definition`);
    }
  }
});

test('module one explains prefill and decode before tracing the pipeline', () => {
  const first = loadCourse().modules[0];
  const primerText = `${first.sections[0].body} ${JSON.stringify(first.sections[0].table)}`.toLowerCase();
  assert.match(primerText, /prefill[^.]{0,80}(first|prompt|process)/);
  assert.match(primerText, /decode[^.]{0,120}(repeat|next-token|one new)/);
  assert.match(primerText, /kv cache[^.]{0,160}(key|value|attention)/);
});

test('important acronyms are expanded where they are first taught', () => {
  const course = loadCourse();
  const primerText = Object.fromEntries(course.modules.map((module) => [module.id, JSON.stringify(module.sections[0]).toLowerCase()]));
  const expectations = {
    'mental-model': ['artificial intelligence', 'large language model', 'key', 'value'],
    hardware: ['central processing unit', 'graphics processing unit', 'neural processing unit', 'random-access memory', 'floating-point operations per second'],
    serving: ['application programming interface', 'hypertext transfer protocol', 'javascript object notation', 'authentication', 'authorization'],
    agents: ['retrieval-augmented generation'],
    harnesses: ['model context protocol'],
    'reasoning-custom': ['low-rank adaptation'],
    'learning-loss-gradients-adaptation': ['stochastic gradient descent', 'supervised fine-tuning', 'direct preference optimization'],
    'rag-ingestion-grounded-answer': ['optical character recognition'],
    'performance-engineering-profiling': ['single instruction, multiple data', 'non-uniform memory access', 'peripheral component interconnect express']
  };
  for (const [moduleId, expansions] of Object.entries(expectations)) {
    for (const expansion of expansions) assert.ok(primerText[moduleId].includes(expansion), `${moduleId} must explain ${expansion}`);
  }
});

test('mathematical notation is introduced before equations are used', () => {
  const course = loadCourse();
  const tensors = course.modules.find((module) => module.id === 'tensors');
  const training = course.modules.find((module) => module.id === 'learning-loss-gradients-adaptation');
  const retrieval = course.modules.find((module) => module.id === 'rag-ingestion-grounded-answer');
  assert.equal(tensors.sections[1].id, 'notation-basics');
  assert.equal(training.sections[1].id, 'notation-training');
  assert.equal(retrieval.sections[1].id, 'notation-retrieval');
  const basicNotation = JSON.stringify(tensors.sections[1]);
  for (const symbol of ['∈', 'ℝ', 'Σ', '√', '||q||₂', '≤', '≈']) {
    assert.ok(basicNotation.includes(symbol), `basic notation guide must explain ${symbol}`);
  }
  assert.match(JSON.stringify(training.sections[1]), /∂L\/∂w/);
  assert.match(JSON.stringify(retrieval.sections[1]), /Recall@k/);
});

test('every formal equation has a spoken reading, symbol key, dimensional check, and worked example', () => {
  const equations = loadCourse().modules.flatMap((module) => module.sections.flatMap((section) => section.equations || []));
  assert.ok(equations.length >= 14);
  for (const equation of equations) {
    assert.ok(equation.read.length >= 35, `${equation.label} needs a useful spoken reading`);
    assert.ok(equation.symbols.length >= 5, `${equation.label} needs symbol-level explanations`);
    assert.ok(equation.shape.length >= 50, `${equation.label} needs a shape or unit check`);
    assert.ok(equation.example.length >= 50, `${equation.label} needs a worked practical example`);
  }
});

test('every process diagram has enough labelled blocks for guided interaction', () => {
  const diagrams = loadCourse().modules.flatMap((module) => module.sections.map((section) => section.diagram).filter(Boolean));
  assert.ok(diagrams.length >= 20);
  for (const diagram of diagrams) {
    assert.ok(diagram.steps.length >= 4, `${diagram.title} needs a meaningful flow`);
    for (const step of diagram.steps) {
      assert.ok(step.label.length >= 1 && step.detail.length >= 2, `${diagram.title} has an unexplained block`);
    }
  }
});

test('every animated block traces practical input through a change to measured output', () => {
  const diagrams = loadCourse().modules.flatMap((module) => module.sections.map((section) => section.diagram).filter(Boolean));
  let traceSteps = 0;
  for (const diagram of diagrams) {
    assert.ok(diagram.example.scenario.length >= 60, `${diagram.title} needs a concrete scenario`);
    assert.equal(diagram.example.steps.length, diagram.steps.length);
    const sortedOrder = Array.from(diagram.example.order).sort((a, b) => a - b);
    assert.deepEqual(sortedOrder, Array.from({ length: diagram.steps.length }, (_, index) => index), `${diagram.title} trace order must visit each block once`);
    diagram.example.steps.forEach((step, index) => {
      traceSteps += 1;
      assert.ok(step.input.length >= 3, `${diagram.title} step ${index} needs input data`);
      assert.ok(step.action.length >= 35, `${diagram.title} step ${index} must explain what happens`);
      assert.ok(step.output.length >= 10, `${diagram.title} step ${index} needs output data`);
      assert.ok(step.note.length >= 30, `${diagram.title} step ${index} needs interpretation`);
      assert.match(`${step.input} ${step.output}`, /[=:→\[\]{},0-9]/, `${diagram.title} step ${index} needs visible data, not only prose`);
    });
  }
  assert.ok(traceSteps >= 104, 'expected a concrete trace for every animated block');
});

test('module summaries use plain outcomes instead of unexplained specialist shorthand', () => {
  const course = loadCourse();
  const forbidden = /\b(?:dtype|prefill|logits|kv cache|gguf|gptq|awq|exl2|rag|mcp|numa|roofline|backpropagation|quantization)\b/i;
  for (const module of course.modules) {
    assert.doesNotMatch(module.summary, forbidden, `${module.id} summary should be beginner-readable`);
    assert.ok(module.summary.split(/\s+/).length <= 34, `${module.id} summary should stay direct`);
  }
  assert.equal(course.modules.find((module) => module.id === 'tensors').summary, 'See how models store numbers in lists and grids, and how their sizes and number formats decide which calculations work and fit in memory.');
});

test('hosting lessons are ordered, runnable after substitution, and explicit about product roles', () => {
  const course = loadCourse();
  const runtimes = course.modules.find((module) => module.id === 'runtimes');
  const firstRun = course.modules.find((module) => module.id === 'first-local-model');
  const ids = firstRun.sections.map((section) => section.id);
  const expectedOrder = [
    'primer', 'prerequisites', 'hosting-safety-contract', 'runtime-artifact', 'conversation',
    'ollama-hosting-lab', 'llama-cpp-hosting-lab', 'open-webui-compose-lab',
    'vllm-other-hosting-paths', 'hosting-operations-checklist', 'first-lab'
  ];
  expectedOrder.forEach((id, index) => assert.equal(ids[index], id, `hosting lesson order should introduce ${id} at step ${index}`));

  const text = JSON.stringify({ runtimes, firstRun }).toLowerCase();
  for (const required of [
    'docker compose up -d', '127.0.0.1:11434:11434', '127.0.0.1:3000:8080',
    '/api/chat', '/v1/chat/completions', 'ghcr.io/ggml-org/llama.cpp',
    'ghcr.io/open-webui/open-webui', 'vllm/vllm-openai', 'host.docker.internal'
  ]) assert.ok(text.includes(required), `hosting lab missing ${required}`);
  assert.match(text, /open webui[^.]{0,180}(not the model runtime|does not calculate|not an inference engine)/);
  assert.match(text, /docker[^.]{0,160}(never predicts|does not run model|not a virtual machine)/);
});

test('hosting examples fail closed and explain security and data-loss boundaries', () => {
  const firstRun = loadCourse().modules.find((module) => module.id === 'first-local-model');
  const text = JSON.stringify(firstRun).toLowerCase();
  const commands = firstRun.sections.flatMap((section) => [...String(section.body || '').matchAll(/<pre><code>([\s\S]*?)<\/code><\/pre>/g)].map((match) => match[1])).join('\n');
  for (const safeguard of [
    'learning deployments', 'no authentication', 'loopback', 'reverse proxy', 'authentication',
    'authorization', 'firewall', 'rate limits', 'least privilege', 'docker socket',
    'read-only', 'secret manager', 'persistent-data deletion', 'human review', 'rollback'
  ]) assert.ok(text.includes(safeguard), `hosting security guidance missing ${safeguard}`);
  assert.ok(text.includes('docker compose down preserves named volumes'));
  assert.ok(text.includes('adding -v'));
  assert.doesNotMatch(text, /webui_auth(?:=|:\s*)false/);
  assert.doesNotMatch(commands, /-p (?:3000|8080|11434):/i, 'published learning ports must include an explicit loopback address');
  assert.doesNotMatch(commands, /--privileged(?:\s|&lt;)/i, 'learning commands must not grant privileged mode');
});
