// Static figures: lesson figures (data/course-data-figures.js), the companion's big idea and sketch, the shared
// validator (scripts/lib/figures.mjs), the renderer in app.js, and scripts/figures.mjs on a temporary copy
// of the course data (never on the repository itself).
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const root = path.resolve(__dirname, '..');
const figuresLib = () => import(pathToFileURL(path.join(root, 'scripts', 'lib', 'figures.mjs')).href);
const companionLib = () => import(pathToFileURL(path.join(root, 'scripts', 'lib', 'plain-companion.mjs')).href);
const loaderLib = () => import(pathToFileURL(path.join(root, 'scripts', 'lib', 'load-course.mjs')).href);

// The loader list comes from scripts/lib/load-course.mjs so this file never holds a copy of it.
const textDocument = { createElement: () => ({ set innerHTML(html) { this.textContent = String(html).replace(/<[^>]*>/g, ''); } }) };
async function loadAll(withApp, afterLoad = {}) {
  const { personaFile, courseFiles } = await loaderLib();
  const sandbox = { window: {} };
  for (const filename of [personaFile, ...courseFiles, ...(withApp ? ['app.js'] : [])]) {
    vm.runInNewContext(fs.readFileSync(path.join(root, filename), 'utf8'), sandbox, { filename });
  }
  Object.assign(sandbox, afterLoad);
  return sandbox.window;
}

// One valid figure of each form, with markup-like text that the renderer must escape. The validator
// rejects < and > in data, so the escaping probe uses quotes and an ampersand (no entity).
const SAMPLES = {
  flow: { form: 'flow', title: 'Text to "tokens" & IDs', caption: 'Each step hands its output to the next.', items: [{ label: 'Text' }, { label: 'Pieces', note: 'split by the tokenizer' }, { label: 'IDs', display: '4 numbers' }] },
  cycle: { form: 'cycle', title: 'One decode step', caption: 'The loop runs once per new token.', loop: 'Repeat until the stop token', items: [{ label: 'Read cache' }, { label: 'Score tokens' }, { label: 'Pick one', note: 'the sampler decides', mark: true }] },
  compare: { form: 'compare', title: 'Cache size', caption: 'Fewer KV heads, smaller cache.', items: [{ label: 'MHA', value: 1, display: '1×' }, { label: 'GQA', value: 0.25, display: '0.25×', note: 'common middle ground', mark: true }, { label: 'MQA', value: 0.031 }] },
  stack: { form: 'stack', title: 'What fills memory', caption: 'Weights sit at the bottom; the cache grows on top.', items: [{ label: 'KV cache', value: 1, display: '1 GiB' }, { label: 'Weights', value: 4, display: '4 GiB', note: 'fixed for a model' }] },
  scale: { form: 'scale', title: 'Grid points', caption: 'A value snaps to the nearest point.', ends: ['Smaller', 'Larger'], items: [{ label: '0.6' }, { label: '0.7', note: '0.73 snaps here', mark: true }, { label: '0.8' }] },
  grid: { form: 'grid', title: 'Causal mask', caption: 'Future tokens are blocked.', columns: ['', 'The', 'cat'], rows: [['The', '1', 'blocked'], ['cat', '0.4', '0.6']], marks: [[1, 2]] }
};

test('every lesson figure and every companion sketch in the loaded course is valid', async () => {
  const { figureProblems } = await figuresLib();
  const course = (await loadAll(false)).LOCAL_AI_COURSE;
  const problems = [];
  let figures = 0;
  let lessons = 0;
  const withoutIdeaOrSketch = [];
  for (const module of course.modules) {
    for (const section of module.sections) {
      lessons += 1;
      if (section.figure) { figures += 1; for (const p of figureProblems(section.figure, 'lesson')) problems.push(`${module.id}/${section.id} figure: ${p}`); }
      const entry = course.plainCompanion.modules[module.id] && course.plainCompanion.modules[module.id].sections[section.id];
      if (!entry || !entry.idea || !entry.sketch) withoutIdeaOrSketch.push(`${module.id}/${section.id}`);
      if (entry && entry.sketch) for (const p of figureProblems(entry.sketch, 'teen')) problems.push(`${module.id}/${section.id} sketch: ${p}`);
    }
  }
  assert.deepEqual(problems, []);
  assert.deepEqual(withoutIdeaOrSketch, [], 'every lesson\'s companion entry has a big idea and a sketch');
  // Not every lesson needs a figure, but nearly all have one (214 of 222 when this was written).
  assert.ok(figures >= 200, `${figures} lesson figures`);
  assert.ok(figures <= lessons);
});

test('the validator accepts one figure of each form and rejects a broken one of each kind', async () => {
  const { figureProblems, FORMS } = await figuresLib();
  assert.deepEqual(Object.keys(SAMPLES).sort(), [...FORMS].sort());
  for (const [form, figure] of Object.entries(SAMPLES)) assert.deepEqual(figureProblems(figure, 'lesson'), [], form);
  const broken = {
    flow: [{ ...SAMPLES.flow, items: SAMPLES.flow.items.slice(0, 2) }, /3 to 7 items/],
    cycle: [{ ...SAMPLES.cycle, loop: '' }, /loop must be non-empty/],
    compare: [{ ...SAMPLES.compare, items: [{ label: 'A', value: 0 }, { label: 'B', value: 0 }] }, /at least one positive value/],
    stack: [{ ...SAMPLES.stack, items: [{ label: 'A', value: 1 }, { label: 'B' }] }, /all-or-none/],
    scale: [{ ...SAMPLES.scale, ends: ['Only one'] }, /two non-empty texts/],
    grid: [{ ...SAMPLES.grid, rows: [['The', '1']] }, /row 1 has 2 cells/]
  };
  for (const [form, [figure, pattern]] of Object.entries(broken)) {
    const problems = figureProblems(figure, 'lesson');
    assert.ok(problems.some((p) => pattern.test(p)), `${form}: ${problems.join('; ')}`);
  }
  const general = [
    [{ ...SAMPLES.flow, form: 'pie' }, /form must be one of/],
    [{ ...SAMPLES.flow, title: '' }, /title is required/],
    [{ ...SAMPLES.flow, title: 'x'.repeat(61) }, /61 characters/],
    [{ ...SAMPLES.flow, caption: undefined }, /caption is required/],
    [{ ...SAMPLES.flow, colour: 'red' }, /unknown figure field "colour"/],
    [{ ...SAMPLES.flow, items: [{ label: 'a', size: 2 }, { label: 'b' }, { label: 'c' }] }, /unknown field "size"/],
    [{ ...SAMPLES.flow, caption: 'Use <b>bold</b>.' }, /"<", ">" or an HTML entity/],
    [{ ...SAMPLES.flow, caption: 'Fish &amp; chips.' }, /HTML entity/],
    [{ ...SAMPLES.flow, items: [{ label: 'a', mark: true, note: 'x' }, { label: 'b', mark: true, note: 'y' }, { label: 'c', mark: true, note: 'z' }] }, /3 items are marked/],
    [{ ...SAMPLES.flow, items: [{ label: 'a', mark: true }, { label: 'b' }, { label: 'c' }] }, /marked, so it needs a note/],
    [{ ...SAMPLES.compare, items: [{ label: 'A', value: 1 }, { label: 'B' }] }, /every compare item needs a numeric value/],
    [{ ...SAMPLES.compare, items: [{ label: 'A', value: 1 }, { label: 'B', value: -1 }] }, /must not be negative/],
    [{ ...SAMPLES.flow, loop: 'Again' }, /only used by a cycle/],
    [{ ...SAMPLES.flow, columns: ['a', 'b'] }, /only used by a grid/],
    [{ ...SAMPLES.grid, marks: [[0, 0]] }, /outside the grid/],
    [{ ...SAMPLES.grid, columns: ['a'], rows: [['a']] }, /1 columns \(2 to 7\)/]
  ];
  for (const [figure, pattern] of general) {
    const problems = figureProblems(figure, 'lesson');
    assert.ok(problems.some((p) => pattern.test(p)), `${pattern}: ${problems.join('; ')}`);
  }
});

test('teen mode adds the sketch limits: five items, four by four grid, short labels, notes and caption', async () => {
  const { figureProblems } = await figuresLib();
  const six = { form: 'flow', title: 'Six', caption: 'Too many.', items: Array.from({ length: 6 }, (_, i) => ({ label: 'Step ' + i })) };
  assert.deepEqual(figureProblems(six, 'lesson'), []);
  assert.ok(figureProblems(six, 'teen').some((p) => /at most 5 items/.test(p)));
  assert.ok(figureProblems({ ...SAMPLES.flow, items: [{ label: 'x'.repeat(25) }, { label: 'b' }, { label: 'c' }] }, 'teen').some((p) => /25 characters/.test(p)));
  assert.ok(figureProblems({ ...SAMPLES.flow, items: [{ label: 'a', note: 'n'.repeat(41) }, { label: 'b' }, { label: 'c' }] }, 'teen').some((p) => /41 characters/.test(p)));
  assert.ok(figureProblems({ ...SAMPLES.flow, caption: Array.from({ length: 31 }, () => 'word').join(' ') + '.' }, 'teen').some((p) => /31 words/.test(p)));
  const wide = { form: 'grid', title: 'Wide', caption: 'Too wide.', columns: ['', 'a', 'b', 'c', 'd'], rows: [['r', '1', '2', '3', '4']] };
  assert.deepEqual(figureProblems(wide, 'lesson'), []);
  assert.ok(figureProblems(wide, 'teen').some((p) => /at most 4 columns/.test(p)));
});

test('renderer: each form uses its semantic elements, shows every label and the caption, and escapes text', async () => {
  const win = await loadAll(true);
  const { renderFigure } = win.LOCAL_AI_COURSE_INTERNALS;
  const semantics = {
    flow: [/<ol class="figure-steps">/, /<li class="figure-step">/],
    cycle: [/<ol class="figure-steps">/, /<p class="figure-loop"><span class="figure-loop-text">Repeat until the stop token<\/span><span class="figure-loop-target">Back to step 1: Read cache<\/span><\/p>/],
    compare: [/<dl class="figure-bars">/, /<dt>/, /<dd><span class="figure-bar" aria-hidden="true"><span class="figure-bar-fill" data-figure-share="100"><\/span><\/span><span class="figure-value">1×<\/span><\/dd>/, /data-figure-share="3.1"/],
    stack: [/<ol class="figure-stack">/],
    scale: [/<p class="figure-end figure-end-start">Smaller<\/p><ol class="figure-scale">/, /<\/ol><p class="figure-end figure-end-end">Larger<\/p>/],
    grid: [/<div class="table-wrap figure-table-wrap" tabindex="0" role="region" aria-label="Table: Causal mask">/, /<td class="figure-corner"><\/td><th scope="col">The<\/th>/, /<th scope="row">cat<\/th>/, /<td class="is-marked"><strong>0.6<\/strong><\/td>/]
  };
  for (const [form, figure] of Object.entries(SAMPLES)) {
    const html = renderFigure(figure, 'figure-test-' + form, 'h2', 'lesson');
    assert.match(html, new RegExp(`^<figure class="figure-card figure-${form} [^"]*" aria-labelledby="figure-test-${form}-title"><p class="eyebrow">Picture</p><h2 class="figure-title" id="figure-test-${form}-title">`), form);
    assert.ok(html.endsWith('<figcaption>' + figure.caption + '</figcaption></figure>'), `${form}: caption last, in a figcaption`);
    for (const item of figure.items || []) assert.ok(html.includes('>' + item.label + '<'), `${form}: label ${item.label}`);
    for (const pattern of semantics[form]) assert.match(html, pattern, form);
    assert.doesNotMatch(html, /\sstyle=|<svg|<canvas/, `${form}: no inline style, SVG or canvas`);
    for (const item of (figure.items || []).filter((candidate) => candidate.mark)) assert.ok(html.includes(item.note), `${form}: a marked item shows its note`);
  }
  const flow = renderFigure(SAMPLES.flow, 'x', 'h3', 'teen');
  assert.match(flow, /Text to &quot;tokens&quot; &amp; IDs/, 'text is escaped');
  assert.match(flow, /figure-teen/);
  assert.match(flow, /<p class="eyebrow">Sketch<\/p>/, 'a sketch is labelled Sketch, so "Picture it like this" stays the analogy');
  assert.doesNotMatch(renderFigure(SAMPLES.flow, 'x', 'h3', 'lesson'), /figure-teen/);
  // Defence in depth: even data that slipped past the validator is escaped.
  assert.doesNotMatch(renderFigure({ ...SAMPLES.flow, caption: '<script>x</script>', items: [{ label: '<b>a</b>' }, { label: 'b' }, { label: 'c' }] }, 'x'), /<script|<b>/);
  assert.equal(renderFigure({ form: 'pie', title: 't', caption: 'c' }, 'x'), '');
  assert.equal(renderFigure(null, 'x'), '');
});

test('renderer: a lesson shows its figure after the prose and equations and before the callout, diagram, table and lab', async () => {
  const win = await loadAll(true);
  const internals = win.LOCAL_AI_COURSE_INTERNALS;
  const course = win.LOCAL_AI_COURSE;
  const withFigure = course.modules.flatMap((module) => module.sections.filter((section) => section.figure).map((section) => ({ module, section })));
  assert.ok(withFigure.length >= 200, `${withFigure.length} lessons with a figure`);
  for (const { module, section } of withFigure) {
    const page = internals.renderSection(section, 1, 'h2', true, '', module.id);
    assert.match(page, new RegExp(`<figure class="figure-card[^"]*" aria-labelledby="figure-${module.id}-${section.id}-title"><p class="eyebrow">Picture</p><h2 class="figure-title"`), 'a lesson page puts the figure title at h2');
    const all = internals.renderSection(section, 1, 'h3', false, module.id, module.id);
    assert.match(all, /<h4 class="figure-title"/, 'the whole-course view puts it at h4');
    const at = page.indexOf('<figure class="figure-card');
    assert.ok(page.indexOf('<div class="prose">') < at);
    for (const later of ['<table class="data-table"', '<figure class="diagram-card"', 'class="lab-card']) if (page.includes(later)) assert.ok(page.indexOf(later) > at, later);
  }
  const plainModule = course.modules.find((candidate) => candidate.sections.some((section) => !section.figure));
  assert.ok(plainModule, 'at least one lesson has no figure');
  const plain = plainModule.sections.find((section) => !section.figure);
  assert.doesNotMatch(internals.renderSection(plain, 1, 'h2', true, '', plainModule.id), /figure-card/);
  // A figure adds exactly one minute of weight to its lesson's share of the module time, and nothing else.
  const { module, section } = withFigure[0];
  const steps = Array.from(internals.moduleSteps(module));
  const step = steps.find((candidate) => candidate.section === section);
  const withWeight = internals.stepWeight(module, step);
  const withoutFigure = { ...step, section: { ...section, figure: undefined } };
  assert.equal(Math.round((withWeight - internals.stepWeight(module, withoutFigure)) * 1e9) / 1e9, 1, 'one minute of weight for the figure');
  // The estimate shares the module's time by weight: the step's share moves with the figure's minute.
  const total = (figureStep) => steps.reduce((sum, candidate) => sum + internals.stepWeight(module, candidate === step ? figureStep : candidate), 0);
  const share = (figureStep) => internals.stepWeight(module, figureStep) / total(figureStep);
  assert.ok(share(step) > share(withoutFigure), 'a lesson with a figure takes a larger share of the module time');
  const minutes = internals.estimateStepMinutes(module, step);
  assert.ok(minutes >= 5 && minutes % 5 === 0, 'estimates stay rounded to five minutes');
});

test('renderer: a stack is proportional only when no block would be clamped; every positive bar keeps a sliver', async () => {
  const win = await loadAll(true);
  const { renderFigure } = win.LOCAL_AI_COURSE_INTERNALS;
  const stack = (values) => renderFigure({ form: 'stack', title: 'S', caption: 'C.', items: values.map((value, index) => ({ label: 'Block ' + index, value })) }, 'x');
  // 1 against 4 would need a block at 25% of the tallest, under the 3.5 of 9 rem floor: equal heights.
  assert.match(stack([1, 4]), /<ol class="figure-stack">/);
  assert.doesNotMatch(stack([1, 4]), /data-figure-share|data-figure-proportional/);
  assert.doesNotMatch(stack([900, 6000, 1292]), /is-proportional/, 'agents/loops: equal heights, values as text');
  // 10 against 20 fits: proportional, with each block's share of the largest.
  const fits = stack([10, 15, 20]);
  assert.match(fits, /<ol class="figure-stack is-proportional" data-figure-proportional="true">/);
  assert.deepEqual([...fits.matchAll(/data-figure-share="([^"]+)"/g)].map((match) => match[1]), ['50', '75', '100']);
  assert.doesNotMatch(stack([3, 9 * 3 / 3.5 + 0.01]), /is-proportional/, 'just under the floor is not proportional');
  // Compare bars: a value of zero draws nothing, any positive value keeps at least 0.01%.
  const bars = renderFigure({ form: 'compare', title: 'B', caption: 'C.', items: [{ label: 'Big', value: 30000 }, { label: 'Tiny', value: 1 }, { label: 'None', value: 0 }] }, 'x');
  assert.deepEqual([...bars.matchAll(/data-figure-share="([^"]*)"/g)].map((match) => match[1]), ['100', '0.01', '0']);
});

test('renderer: address-like text uses the code face and breaks only after punctuation; words stay whole', async () => {
  const win = await loadAll(true);
  const { renderFigure } = win.LOCAL_AI_COURSE_INTERNALS;
  const html = renderFigure({ form: 'flow', title: 'Ports', caption: 'C.', items: [{ label: 'Download' }, { label: 'Listen', note: 'on 127.0.0.1:11434 & ${PORT}' }, { label: 'OLLAMA_CONTEXT_LENGTH' }] }, 'x');
  assert.match(html, /<strong class="figure-label">Download<\/strong>/, 'an ordinary word is untouched');
  assert.match(html, /on <code class="figure-code">127\.<wbr>0\.<wbr>0\.<wbr>1:<wbr>11434<\/code> &amp; <code class="figure-code">\$\{<wbr>PORT\}<\/code>|on <code class="figure-code">127\.<wbr>0\.<wbr>0\.<wbr>1:<wbr>11434<\/code> &amp; \$\{PORT\}/);
  assert.match(html, /<code class="figure-code">OLLAMA_<wbr>CONTEXT_<wbr>LENGTH<\/code>/);
  const units = renderFigure({ form: 'flow', title: 'Units', caption: 'C.', items: [{ label: 'Speed', note: '31 tokens/s' }, { label: 'Ratio', note: 'FLOP/byte; Key/value' }, { label: 'Path', note: '/api/tags' }] }, 'x');
  assert.doesNotMatch(units, /<code class="figure-code">(tokens|FLOP|Key)/, 'a unit or slash compound of words stays ordinary text');
  assert.match(units, /<code class="figure-code">\/api\/<wbr>tags<\/code>/, 'a path is code');
  // Each piece is escaped after splitting, so a break never lands inside an entity.
  const tricky = renderFigure({ form: 'flow', title: 'T', caption: 'C.', items: [{ label: 'a"b.c"d.e/f&g' }, { label: 'b' }, { label: 'c' }] }, 'x');
  assert.doesNotMatch(tricky, /&[a-z]*<wbr>|<wbr>[a-z]*;/);
  assert.match(tricky, /a&quot;b\.<wbr>c&quot;d\.<wbr>e\/<wbr>f&amp;g/);
});

test('renderer: layout classes give fewer columns to long words, and a cycle of more than four items one column', async () => {
  const win = await loadAll(true);
  const { renderFigure } = win.LOCAL_AI_COURSE_INTERNALS;
  const full = (html) => Number(/figure-full-(\d+)/.exec(html)[1]);
  const flow = (labels, variant) => renderFigure({ form: 'flow', title: 'F', caption: 'C.', items: labels.map((label) => ({ label })) }, 'x', 'h3', variant);
  const short = flow(['Text', 'Pieces', 'IDs', 'Vectors'], 'lesson');
  const long = flow(['Fingerprints', 'Verification', 'Quarantined', 'Distribution'], 'lesson');
  assert.ok(full(long) > full(short), `${full(long)} > ${full(short)}`);
  assert.ok(full(flow(['Fingerprints', 'Verification', 'Quarantined', 'Distribution'], 'teen')) >= full(long), 'the larger sketch face needs at least as much room');
  const cycle = (count) => renderFigure({ form: 'cycle', title: 'C', caption: 'C.', loop: 'Again', items: Array.from({ length: count }, (_, index) => ({ label: 'Step ' + index })) }, 'x');
  assert.match(cycle(5), /figure-full-99/, 'five steps: one column with the return line at the side');
  assert.doesNotMatch(cycle(4), /figure-full-99/);
  const scale = renderFigure(SAMPLES.scale, 'x');
  assert.match(scale, /figure-full-\d+/);
  assert.doesNotMatch(renderFigure(SAMPLES.grid, 'x'), /figure-full-/);
});

// A permissive DOM stand-in, enough for app.js to start and for renderCourseStep and renderPrintView to
// run. Elements that the figure code sizes are parsed out of the inserted markup, so the test sees what
// applyFigureSizes really did to the rendered page.
function domStub() {
  function parseTags(html, keep) {
    const out = [];
    for (const match of html.matchAll(/<([a-z0-9]+)((?:\s[^>]*)?)>/g)) {
      const attrs = {};
      for (const attr of match[2].matchAll(/\s([\w-]+)(?:="([^"]*)")?/g)) attrs[attr[1]] = attr[2] === undefined ? '' : attr[2];
      const classes = new Set((attrs.class || '').split(/\s+/).filter(Boolean));
      const element = {
        index: match.index, attrs, style: {}, offsetHeight: 0, children: [],
        getAttribute: (name) => (name in attrs ? attrs[name] : null), hasAttribute: (name) => name in attrs,
        classList: { add: (name) => classes.add(name), remove: (name) => classes.delete(name), contains: (name) => classes.has(name) }
      };
      if (keep(element)) out.push(element);
    }
    return out;
  }
  function select(html, selector) {
    if (selector === '.figure-bar-fill[data-figure-share]') return parseTags(html, (element) => element.classList.contains('figure-bar-fill') && element.hasAttribute('data-figure-share'));
    if (selector === '.figure-stack[data-figure-proportional]') {
      return parseTags(html, (element) => element.classList.contains('figure-stack') && element.hasAttribute('data-figure-proportional')).map((stack) => {
        const inner = html.slice(stack.index, html.indexOf('</ol>', stack.index));
        stack.children = parseTags(inner, (element) => element.hasAttribute('data-figure-share'));
        return stack;
      });
    }
    return [];
  }
  function element() {
    const target = { style: {}, dataset: {}, hidden: false, children: [], childNodes: [], textContent: '', value: '', classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } } };
    return new Proxy(target, {
      get(store, prop) {
        if (prop in store) return store[prop];
        if (typeof prop === 'symbol') return undefined;
        if (prop === 'querySelectorAll') {
          return (selector) => {
            if (!store.innerHTML) return [];
            if (store.cachedHtml !== store.innerHTML) { store.cachedHtml = store.innerHTML; store.cache = {}; }
            return (store.cache[selector] = store.cache[selector] || select(store.innerHTML, selector));
          };
        }
        if (prop === 'querySelector' || prop === 'closest' || prop === 'getAttribute') return () => null;
        if (prop === 'hasAttribute') return () => false;
        if (prop === 'getBoundingClientRect') return () => ({ top: 0, left: 0, width: 0, height: 0 });
        if (/Element$|Child$|Sibling$|^parentNode$|^content$/.test(prop)) return (store[prop] = element());
        if (/^(add|remove)EventListener$|^(set|remove)Attribute$|^(focus|blur|click|scrollIntoView|scrollTo|appendChild|insertBefore)$/.test(prop)) return () => {};
        return undefined;
      },
      set(store, prop, value) { store[prop] = value; return true; }
    });
  }
  const byId = {};
  const lookup = (key) => { const id = String(key).replace(/^#/, ''); return (byId[id] = byId[id] || element()); };
  const document = { title: '', readyState: 'complete', activeElement: null, documentElement: element(), body: element(), head: element(), getElementById: lookup, querySelector: lookup, querySelectorAll: () => [], createElement: element, addEventListener() {}, removeEventListener() {} };
  const sandbox = {
    document, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, location: { hash: '', pathname: '/', search: '' }, history: { replaceState() {} },
    navigator: { platform: 'Linux', userAgent: 'node' }, setTimeout: () => 0, clearTimeout() {}, requestAnimationFrame: () => 0,
    matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {}, removeEventListener() {}, getComputedStyle: () => ({ fontSize: '16px' }), scrollTo() {}, innerWidth: 1280
  };
  sandbox.window = sandbox;
  return { sandbox, content: () => lookup('moduleContent') };
}

test('renderer: every lesson page and a print view size every bar after rendering (DOM stand-in)', async () => {
  const { personaFile, courseFiles } = await loaderLib();
  const { sandbox, content } = domStub();
  for (const filename of [personaFile, ...courseFiles, 'app.js']) vm.runInNewContext(fs.readFileSync(path.join(root, filename), 'utf8'), sandbox, { filename });
  const internals = sandbox.window.LOCAL_AI_COURSE_INTERNALS;
  const course = sandbox.window.LOCAL_AI_COURSE;
  let fills = 0;
  let stacks = 0;
  const unsized = [];
  const check = (where) => {
    for (const fill of content().querySelectorAll('.figure-bar-fill[data-figure-share]')) {
      fills += 1;
      const share = parseFloat(fill.getAttribute('data-figure-share'));
      if (!isFinite(share)) continue;
      if (fill.style.width !== Math.min(100, share) + '%') unsized.push(`${where}: bar ${share} has width ${fill.style.width}`);
    }
    for (const stack of content().querySelectorAll('.figure-stack[data-figure-proportional]')) {
      stacks += 1;
      for (const block of stack.children) {
        const expected = Math.round(parseFloat(block.getAttribute('data-figure-share')) * 9) / 100 + 'rem';
        if (block.style.minHeight !== expected) unsized.push(`${where}: stack block ${block.getAttribute('data-figure-share')} has height ${block.style.minHeight}`);
      }
    }
  };
  for (const module of course.modules) {
    for (const step of Array.from(internals.moduleSteps(module))) {
      if (step.type !== 'lesson') continue;
      internals.renderCourseStep(module, step);
      check(`${module.id}/${step.section.id}`);
    }
  }
  const attention = course.modules.find((module) => module.id === 'attention');
  internals.renderPrintView([attention], attention.title);
  const before = fills;
  check('print attention');
  assert.ok(fills > before, 'the print view has bars too');
  assert.deepEqual(unsized, []);
  assert.ok(fills >= 100, `${fills} bars checked`);
  assert.ok(stacks >= 1, 'at least one proportional stack is checked');
});

test('renderer: a measured block that needs more than its share turns the whole stack to equal heights', async () => {
  const win = await loadAll(true);
  const { applyFigureSizes } = win.LOCAL_AI_COURSE_INTERNALS;
  const block = (share, offsetHeight) => ({ style: {}, offsetHeight, getAttribute: () => share, hasAttribute: (name) => name === 'data-figure-share' });
  const stackOf = (blocks) => {
    const classes = new Set(['figure-stack', 'is-proportional']);
    return { children: blocks, classList: { add: (name) => classes.add(name), remove: (name) => classes.delete(name), contains: (name) => classes.has(name) } };
  };
  const rootOf = (stack) => ({ querySelectorAll: (selector) => (/figure-stack/.test(selector) ? [stack] : []) });
  // Unmeasured (not laid out): the share heights stay.
  const unmeasured = stackOf([block('50', 0), block('100', 0)]);
  applyFigureSizes(rootOf(unmeasured));
  assert.deepEqual(unmeasured.children.map((item) => item.style.minHeight), ['4.5rem', '9rem']);
  assert.ok(unmeasured.classList.contains('is-proportional'));
  // Laid out and fitting (72 px and 144 px at 16 px per rem): still proportional.
  const fitting = stackOf([block('50', 72), block('100', 144)]);
  applyFigureSizes(rootOf(fitting));
  assert.ok(fitting.classList.contains('is-proportional'));
  // The small block's text needs 90 px, more than its 72 px share: equal heights, no false proportion.
  const overfull = stackOf([block('50', 90), block('100', 144)]);
  applyFigureSizes(rootOf(overfull));
  assert.ok(!overfull.classList.contains('is-proportional'));
  assert.deepEqual(overfull.children.map((item) => item.style.minHeight), ['', '']);
});

test('a lesson page under the teenager lens repeats no id: lesson figure, sketch and animated diagram together', async () => {
  const win = await loadAll(true);
  const internals = win.LOCAL_AI_COURSE_INTERNALS;
  const course = win.LOCAL_AI_COURSE;
  const teen = win.AI_CURRICULUM_PERSONAS.profiles.find((profile) => profile.id === 'teenager');
  let combined = 0;
  const problems = [];
  for (const module of course.modules) {
    for (const step of Array.from(internals.moduleSteps(module))) {
      if (step.type !== 'lesson') continue;
      const full = internals.renderSection(step.section, step.sectionIndex, 'h2', true, '', module.id);
      const page = internals.lessonBodyMarkup(module, step, teen, full);
      const ids = [...page.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
      const repeated = ids.filter((id, index) => ids.indexOf(id) !== index);
      if (repeated.length) problems.push(`${module.id}/${step.section.id}: ${[...new Set(repeated)].join(', ')}`);
      // lessonTitle is the page header's h1, rendered outside the lesson body.
      for (const match of page.matchAll(/aria-labelledby="([^"]+)"/g)) if (match[1] !== 'lessonTitle' && !ids.includes(match[1])) problems.push(`${module.id}/${step.section.id}: aria-labelledby ${match[1]} has no target`);
      const hasAll = /<figure class="figure-card[^"]*" aria-labelledby="figure-/.test(page) && /figure-teen" aria-labelledby="sketch-/.test(page) && /<figure class="diagram-card"/.test(page);
      if (hasAll) combined += 1;
      if (module.id === 'mental-model' && step.section.id === 'pipeline') assert.ok(hasAll, 'mental-model/pipeline has a lesson figure, a sketch and a diagram');
    }
  }
  assert.deepEqual(problems, []);
  assert.ok(combined >= 1, `${combined} pages carry all three`);
});

test('search: a lesson figure joins the lesson text; the companion idea and sketch join the companion text', async () => {
  const win = await loadAll(true, { document: textDocument });
  const internals = win.LOCAL_AI_COURSE_INTERNALS;
  const course = win.LOCAL_AI_COURSE;
  const module = course.modules.find((candidate) => candidate.sections.some((section) => section.figure));
  const section = module.sections.find((candidate) => candidate.figure);
  section.figure = { ...section.figure, caption: 'The quetzalwombat appears only in this caption.' };
  const hits = (query) => Array.from(internals.searchCourseEntries(query)).map((hit) => `${hit.module.id}/${hit.step.id}`);
  assert.deepEqual(hits('quetzalwombat'), [`${module.id}/${section.id}`]);
  const entry = course.plainCompanion.modules[module.id].sections[section.id];
  entry.idea = 'A marmosetlantern idea.';
  entry.sketch = { ...SAMPLES.flow, items: [{ label: 'Axolotlprism' }, { label: 'b', note: 'pangolinharp' }, { label: 'c' }] };
  const text = course.plainCompanionText(module.id, section.id);
  for (const word of ['marmosetlantern', 'Axolotlprism', 'pangolinharp', SAMPLES.flow.title, SAMPLES.flow.caption]) assert.ok(text.includes(word), word);
  delete entry.idea;
  delete entry.sketch;
  assert.ok(!course.plainCompanionText(module.id, section.id).includes('marmosetlantern'));
});

test('companion: the big idea and the sketch come first, open and closed; entries without them render as before', async () => {
  const win = await loadAll(true);
  const internals = win.LOCAL_AI_COURSE_INTERNALS;
  const course = win.LOCAL_AI_COURSE;
  const module = course.modules[0];
  const steps = Array.from(internals.moduleSteps(module));
  const profiles = win.AI_CURRICULUM_PERSONAS.profiles;
  const teen = profiles.find((profile) => profile.id === 'teenager');
  const entry = course.plainCompanion.modules[module.id].sections.primer;
  // Start from the entry without the optional fields, whatever the live data holds.
  delete entry.idea;
  delete entry.sketch;
  const before = internals.plainCompanionMarkup(module, steps[0], teen);
  assert.doesNotMatch(before, /The big idea|figure-card/);
  entry.idea = 'A model guesses one small piece at a time.';
  entry.sketch = SAMPLES.cycle;
  for (const profile of [teen, null]) {
    const html = internals.plainCompanionMarkup(module, steps[0], profile);
    const order = ['plain-companion-intro', '<h3>The big idea</h3><p class="plain-companion-idea">A model guesses one small piece at a time.</p>', `figure-teen" aria-labelledby="sketch-${module.id}-primer-title"><p class="eyebrow">Sketch</p>`, 'Picture it like this', 'In plain words', 'Try it'];
    const positions = order.map((needle) => html.indexOf(needle));
    assert.ok(positions.every((position) => position >= 0), JSON.stringify(positions));
    assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
    assert.match(html, /<h3 class="figure-title" id="sketch-[^"]+-title">/);
    assert.doesNotMatch(html, /\sstyle=/);
  }
  delete entry.idea;
  delete entry.sketch;
  assert.equal(internals.plainCompanionMarkup(module, steps[0], teen), before);
});

test('fingerprint: a figure counts only when present, and adding or editing one changes it', async () => {
  const course = (await loadAll(false)).LOCAL_AI_COURSE;
  const section = { title: 't', body: 'b' };
  assert.equal(course.sectionFingerprint(section), '0221b335', 'no figure: the reference vector is unchanged');
  const withFigure = course.sectionFingerprint({ ...section, figure: SAMPLES.flow });
  assert.notEqual(withFigure, '0221b335');
  assert.notEqual(course.sectionFingerprint({ ...section, figure: { ...SAMPLES.flow, caption: 'Edited.' } }), withFigure);
  const { renderCompanionSource } = await companionLib();
  const generated = renderCompanionSource([]);
  const file = fs.readFileSync(path.join(root, 'data/course-data-plain-companion.js'), 'utf8');
  const fn = (text) => text.slice(text.indexOf('  course.sectionFingerprint'), text.indexOf('  course.plainCompanion = {'));
  assert.equal(fn(generated), fn(file), 'the data file and the generator carry the same fingerprint and search functions');
});

test('round trip: both generated files re-render byte for byte from the loaded course', async () => {
  const { renderCompanionSource } = await companionLib();
  const { renderFiguresSource, collectFigures, FIGURES_FILE } = await figuresLib();
  const course = (await loadAll(false)).LOCAL_AI_COURSE;
  const companion = course.plainCompanion;
  const modules = course.modules.filter((module) => companion.modules[module.id]).map((module) => {
    const record = companion.modules[module.id];
    return [module.id, { intro: record.intro, sections: module.sections.filter((section) => record.sections[section.id]).map((section) => [section.id, record.sections[section.id]]) }];
  });
  assert.equal(renderCompanionSource(modules), fs.readFileSync(path.join(root, 'data/course-data-plain-companion.js'), 'utf8'));
  assert.equal(renderFiguresSource(collectFigures(course)), fs.readFileSync(path.join(root, FIGURES_FILE), 'utf8'));
  // An entry with an idea and a sketch survives the serializer and the loader unchanged.
  const entry = { basedOn: '00000000', idea: 'One idea.', sketch: SAMPLES.grid, plain: ['A.', 'B.'], analogy: { picture: 'P.', maps: [['a', 'b'], ['c', 'd']], breaks: 'B.' }, tryIt: 'T.' };
  const source = renderCompanionSource([['m', { intro: 'I.', sections: [['s', entry]] }]]);
  const sandbox = { window: { LOCAL_AI_COURSE: { modules: [] } } };
  vm.runInNewContext(source, sandbox);
  const loaded = sandbox.window.LOCAL_AI_COURSE.plainCompanion.modules.m.sections.s;
  assert.equal(JSON.stringify(loaded), JSON.stringify(entry));
  assert.equal(renderCompanionSource([['m', { intro: 'I.', sections: [['s', loaded]] }]]), source);
});

test('companion shape: idea and sketch are required and checked', async () => {
  const { entryShapeProblems } = await companionLib();
  const base = { basedOn: '00000000', plain: ['A.', 'B.'], analogy: { picture: 'P.', maps: [['a', 'b'], ['c', 'd']], breaks: 'B.' }, tryIt: 'T.' };
  assert.equal(entryShapeProblems(base).range.length, 2, 'a missing idea and a missing sketch are both reported');
  assert.deepEqual(entryShapeProblems({ ...base, idea: 'One short idea.', sketch: SAMPLES.flow }), { structural: [], range: [] });
  assert.ok(entryShapeProblems({ ...base, idea: Array.from({ length: 23 }, () => 'word').join(' ') }).range.some((p) => /23 words/.test(p)));
  assert.ok(entryShapeProblems({ ...base, idea: 'One. Two.' }).range.some((p) => /one sentence/.test(p)));
  assert.ok(entryShapeProblems({ ...base, sketch: { ...SAMPLES.flow, items: Array.from({ length: 6 }, (_, i) => ({ label: 'S' + i })) } }).structural.some((p) => /sketch: a sketch has at most 5 items/.test(p)));
});

// ---- scripts/figures.mjs on a small synthetic course (never the repository's own files) ----------

const FIXTURE_COURSE = `window.LOCAL_AI_COURSE = { modules: [
  { id: 'alpha', level: 'Foundation', sections: [
    { id: 'primer', title: 'Alpha terms', body: '<p>Terms.</p>' },
    { id: 'one', title: 'Alpha one', body: '<p>One.</p>' },
    { id: 'two', title: 'Alpha two', body: '<p>Two.</p>' } ] },
  { id: 'beta', level: 'Applied', sections: [
    { id: 'primer', title: 'Beta terms', body: '<p>Terms.</p>' },
    { id: 'lab', title: 'Beta lab', body: '<pre><code>docker run --rm hello</code></pre>' } ] }
] };`;
function fixtureEntry(extra) {
  return { plain: ['This is a short paragraph.', 'Here is another short one.'], analogy: { picture: 'A school timetable.', maps: [['period', 'step'], ['bell', 'signal']], breaks: 'A timetable is fixed; this is not.' }, tryIt: 'Count the bells today.', ...extra };
}
const fixtureDirs = [];
test.after(() => { for (const dir of fixtureDirs) fs.rmSync(dir, { recursive: true, force: true }); });
async function makeFixture() {
  const { personaFile, courseFiles } = await loaderLib();
  const { renderCompanionSource } = await companionLib();
  const { renderFiguresSource } = await figuresLib();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'figures-'));
  fixtureDirs.push(dir);
  fs.mkdirSync(path.join(dir, "data"));
  fs.writeFileSync(path.join(dir, personaFile), 'window.AI_CURRICULUM_PERSONAS = { profiles: [] };\n');
  for (const file of courseFiles) fs.writeFileSync(path.join(dir, file), '/* fixture */\n');
  fs.writeFileSync(path.join(dir, 'data/course-data.js'), FIXTURE_COURSE);
  fs.writeFileSync(path.join(dir, 'data/course-data-figures.js'), renderFiguresSource([['beta', [['primer', SAMPLES.compare]]]]));
  const entry = (id) => [id, { basedOn: 'abcdef01', ...fixtureEntry() }];
  fs.writeFileSync(path.join(dir, 'data/course-data-plain-companion.js'), renderCompanionSource([
    ['alpha', { intro: 'Alpha is short.', sections: [entry('primer'), entry('one'), entry('two')] }],
    ['beta', { intro: 'Beta is a lab.', sections: [entry('primer'), ['lab', { basedOn: 'abcdef02', ...fixtureEntry({ askFirst: 'Ask the adult who owns the computer first.' }) }]] }]
  ]));
  return dir;
}
function run(dir, ...args) {
  const result = spawnSync(process.execPath, [path.join(root, 'scripts', 'figures.mjs'), '--root', dir, ...args], { encoding: 'utf8' });
  return { status: result.status, out: result.stdout + result.stderr };
}
function companionDraftEntry(extra) {
  return {
    idea: 'The cache grows with every token you keep.',
    sketch: { form: 'stack', title: 'What fills memory', caption: 'The cache sits on top of the weights.', items: [{ label: 'KV cache', value: 1 }, { label: 'Weights', value: 4 }] },
    plain: ['The cache is a store. It keeps keys and values.', 'It grows with tokens. Long chats need more.'],
    analogy: { picture: 'A notebook fills up page by page.', maps: [['page', 'token'], ['notebook', 'cache']], breaks: 'A notebook does not get slower.' },
    words: [['Cache', 'a store of saved work']],
    tryIt: 'Count the pages you write today.',
    ...extra
  };
}
async function loadFixture(dir) {
  const { personaFile, courseFiles } = await loaderLib();
  const sandbox = { window: {} };
  for (const file of [personaFile, ...courseFiles]) vm.runInNewContext(fs.readFileSync(path.join(dir, file), 'utf8'), sandbox, { filename: file });
  return sandbox.window.LOCAL_AI_COURSE;
}

test('script: check passes on the real course and on the fixture, and reports a broken figure', async () => {
  const real = spawnSync(process.execPath, [path.join(root, 'scripts', 'figures.mjs'), 'check'], { encoding: 'utf8' });
  assert.equal(real.status, 0, real.stdout + real.stderr);
  const dir = await makeFixture();
  const ok = run(dir, 'check');
  assert.equal(ok.status, 0, ok.out);
  assert.match(ok.out, /Figures OK: 1 lesson figure\(s\), 0 companion sketch\(es\)\./);
  const { renderFiguresSource } = await figuresLib();
  fs.writeFileSync(path.join(dir, 'data/course-data-figures.js'), renderFiguresSource([['beta', [['primer', { ...SAMPLES.compare, title: '' }]]]]));
  const bad = run(dir, 'check');
  assert.equal(bad.status, 1);
  assert.match(bad.out, /beta\/primer figure: title is required/);
});

test('script: check-draft validates figures and companion entries and writes nothing', async () => {
  const dir = await makeFixture();
  const before = fs.readFileSync(path.join(dir, 'data/course-data-figures.js'), 'utf8');
  const good = path.join(dir, 'good.json');
  fs.writeFileSync(good, JSON.stringify({ moduleId: 'alpha', figures: { one: SAMPLES.flow }, companion: { two: companionDraftEntry() } }));
  const ok = run(dir, 'check-draft', good);
  assert.equal(ok.status, 0, ok.out);
  assert.match(ok.out, /Draft OK: alpha: 1 figure\(s\), 1 companion entry\./);
  const bad = path.join(dir, 'bad.json');
  const long = Array.from({ length: 25 }, () => 'word').join(' ') + '.';
  fs.writeFileSync(bad, '{"moduleId":"alpha","moduleId":"alpha","extra":1,"figures":{"ghost":' + JSON.stringify(SAMPLES.flow) + ',"one":{"form":"pie"}},"companion":{"two":' + JSON.stringify(companionDraftEntry({ idea: undefined, basedOn: 'deadbeef', colour: 'red', plain: [long, 'Short.'], words: [['a', 'b'], ['c', 'd'], ['e', 'f'], ['g', 'h'], ['i', 'j']] })) + '}}');
  const result = run(dir, 'check-draft', bad);
  assert.equal(result.status, 1);
  for (const pattern of [/duplicate key moduleId/, /unknown top-level field "extra"/, /"ghost" is not a lesson of alpha/, /alpha\/one figure: form must be one of/, /drafts must not set basedOn/, /idea is required in a draft/, /sentence of 25 words \(a draft has at most 24\)/, /words has 5 pairs \(a draft has at most 4\)/]) {
    assert.match(result.out, pattern);
  }
  const lines = (pattern, out = result.out) => out.split('\n').filter((line) => pattern.test(line)).length;
  assert.equal(lines(/unknown field "colour"/), 1, 'each problem is reported once');
  assert.equal(lines(/idea is required/), 1, 'a missing idea is one problem, not the shape rule and the draft rule');
  // A 30-word sentence breaks both the general limit (28) and the draft limit (24): one line, the stricter one.
  const longer = path.join(dir, 'longer.json');
  fs.writeFileSync(longer, JSON.stringify({ moduleId: 'alpha', companion: { two: companionDraftEntry({ plain: [Array.from({ length: 30 }, () => 'word').join(' ') + '.', 'Short.'] }) } }));
  const twice = run(dir, 'check-draft', longer).out;
  assert.equal(lines(/sentence of 30 words/, twice), 1, twice);
  assert.match(twice, /sentence of 30 words \(a draft has at most 24\)/);
  const { DRAFT_LIMITS } = await import(pathToFileURL(path.join(root, 'scripts', 'figures.mjs')).href);
  const { READABILITY } = await companionLib();
  assert.ok(DRAFT_LIMITS.maxWords <= READABILITY.maxWords && DRAFT_LIMITS.meanWords <= READABILITY.meanWords, 'the draft limits are the stricter ones, so dropping the general lines loses nothing');
  const tooLongPlain = path.join(dir, 'long.json');
  const sentence = 'This plain line has exactly ten short words in it.';
  fs.writeFileSync(tooLongPlain, JSON.stringify({ moduleId: 'alpha', companion: { two: companionDraftEntry({ plain: [Array(8).fill(sentence).join(' '), Array(7).fill(sentence).join(' ')] }) } }));
  assert.match(run(dir, 'check-draft', tooLongPlain).out, /plain has 150 words \(a draft has at most 140\)/);
  const unknownModule = path.join(dir, 'none.json');
  fs.writeFileSync(unknownModule, JSON.stringify({ moduleId: 'gamma' }));
  assert.match(run(dir, 'check-draft', unknownModule).out, /moduleId "gamma" is not a course module/);
  assert.equal(fs.readFileSync(path.join(dir, 'data/course-data-figures.js'), 'utf8'), before, 'check-draft writes nothing');
});

test('script: check-draft keeps an existing askFirst and requires one where the lesson runs a command', async () => {
  const dir = await makeFixture();
  const file = path.join(dir, 'drop.json');
  fs.writeFileSync(file, JSON.stringify({ moduleId: 'beta', companion: { lab: companionDraftEntry() } }));
  const result = run(dir, 'check-draft', file);
  assert.equal(result.status, 1);
  assert.match(result.out, /beta\/lab companion: the current entry has an askFirst note; the draft must keep one/);
  fs.writeFileSync(file, JSON.stringify({ moduleId: 'beta', companion: { lab: companionDraftEntry({ askFirst: 'Ask the adult who owns the computer before you run Docker.' }) } }));
  assert.equal(run(dir, 'check-draft', file).status, 0);
});

test('script: import-draft replaces one module, keeps basedOn, removes on null, is idempotent, and refuses bad drafts', async () => {
  const dir = await makeFixture();
  const companionBefore = fs.readFileSync(path.join(dir, 'data/course-data-plain-companion.js'), 'utf8');
  const draft = path.join(dir, 'alpha.json');
  fs.writeFileSync(draft, JSON.stringify({ moduleId: 'alpha', figures: { two: SAMPLES.grid, one: SAMPLES.flow }, companion: { one: companionDraftEntry() } }));
  const first = run(dir, 'import-draft', draft);
  assert.equal(first.status, 0, first.out);
  const figures = fs.readFileSync(path.join(dir, 'data/course-data-figures.js'), 'utf8');
  const companion = fs.readFileSync(path.join(dir, 'data/course-data-plain-companion.js'), 'utf8');
  assert.ok(figures.indexOf('"alpha"') < figures.indexOf('"beta"'), 'modules in course order');
  assert.ok(figures.indexOf('"one"') < figures.indexOf('"two"'), 'lessons in course order, whatever the draft order');
  assert.equal(run(dir, 'import-draft', draft).status, 0);
  assert.equal(fs.readFileSync(path.join(dir, 'data/course-data-figures.js'), 'utf8'), figures, 'idempotent');
  assert.equal(fs.readFileSync(path.join(dir, 'data/course-data-plain-companion.js'), 'utf8'), companion, 'idempotent');
  const loaded = await loadFixture(dir);
  const entry = loaded.plainCompanion.modules.alpha.sections.one;
  assert.equal(entry.basedOn, 'abcdef01', 'basedOn kept: import never stamps');
  assert.equal(entry.idea, companionDraftEntry().idea);
  assert.deepEqual(JSON.parse(JSON.stringify(entry.sketch)), companionDraftEntry().sketch);
  assert.equal(loaded.plainCompanion.modules.alpha.intro, 'Alpha is short.', 'the module intro is kept');
  assert.equal(loaded.plainCompanion.modules.alpha.sections.two.idea, undefined, 'a section the draft does not name is left as it was');
  assert.equal(loaded.modules[0].sections[1].figure.title, SAMPLES.flow.title);
  // Only alpha/one's entry changed in the companion file.
  const a = companionBefore.split('\n');
  const b = companion.split('\n');
  const head = (lines) => lines.slice(0, lines.findIndex((line) => line.includes('"one": {')));
  const tail = (lines) => lines.slice(lines.findIndex((line) => line.includes('"two": {')));
  assert.deepEqual(head(b), head(a));
  assert.deepEqual(tail(b), tail(a));
  // Null removes; --companion-only leaves figures alone; --figures-only applies them.
  fs.writeFileSync(draft, JSON.stringify({ moduleId: 'alpha', figures: { one: null, two: null } }));
  assert.equal(run(dir, 'import-draft', draft, '--companion-only').status, 0);
  assert.equal(fs.readFileSync(path.join(dir, 'data/course-data-figures.js'), 'utf8'), figures);
  assert.equal(run(dir, 'import-draft', draft, '--figures-only').status, 0);
  const afterRemoval = fs.readFileSync(path.join(dir, 'data/course-data-figures.js'), 'utf8');
  assert.doesNotMatch(afterRemoval, /"alpha"/);
  assert.match(afterRemoval, /"beta"/, 'other modules keep their figures');
  // A bad draft writes nothing, and no temporary file is left behind.
  fs.writeFileSync(draft, JSON.stringify({ moduleId: 'alpha', figures: { one: { ...SAMPLES.flow, items: [] } } }));
  const refused = run(dir, 'import-draft', draft);
  assert.equal(refused.status, 1);
  assert.match(refused.out, /Import refused; nothing was written/);
  assert.equal(fs.readFileSync(path.join(dir, 'data/course-data-figures.js'), 'utf8'), afterRemoval);
  assert.deepEqual(fs.readdirSync(dir).filter((name) => name.endsWith('.tmp')), []);
});

test('export: a companion file leads with the big idea, then the sketch as text, then the rest as before', async () => {
  const api = await import(pathToFileURL(path.join(root, 'scripts', 'export-course.mjs')).href);
  const model = api.buildModel(root, null);
  const entry = model.modules[0].lessons[1];
  const record = model.course.plainCompanion.modules[entry.m.id].sections[entry.s.id];
  delete record.idea;
  delete record.sketch;
  const before = api.companionMd(model, entry);
  assert.doesNotMatch(before, /The big idea|Sketch:/);
  record.idea = 'A model guesses one small piece at a time.';
  record.sketch = SAMPLES.cycle;
  const md = api.companionMd(model, entry);
  const order = ['## The big idea', 'A model guesses one small piece at a time.', '## Sketch: One decode step (cycle)', '1. **Read cache**', 'Repeat until the stop token, back to step 1 (Read cache).', '**What it shows:** The loop runs once per new token.', record.plain[0].slice(0, 30)];
  const positions = order.map((needle) => md.indexOf(needle));
  assert.ok(positions.every((position) => position >= 0), JSON.stringify(positions));
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
});
