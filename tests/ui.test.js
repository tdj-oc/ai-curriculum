const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('the calm theme overrides decorative grids with ambient gradients', () => {
  assert.ok(css.lastIndexOf('body::before { content:none; }') > css.indexOf('background-image:'), 'grid texture must be disabled by the final theme');
  const calmHero = css.lastIndexOf('.hero-grid {');
  const calmHeroEnd = css.indexOf('}', calmHero);
  const calmHeroRule = css.slice(calmHero, calmHeroEnd);
  assert.doesNotMatch(calmHeroRule, /background-size|32px|linear-gradient\(#fff/);
  assert.match(css.slice(css.lastIndexOf('.module-grid {'), css.lastIndexOf('.module-grid {') + 100), /flex-direction:column/);
});

test('mobile navigation and content have explicit small-screen behavior', () => {
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
  assert.match(css, /@media \(max-width:900px\)[\s\S]+?\.sidebar\.is-open[^}]+transform:translateX\(0\)/);
  assert.match(css, /height:100dvh/);
  assert.match(css, /grid-template-columns:44px minmax\(0,1fr\) 44px/);
  assert.match(css, /env\(safe-area-inset-bottom\)/);
  assert.match(css, /\.diagram-stage svg \{ min-width:460px; \}/);
  assert.match(css, /#markComplete \{ grid-column:1 \/ -1; grid-row:1; \}/);
});

test('term tables become stacked definitions on narrow phones', () => {
  const phoneRules = css.slice(css.indexOf('@media (max-width:560px)'));
  assert.match(phoneRules, /\.primer-section \.data-table \{ display:block; min-width:0; \}/);
  assert.match(phoneRules, /\.primer-section \.data-table tr[\s\S]+display:block/);
  assert.match(phoneRules, /content:attr\(data-label\)/);
});

test('hosting command examples remain readable on narrow phones and in print', () => {
  assert.match(css, /\.command-example pre \{[^}]+overflow-x:auto/);
  assert.match(css, /\.command-example code \{[^}]+white-space:pre/);
  assert.match(css, /@media \(max-width:560px\)[\s\S]+\.command-example code \{ font-size:10\.5px/);
  assert.match(css, /@media print[\s\S]+\.command-example code \{[^}]+white-space:pre-wrap/);
});

test('flow diagrams have guided animation, controls, and a reduced-motion path', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(app, /class=\"btn ghost diagram-play\"/);
  assert.match(app, /IntersectionObserver/);
  assert.match(app, /aria-live=\"polite\"/);
  assert.match(css, /@keyframes diagramFlow/);
  assert.match(css, /@keyframes buildingBlockPulse/);
  assert.match(css, /prefers-reduced-motion:reduce[\s\S]+advances one block at a time/);
  assert.match(css, /@media \(max-width:560px\)[\s\S]+\.diagram-card \.diagram-play \{ width:100%/);
  assert.match(app, /Practical example with data/);
  assert.match(app, /Input data/);
  assert.match(app, /What happens/);
  assert.match(app, /Output data/);
  assert.match(app, /data-flow-order/);
  assert.match(css, /\.diagram-data-grid[\s\S]+grid-template-columns/);
  assert.match(css, /@media \(max-width:760px\)[\s\S]+\.diagram-data-grid \{ grid-template-columns:1fr; \}/);
});

test('equations expose plain-language and symbol-level teaching surfaces', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(app, /Read it aloud:/);
  assert.match(app, /Decode this notation/);
  assert.match(app, /Shape and unit check:/);
  assert.match(app, /Worked example:/);
  assert.match(css, /\.notation-row[\s\S]+grid-template-columns/);
  assert.match(app, /notation-section/);
  assert.match(css, /\.notation-section \.data-table \{ display:block; min-width:0; \}/);
});

test('each route renders one lesson, followed by the quiz, with compact part context', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(app, /function renderCourseStep\(module, step\)/);
  assert.match(app, /step\.type === 'quiz' \? renderQuiz\(module\) \+ renderTakeaways\(module\) : renderSection/);
  assert.match(app, /#\/module\//);
  assert.match(app, /\/lesson\//);
  assert.match(app, /\/quiz/);
  assert.match(app, /Start quiz →/);
  assert.match(app, /Next module →/);
  assert.match(app, /state\.position = \{ moduleId: module\.id, stepKey: step\.key \}/);
  assert.match(app, /class="lesson-part-context"><span>Part/);
  assert.match(app, /class="lesson-progress-track" role="progressbar"/);
  assert.match(app, /stepRoute\(result\.module, result\.step\)/, 'search results must open the matching lesson');
  assert.match(app, /var stopWords = new Set/, 'question-like searches should ignore filler words');
  assert.match(css, /\.lesson-page-body > \.content-section \{ margin:0; \}/);
  assert.match(css, /\.module-view:not\(\.is-quiz-page\) #nextModule/);
  assert.doesNotMatch(app, /function renderLessonSections/);
  assert.doesNotMatch(css, /\.lesson-group \{/);
});

test('stylesheet remains structurally balanced', () => {
  assert.equal((css.match(/\{/g) || []).length, (css.match(/\}/g) || []).length);
});
