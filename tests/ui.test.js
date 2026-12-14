const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('the airy design has one token set, no decorative gradients, and light as the primary theme', () => {
  assert.doesNotMatch(css, /linear-gradient|radial-gradient|conic-gradient/, 'no decorative gradients anywhere in the stylesheet');
  assert.doesNotMatch(css, /backdrop-filter|text-shadow|-webkit-text-fill-color|-webkit-text-stroke/, 'no glass, glow, or clipped-text effects');
  assert.doesNotMatch(css, /box-shadow/, 'structure comes from rules, not shadows');
  const rootBlocks = css.match(/^:root \{[\s\S]*?\n\}/gm) || [];
  assert.equal(rootBlocks.length, 1, 'light tokens are defined once on :root');
  assert.equal((css.match(/:root\[data-theme="dark"\] \{/g) || []).length, 1, 'dark tokens are overridden once');
  assert.doesNotMatch(css, /html\[data-theme='light'\]|html\[data-theme="light"\]/, 'no per-component light patches');
  for (const token of ['--paper', '--panel', '--ink', '--muted', '--accent', '--warn', '--rule', '--code-bg', '--focus']) {
    assert.ok(rootBlocks[0].includes(token + ':'), `light defines ${token}`);
    assert.ok(css.slice(css.indexOf(':root[data-theme="dark"] {')).split('}')[0].includes(token + ':'), `dark overrides ${token}`);
  }
  assert.match(css, /@media screen \{\s*:root\[data-theme="dark"\]/, 'dark is screen-only so printing always uses ink on paper');
  assert.match(html, /<html lang="en" data-theme="light">/);
  const ruleBodies = [...css.matchAll(/\{([^{}]*)\}/g)].map((match) => match[1]);
  const hex = ruleBodies.filter((body) => /#[0-9a-f]{3,8}\b/i.test(body) && !/--[a-z-]+:\s*#/i.test(body));
  assert.deepEqual(hex, [], 'colours come only from tokens');
});

test('typography uses bundled local fonts with system fallbacks, a 46rem reading column, light headings, and no tiny uppercase labels', () => {
  assert.doesNotMatch(css, /url\(\s*['"]?(?:https?:)?\/\//, 'no remote requests: every url() is a relative path on this site');
  const faces = [...css.matchAll(/@font-face \{([^}]*)\}/g)].map((match) => match[1]);
  assert.deepEqual(faces.map((face) => face.match(/font-family: "([^"]+)"/)[1]), ['Figtree', 'Geist Mono'], 'exactly the two bundled faces');
  for (const face of faces) {
    const file = face.match(/src: url\("(fonts\/[a-z-]+\.woff2)"\) format\("woff2"\);/);
    assert.ok(file, 'each face loads one relative woff2 file under fonts/');
    assert.ok(fs.existsSync(path.join(root, file[1])), `${file[1]} exists on disk`);
    assert.match(face, /font-display: swap;/);
    assert.match(face, /font-weight: (?:300|100) 900;/);
    assert.match(face, /unicode-range: U\+0000-00FF,[^;]*U\+2212,[^;]*U\+FFFD;/, 'the Latin subset declares its range so other glyphs fall back per glyph');
  }
  assert.ok(fs.existsSync(path.join(root, 'fonts', 'Figtree-OFL.txt')) && fs.existsSync(path.join(root, 'fonts', 'GeistMono-OFL.txt')), 'the font licences ship beside the fonts');
  assert.match(css, /--font-head: "Figtree", [^;]*sans-serif;/, 'headings fall back to system sans faces');
  assert.match(css, /--font-body: "Figtree", [^;]*sans-serif;/);
  assert.match(css, /--mono: "Geist Mono", ui-monospace, [^;]*monospace;/);
  assert.match(css, /--weight-heading: 400;/, 'large headings are light');
  assert.match(css, /h1, h2 \{ font-weight: var\(--weight-heading\); \}/);
  assert.match(css, /h3, h4 \{ font-weight: var\(--weight-subheading\); \}/);
  assert.match(css, /@property --measure \{ syntax: "<length>"; inherits: true;/, 'the measure resolves once so every block shares the column width');
  assert.match(css, /\.prose \{ max-width: var\(--measure\);/);
  assert.match(css, /\.module-view \{ --measure: 46rem; font: 1\.125rem\/1\.55 var\(--font-body\);/, 'lesson prose is 18 px body text in a column of about 46rem');
  assert.doesNotMatch(css, /letter-spacing:\s*-/, 'no negative tracking');
  for (const match of css.matchAll(/\{([^{}]*text-transform:\s*uppercase[^{}]*)\}/g)) {
    const size = match[1].match(/font(?:-size)?:[^;]*?(\d*\.?\d+)(px|rem)/);
    assert.ok(size && (size[2] === 'px' ? Number(size[1]) >= 12 : Number(size[1]) * 16 >= 12), `uppercase label below 12 px: ${match[1]}`);
  }
  for (const match of css.matchAll(/font(?:-size)?:\s*(?:\d{3}\s+)?(\d*\.?\d+)px/g)) assert.ok(Number(match[1]) >= 11, `text below 11 px: ${match[0]}`);
  assert.match(css, /font-variant-numeric: tabular-nums/);
});

test('every class the stylesheet styles is emitted by the page, the app, or lesson data', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const data = fs.readdirSync(path.join(root, "data")).filter((name) => /^course-data.*\.js$/.test(name)).map((name) => fs.readFileSync(path.join(root, "data", name), 'utf8')).join('\n');
  const sources = html + app + data;
  const selectors = new Set([...css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\([^)]*\)/g, '').matchAll(/\.([a-z][a-z0-9-]*)/g)].map((match) => match[1]));
  // static-export, trace-step and export-equation are emitted by scripts/export-course.mjs (the static pages), not by the app.
  const dynamic = new Set(['quiz-type-multi-select', 'is-in-progress', 'is-locked', 'is-passed', 'static-export', 'trace-step', 'export-equation']);
  const unused = [...selectors].filter((name) => !dynamic.has(name) && !/^\d/.test(name) && !sources.includes(name));
  assert.deepEqual(unused, [], 'dead selectors must be deleted');
});

test('mobile navigation and content have explicit small-screen behavior', () => {
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
  assert.match(css, /@media \(max-width:999px\)[\s\S]+?\.sidebar\.is-open[^}]+transform:translateX\(0\)/);
  assert.match(css, /@media \(max-width:999px\)[\s\S]+?\.sidebar \{[^}]*visibility: hidden/, 'the closed drawer is out of the tab order');
  assert.match(css, /height:100dvh/);
  assert.match(css, /env\(safe-area-inset-bottom\)/);
  assert.match(css, /\.diagram-stage svg \{[^}]*min-width: 600px;/, 'diagram labels stay at least about 10 px; narrow screens scroll the stage instead of shrinking it');
  assert.match(css, /#markComplete \{ grid-column:1 \/ -1; grid-row:1;/);
  assert.match(css, /@media \(max-width:760px\)[\s\S]+\.learning-path-panel \{ grid-template-columns: 1fr; \}/);
  assert.match(css, /@media \(max-width:560px\)[\s\S]+\.persona-example-grid \{ grid-template-columns:1fr; \}/);
  assert.match(css, /select, input\[type="search"\], input\[type="text"\] \{\s*min-height: 44px;/, 'native controls meet the 44px tap target');
  assert.match(css, /\.btn, \.icon-btn \{[^}]*min-height: 44px;/);
  assert.doesNotMatch(css, /position:\s*sticky[^}]*bottom/, 'no sticky bottom bar can cover a focused control');
  assert.doesNotMatch(css, /\.topbar \{[^}]*position:\s*sticky/, 'the top bar scrolls with the page');
});

test('core controls use portable browser features and platform-neutral defaults', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(html, /id="searchShortcut"[^>]*>Ctrl K<\/kbd>/, 'the no-script default should suit Windows and Linux');
  assert.match(html, /aria-keyshortcuts="Control\+K Meta\+K"/);
  assert.match(app, /function platformShortcutLabels\(platform, maxTouchPoints\)/);
  assert.doesNotMatch(css, /:has\(/, 'core layout and focus must not rely on relational selectors');
  assert.match(css, /max-height:calc\(100vh - 24px\); max-height:calc\(100dvh - 24px\)/, 'dynamic viewport units need a classic fallback');
  assert.match(css, /\.quiz-option:focus-within/);
});

test('term tables become stacked definitions on narrow phones while keeping table roles', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const phoneRules = css.slice(css.indexOf('@media (max-width:560px)'));
  assert.match(phoneRules, /\.content-section \.data-table \{ display:block; min-width:0; \}/);
  assert.match(phoneRules, /\.content-section \.data-table tr \{ display: block;/);
  assert.match(phoneRules, /content:attr\(data-label\)/);
  assert.match(app, /<table class="data-table" role="table"><thead role="rowgroup"><tr role="row">/, 'explicit roles survive display:block');
  assert.match(app, /role="rowheader"/);
  assert.match(app, /role="cell"/);
});

test('hosting command examples remain readable on narrow phones and in print', () => {
  assert.match(css, /\.command-example pre \{[^}]+overflow-x: auto/);
  assert.match(css, /\.command-example code \{[^}]+white-space: pre;/);
  assert.match(css, /@media \(max-width:560px\)[\s\S]+\.command-example code \{ font-size:12\.5px/, 'phone listings stay at a readable size');
  assert.match(css, /@media print[\s\S]+\.command-example code \{[^}]+white-space:pre-wrap/);
  assert.match(css, /\.command-example \{[^}]*counter-increment: listing;/, 'command blocks are numbered listings');
  assert.match(css, /figcaption::before \{ content: "Listing " counter\(listing\) "\. "/);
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
  assert.match(css, /\.diagram-data-grid \{[^}]*grid-template-columns/);
  assert.match(css, /@media \(max-width:760px\)[\s\S]+\.diagram-data-grid \{ grid-template-columns:1fr; \}/);
  assert.doesNotMatch(css, /\.flow-ready \.diagram-(?:node|edge|key li) \{[^}]*opacity/, 'idle diagram blocks stay at full contrast; state is shown by stroke and fill');
  assert.match(css, /\.diagram-node rect \{ fill: var\(--paper\); stroke: var\(--rule\);/, 'diagrams sit on paper in both themes');
  assert.match(css, /\.diagram-node text \+ text \{[^}]*opacity: 1;/, 'the detail line overrides the markup opacity');
  assert.match(css, /@media \(forced-colors:active\)[\s\S]+\.diagram-node rect, \.diagram-edge \{ stroke: CanvasText; \}/);
});

test('equations expose plain-language and symbol-level teaching surfaces', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(app, /Read it aloud:/);
  assert.match(app, /Decode this notation/);
  assert.match(app, /Shape and unit check:/);
  assert.match(app, /Worked example:/);
  assert.match(css, /\.notation-row \{[^}]*grid-template-columns/);
  assert.match(app, /notation-section/);
  assert.match(css, /\.equation \{[^}]*overflow-x: auto;[^}]*background: var\(--panel\);/, 'equations sit on the light panel, not a black block');
});

test('each route renders one lesson, followed by the quiz, with a section label and a one-line meta row', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(app, /function renderCourseStep\(module, step\)/);
  assert.match(app, /step\.type === 'quiz' \? renderQuiz\(module\) \+ renderTakeaways\(module\) \+ renderResources\(module\) \+ quizStepPrintAppendix\(module\) : renderSection/);
  assert.match(app, /#\/module\//);
  assert.match(app, /\/lesson\//);
  assert.match(app, /\/quiz/);
  assert.match(app, /Start quiz/);
  assert.match(app, /Next module/);
  assert.match(app, /state\.position = \{ moduleId: module\.id, stepKey: step\.key \}/);
  assert.match(app, /'<p class="section-label">' \+ label \+ '<\/p><h1 id="lessonTitle" tabindex="-1">'/);
  assert.match(app, /<p class="lesson-stage">Stage ' \+ \(step\.groupContext\.index \+ 1\)/, 'a module stage is not called a part, which names a course level');
  assert.match(app, /<p class="module-meta"><span>About ' \+ estimateStepMinutes/);
  assert.doesNotMatch(app, /lesson-progress-track|lesson-part-context/, 'no decorative progress bar or pill in the lesson header');
  assert.match(app, /stepRoute\(result\.module, result\.step\)/, 'search results must open the matching lesson');
  assert.match(app, /rankSections\(/, 'question-like searches should use the shared ranking that ignores filler words');
  assert.match(css, /\.lesson-page-body > \.content-section \{ margin: 0; \}/);
  assert.match(css, /\.module-view:not\(\.is-quiz-page\) #nextModule/);
  assert.doesNotMatch(app, /function renderLessonSections/);
  assert.doesNotMatch(css, /\.lesson-group \{/);
});

test('note-like callouts hang in the right margin on very wide screens; cautions stay inline as ruled notes', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(app, /var marginCalloutTypes = \['definition', 'practice', 'formula', 'measurement', 'tradeoff', 'experiment', 'info'\];/);
  for (const inline of ['warning', 'danger', 'security', 'pitfall', 'version']) assert.doesNotMatch(app.match(/var marginCalloutTypes = \[[^\]]*\]/)[0], new RegExp(`'${inline}'`));
  // The sidebar and the module rail take the side columns, so the margin column only fits on very wide screens.
  const wide = css.slice(css.indexOf('@media (min-width:1680px)'));
  assert.ok(css.includes('@media (min-width:1680px)'));
  assert.match(wide, /\.content-section \{ display: grid; grid-template-columns: minmax\(0, var\(--measure\)\) var\(--margin-col\);[^}]*grid-auto-flow: row dense;/);
  assert.match(wide, /\.content-section > \.callout\.margin-note \{ grid-column: 2;/);
  assert.match(wide, /\.main-shell, \.main-shell\.has-page-rail \{[^}]*grid-template-columns: minmax\(0, 1fr\) minmax\(0, var\(--article-w\)\) 17\.5rem minmax\(0, 1fr\);/, 'the article block and the rail form one centred group');
  assert.match(css, /\.lesson-page-body > \.lesson-version,/, 'the version wrapper is not capped at the measure, or the margin column squeezes the prose');
  assert.match(css, /@media \(min-width:2200px\) \{ html \{ font-size: 112\.5%; \} \}/);
  assert.match(css, /@media \(min-width:2800px\) \{ html \{ font-size: 125%; \} \}/);
  assert.match(css, /\.callout\.warning :is\(h2, h3, h4\)::before \{ content: "Caution: "; \}/, 'caution and danger differ by label text and rule, not colour alone');
  assert.match(css, /\.callout\.danger :is\(h2, h3, h4\)::before \{ content: "Danger: "; \}/);
  assert.match(css, /\.callout\.danger \{[^}]*border-left: 8px double/);
});

test('lesson navigation resets the viewport, focuses the new heading, and exposes safe shortcuts', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(app, /function resetRouteViewport\(focusTarget\)/);
  assert.match(app, /root\.classList\.add\('route-scroll-reset'\)/);
  assert.match(app, /scrollDocumentToTop\(\);[\s\S]+requestAnimationFrame[\s\S]+scrollDocumentToTop\(\)/);
  assert.match(app, /focusTarget\.focus\(\{ preventScroll: true \}\)/);
  assert.match(app, /resetRouteViewport\(\$\('#lessonTitle', content\)\)/);
  assert.match(app, /location\.hash !== '#curriculum'\) resetRouteViewport\(\$\('#courseTitle'\)\)/);
  assert.match(html, /id="courseTitle" tabindex="-1"/);
  assert.match(html, /id="prevModule"[^>]+aria-keyshortcuts="Alt\+Shift\+ArrowLeft"/);
  assert.match(html, /id="nextModule"[^>]+aria-keyshortcuts="Alt\+Shift\+ArrowRight"/);
  assert.match(css, /html\.route-scroll-reset \{ scroll-behavior:auto !important; \}/);
  assert.match(css, /@media \(max-width:760px\)[\s\S]+\.nav-shortcut \{ display:none; \}/);
});

test('learning lenses preserve a calm, readable flow rather than adding another card grid', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(css, /\.learning-path-panel \{[^}]*border-top: 1px solid var\(--rule\);/, 'the lens picker is a plain ruled section');
  assert.doesNotMatch(css, /\.learning-path-panel \{[^}]*background/);
  assert.match(css, /\.persona-recap-terms > div \{ display:grid/);
  assert.match(app, /Full course — no learning lens/);
  assert.match(app, /Use full explanations/);
  assert.match(app, /Input<\/span>/);
  assert.match(app, /Action<\/span>/);
  assert.match(app, /Output<\/span>/);
  assert.match(app, /Meaning<\/span>/);
});

test('quiz results and bounded attempt history stay local and can be cleared or redone', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(html, /id="resetProgress"[^>]*>Clear course history<\/button>/);
  assert.match(html, /id="courseHistorySummary"/);
  assert.match(html, /id="historyStatus" role="status" aria-live="polite"/);
  assert.match(app, /var quizHistoryLimit = 200/);
  assert.match(app, /results: state\.results, history: state\.history, attempts: state\.attempts/);
  assert.match(app, /state\.history = state\.history\.slice\(-quizHistoryLimit\)/);
  assert.match(app, /function renderQuizResultPanel\(module\)/);
  assert.match(app, /data-quiz-action="redo"/);
  assert.match(app, /data-course-action="clear-history"/);
  assert.match(app, /Your theme and learning lens will stay/);
  assert.match(app, /state\.done = \{\}[\s\S]+state\.answers = \{\}[\s\S]+state\.results = \{\}[\s\S]+state\.history = \[\][\s\S]+state\.attempts = \{\}/);
  assert.match(app, /<table class="quiz-result-metrics"><caption class="sr-only">Result for this attempt<\/caption>/, 'results are a plain summary table');
  assert.match(app, /<td data-metric="attempt">/);
  assert.match(css, /\.quiz-result-metrics \{[^}]*font-variant-numeric: tabular-nums;/);
});

test('quiz answers are checked explicitly, locked per attempt, and marked with text rather than color alone', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(app, /data-quiz-action="check"/);
  assert.match(app, /class="quiz-mark"|className = 'quiz-mark'/);
  assert.match(app, /Answer locked for this attempt/);
  assert.doesNotMatch(app, /\.outerHTML = renderQuizResultPanel/, 'the result panel must update in place so its live region announces');
  assert.doesNotMatch(html, /id="moduleView"[^>]*aria-live/, 'the lesson container must not be a live region');
  assert.match(app, /if \(typeof value === 'string'[^)]*\) return false;/, 'stored quiz values must never be learner text');
  assert.match(app, /data-quiz-action="move-up"/);
  assert.match(app, /inputmode="decimal"/);
  assert.match(css, /\.quiz-question\.is-graded/);
  assert.match(css, /\.quiz-option\.is-incorrect[^}]+border-style: dashed/);
  assert.match(css, /@media \(max-width:560px\)[\s\S]+\.quiz-check \{ width:100%; \}/);
  assert.match(css, /\.quiz-order-controls \.icon-btn \{ min-width:44px; min-height:44px; \}/);
  assert.match(css, /\.quiz-option \{[^}]*counter-increment: option;[^}]*min-height: 44px;/, 'options are lettered rows with a 44px target');
  assert.match(css, /\.quiz-option::before \{ content: counter\(option, lower-alpha\);/);
  assert.doesNotMatch(css, /\.quiz-option input \{[^}]*opacity:\s*0/, 'the native radio stays visible and operable');
});

test('the quiz question is a worksheet entry, not a browser fieldset with a broken border', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(css, /\.quiz-question \{[^}]*border: 0;[^}]*\}/, 'no card chrome around a question');
  assert.match(css, /\.quiz-options \{ counter-reset: option; border-top: 1px solid var\(--rule\); \}/, 'options sit on ruled lines');
  assert.match(css, /\.quiz-question legend \{ float:left; width:100%/, 'the legend must not punch a gap in a border');
  assert.doesNotMatch(css, /\.quiz-question legend span \{/, 'the blanket legend span rule must not also style the question stem');
  assert.match(css, /\.quiz-question legend \.quiz-stem \{ display:block/, 'the stem renders as its own block, not inline with the number and level');
  assert.match(app, /<span class="quiz-number">Question ' \+ \(qIndex \+ 1\)/);
  assert.match(app, /<span class="quiz-stem">/);
  assert.doesNotMatch(css, /\.quiz-level \{[^}]*border-radius/, 'the level is plain text, not a pill');
});

test('matching rows are a simple spaced list, not boxes nested inside the question card', () => {
  assert.doesNotMatch(css, /\.quiz-match-row \{[^}]*border:\s*1px solid var\(--rule\);[^}]*background/, 'matching rows must not carry their own bordered box');
  assert.match(css, /\.quiz-match-row \+ \.quiz-match-row \{ padding-top:16px; border-top:1px solid var\(--rule\); \}/, 'rows separate with spacing and a rule, not a nested box');
});

test('the quiz stepper shows one question at a time with next/back navigation and a show-all toggle', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(app, /function renderQuizStepper\(module, questions\)/);
  assert.match(app, /data-quiz-action="prev"/);
  assert.match(app, /data-quiz-action="next"/);
  assert.match(app, /data-quiz-action="jump"/);
  assert.match(app, /data-quiz-action="show-all"/);
  assert.match(app, /Question 1 of ' \+ total \+ '/, 'the stepper status text follows the "Question N of total" pattern');
  assert.match(app, /quizAction\.dataset\.quizAction === 'next'/);
  assert.match(app, /quizAction\.dataset\.quizAction === 'prev'/);
  assert.match(app, /quizAction\.dataset\.quizAction === 'jump'/);
  assert.match(app, /quizAction\.dataset\.quizAction === 'show-all'/);
  assert.match(app, /hidden: qIndex !== 0/, 'only the current question fieldset is visible by default');
  assert.match(app, /var hidden = options && options\.hidden \? ' hidden' : ''/, 'hidden questions stay in the DOM so restore and grading logic keep working');
  assert.match(app, /bounded === total - 1 \? 'Finish' : 'Next'/, 'the last question relabels Next as Finish');
  assert.match(app, /function focusQuizResultPanel\(section\)/);
  assert.match(css, /\.quiz-step-prev,\.quiz-step-next \{ flex:0 0 auto; min-height:44px/, 'the stepper buttons meet the 44px tap target');
  assert.match(css, /@media \(max-width:560px\)[\s\S]+\.quiz-step-prev,\.quiz-step-next \{ flex:1 1 40%/, 'stepper buttons share the row on narrow phones');
  assert.match(css, /\.quiz-step-dot \{[^}]*min-width: 2\.25rem; min-height: 2\.25rem;/, 'jump buttons stay above the 24px minimum target');
  assert.doesNotMatch(css, /\.quiz-step-dot \{[^}]*border-radius: 50%/, 'no number circles');
  assert.match(css, /@media print[\s\S]+\.quiz-stepper \{ display:none !important; \}[\s\S]*\.quiz-question\[hidden\] \{ display:block !important; \}/, 'print always shows every question regardless of stepper state');
});

test('a graded quiz card gets its own bottom navigation row that reuses the stepper actions', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(app, /function quizBottomNavMarkup\(qIndex, total\)/);
  assert.match(app, /class="quiz-bottom-nav" role="group" aria-label="Question navigation" hidden/);
  assert.match(app, /class="quiz-bottom-nav"[^]*?data-quiz-action="next"/);
  assert.match(app, /class="quiz-bottom-nav"[^]*?data-quiz-action="prev"/);
  assert.match(app, /bottomNav\.hidden = false/, 'applyQuizGrade reveals the bottom row after grading or restore');
  assert.match(app, /if \(!element\.closest\('\.quiz-bottom-nav'\)\) element\.disabled = true;/, 'grading must not disable the bottom row it just revealed');
  assert.match(app, /nextSection\.classList\.contains\('is-show-all'\) && nextOwnFieldset/, 'Next scrolls to the next card while every question is shown at once');
  assert.match(app, /nextCard\.scrollIntoView/);
  assert.match(css, /\.quiz-bottom-nav\[hidden\] \{ display:none; \}/);
  assert.match(css, /\.quiz-question\.is-graded \.quiz-bottom-nav|\.quiz-bottom-nav \{/);
});

test('per-option and per-reason notes render statically and only become visible once the question is graded', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(app, /question\.optionNotes && question\.optionNotes\[optionIndex\]/);
  assert.match(app, /question\.reasonNotes && question\.reasonNotes\[reasonIndex\]/);
  assert.match(app, /class="quiz-option-note"/);
  assert.match(app, /function chosenWrongOptionNote\(question, value, grade\)/, 'the chosen wrong option note is computed for the feedback paragraph');
  assert.match(css, /\.quiz-option-note \{ display: none;/);
  assert.match(css, /\.quiz-question\.is-graded \.quiz-option-note \{ display: block; \}/);
});

test('locked modules show a lock glyph in the sidebar and redirect their route to the gating quiz', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(app, /function modulePassed\(module, results, history\)/);
  assert.match(app, /function firstUnpassedModuleIndex\(moduleList, results, history\)/);
  assert.match(app, /function gatedModuleRedirect\(module\)/);
  assert.match(app, /classes\.push\('locked'\)/);
  assert.match(app, /aria-label="locked until the previous knowledge check is passed"/);
  assert.match(app, /Finish the knowledge check for /);
  assert.match(css, /\.nav-item\.locked \{/);
});

test('the next-module control is gated behind the quiz pass rule with an accessible note', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(html, /id="nextModule"[^>]*aria-describedby="nextModuleNote"/);
  assert.match(html, /id="nextModuleNote" role="status" hidden/);
  assert.match(app, /Pass this module's knowledge check \(80% or better\) to unlock the next module\./);
  assert.match(app, /var crossingModule = Boolean\(next && next\.module\.id !== module\.id\);/);
  assert.match(app, /var blockedByQuiz = crossingModule && !moduleUnlocked\(module, state\.results, state\.history\);/);
  assert.match(app, /nextButton\.disabled = !next \|\| blockedByQuiz;/);
  assert.match(app, /Module passed\. The next module is now unlocked\./);
});

test('optional external resources are explicit, privacy-safe, and mobile readable', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(app, /function renderResources\(module, idSuffix\)/);
  assert.match(app, /target="_blank" rel="external noopener noreferrer" referrerpolicy="no-referrer"/);
  assert.match(app, /the course does not load these pages automatically/);
  assert.match(app, /Do not upload private course, work, or personal data/);
  assert.match(css, /\.additional-resources li \{ display:grid/);
  assert.match(css, /@media \(max-width:700px\)[\s\S]+\.additional-resources li \{ display:block; \}/);
  assert.match(css, /\.additional-resources a::after \{ content:' \(' attr\(href\) '\)'/);
});

test('privacy, repository, contribution, and skill navigation are public and explicit', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  for (const id of ['privacyView', 'privacyTitle', 'skillsView', 'skillsTitle', 'glossaryView', 'glossaryTitle', 'glossaryFilter', 'glossaryContent', 'siteFooter']) {
    assert.match(html, new RegExp(`id="${id}"`), `missing site information hook ${id}`);
  }
  assert.match(html, /href="#\/privacy"/);
  assert.match(html, /href="#\/skills"/);
  assert.match(html, /href="#\/glossary"/);
  assert.match(html, /href="#\/print"/);
  assert.doesNotMatch(html, /style="/, 'no inline style attributes so a strict Content Security Policy can apply');
  assert.doesNotMatch(app, /style="width/, 'progress bars set width through the CSSOM, not inline attributes');
  assert.match(html, /https:\/\/github\.com\/tdj-oc\/ai-curriculum/);
  assert.match(html, /CONTRIBUTING\.md/);
  assert.match(html, /create-ai-curriculum-quizzes/);
  assert.match(html, /visitor’s Internet Protocol \(IP\) address is logged and stored for security purposes/);
  assert.match(html, /course code does not request your name, email address/);
  assert.match(html, /target="_blank" rel="external noopener noreferrer" referrerpolicy="no-referrer"/);
  assert.match(app, /function parseSiteRoute\(hash\)/);
  assert.match(app, /function renderSiteInfoRoute\(route\)/);
  assert.match(css, /@media \(max-width:420px\)[\s\S]+\.site-footer nav \{ display:grid; grid-template-columns:1fr 1fr; \}/);
});

test('a strict Content Security Policy allows only same-origin resources plus the hashed theme bootstrap', () => {
  const metas = [...html.matchAll(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/g)];
  assert.equal(metas.length, 1, 'exactly one CSP meta tag');
  const policy = metas[0][1];
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(inline.length, 1, 'only the theme bootstrap may be an inline executable script');
  const hash = require('node:crypto').createHash('sha256').update(inline[0][1]).digest('base64');
  assert.ok(policy.includes(`script-src 'self' 'sha256-${hash}'`), 'CSP script hash must match the inline script');
  assert.ok(html.indexOf(metas[0][0]) < html.indexOf(inline[0][0]), 'CSP precedes the first script');
  for (const d of ["default-src 'self'", "style-src 'self'", "img-src 'self'", "connect-src 'self'", "manifest-src 'self'", "worker-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'none'", "frame-src 'none'"]) assert.ok(policy.includes(d), d);
  assert.doesNotMatch(policy, /unsafe-inline|unsafe-eval/);
  assert.doesNotMatch(html, /\son[a-z]+="/, 'no inline event handlers');
});

test('printable cheat sheet routes exist, derive their content, and offer a way back to the course', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  for (const id of ['cheatsheetView', 'cheatsheetTitle', 'cheatsheetEyebrow', 'cheatsheetScope', 'cheatsheetContent']) {
    assert.match(html, new RegExp(`id="${id}"`), `missing cheat sheet hook ${id}`);
  }
  for (const kind of ['kv-formula', 'commands', 'security']) assert.match(html, new RegExp(`href="#/cheatsheet/${kind}"`));
  assert.match(html, /id="cheatsheetView"[^]*?<a class="breadcrumb" href="#\/">/, 'the cheat sheet view offers a link back to the course');
  assert.match(html, /id="cheatsheetView"[^]*?data-course-action="print"/, 'the cheat sheet view offers a print button like the existing print route');
  assert.match(app, /var cheatsheetKinds = \['kv-formula', 'commands', 'security'\]/);
  assert.match(app, /function renderCheatsheet\(kind\)/);
  assert.match(app, /function kvFormulaCheatsheetMarkup\(\)/);
  assert.match(app, /function commandCheatsheetMarkup\(\)/);
  assert.match(app, /function securityCheatsheetMarkup\(\)/);
  assert.match(app, /section\.callout\.type === 'security'/, 'the security cheat sheet is derived from existing security callouts');
  assert.match(app, /<figure class="command-example">\[\\s\\S\]\*\?<\\\/figure>/, 'the command cheat sheet reuses the exact <pre> blocks authored in course data');
});

test('the course overview offers an informational readiness checklist and a lens preview before commitment', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(html, /id="personaPreviewWrap"/);
  assert.match(app, /function readinessChecklistMarkup\(profile, idPrefix, glossary\)/);
  assert.match(app, /function personaPreviewMarkup\(\)/);
  assert.match(app, /input type="checkbox"/);
  assert.match(app, /data-persona-action="use-lens"/);
  assert.match(app, /choosePersona\(personaAction\.dataset\.personaId \|\| ''\)/, 'the preview reuses the same selection path as the lens dropdown');
  assert.match(css, /\.persona-preview \{/);
  assert.match(css, /\.readiness-list label \{/);
});

test('the service worker precaches with cache: reload so a new cache never keeps a stale HTTP-cached file', () => {
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.match(sw, /new Request\(name, \{ cache: 'reload' \}\)/);
  assert.doesNotMatch(sw, /cache\.addAll\(PRECACHE\)/, 'addAll on bare URLs would reuse the HTTP cache');
});

test('the service worker deletes only its own old caches and reads only from its own cache', async () => {
  const vm = require('node:vm');
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const listeners = {};
  const deleted = [];
  const matched = [];
  const own = { match: async (request, options) => { matched.push({ where: 'own', options }); return { fromOwnCache: true }; }, put: async () => {}, addAll: async () => {} };
  const caches = {
    keys: async () => ['ai-curriculum-v1', 'ai-curriculum-v17', 'other-site-v3', 'unrelated'],
    delete: async (key) => { deleted.push(key); return true; },
    open: async () => own,
    match: async () => { matched.push({ where: 'global' }); return { fromGlobalCache: true }; }
  };
  const self = { addEventListener: (type, fn) => { listeners[type] = fn; }, location: { origin: 'https://example.test' }, skipWaiting: async () => {}, clients: { claim: async () => {} } };
  vm.runInNewContext(sw, { self, caches, Request: class {}, URL, fetch: async () => { throw new Error('no network in this test'); } });
  let pending;
  listeners.activate({ waitUntil: (promise) => { pending = promise; } });
  await pending;
  assert.deepEqual(deleted, ['ai-curriculum-v1'], 'other sites\' caches and the current cache are left alone');
  let answer;
  listeners.fetch({ request: { method: 'GET', url: 'https://example.test/course/app.js?x=1' }, respondWith: (promise) => { answer = promise; } });
  assert.equal((await answer).fromOwnCache, true);
  assert.equal(JSON.stringify(matched), JSON.stringify([{ where: 'own', options: { ignoreSearch: true } }]), 'the lookup uses this cache only, never caches.match');
});

test('the service worker precache lists every file index.html loads, plus the manifest, icon and fonts', () => {
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const list = sw.match(/var PRECACHE = \[([^\]]*)\]/)[1];
  const precache = [...list.matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.equal(new Set(precache).size, precache.length, 'no duplicate precache entries');
  const wanted = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(wanted.length > 10, 'found the script list');
  for (const m of html.matchAll(/<link[^>]*\srel="(?:icon|manifest|stylesheet)"[^>]*\shref="([^"#]+)"/g)) wanted.push(m[1]);
  for (const m of css.matchAll(/url\(\s*["']?(fonts\/[^"')]+)/g)) wanted.push(m[1]);
  for (const file of new Set(wanted)) assert.ok(precache.includes(file), `sw.js precaches ${file}`);
  for (const file of precache) if (file !== './') assert.ok(fs.existsSync(path.join(root, file)), `precached ${file} exists`);
  assert.match(sw, /var CACHE_NAME = 'ai-curriculum-v\d+';/);
  assert.equal(sw.match(/ai-curriculum-v\d+/g).length, 1, 'the cache name appears exactly once, as ai-curriculum-v<number>');
});

test('figures fall back to one column where container queries are unsupported, and the fallback sits before the last-box rule', () => {
  const at = css.indexOf('@supports not (container-type: inline-size)');
  assert.ok(at > css.indexOf('@container figure (max-width: 25.99rem)'), 'the fallback follows the container rules');
  assert.ok(at < css.indexOf('.figure-step:last-child::after'), 'the last box still never points onward');
  assert.match(css.slice(at, at + 400), /--figure-cols: 1/);
});

test('smooth scrolling honours reduced motion, the palette keeps Enter for its input, and the bottom quiz step keeps focus', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.doesNotMatch(app, /behavior: 'smooth'/, 'every smooth scroll must go through the reduced-motion check');
  assert.equal((app.match(/prefersReducedMotion\(\) \? 'auto' : 'smooth'/g) || []).length, 2);
  assert.match(app, /event\.key === 'Enter'\) \{\s*if \(event\.target && event\.target\.id === 'paletteInput'\) \{ event\.preventDefault\(\); results\[state\.paletteIndex\]\.click\(\); \}\s*return;\s*\}\s*event\.preventDefault\(\);/, 'Enter is handled, and default-prevented, only in the palette input');
  const step = app.slice(app.indexOf('function goToQuizStep'), app.indexOf('function focusQuizResultPanel'));
  assert.match(step, /document\.activeElement/);
  assert.match(step, /\$\('legend', fieldsets\[bounded\]\)/);
  assert.match(app, /<legend tabindex="-1">/, 'the legend must be focusable programmatically');
});

test('stylesheet remains structurally balanced', () => {
  assert.equal((css.match(/\{/g) || []).length, (css.match(/\}/g) || []).length);
});

test('offline cache lists every course asset and the LMS adapters stay inert on the public site', () => {
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const assets = [...html.matchAll(/<(?:script src|link rel="stylesheet" href|link rel="manifest" href)="([^"]+)"/g)].map((match) => match[1]);
  assert.ok(assets.length >= 12);
  for (const asset of assets) assert.ok(sw.includes(`'${asset}'`), `sw.js must precache ${asset}`);
  assert.match(sw, /'index.html'/);
  assert.match(sw, /url\.origin !== self\.location\.origin\) return/, 'the service worker must never intercept another origin');
  assert.match(html, /<link rel="manifest" href="manifest.webmanifest">/);
  assert.match(app, /navigator\.serviceWorker\.register\('sw\.js'/);
  assert.doesNotMatch(html, /LOCAL_AI_COURSE_CONFIG/, 'the public site must not configure an LMS endpoint');
  assert.match(app, /emitLearningEvent\(\{ type: 'quiz-result'/);
  assert.match(app, /emitLearningEvent\(\{ type: 'module-complete'/);
});

test('app.js never queries an empty selector, which throws and aborts every route render', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.doesNotMatch(app, /\[\s*''\s*\]|\[\s*""\s*\]/, 'an empty selector list is a leftover that breaks rendering');
  assert.doesNotMatch(app, /\$\(\s*''\s*\)|querySelector\(\s*''\s*\)/, 'querySelector with an empty string throws a SyntaxError');
});

test('inherited passes unlock gating but are labelled as an untaken knowledge check', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(app, /Unlocked by earlier progress — knowledge check not yet taken/);
  assert.match(app, /unlocked by earlier progress — knowledge check not yet taken/, 'the course history summary names them separately from passed checks');
  assert.match(app, /if \(!moduleUnlocked\(list\[index\], results, history\)\) return index;/);
});

test('the quiz result panel takes its status sentence from one place on first render and on update', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const renderer = app.slice(app.indexOf('function renderQuizResultPanel'), app.indexOf('function quizResultPanelState'));
  assert.match(renderer, /quizResultPanelState\(module\)\.status/, 'first render must use the shared status, including the inherited-unlock wording');
  assert.doesNotMatch(renderer, /No answers saved for this attempt yet/, 'the plain wording must not be duplicated in the first render');
});

// ---- Rendered markup from the real course data (no document needed) --------------------------
function loadCourseWithApp() {
  const vm = require('node:vm');
  const sandbox = { window: {} };
  for (const filename of [
    'data/persona-data.js', 'data/course-data.js', 'data/course-data-practical.js', 'data/course-data-advanced.js',
    'data/course-data-hosting-labs.js', 'data/course-data-hardware-practicals.js', 'data/course-data-primers.js', 'data/course-data-math-notes.js',
    'data/course-data-flow-examples.js', 'data/course-data-figures.js', 'data/course-data-resources.js', 'data/course-data-quiz-bank.js', 'data/course-data-plain-companion.js', 'data/course-data-lens-examples.js', 'app.js'
  ]) vm.runInNewContext(fs.readFileSync(path.join(root, filename), 'utf8'), sandbox, { filename });
  return { course: sandbox.window.LOCAL_AI_COURSE, internals: sandbox.window.LOCAL_AI_COURSE_INTERNALS, personas: sandbox.window.AI_CURRICULUM_PERSONAS };
}

test('course parts come from the module levels in ladder order, contiguous, with no hard-coded module ids', () => {
  const { course, internals } = loadCourseWithApp();
  const parts = Array.from(internals.courseParts(course.modules));
  assert.deepEqual(parts.map((part) => part.name), Array.from(course.levelLadder), 'one part per level, in ladder order');
  assert.equal(parts.reduce((sum, part) => sum + part.modules.length, 0), course.modules.length, 'every module is in exactly one part');
  let next = 1;
  for (const part of parts) for (const module of part.modules) { assert.equal(module.number, next, `${module.id} keeps course order inside its part`); next += 1; }
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const builder = app.slice(app.indexOf('function coursePartNames'), app.indexOf('function stepCode'));
  for (const module of course.modules) assert.doesNotMatch(builder, new RegExp(`'${module.id}'`), 'parts are derived, not listed');
});

test('the contents rail groups modules by part, opens only the current part, and lists the current module\'s lessons', () => {
  const { course, internals } = loadCourseWithApp();
  const current = course.modules.find((module) => module.id === 'local-setup');
  const markup = internals.courseNavMarkup(course.modules, { current: current.id, step: 'lesson:port-check', lockIndex: -1, done: {}, openPart: current.level });
  assert.equal((markup.match(/<details class="nav-part/g) || []).length, course.levelLadder.length, 'one collapsible group per part');
  assert.equal((markup.match(/<details class="nav-part[^"]*" data-part="\d+" open>/g) || []).length, 1, 'only the current part starts open');
  assert.match(markup, new RegExp(`<details class="nav-part is-current" data-part="\\d+" open><summary><span class="nav-part-name">Part \\d+: ${current.level}</span>`));
  assert.match(markup, /you are here<\/span><\/summary>/);
  assert.equal((markup.match(/<ol class="nav-lessons"/g) || []).length, 1, 'only the current module expands into lessons');
  assert.equal((markup.match(/<a class="nav-lesson[ "]/g) || []).length, Array.from(internals.moduleSteps(current)).length, 'every step of the current module, quiz included');
  assert.match(markup, new RegExp(`<a class="nav-lesson is-current" href="#/module/local-setup/lesson/port-check" aria-current="page"><span class="nav-lesson-number">${current.number}\\.\\d+</span>`));
  assert.match(markup, new RegExp(`${current.number}\\.Q</span>`), 'the knowledge check is listed as the module\'s last step');
  assert.equal((markup.match(/class="nav-item[^"]*"/g) || []).length, course.modules.length, 'every module stays reachable');
  assert.doesNotMatch(markup, /style=/);
});

test('the course-map strip is derived from data: parts, time, passed checks in words, one tick per module, you are here', () => {
  const { course, internals } = loadCourseWithApp();
  const statuses = {};
  course.modules.forEach((module, index) => { statuses[module.id] = index < 3 ? 'passed' : (index === 3 ? 'in progress' : ''); });
  const markup = internals.courseMapMarkup(course.modules, statuses, course.modules[3].level);
  assert.equal((markup.match(/<li class="map-part/g) || []).length, course.levelLadder.length);
  assert.equal((markup.match(/<span class="map-tick[ "]/g) || []).length, course.modules.length, 'one tick per module');
  assert.equal((markup.match(/aria-current="step"/g) || []).length, 1);
  assert.equal((markup.match(/You are here/g) || []).length, 1);
  assert.match(markup, /\d+ of \d+ passed/, 'progress is stated in words');
  assert.match(markup, /<span class="map-ticks" aria-hidden="true">/, 'the ticks repeat the words and are hidden from assistive tech');
  assert.match(markup, /About \d+h/, 'each part states its time');
  assert.doesNotMatch(markup, /style=/);
});

test('emitted lesson, quiz, companion, overview, and diagram markup carries no inline styles', () => {
  const { course, internals, personas } = loadCourseWithApp();
  const teen = personas.profiles.find((profile) => profile.id === 'teenager');
  let markup = '';
  for (const module of course.modules) {
    const steps = Array.from(internals.moduleSteps(module));
    for (const step of steps) {
      markup += internals.renderStepHeader(module, step, steps);
      if (step.type === 'lesson') { markup += internals.renderSection(step.section, step.sectionIndex, 'h2', true); markup += internals.plainCompanionMarkup(module, step, teen); }
    }
    module.quiz.slice(0, 4).forEach((question, index) => { markup += internals.renderQuizQuestion(question, index, module.id, { total: 4 }); });
  }
  markup += internals.tableOfContentsMarkup(course.modules, null, {});
  assert.ok(markup.length > 100000, 'the whole course was rendered');
  assert.doesNotMatch(markup, /\sstyle=/, 'a strict style-src policy needs no inline style attributes');
  assert.doesNotMatch(markup, /<style/);
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.equal((app.match(/\.style\.width\s*=/g) || []).length, 2, 'the CSSOM widths are the rail progress bar and the static figures\' bars; nothing else sets a style');
  assert.equal((app.match(/\.style\.[a-zA-Z]+\s*=/g) || []).length, 4, 'plus the figures\' proportional stack heights (applyFigureSizes sets them, and clears them when a stack turns to equal heights)');
  const sizes = app.slice(app.indexOf('function applyFigureSizes'), app.indexOf('\n  }\n', app.indexOf('function applyFigureSizes')));
  assert.match(sizes, /fill\.style\.width = /);
  assert.match(sizes, /block\.style\.minHeight = /);
});

test('search text separates adjacent block elements so a snippet never fuses two sentences', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const match = app.match(/function stripHtml\(value\) \{[\s\S]*?\n  \}/);
  assert.ok(match, 'stripHtml exists');
  assert.match(match[0], /replace\(\/<\\\/\(p\|li\|/, 'closing block tags are followed by a space');
  // Run the same replacement on a small sample without a DOM.
  const spaced = '<p>token budget.</p><p>Grounding means</p>'.replace(/<\/(p|li|dd|dt|h[1-6]|div|tr|td|th|pre|blockquote|ul|ol|table|section|figcaption|caption)>/gi, '$& ');
  assert.equal(spaced.replace(/<[^>]+>/g, ''), 'token budget. Grounding means ');
});

// ---- Option E shell (2026-11-17) ---------------------------------------------------------------
test('top-bar part links come from course data, follow the quiz gate, and mark only the current part', () => {
  const { course, internals } = loadCourseWithApp();
  const parts = Array.from(internals.courseParts(course.modules));
  const current = course.modules.find((module) => module.id === 'local-setup');
  const lockIndex = course.modules.indexOf(current);
  const markup = internals.partLinksMarkup(course.modules, { currentPart: current.level, lockIndex });
  assert.equal((markup.match(/<a class="part-link"/g) || []).length, parts.length, 'one link per part');
  parts.forEach((part) => assert.ok(markup.includes('Part ' + part.number + ': </span>' + part.name + '</a>'), `${part.name} is named from data`));
  assert.equal((markup.match(/aria-current="true"/g) || []).length, 1, 'exactly one current part');
  assert.match(markup, new RegExp(`aria-current="true"><span class="part-ring" aria-hidden="true"></span><span class="sr-only">Part \\d+: </span>${current.level}<`));
  for (const part of parts) {
    const first = part.modules[0];
    const open = course.modules.indexOf(first) <= lockIndex;
    const href = open ? `#/module/${first.id}/lesson/primer` : `#toc-part-${part.number}`;
    assert.ok(markup.includes(`href="${href}"`), `${part.name}: ${open ? 'first module' : 'its contents group while locked'}`);
  }
  const unlocked = internals.partLinksMarkup(course.modules, { currentPart: '', lockIndex: -1 });
  assert.doesNotMatch(unlocked, /#toc-part-|aria-current/, 'with nothing locked every part opens its first module');
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const builder = app.slice(app.indexOf('function partLinksMarkup'), app.indexOf('function moduleNavMarkup'));
  for (const name of course.levelLadder) assert.doesNotMatch(builder, new RegExp(`'${name}'`), 'part names are never hard-coded');
  assert.match(html, /<nav class="part-nav" aria-label="Course parts"><ol class="part-links" id="partLinks"><\/ol><\/nav>/);
  assert.match(css, /\.part-link\[aria-current\] \.part-ring \{ background: currentColor; \}/, 'the current part also gets the filled ring');
});

test('the sidebar module section and the rail timeline list the module steps from data, with real minutes and no invented completion', () => {
  const { course, internals } = loadCourseWithApp();
  const module = course.modules.find((candidate) => candidate.id === 'local-setup');
  const steps = Array.from(internals.moduleSteps(module));
  const previous = course.modules[course.modules.indexOf(module) - 1];
  const next = course.modules[course.modules.indexOf(module) + 1];
  const nav = internals.moduleNavMarkup(module, { step: 'lesson:port-check', passed: false, previous: { module: previous, locked: false }, next: { module: next, locked: true } });
  assert.equal((nav.match(/<a class="module-step"/g) || []).length, steps.length, 'every step, quiz included');
  assert.equal((nav.match(/aria-current="page"/g) || []).length, 1);
  assert.match(nav, /href="#\/module\/local-setup\/lesson\/port-check" aria-current="page"/);
  assert.doesNotMatch(nav, /step-tick/, 'no tick without a passed knowledge check');
  assert.match(nav, new RegExp(`<a class="module-neighbour" href="#/module/${previous.id}/lesson/primer"><small>Previous module</small>`));
  assert.match(nav, /<p class="module-neighbour is-locked"><small>Next module<\/small>[^<]*<span class="nav-lock" role="img" aria-label="locked until the previous knowledge check is passed">/, 'a locked module is not a link');
  const passed = internals.moduleNavMarkup(module, { step: 'quiz', passed: true });
  assert.equal((passed.match(/step-tick/g) || []).length, 1, 'only the passed knowledge check is ticked');
  assert.match(passed, /Knowledge check<\/span><svg class="step-tick"[^]*?\(passed\)<\/span><\/a><\/li><\/ol>$/);

  const timeline = internals.moduleTimelineMarkup(module, { step: 'lesson:port-check', passed: false });
  assert.equal((timeline.match(/<li/g) || []).length, steps.length);
  assert.equal((timeline.match(/aria-current="step"/g) || []).length, 1);
  assert.match(timeline, /aria-current="step"><a href="#\/module\/local-setup\/lesson\/port-check"><strong>\d+\.\d+ [^<]+<\/strong><small>you are here<\/small>/);
  for (const step of steps) {
    if (step.key === 'lesson:port-check') continue;
    assert.ok(timeline.includes('<small>about ' + internals.estimateStepMinutes(module, step) + ' min</small>'), `${step.key} shows the same estimate as the lesson header`);
  }
  assert.doesNotMatch(timeline + nav, /style=/);
});

test('"On this page" is built from the rendered headings and can switch the lesson version', () => {
  const { internals } = loadCourseWithApp();
  const markup = internals.pageTocMarkup([
    { id: 'plain-companion-title', text: 'Plain-language version', level: 2, version: 'plain' },
    { id: 'on-page-try-it', text: 'Try <it>', level: 3, version: 'plain' },
    { id: 'on-page-the-full-lesson', text: 'The full lesson', level: 2, version: 'full' }
  ]);
  assert.equal((markup.match(/<li /g) || []).length, 3);
  assert.match(markup, /<li class="toc-level-3"><a href="#on-page-try-it" data-toc-target="on-page-try-it" data-version="plain">Try &lt;it&gt;<\/a><\/li>/);
  assert.match(markup, /data-version="full">The full lesson</);
  assert.equal(internals.pageTocMarkup([]), '');
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const collector = app.slice(app.indexOf('function collectPageHeadings'), app.indexOf('function renderPageToc'));
  assert.match(collector, /\$\$\('h2, h3', content\)/, 'entries come from the rendered h2 and h3 headings');
  assert.match(collector, /closest\('\.lesson-version'\)/, 'each entry knows which version holds it');
  assert.match(collector, /heading\.closest\('[^']*\.print-only[^']*'\)/, 'a heading inside the print-only appendix is never collected for the on-screen rail');
  const reveal = app.slice(app.indexOf('function revealInPage'), app.indexOf('function chosenWrongOptionNote'));
  assert.match(reveal, /if \(region && region\.hidden\) \{ state\.lessonVersion = region\.dataset\.version; applyLessonVersion\(\); \}/, 'a link into the hidden version shows it first');
  assert.match(app, /var tocLink = event\.target\.closest\('\[data-toc-target\]'\);[^]*?event\.preventDefault\(\); revealInPage\(tocTarget\);/, 'the hash router never sees an in-page link');
  const router = app.slice(app.indexOf('function navigateFromHash'), app.indexOf('var siteRoute = parseSiteRoute(location.hash);'));
  assert.match(router, /\$\('#mainContent'\)\.contains\(anchorTarget\)[^]*replaceRoute\(lastRouteHash\);\s*revealInPage\(anchorTarget\);\s*return;/, 'an in-page anchor (a deep link into the lesson, or the skip link) never re-renders the page as an unknown route');
  assert.match(html, /<nav class="page-toc" id="pageToc" aria-labelledby="pageTocTitle" hidden>/);
  assert.match(css, /@media \(min-width:1200px\)[^@]*\.page-toc-compact \{ display: none; \}/, 'below 1200 px the list is a <details> above the title instead');
});

test('the version switch exists only with an open companion and keeps both regions in the document', () => {
  const { course, internals, personas } = loadCourseWithApp();
  const teen = personas.profiles.find((profile) => profile.id === 'teenager');
  const other = personas.profiles.find((profile) => profile.id === 'software-engineer');
  const module = course.modules.find((candidate) => candidate.id === 'local-setup');
  const step = Array.from(internals.moduleSteps(module)).find((candidate) => candidate.id === 'reading-a-command');
  const full = internals.renderSection(step.section, step.sectionIndex, 'h2', true);
  const withSwitch = internals.lessonBodyMarkup(module, step, teen, full);
  assert.match(withSwitch, /^<div class="version-switch" role="group" aria-label="Choose a version of this lesson" hidden>/, 'the switch starts hidden until the script binds it');
  assert.match(withSwitch, /data-lesson-version="plain" aria-controls="lessonVersionPlain" aria-pressed="false">Plain version<\/button>/);
  assert.match(withSwitch, /data-lesson-version="full" aria-controls="lessonVersionFull" aria-pressed="false">Full lesson<\/button>/);
  assert.match(withSwitch, /<div class="lesson-version" id="lessonVersionPlain" data-version="plain"><section class="plain-companion is-open"/);
  assert.match(withSwitch, /<div class="lesson-version" id="lessonVersionFull" data-version="full"><h2 class="plain-companion-divider">The full lesson<\/h2><section class="content-section/);
  assert.ok(withSwitch.endsWith(full + '</div>'), 'the full lesson is the unchanged canonical markup, ids included');
  assert.doesNotMatch(withSwitch, /class="lesson-version"[^>]*hidden/, 'neither region is hidden in the markup, so print and a failed script show both');
  assert.match(withSwitch, /<details class="plain-companion-analogy" open><summary><h3>Picture it like this<\/h3><\/summary>/, 'the analogy is a collapsible panel, open by default');
  for (const profile of [null, other]) {
    const plain = internals.lessonBodyMarkup(module, step, profile, full);
    assert.doesNotMatch(plain, /version-switch|lesson-version|plain-companion-analogy/, 'no switch with no lens or another lens');
    assert.ok(plain.endsWith(full), 'the lesson renders as before');
  }
  const quiz = Array.from(internals.moduleSteps(module)).at(-1);
  assert.equal(internals.lessonBodyMarkup(module, quiz, teen, 'Q'), 'Q', 'no switch on the knowledge check');
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(app, /lessonVersion: 'plain', pendingLessonVersion: '', versionStep: '' \}/, 'the chosen version lives in memory only');
  assert.match(app, /else if \(versionStep !== state.versionStep\) state.lessonVersion = 'plain';/, 'each newly opened lesson starts on the plain version');
  assert.doesNotMatch(app.match(/function saveState\(\) \{[^]*?\n  \}/)[0], /lessonVersion/, 'and is never saved');
  assert.match(app, /data-open-version="full"/, 'a search hit in the lesson text opens the full lesson');
  assert.match(css, /@media print \{[^]*\.lesson-version\[hidden\] \{ display: block !important; \}/, 'print shows both versions, in order');
});

test('fonts are local files in the offline cache and every packaging list; nothing in the stylesheet is remote', () => {
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const files = ['fonts/figtree-var.woff2', 'fonts/geist-mono-var.woff2', 'fonts/Figtree-OFL.txt', 'fonts/GeistMono-OFL.txt'];
  for (const file of files) {
    assert.ok(fs.existsSync(path.join(root, file)), `${file} exists`);
    assert.ok(sw.includes(`'${file}'`), `sw.js precaches ${file}`);
    for (const list of ['.github/workflows/pages.yml', 'docs/PUBLISHING.md']) assert.ok(fs.readFileSync(path.join(root, list), 'utf8').includes(file), `${list} stages ${file}`);
    assert.ok(fs.readFileSync(path.join(root, 'scripts', 'build-scorm.mjs'), 'utf8').includes(`'${file}'`), `exports ship ${file}`);
  }
  for (const match of css.matchAll(/url\(\s*["']?([^"')]+)/g)) assert.match(match[1], /^fonts\/[a-z-]+\.woff2$/, `only relative font URLs: ${match[1]}`);
  assert.doesNotMatch(css + html, /fonts\.googleapis|fonts\.gstatic|@import/, 'no remote font service');
  assert.match(sw, /var CACHE_NAME = 'ai-curriculum-v\d+';/, 'a versioned cache name; bump it whenever a precached file changes');
  for (const file of files.filter((name) => name.endsWith('.woff2'))) assert.equal(fs.readFileSync(path.join(root, file)).subarray(0, 4).toString('latin1'), 'wOF2', `${file} is a WOFF2 file`);
});

test('every route sets a page title, and lesson pages name the lesson, the module and the course', () => {
  const vm = require('node:vm');
  const sandbox = { window: {} };
  for (const filename of ['data/persona-data.js', 'data/course-data.js', 'data/course-data-practical.js', 'data/course-data-advanced.js', 'data/course-data-hosting-labs.js', 'data/course-data-hardware-practicals.js', 'data/course-data-primers.js', 'data/course-data-math-notes.js', 'data/course-data-flow-examples.js', 'data/course-data-figures.js', 'data/course-data-resources.js', 'data/course-data-quiz-bank.js', 'data/course-data-plain-companion.js', 'data/course-data-lens-examples.js', 'app.js']) vm.runInNewContext(fs.readFileSync(path.join(root, filename), 'utf8'), sandbox, { filename });
  sandbox.document = { title: '' };
  const { setPageTitle } = sandbox.window.LOCAL_AI_COURSE_INTERNALS;
  setPageTitle('Agentic versus non-agentic', 'Module 13: Agents');
  assert.equal(sandbox.document.title, 'Agentic versus non-agentic — Module 13: Agents — AI Curriculum');
  setPageTitle('Glossary');
  assert.equal(sandbox.document.title, 'Glossary — AI Curriculum');
  setPageTitle();
  assert.ok(sandbox.document.title.includes('AI Curriculum'));
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  for (const fn of ['renderOverview', 'renderCourseStep', 'renderPrintView', 'renderSiteInfoRoute']) {
    const start = app.indexOf(`function ${fn}(`);
    assert.ok(start > 0 && app.slice(start, app.indexOf('\n  }\n', start)).includes('setPageTitle('), `${fn} sets the page title`);
  }
});

test('callouts and equations carry stable unique anchors, and lesson headings never skip a level', () => {
  const { course, internals } = loadCourseWithApp();
  const ids = [];
  for (const module of course.modules) {
    for (const section of module.sections) {
      const markup = internals.renderSection(section, 0, 'h3', false, module.id, module.id);
      for (const m of markup.matchAll(/\sid="((?:callout|equation)-[^"]+)"/g)) ids.push(m[1]);
      if (section.callout) assert.ok(markup.includes(`id="callout-${module.id}-${section.id}"`), `callout anchor for ${module.id}/${section.id}`);
      (section.equations || []).forEach((_, i) => assert.ok(markup.includes(`id="equation-${module.id}-${section.id}-${i + 1}"`), `equation anchor ${i + 1} for ${module.id}/${section.id}`));
      // Whole-course view: module h2, section h3, so callout, diagram and lab headings are h4. A lesson page has only the page h1, so they are h2.
      assert.doesNotMatch(markup.replace(/<h3 class="lesson-heading">[\s\S]*?<\/h3>/, ''), /<h3>/, 'print-all blocks sit below the section heading');
      const page = internals.renderSection(section, 0, 'h2', true, '', module.id);
      assert.doesNotMatch(page, /<h3[ >]/, `${module.id}/${section.id}: a lesson page goes from h1 to h2`);
    }
  }
  assert.ok(ids.length > 50);
  assert.equal(new Set(ids).size, ids.length, 'anchors are unique across the whole course');
  // Without a module id (the cheat sheet) no id is emitted.
  assert.doesNotMatch(internals.renderEquation({ latex: 'a=b' }), /\sid=/);
});

test('whole-course view repeats no id, and inline tables get column scope', () => {
  const { course, internals } = loadCourseWithApp();
  const seen = new Map();
  for (const module of course.modules) {
    const markup = internals.renderSection(module.sections[0], 0, 'h3', false, module.id, module.id) + internals.renderResources(module, module.id);
    for (const m of markup.matchAll(/\sid="([^"]+)"/g)) seen.set(m[1], (seen.get(m[1]) || 0) + 1);
  }
  assert.deepEqual([...seen].filter(([, n]) => n > 1), []);
  const wrapped = internals.wrapInlineTables('<table><thead><tr><th>A</th><th scope="row">B</th></tr></thead><tbody><tr><th>x</th><td>1</td></tr></tbody></table><table><tr><th>C</th></tr><tr><td>2</td></tr></table>', 'T');
  assert.equal((wrapped.match(/<th scope="col">/g) || []).length, 2, 'header cells without scope get scope="col"');
  assert.match(wrapped, /<th scope="row">B<\/th>/, 'an existing scope is kept');
  assert.match(wrapped, /<tbody><tr><th>x<\/th>/, 'body row headers are left alone');
});

test('index.html points readers without JavaScript to the static pages and keeps exactly one inline script', () => {
  assert.equal([...html.matchAll(/<script>[\s\S]*?<\/script>/g)].length, 1, 'still exactly one inline script');
  const noscript = html.match(/<noscript>([\s\S]*?)<\/noscript>/);
  assert.ok(noscript, 'a noscript block exists');
  assert.match(noscript[1], /JavaScript/);
  assert.match(noscript[1], /<a href="html\/index\.html">/, 'it links the static contents page');
  assert.match(html, /<link rel="alternate" type="text\/markdown" href="llms\.txt"/);
  assert.doesNotMatch(html, /"hasPart"|"url":/, 'JSON-LD has no absolute URL: the host is a deployment parameter');
});
