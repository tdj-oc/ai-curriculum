'use strict';
// Printed or PDF output carries answers only in one closing appendix (AGENTS.md, interface contract).
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');

const root = path.resolve(__dirname, '..');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const appSource = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

function sandboxFor() {
  const element = () => new Proxy({ style: {}, dataset: {}, hidden: false, children: [], childNodes: [], textContent: '', value: '', classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } } }, {
    get(store, prop) {
      if (prop in store) return store[prop];
      if (typeof prop === 'symbol') return undefined;
      if (prop === 'querySelectorAll') return () => [];
      if (prop === 'querySelector' || prop === 'closest' || prop === 'getAttribute') return () => null;
      if (prop === 'hasAttribute') return () => false;
      if (prop === 'getBoundingClientRect') return () => ({ top: 0, left: 0, width: 0, height: 0 });
      if (/Element$|Child$|Sibling$|^parentNode$|^content$/.test(prop)) return (store[prop] = element());
      if (/^(add|remove)EventListener$|^(set|remove)Attribute$|^(focus|blur|click|scrollIntoView|scrollTo|appendChild|insertBefore)$/.test(prop)) return () => {};
      return undefined;
    },
    set(store, prop, value) { store[prop] = value; return true; }
  });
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

async function loaded() {
  const { personaFile, courseFiles } = await import(pathToFileURL(path.join(root, 'scripts', 'lib', 'load-course.mjs')).href);
  const { sandbox, content } = sandboxFor();
  for (const filename of [personaFile, ...courseFiles, 'app.js']) vm.runInNewContext(fs.readFileSync(path.join(root, filename), 'utf8'), sandbox, { filename });
  return { course: sandbox.window.LOCAL_AI_COURSE, internals: sandbox.window.LOCAL_AI_COURSE_INTERNALS, content };
}

// Every sentence of a key that a reader could not know from the question alone.
function secrets(question) {
  const out = [question.explanation, question.misconception, ...(question.optionNotes || []), ...(question.reasonNotes || [])].filter((text) => typeof text === 'string' && text.length > 20);
  return out;
}

test('print view: no key, explanation, per-option note, or hint before the one closing appendix', async () => {
  const { course, internals, content } = await loaded();
  const withNotes = course.modules.filter((module) => module.quiz.some((question) => (question.optionNotes || []).length));
  assert.ok(withNotes.length > 0, 'the course has per-option notes to leak');
  const sample = [course.modules.find((module) => module.id === 'attention'), withNotes[0], course.modules[0]].filter(Boolean);
  for (const modules of [[sample[0]], [sample[1]], sample]) {
    internals.renderPrintView(modules, 'The complete course');
    const html = content().innerHTML;
    const at = html.indexOf('id="printAppendixTitle"');
    assert.ok(at > 0, 'an appendix heading exists');
    assert.equal((html.match(/id="printAppendixTitle"/g) || []).length, 1, 'exactly one appendix');
    const before = html.slice(0, at);
    const after = html.slice(at);
    assert.match(after, /Appendix: answers/);
    for (const marker of [/Instructor answer key/, /Misconception targeted/, /quiz-answer-key/, /<p class="feedback[^>]*>[^<]/, /quiz-option-note/, /Not this:/, /Correct:/, /Common mix-up/, /print-answer-entry/, /class="quiz-hint"/]) {
      assert.doesNotMatch(before, marker, `${marker} must not appear before the appendix`);
    }
    for (const module of modules) {
      for (const question of module.quiz) for (const text of secrets(question)) {
        const escaped = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        assert.ok(!before.includes(escaped), `an explanation of ${module.id} appears before the appendix`);
      }
    }
    // Numbering: question N in the body is "Question N" in the appendix, per module, in course order.
    modules.forEach((module) => {
      const header = after.indexOf('Module ' + module.number + ': ');
      assert.ok(header > 0, `${module.id} is grouped in the appendix`);
    });
    const bodyCount = (before.match(/<span class="quiz-number">Question \d+/g) || []).length;
    const appendixCount = (after.match(/<h4 class="print-answer-number">Question \d+/g) || []).length;
    assert.equal(appendixCount, bodyCount, 'every printed question has one appendix entry');
    assert.equal(bodyCount, modules.reduce((sum, module) => sum + module.quiz.length, 0));
  }
});

test('print view: the appendix is last, starts a new page, and a printout with no quiz has none', async () => {
  const { course, internals, content } = await loaded();
  internals.renderPrintView([course.modules[0]], 'x');
  const html = content().innerHTML;
  assert.ok(html.lastIndexOf('</article>') < html.indexOf('id="printAppendixTitle"'), 'the appendix follows every module');
  assert.match(css, /@media print \{[\s\S]*?\.print-appendix \{ break-before: page;/);
  const bare = { ...course.modules[0], quiz: [] };
  internals.renderPrintView([bare], 'x');
  assert.doesNotMatch(content().innerHTML, /Appendix: answers|printAppendixTitle/);
});

test('print stylesheet hides every on-screen key, result, feedback and mark so a lesson or quiz printed with Ctrl+P has none', () => {
  const print = css.slice(css.indexOf('@media print {'), css.indexOf('/* 9b.'));
  const hide = print.match(/([^{}]*)\{ display: none !important; \}/g).join(' ');
  for (const selector of ['.quiz-answer-key', '.feedback', '.quiz-option-note', '.quiz-mark', '.quiz-result-panel', '.quiz-attempt-history']) {
    assert.ok(hide.includes(selector), `${selector} is hidden in print`);
  }
  assert.match(print, /\.quiz-option\.is-correct, \.quiz-option\.is-incorrect, \.quiz-option\.is-missed[^{]*\{ border: 0; \}/, 'graded outlines do not print');
  assert.match(print, /\.print-only \{ display: block; \}/);
  assert.match(css, /\.print-only \{ display: none; \}/, 'the quiz step carries its appendix for printing, never on screen');
  assert.match(print, /details\.plain-companion/, 'the companion stays out of print');
});

test('quiz step: the key reaches the page only inside the print-only closing appendix, after everything else', async () => {
  const { course, internals } = await loaded();
  const module = course.modules.find((candidate) => candidate.id === 'attention');
  const quiz = internals.renderQuiz(module);
  assert.doesNotMatch(quiz, /print-appendix|class="quiz-answer-key"/, 'the quiz itself carries no key without the instructor lens');
  const appendix = internals.quizStepPrintAppendix(module);
  assert.match(appendix, /^<section class="print-appendix print-only"/);
  assert.equal((appendix.match(/id="printAppendixTitle"/g) || []).length, 1);
  assert.equal((appendix.match(/print-answer-number">Question \d+/g) || []).length, (quiz.match(/<span class="quiz-number">Question \d+/g) || []).length, 'one entry per presented question');
  assert.match(appSource, /renderResources\(module\) \+ quizStepPrintAppendix\(module\)/, 'the appendix is appended after the takeaways and resources');
});
