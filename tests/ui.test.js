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
  assert.match(css, /\.learning-path-panel \{ grid-template-columns:1fr; gap:22px; \}/);
  assert.match(css, /\.persona-example-grid \{ grid-template-columns:1fr; \}/);
  assert.match(css, /\.sidebar-persona select,\.learning-path-controls select \{ min-height:46px; font-size:16px; \}/);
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
  assert.match(app, /step\.type === 'quiz' \? renderQuiz\(module\) \+ renderTakeaways\(module\) \+ renderResources\(module\) : renderSection/);
  assert.match(app, /#\/module\//);
  assert.match(app, /\/lesson\//);
  assert.match(app, /\/quiz/);
  assert.match(app, /Start quiz/);
  assert.match(app, /Next module/);
  assert.match(app, /state\.position = \{ moduleId: module\.id, stepKey: step\.key \}/);
  assert.match(app, /class="lesson-part-context"><span>Part/);
  assert.match(app, /class="lesson-progress-track" role="progressbar"/);
  assert.match(app, /stepRoute\(result\.module, result\.step\)/, 'search results must open the matching lesson');
  assert.match(app, /rankSections\(/, 'question-like searches should use the shared ranking that ignores filler words');
  assert.match(css, /\.lesson-page-body > \.content-section \{ margin:0; \}/);
  assert.match(css, /\.module-view:not\(\.is-quiz-page\) #nextModule/);
  assert.doesNotMatch(app, /function renderLessonSections/);
  assert.doesNotMatch(css, /\.lesson-group \{/);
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
  assert.match(css, /\.learning-path-panel[\s\S]+radial-gradient/);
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
  assert.match(css, /\.quiz-result-metrics \{ display:grid; grid-template-columns:repeat\(3,1fr\)/);
  assert.match(css, /@media \(max-width:560px\)[\s\S]+\.quiz-result-metrics \{ grid-template-columns:1fr; \}/);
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
  assert.match(css, /\.quiz-option\.is-incorrect[^}]+border-style:dashed/);
  assert.match(css, /@media \(max-width:560px\)[\s\S]+\.quiz-check \{ width:100%; \}/);
  assert.match(css, /\.quiz-order-controls \.icon-btn \{ min-width:44px; min-height:44px; \}/);
  assert.match(css, /\.quiz-option input:checked \+ \.quiz-option-text::before/);
});

test('the quiz question card is a calm bordered card, not a browser fieldset with a broken border', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(css, /\.quiz-question \{[^}]*border:1px solid var\(--line\);[^}]*border-radius:10px;[^}]*background:var\(--surface\);[^}]*\}/, 'the card must have a full, calm border on every side');
  assert.doesNotMatch(css, /\.quiz-question \{[^}]*border-top:1px solid/, 'the old single-edge border must be gone');
  assert.match(css, /\.quiz-question legend \{ float:left; width:100%/, 'the legend must not punch a gap in the card border');
  assert.doesNotMatch(css, /\.quiz-question legend span \{/, 'the blanket legend span rule must not also style the question stem');
  assert.match(css, /\.quiz-question legend \.quiz-stem \{ display:block/, 'the stem renders as its own block, not inline with the Q number and level chip');
  assert.match(app, /<span class="quiz-number">Q/);
  assert.match(app, /<span class="quiz-stem">/);
});

test('matching rows are a simple spaced list, not boxes nested inside the question card', () => {
  assert.doesNotMatch(css, /\.quiz-match-row \{[^}]*border:1px solid var\(--line\);[^}]*background:var\(--surface-2\)/, 'matching rows must not carry their own bordered box');
  assert.match(css, /\.quiz-match-row \+ \.quiz-match-row \{ padding-top:16px; border-top:1px solid var\(--line\); \}/, 'rows separate with spacing and a hairline, not a nested box');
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
  assert.match(css, /@media \(max-width:560px\)[\s\S]+\.quiz-step-prev,\.quiz-step-next \{ flex:1 1 100%/, 'stepper buttons stack full width on narrow phones');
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
  assert.match(css, /\.quiz-option-note \{ display:none;/);
  assert.match(css, /\.quiz-question\.is-graded \.quiz-option-note \{ display:block; \}/);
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
  assert.match(app, /function renderResources\(module\)/);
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
  for (const d of ["default-src 'self'", "style-src 'self'", "img-src 'self'", "connect-src 'self'", "manifest-src 'self'", "worker-src 'self'", "object-src 'none'", "base-uri 'self'"]) assert.ok(policy.includes(d), d);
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
