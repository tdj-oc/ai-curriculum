const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');

function totalGuidedStudyMinutes(course) {
  return course.modules.reduce((total, module) => total + Number(module.duration.match(/(\d+)\s*min/i)[1]), 0);
}

function guidedStudyLabel(minutes) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return remainder ? `${hours}h ${remainder}m` : `${hours}h`;
}

function guidedStudyIsoDuration(minutes) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return remainder ? `PT${hours}H${remainder}M` : `PT${hours}H`;
}

function loadCourse() {
  const sandbox = { window: {} };
  for (const filename of ['data/course-data.js', 'data/course-data-practical.js', 'data/course-data-advanced.js', 'data/course-data-hosting-labs.js', 'data/course-data-hardware-practicals.js', 'data/course-data-primers.js', 'data/course-data-math-notes.js', 'data/course-data-flow-examples.js', 'data/course-data-figures.js', 'data/course-data-resources.js', 'data/course-data-quiz-bank.js', 'data/course-data-plain-companion.js', 'data/course-data-lens-examples.js']) {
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
    'paletteResults', 'paletteClose', 'moduleGrid', 'sidebarScrim', 'courseTime',
    'personaSelect', 'personaSelectSidebar', 'learningPathPanel', 'learningPathTitle',
    'learningPathSummary', 'learningPathAssumptions', 'pathToggle', 'detailToggle',
    'searchShortcut', 'progressLabel', 'courseHistory', 'courseHistorySummary',
    'courseHistoryContent', 'historyStatus', 'privacyView', 'privacyTitle',
    'skillsView', 'skillsTitle', 'siteFooter'
  ];
  for (const id of requiredIds) assert.match(html, new RegExp(`id=["']${id}["']`), `missing #${id}`);
});

test('curriculum is broad, ordered, and structurally complete', () => {
  const course = loadCourse();
  assert.ok(course && Array.isArray(course.modules));
  assert.ok(course.modules.length >= 34, 'expected the full 34-module learning path');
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

test('the published guided-study estimate matches all module durations', () => {
  const course = loadCourse();
  const minutes = totalGuidedStudyMinutes(course);
  const label = guidedStudyLabel(minutes);
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(minutes > 0);
  assert.match(html, new RegExp(`id="courseTime">${label}</strong><span id="courseTimeLabel">guided study time`), `index.html must advertise ${label}`);
});

test('the JSON-LD machine-readable workload agrees with the visible label and module durations', () => {
  const course = loadCourse();
  const minutes = totalGuidedStudyMinutes(course);
  const label = guidedStudyLabel(minutes);
  const isoWorkload = guidedStudyIsoDuration(minutes);
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

  const jsonLdMatch = html.match(/<script type="application\/ld\+json">([^<]*)<\/script>/);
  assert.ok(jsonLdMatch, 'index.html must contain an application/ld+json Course block');

  let jsonLd;
  assert.doesNotThrow(() => { jsonLd = JSON.parse(jsonLdMatch[1]); }, 'JSON-LD Course block must be valid, parseable JSON');

  assert.equal(
    jsonLd?.hasCourseInstance?.courseWorkload,
    isoWorkload,
    `JSON-LD courseWorkload must be ${isoWorkload} to match the ${minutes}-minute module total`
  );
  assert.match(
    html,
    new RegExp(`id="courseTime">${label}</strong><span id="courseTimeLabel">guided study time`),
    `visible #courseTime label must also read ${label}`
  );
});

test('every quiz question has a stable id, a valid answer shape, and an explanation', async () => {
  const { validateQuizBank } = await import(pathToFileURL(path.join(root, 'scripts', 'lib', 'quiz-invariants.mjs')).href);
  const { loadPersonaCatalog } = await import(pathToFileURL(path.join(root, 'scripts', 'lib', 'load-course.mjs')).href);
  const personaQuizLevels = (loadPersonaCatalog(root).profiles || []).map((profile) => profile.quizLevels).filter(Array.isArray);
  const report = validateQuizBank(loadCourse(), { strict: true, poolGrowth: true, personaQuizLevels });
  assert.deepEqual(report.errors, []);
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
    'oh my pi', 'safetensors', 'approval mode', 'remote code',
    'direct prompt injection', 'indirect prompt injection', 'jailbreak', 'egress allowlist',
    'openrouter', 'exact response cache', 'semantic cache', 'reasoning effort', 'session management'
  ];
  for (const topic of topics) assert.ok(text.includes(topic), `missing topic: ${topic}`);
});

test('only long multi-stage modules use parts and every lesson appears exactly once', () => {
  const course = loadCourse();
  const groupedIds = Array.from(course.modules.filter((module) => module.sectionGroups), (module) => module.id);
  assert.deepEqual(groupedIds, [
    'build-agent-harness',
    'adapting-models-lora'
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
    assert.doesNotMatch(JSON.stringify(module), /Practical example:(?:<\/strong>)?\s*undefined/i, `${module.id} renders a missing practical example`);
  }
});

test('every module ends with curated HTTPS resources from primary or canonical sources', () => {
  const allowedHosts = new Set([
    'arxiv.org', 'developers.google.com', 'projector.tensorflow.org', 'docs.pytorch.org',
    'huggingface.co', 'docs.nvidia.com', 'github.com', 'docs.ollama.com', 'docs.vllm.ai',
    'www.rfc-editor.org', 'genai.owasp.org', 'www.nist.gov', 'prometheus.io',
    'ai.meta.com', 'www.anthropic.com',
    'docs.docker.com', 'modelcontextprotocol.io', 'agentskills.io', 'docs.openwebui.com',
    'docs.litellm.ai', 'openrouter.ai', 'developers.openai.com', 'opentelemetry.io', 'ml-explore.github.io',
    'www.apache.org', 'platform.claude.com', 'ai.google.dev', 'www.promptfoo.dev', 'inspect.aisi.org.uk', 'alexgarcia.xyz', 'qdrant.tech',
    'aistudio.google.com', 'www.anthropic.com', 'ai.meta.com', 'blog.google', 'saif.google', 'adk.dev', 'digital-strategy.ec.europa.eu',
    'www.unesco.org', 'ai4k12.org', 'ailiteracyframework.org', 'experience-ai.org', 'ai-act-service-desk.ec.europa.eu',
    'www.promptarmor.com', 'claude.com', 'docs.x.ai', 'support.google.com', 'code.claude.com', 'learn.chatgpt.com', 'antigravity.google', 'opencode.ai', 'agents.md'
  ]);
  const kinds = new Set();
  for (const module of loadCourse().modules) {
    assert.ok(Array.isArray(module.resources) && module.resources.length >= 2, `${module.id} needs at least two optional resources`);
    assert.equal(new Set(module.resources.map((resource) => resource.href)).size, module.resources.length, `${module.id} repeats a resource`);
    for (const resource of module.resources) {
      const url = new URL(resource.href);
      kinds.add(resource.kind);
      assert.equal(url.protocol, 'https:');
      assert.ok(allowedHosts.has(url.hostname), `${module.id} uses an unreviewed resource host: ${url.hostname}`);
      assert.equal(url.search, '', `${module.id} resource must not carry tracking or mutable query parameters`);
      assert.ok(resource.title.length >= 12 && resource.why.length >= 60 && resource.kind.length >= 8);
    }
  }
  assert.ok([...kinds].some((kind) => /research paper/i.test(kind)));
  assert.ok([...kinds].some((kind) => /official/i.test(kind)));
  assert.ok([...kinds].some((kind) => /security|risk/i.test(kind)));
});

test('application selectors and script order agree with the static shell', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const ids = [...app.matchAll(/\$\('#([A-Za-z][\w-]*)'\)/g)].map((match) => match[1]);
  for (const id of new Set(ids)) assert.match(html, new RegExp(`id=["']${id}["']`), `app.js expects missing #${id}`);
  assert.ok(html.indexOf('data/persona-data.js') < html.indexOf('data/course-data.js'));
  assert.ok(html.indexOf('data/course-data.js') < html.indexOf('data/course-data-practical.js'));
  assert.ok(html.indexOf('data/course-data-practical.js') < html.indexOf('data/course-data-advanced.js'));
  assert.ok(html.indexOf('data/course-data-advanced.js') < html.indexOf('data/course-data-hosting-labs.js'));
  assert.ok(html.indexOf('data/course-data-hosting-labs.js') < html.indexOf('data/course-data-hardware-practicals.js'));
  assert.ok(html.indexOf('data/course-data-hardware-practicals.js') < html.indexOf('data/course-data-primers.js'));
  assert.ok(html.indexOf('data/course-data-primers.js') < html.indexOf('data/course-data-math-notes.js'));
  assert.ok(html.indexOf('data/course-data-math-notes.js') < html.indexOf('data/course-data-flow-examples.js'));
  assert.ok(html.indexOf('data/course-data-flow-examples.js') < html.indexOf('data/course-data-figures.js'));
  assert.ok(html.indexOf('data/course-data-figures.js') < html.indexOf('data/course-data-resources.js'));
  assert.ok(html.indexOf('data/course-data-flow-examples.js') < html.indexOf('data/course-data-resources.js'));
  assert.ok(html.indexOf('data/course-data-resources.js') < html.indexOf('data/course-data-quiz-bank.js'));
  assert.ok(html.indexOf('data/course-data-quiz-bank.js') < html.indexOf('data/course-data-plain-companion.js'));
  assert.ok(html.indexOf('data/course-data-plain-companion.js') < html.indexOf('data/course-data-lens-examples.js'));
  assert.ok(html.indexOf('data/course-data-lens-examples.js') < html.indexOf('app.js'));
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

test('temperature is defined before first use and then taught with visible probabilities', () => {
  const course = loadCourse();
  const first = course.modules.find((module) => module.id === 'mental-model');
  const sampling = course.modules.find((module) => module.id === 'sampling');
  const firstPrimer = JSON.stringify(first.sections[0]).toLowerCase();
  const temperatureLesson = JSON.stringify(sampling.sections.find((section) => section.id === 'logits')).toLowerCase();
  const firstTrace = JSON.stringify(first.sections.find((section) => section.id === 'pipeline').diagram.example).toLowerCase();

  assert.match(firstPrimer, /temperature[^.]{0,180}(probabilit|highest-scoring)/);
  assert.match(firstPrimer, /not physical heat/);
  for (const value of ['0.665', '0.245', '0.090', '0.867', '0.117', '0.016', '0.506', '0.307', '0.186']) {
    assert.ok(temperatureLesson.includes(value), `temperature example must include ${value}`);
  }
  assert.match(temperatureLesson, /division by zero is undefined/);
  assert.match(firstTrace, /special request for greedy selection/);
  assert.match(firstTrace, /api contract/);
});

test('recurring terms are explained at or before their first important use', () => {
  const course = loadCourse();
  const module = (id) => course.modules.find((candidate) => candidate.id === id);
  assert.match(JSON.stringify(module('mental-model').sections[0]).toLowerCase(), /context window[^.]{0,180}(maximum|model-visible)/);
  assert.match(JSON.stringify(module('mental-model').sections.find((section) => section.id === 'pipeline')).toLowerCase(), /parametric knowledge[^.]{0,180}statistical/);
  assert.match(JSON.stringify(module('attention').sections.find((section) => section.id === 'math')).toLowerCase(), /softmax[^.]{0,180}(nonnegative|sum|total)/);
  assert.match(JSON.stringify(module('serving').sections.find((section) => section.id === 'api')).toLowerCase(), /tool call[^.]{0,220}(structured|proposal)/);
  assert.match(JSON.stringify(module('operations').sections.find((section) => section.id === 'bench')).toLowerCase(), /seed[^.]{0,220}pseudorandom/);
  assert.match(JSON.stringify(module('reasoning-custom').sections.find((section) => section.id === 'types')).toLowerCase(), /custom model[^.]{0,220}(adapted|fine-tuning|distillation)/);
});

test('gateway practical separates cache layers, reasoning controls, and application sessions', () => {
  const course = loadCourse();
  const serving = course.modules.find((module) => module.id === 'serving');
  const gateway = course.modules.find((module) => module.id === 'gateway-labs');
  assert.deepEqual(Array.from(serving.sections, (section) => section.id), [
    'primer', 'api', 'api-generations', 'streaming-and-errors', 'routing', 'gateway-controls', 'auth-and-keys', 'limits'
  ], 'serving keeps concepts only');
  assert.deepEqual(Array.from(gateway.sections, (section) => section.id), [
    'primer', 'structured-output-lab', 'litellm-openrouter-lab', 'gateway-cache-lab',
    'reasoning-levels-lab', 'session-management-lab', 'gateway-security-cleanup'
  ]);
  const order = course.modules.map((module) => module.id);
  assert.equal(order.indexOf('gateway-labs'), order.indexOf('hosting-labs') + 1, 'gateway labs follow the hosting labs');
  assert.ok(order.indexOf('serving') < order.indexOf('hosting-labs'), 'serving concepts come before the labs');

  const servingPrimer = JSON.stringify(serving.sections[0]).toLowerCase();
  for (const term of [
    'exact response cache', 'prompt caching', 'semantic cache', 'reasoning effort',
    'session management', 'sticky routing'
  ]) assert.ok(servingPrimer.includes(term), `serving primer must define ${term}`);
  const primer = JSON.stringify(gateway.sections[0]).toLowerCase();
  for (const term of ['litellm', 'openrouter', 'model alias', 'zero data retention', 'gbnf', 'guided decoding', 'ttl']) {
    assert.ok(primer.includes(term), `gateway-labs primer must define ${term}`);
  }
  assert.doesNotMatch(JSON.stringify(serving), /read now, (?:try|run) (?:it )?after/i, 'serving must not defer lab commands');

  const practical = JSON.stringify(gateway).toLowerCase();
  for (const evidence of [
    'local-general', 'hosted-approved', '127.0.0.1:4000', 'default_off',
    'no-cache', 'no-store', 'x-litellm-cache-key', 'supported_efforts',
    'orchid-7', 'omitted conversation history', 'local-only', 'unset litellm_master_key'
  ]) assert.ok(practical.includes(evidence), `serving practical must include ${evidence}`);
  assert.match(practical, /identifier alone[^.]{0,180}does not give[^.]{0,120}history/);
  assert.match(practical, /higher effort[^.]{0,220}(not|does not)[^.]{0,120}(guarantee|always)/);
  assert.match(practical, /hosted route[^.]{0,220}(leave|boundary|external)/);
});

test('floating-point vocabulary is defined before comparing BF16 and FP16', () => {
  const tensors = loadCourse().modules.find((module) => module.id === 'tensors');
  const primer = JSON.stringify(tensors.sections[0]).toLowerCase();
  const numericFormatSection = tensors.sections.find((section) => section.id === 'dtype');
  const numericFormats = JSON.stringify(numericFormatSection).toLowerCase();

  for (const term of ['exponent', 'significand', 'mantissa', 'fraction bits', 'precision and range', 'quantization / dequantization', 'scale / zero-point', 'arithmetic intensity / memory bandwidth']) {
    assert.ok(primer.includes(term), `tensor primer must define ${term}`);
  }
  for (const evidence of ['6.5', '1.101₂', '1.003', '1.0078125', '1.0009765625', '<code>13</code>', '<code>1.3</code>']) {
    assert.ok(numericFormats.includes(evidence), `numeric-format lesson needs worked evidence: ${evidence}`);
  }
  assert.match(numericFormats, /informally called[^.]{0,80}mantissa/);
  assert.match(numericFormats, /input[^.]{0,120}action[^.]{0,120}output[^.]{0,120}meaning/);
  assert.doesNotMatch(JSON.stringify(numericFormatSection.table), /less mantissa|fewer mantissa bits/i);
});

test('prompt injection safety distinguishes attacks and demonstrates enforced controls', () => {
  const agents = loadCourse().modules.find((module) => module.id === 'agents');
  assert.deepEqual(Array.from(agents.sections, (section) => section.id).slice(0, 6), ['primer', 'loops', 'tool-call-format', 'tool-call-dialects', 'rag', 'prompt-injection']);
  const primer = JSON.stringify(agents.sections[0]).toLowerCase();
  const injection = agents.sections.find((section) => section.id === 'prompt-injection');
  const security = agents.sections.find((section) => section.id === 'security');
  const text = `${primer} ${JSON.stringify(injection)} ${JSON.stringify(security)}`.toLowerCase();

  for (const concept of [
    'direct prompt injection', 'indirect prompt injection', 'jailbreak', 'not the same as sql',
    '../.env', 'evil.example', 'least privilege', 'egress', 'no universal prompt-only defense',
    'skill.md', 'mcp', 'cannot override', 'cannot grant itself permission'
  ]) assert.ok(text.includes(concept), `prompt-injection lesson missing ${concept}`);

  assert.equal(injection.diagram.example.steps.length, 6);
  const trace = JSON.stringify(injection.diagram.example).toLowerCase();
  assert.match(trace, /secret_bytes_read=0/);
  assert.match(trace, /outbound_requests=0/);
  assert.match(trace, /decision=deny/);
});

test('important acronyms are expanded where they are first taught', () => {
  const course = loadCourse();
  const primerText = Object.fromEntries(course.modules.map((module) => [module.id, JSON.stringify(module.sections[0]).toLowerCase()]));
  const expectations = {
    'mental-model': ['artificial intelligence', 'large language model', 'key', 'value'],
    hardware: ['central processing unit', 'graphics processing unit', 'neural processing unit', 'random-access memory', 'floating-point operations per second'],
    serving: ['application programming interface', 'hypertext transfer protocol', 'javascript object notation', 'authentication', 'authorization'],
    agents: ['retrieval-augmented generation'],
    'harness-instructions-mcp': ['model context protocol'],
    'reasoning-custom': ['low-rank adaptation'],
    'learning-loss-gradients-adaptation': ['stochastic gradient descent'],
    'adapting-models-lora': ['supervised fine-tuning', 'direct preference optimization', 'low-rank adaptation'],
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
  // Each notation page sits right before the first lesson that uses its symbols.
  const ids = (module) => module.sections.map((section) => section.id);
  assert.ok(ids(retrieval).indexOf('notation-retrieval') > 0 && ids(retrieval).indexOf('notation-retrieval') < ids(retrieval).indexOf('embeddings'));
  assert.equal(ids(retrieval).indexOf('notation-retrieval') + 1, ids(retrieval).indexOf('embeddings'));
  const ranking = course.modules.find((module) => module.id === 'rag-ranking-grounding');
  assert.equal(ids(ranking).indexOf('notation-metrics') + 1, ids(ranking).indexOf('metrics-freshness'));
  const adapting = course.modules.find((module) => module.id === 'adapting-models-lora');
  assert.equal(ids(adapting).indexOf('notation-adaptation') + 1, ids(adapting).indexOf('inference-artifacts'));
  assert.match(JSON.stringify(adapting.sections[ids(adapting).indexOf('notation-adaptation')]), /ΔW = BA/);
  assert.match(JSON.stringify(ranking.sections[ids(ranking).indexOf('notation-metrics')]), /Recall@k/);
  const basicNotation = JSON.stringify(tensors.sections[1]);
  for (const symbol of ['∈', 'ℝ', 'Σ', '√', '||q||₂', '≤', '≈']) {
    assert.ok(basicNotation.includes(symbol), `basic notation guide must explain ${symbol}`);
  }
  assert.match(JSON.stringify(training.sections[1]), /∂L\/∂w/);
  assert.match(JSON.stringify(retrieval.sections[ids(retrieval).indexOf('notation-retrieval')]), /overlap@k/);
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
  assert.ok(diagrams.length >= 21);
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
  assert.ok(traceSteps >= 110, 'expected a concrete trace for every animated block');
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

const practicalModuleIds = ['local-setup', 'hardware-lanes', 'hosting-labs', 'first-local-program'];
function practicalModules(course) {
  // The first-local-model practical is four consecutive modules; merge them to check the end-to-end lesson order.
  const lane = practicalModuleIds.map((id) => course.modules.find((module) => module.id === id));
  lane.forEach((module, index) => assert.ok(module, `missing practical module ${practicalModuleIds[index]}`));
  const indexes = lane.map((module) => course.modules.indexOf(module));
  // The gateway labs module sits between the hosting labs and the first local program.
  assert.deepEqual(indexes, [indexes[0], indexes[0] + 1, indexes[0] + 2, indexes[0] + 4], 'practical modules must stay in order, with the gateway labs between hosting-labs and first-local-program');
  assert.equal(course.modules[indexes[0] + 3].id, 'gateway-labs');
  return {
    ...lane[0],
    sections: lane.flatMap((module, index) => module.sections.filter((section) => index === 0 || section.id !== 'primer')),
    laterPrimers: lane.slice(1).map((module) => module.sections[0]),
    objectives: lane.flatMap((module) => module.objectives),
    takeaways: lane.flatMap((module) => module.takeaways),
    quiz: lane.flatMap((module) => module.quiz)
  };
}

test('hosting lessons are ordered, runnable after substitution, and explicit about product roles', () => {
  const course = loadCourse();
  const runtimes = course.modules.find((module) => module.id === 'runtimes');
  const firstRun = practicalModules(course);
  const ids = firstRun.sections.map((section) => section.id);
  const expectedOrder = [
    'primer', 'reading-a-command', 'prerequisites', 'hosting-safety-contract', 'port-check', 'runtime-installation-check', 'runtime-artifact', 'port-env-file',
    'choose-model-size', 'hardware-track-map', 'single-nvidia-track', 'dual-nvidia-track', 'mac-mini-track', 'cpu-small-gpu-track', 'other-gpus-and-wsl2', 'on-device-and-second-family', 'open-weights-map-2026', 'conversation',
    'ollama-hosting-lab', 'llama-cpp-hosting-lab', 'open-webui-compose-lab',
    'vllm-other-hosting-paths', 'hardware-ui-harness-bridge', 'local-harness-lab', 'local-harness-capstone',
    'hardware-track-evidence', 'hosting-operations-checklist', 'first-lab'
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
  const firstRun = practicalModules(loadCourse());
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

test('hardware practicals use four alternative lanes and one shared UI, harness, and coding path', () => {
  const firstRun = practicalModules(loadCourse());
  const text = JSON.stringify(firstRun).toLowerCase();
  const ids = firstRun.sections.map((section) => section.id);

  for (const id of [
    'hardware-track-map', 'single-nvidia-track', 'dual-nvidia-track', 'mac-mini-track',
    'hardware-ui-harness-bridge', 'local-harness-lab', 'local-harness-capstone', 'hardware-track-evidence'
  ]) assert.equal(ids.filter((candidate) => candidate === id).length, 1, `${id} should have one canonical lesson`);

  for (const required of [
    'rtx 5090', 'rtx 5070 ti', 'rtx 5070', 'two rtx 3090', 'mac mini',
    'qwen2.5-coder', 'hugging face', 'ollama', 'llama.cpp', 'open webui',
    'ggml_cuda=on', 'cmake --build', '@earendil-works/pi-coding-agent', '/login llama.cpp', 'node --test',
    'prompt injection', 'no built-in sandbox', '127.0.0.1'
  ]) assert.ok(text.includes(required), `hardware practical missing ${required}`);

  assert.match(text, /two separate 24 gb memory devices, not one automatic 48 gb memory pool/);
  assert.match(text, /all four lanes now converge/);
  assert.match(text, /input → action → output → meaning/);
  assert.match(text, /manufacturer specification or publisher file size|conservative starting estimates/);
  assert.doesNotMatch(text, /--privileged(?:\s|&lt;)/i);
});

test('the static knowledge-check count matches the number of questions one attempt presents', () => {
  const course = loadCourse();
  // The static count on the course overview advertises how many questions a learner will actually
  // see (module.quizPresented, via course.quizPresentedCount), not the size of the underlying
  // question pool a randomized draw picks from — those two can diverge once a module's pool grows
  // past its presented count (see docs/QUIZ-POOL.md).
  assert.equal(typeof course.quizPresentedCount, 'function', 'data/course-data-quiz-bank.js must expose quizPresentedCount');
  const total = course.modules.reduce((sum, module) => sum + course.quizPresentedCount(module), 0);
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(html, new RegExp(`id="quizCount">${total}<`), `index.html must advertise ${total} knowledge checks`);
});

test('lesson bodies use only the reviewed markup vocabulary and never inline scripts or handlers', () => {
  const allowed = new Set(['p', 'strong', 'em', 'code', 'pre', 'a', 'figure', 'figcaption', 'ul', 'ol', 'li', 'h3', 'h4', 'br', 'span', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'small', 'kbd']);
  for (const module of loadCourse().modules) {
    for (const section of module.sections) {
      const body = String(section.body || '');
      assert.doesNotMatch(body, /<script|javascript:|\son[a-z]+\s*=|<iframe|<img|<object|<embed|<svg/i, `${module.id}/${section.id} contains disallowed markup`);
      for (const match of body.matchAll(/<\/?([a-z][a-z0-9]*)\b/gi)) {
        assert.ok(allowed.has(match[1].toLowerCase()), `${module.id}/${section.id} uses unexpected tag <${match[1]}>`);
      }
    }
  }
});

test('every lesson that contains commands states the date its details were checked', () => {
  for (const module of loadCourse().modules) {
    for (const section of module.sections) {
      if (!/<pre/.test(String(section.body || ''))) continue;
      assert.match(String(section.reviewedAt || ''), /^\d{4}-\d{2}-\d{2}$/, `${module.id}/${section.id} needs an ISO reviewedAt date`);
      assert.ok(Number.isFinite(Date.parse(section.reviewedAt)), `${module.id}/${section.id} reviewedAt must parse`);
    }
  }
});

test('module levels form one monotonic ladder that ends with the capstone', () => {
  const course = loadCourse();
  const ladder = course.levelLadder;
  assert.ok(Array.isArray(ladder) && ladder.length >= 5);
  let previous = -1;
  for (const module of course.modules) {
    const rank = ladder.indexOf(module.level);
    assert.ok(rank >= 0, `${module.id} has a level outside the ladder: ${module.level}`);
    assert.ok(rank >= previous, `${module.id} (${module.level}) steps back down the ladder`);
    previous = rank;
  }
  assert.equal(course.modules[course.modules.length - 1].id, 'local-service-capstone', 'the capstone must be the final module');
});

test('escaped lesson fields (callouts, table cells, titles) carry no HTML entities or tags', () => {
  // The renderer escapes callout bodies, table cells, and titles, so an entity such as &rsquo; or a
  // <code> tag written there reaches the learner as literal text. Lesson bodies may use both.
  const course = loadCourse();
  const markup = /&[a-z]+;|&#\d+;|<[a-z]+[^>]*>/i;
  const offenders = [];
  for (const module of course.modules) {
    for (const section of module.sections) {
      const fields = [['title', section.title]];
      if (section.callout) fields.push(['callout.title', section.callout.title], ['callout.body', section.callout.body]);
      if (section.table) {
        for (const header of section.table.headers || []) fields.push(['table.header', header]);
        for (const row of section.table.rows || []) for (const cell of row) fields.push(['table.cell', cell]);
      }
      for (const [name, value] of fields) {
        const hit = String(value || '').match(markup);
        if (hit) offenders.push(`${module.id}/${section.id} ${name}: ${hit[0]}`);
      }
    }
  }
  assert.deepEqual(offenders, [], `use literal characters, not entities or tags, in escaped fields:\n${offenders.join('\n')}`);
});
