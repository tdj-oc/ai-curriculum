// Browser evidence harness for the 0.4.0 merged tree. Usage: node harness.js <chromium|firefox> <port>
// Needs Playwright (resolved from ~/.npm/_npx/e41f203b7505f1fb/node_modules) and a static server on 127.0.0.1:<port> serving the repository root.
// The quiz seed uses draw salt 0000000000000000 so that attempt 1 of hardware-lanes presents model-size-rung-for-small-laptop. Screenshots go to ./<engine>/.
const pw = require(require('os').homedir() + '/.npm/_npx/e41f203b7505f1fb/node_modules/playwright');
const fs = require('fs');
const path = require('path');
const engine = process.argv[2];
const BASE = 'http://127.0.0.1:' + process.argv[3] + '/';
const quick = process.argv[4] === 'quick';
const OUT = path.join(__dirname, engine);
fs.mkdirSync(OUT, { recursive: true });
const log = [];
const L = (line) => { log.push(line); console.log(line); };

const ROUTES = {
  contents: '#/',
  primer: '#/module/local-setup/lesson/primer',
  command: '#/module/local-setup/lesson/reading-a-command',
  math: '#/module/attention/lesson/math',
  tables: '#/module/serving/lesson/gateway-controls',
  listing: '#/module/local-service-capstone/lesson/auth-and-limits',
  mcp: '#/module/harness-instructions-mcp/lesson/mcp',
  quiz: '#/module/hardware-lanes/quiz',
  glossary: '#/glossary',
  search: '#/module/local-setup/lesson/primer',
  print: '#/module/local-setup/print'
};
const EXTRA = {};
async function courseFacts(browser) {
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  const page = await ctx.newPage();
  await page.goto(BASE);
  await page.waitForFunction(() => window.LOCAL_AI_COURSE && window.LOCAL_AI_COURSE.modules.length > 0);
  const facts = await page.evaluate(() => window.LOCAL_AI_COURSE.modules.map((m) => ({ id: m.id, n: window.LOCAL_AI_COURSE.quizPresentedCount(m) })));
  await ctx.close();
  return facts;
}

function seedScript(facts, theme, lens) {
  return ([facts, theme, lens, pathOnly]) => {
    try {
      const passed = facts.slice();
      const history = passed.map((m) => ({ moduleId: m.id, attempt: 1, answered: m.n, correct: m.n, total: m.n, updatedAt: '2026-11-10T10:00:00.000Z', levels: '' }));
      const done = {};
      passed.slice(0, 12).forEach((m) => { done[m.id] = true; });
      if (!sessionStorage.getItem('seeded')) {
        localStorage.setItem('local-ai-course-progress-v2', JSON.stringify({ version: 2, done, answers: {}, results: {}, history, attempts: {}, position: { moduleId: 'local-setup', stepKey: 'lesson:port-check' }, structure: 1, inherited: facts.map((m) => m.id), salt: '0000000000000000' }));
        sessionStorage.setItem('seeded', '1');
      }
      localStorage.setItem('local-ai-course-theme-v1', theme);
      localStorage.setItem('ai-curriculum-learning-lens-v1', JSON.stringify({ personaId: lens, pathOnly: Boolean(pathOnly), fullDetail: false }));
    } catch (error) { /* storage unavailable */ }
    document.addEventListener('securitypolicyviolation', (event) => { (window.__csp = window.__csp || []).push(event.violatedDirective + ' ' + event.blockedURI); });
  };
}

async function pageChecks(page) {
  return page.evaluate(() => {
    const vw = window.innerWidth;
    const skip = 'pre, .table-wrap, .diagram-stage, .equation, .sr-only, .skip-link, .command-palette[hidden], [hidden]';
    const sidebar = document.getElementById('sidebar');
    const drawerClosed = sidebar && getComputedStyle(sidebar).visibility === 'hidden';
    const overflow = [];
    for (const el of document.querySelectorAll('body *')) {
      if (el.closest(skip)) continue;
      if (drawerClosed && sidebar.contains(el)) continue;
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      if (rect.right > vw + 1 || rect.left < -1) overflow.push((el.tagName + '.' + String(el.className).split(' ')[0]) + ' ' + Math.round(rect.left) + '..' + Math.round(rect.right));
    }
    const styled = [...document.querySelectorAll('[style]')].filter((el) => el.id !== 'globalProgress').map((el) => el.tagName + '#' + el.id + '.' + el.className + ' style=' + el.getAttribute('style'));
    // Target size: 24 px minimum anywhere (WCAG 2.5.8), 44 px for primary controls; links inside a
    // sentence are exempt. Elements in a closed drawer or a closed <details> are not on screen.
    const small = [];
    for (const el of document.querySelectorAll('a[href], button, input, select, summary')) {
      if (el.closest('.sr-only, [hidden], .skip-link') || (drawerClosed && sidebar.contains(el))) continue;
      const closed = el.closest('details:not([open])'); if (closed && el.tagName !== 'SUMMARY') continue;
      if (el.tagName === 'SUMMARY' && el.parentElement.closest('details:not([open])')) continue;
      const style = getComputedStyle(el); if (style.display === 'none' || style.visibility === 'hidden') continue;
      const rect = el.getBoundingClientRect(); if (!rect.width || !rect.height) continue;
      const inSentence = el.tagName === 'A' && style.display === 'inline' && [...el.parentElement.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      const primary = !el.matches('.quiz-step-dot') && el.matches('button, select, input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), .topbar a, .module-footer button');
      const need = primary ? 44 : 24;
      const target = el.matches('.quiz-option input') ? el.closest('.quiz-option').getBoundingClientRect() : (el.matches('input[type="checkbox"]') && el.closest('label') ? el.closest('label').getBoundingClientRect() : rect);
      if (!inSentence && (target.height < need - 0.5 || (target.width < 24 - 0.5))) small.push(el.tagName + '.' + String(el.className).split(' ')[0] + ' "' + (el.textContent || el.value || '').trim().slice(0, 24) + '" ' + Math.round(target.width) + 'x' + Math.round(target.height) + ' need ' + need);
    }
    const here = document.querySelector('.nav-lesson.is-current');
    const sidebarVisible = sidebar && getComputedStyle(sidebar).visibility !== 'hidden';
    let hereVisible = null;
    if (here && sidebarVisible) { const r = here.getBoundingClientRect(); hereVisible = r.top >= 0 && r.bottom <= innerHeight; }
    return { small: small.slice(0, 8), smallCount: small.length, hereVisible, scrollWidth: document.documentElement.scrollWidth, innerWidth: vw, hscroll: document.documentElement.scrollWidth > vw, overflow: overflow.slice(0, 6), overflowCount: overflow.length, styled, csp: window.__csp || [], h1: (document.querySelector('h1:not([hidden])') || {}).textContent };
  });
}

async function view(browser, facts, opts) {
  const { width, theme, lens, name, motion, pathOnly } = opts;
  const ctx = await browser.newContext({ viewport: { width, height: width < 500 ? 720 : 900 }, deviceScaleFactor: width < 500 ? 2 : 1, serviceWorkers: 'block', reducedMotion: motion || 'no-preference' });
  await ctx.addInitScript(seedScript(facts, theme, lens), [facts, theme, lens, pathOnly]);
  const page = await ctx.newPage();
  const errors = [];
  const failed = [];
  page.on('console', (m) => { if (m.type() === 'error' || /Content Security Policy|CSP|Refused/i.test(m.text())) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror ' + e.message));
  page.on('requestfailed', (r) => failed.push(r.url() + ' ' + (r.failure() || {}).errorText));
  page.on('response', (r) => { if (r.status() >= 400) failed.push(r.url() + ' ' + r.status()); });
  await page.goto(BASE + ROUTES[name]);
  const ready = { contents: '#moduleGrid .module-card', missing: '#moduleGrid .module-card', glossary: '.glossary-entry', privacy: '#privacyTitle', skills: '#skillsTitle', 'cheat-kv': '#cheatsheetContent > *', 'cheat-commands': '#cheatsheetContent > *', 'cheat-security': '#cheatsheetContent > *' };
  await page.waitForSelector(ready[name] || '#lessonTitle');
  await page.waitForTimeout(name === 'late-lesson' ? 700 : 400);
  await page.waitForTimeout(400);
  const tag = `${name}-${width}-${theme}-${lens || 'none'}${pathOnly ? '-path' : ''}${motion === 'reduce' ? '-reduced' : ''}`;
  const shots = [];
  const tagOf = () => tag;
  if (name === 'quiz') {
    // Answer the first visible question (choose the first option or fill a valid value) and check it.
    const sc = await page.evaluate(() => { const all = [...document.querySelectorAll('.quiz-question')]; const i = all.findIndex((f) => f.querySelector('.quiz-scenario') && f.querySelector('.quiz-options input[type="radio"]') && !f.querySelector('[data-tier]')); return { total: all.length, scenarioIndex: i, scenarioTotal: all.filter((f) => f.querySelector('.quiz-scenario')).length }; });
    if (sc.scenarioIndex >= 0) { await page.click('.quiz-step-dot[data-quiz-jump="' + sc.scenarioIndex + '"]'); await page.waitForTimeout(200); }
    L('   quiz ' + tagOf() + ' questions=' + sc.total + ' scenarioQuestions=' + sc.scenarioTotal + ' showingScenarioMC=' + (sc.scenarioIndex >= 0));
    await page.evaluate(() => {
      const fs = [...document.querySelectorAll('.quiz-question')].find((f) => !f.hidden);
      const radio = fs.querySelector('.quiz-options input');
      if (radio) radio.checked = true;
      const scenario = fs.querySelectorAll('[data-tier] .quiz-options input, [data-tier] input');
      if (scenario.length) { fs.querySelector('[data-tier="answer"] input').checked = true; fs.querySelector('[data-tier="reason"] input').checked = true; }
      const numeric = fs.querySelector('.quiz-numeric'); if (numeric) numeric.value = '1';
      fs.querySelectorAll('.quiz-match').forEach((s) => { s.value = '0'; });
    });
    await page.click('.quiz-question:not([hidden]) .quiz-check');
    await page.waitForTimeout(300);
  }
  if (name === 'search') {
    await page.keyboard.press('Control+k');
    await page.waitForTimeout(200);
    await page.keyboard.type('make things up');
    await page.waitForTimeout(500);
  }
  if (name === 'print') await page.emulateMedia({ media: 'print' });
  // Checks run before any screenshot: Playwright's caret hiding adds an empty style attribute.
  const checks = await pageChecks(page);
  if (name === 'search') { checks.paletteResults = await page.evaluate(() => document.querySelectorAll('.palette-result').length); checks.paletteTop = await page.evaluate(() => [...document.querySelectorAll('.palette-result')].slice(0, 5).map((a) => a.querySelector('strong').textContent + ' | ' + a.querySelector('small').textContent)); checks.halluc = checks.paletteTop.some((t) => /Grounded context|cited|Limits, honesty|hallucin/i.test(t)); checks.limitsRank = await page.evaluate(() => [...document.querySelectorAll('.palette-result')].findIndex((a) => /Limits, honesty/.test(a.textContent)) + 1); }
  if (name === 'quiz') {
    await page.evaluate(() => { const fs = [...document.querySelectorAll('.quiz-question')].find((f) => !f.hidden); fs.scrollIntoView({ block: 'start' }); window.scrollBy(0, -20); });
    await page.screenshot({ path: path.join(OUT, tag + '-answered.png') }); shots.push(tag + '-answered');
    await page.evaluate(() => document.getElementById('quizResultPanel').scrollIntoView({ block: 'start' }));
    await page.screenshot({ path: path.join(OUT, tag + '-results.png') }); shots.push(tag + '-results');
    await page.evaluate(() => window.scrollTo(0, 0));
  }
  if (name !== 'quiz') { await page.screenshot({ path: path.join(OUT, tag + '.png') }); shots.push(tag); }
  if (!quick && width === 1440 && lens === '' && ['prose', 'contents', 'diagram', 'primer'].includes(name)) { await page.screenshot({ path: path.join(OUT, tag + '-full.png'), fullPage: true }); }
  if (!quick && width === 320 && lens === '' && ['prose', 'contents', 'primer'].includes(name)) {
    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0, i = 0; y < total && i < 8; y += 700, i++) { await page.evaluate((top) => window.scrollTo(0, top), y); await page.screenshot({ path: path.join(OUT, `${tag}-slice${i}.png`) }); }
  }
  if (['primer', 'command', 'math', 'tables', 'listing', 'mcp'].includes(name)) {
    checks.companion = await page.evaluate(() => { const c = document.querySelector('.plain-companion'); if (!c) return null; const h = [...c.querySelectorAll('h3')].map((x) => x.textContent); return { len: c.innerText.trim().length, open: c.matches('.is-open') || c.open === true, firstH3: h[0], h3: h.length }; });
    checks.companionOk = lens === 'teenager' ? Boolean(checks.companion && checks.companion.len > 200 && checks.companion.open && /Picture it like this/.test(checks.companion.firstH3)) : !checks.companion || true;
  }
  if (name === 'missing') checks.notice = await page.evaluate(() => (document.querySelector('.route-notice') || {}).textContent || 'NO NOTICE');
  const ok = !errors.length && !failed.length && !checks.csp.length && !checks.hscroll && !checks.overflowCount && !checks.styled.length && !checks.smallCount && checks.hereVisible !== false && checks.notice !== 'NO NOTICE' && checks.companionOk !== false && checks.halluc !== false;
  L(`${ok ? 'PASS' : 'FAIL'} ${engine} ${tag}: consoleErrors=${errors.length} failedRequests=${failed.length} csp=${checks.csp.length} scrollWidth=${checks.scrollWidth}/${checks.innerWidth} overflowEls=${checks.overflowCount} inlineStyles=${checks.styled.length} smallTargets=${checks.smallCount}${checks.hereVisible === null ? '' : ' railYouAreHereVisible=' + checks.hereVisible}${checks.notice ? ' notice="' + checks.notice.slice(0, 60) + '"' : ''}${checks.paletteResults !== undefined ? ' paletteResults=' + checks.paletteResults + ' groundingOrLimitsInTop5=' + checks.halluc + ' limitsLessonRank=' + checks.limitsRank + ' top=' + JSON.stringify(checks.paletteTop.slice(0, 3)) : ''}${checks.companion ? ' companion=' + JSON.stringify(checks.companion) : ''}`);
  if (!ok) L('   ' + JSON.stringify({ errors: errors.slice(0, 3), failed: failed.slice(0, 3), csp: checks.csp, overflow: checks.overflow, styled: checks.styled.slice(0, 3), small: checks.small }));
  await ctx.close();
  return ok;
}

async function keyboard(browser, facts) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
  await ctx.addInitScript(seedScript(facts, 'light', ''), [facts, 'light', '']);
  const page = await ctx.newPage();
  await page.goto(BASE + ROUTES.command);
  await page.waitForSelector('#lessonTitle');
  await page.waitForTimeout(400);
  const describe = () => page.evaluate(() => {
    const el = document.activeElement;
    const target = el.matches('.quiz-option input') ? el.closest('.quiz-option') : el;
    const cs = getComputedStyle(target);
    const visible = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2;
    const region = el.closest('.topbar') ? 'topbar' : el.closest('#sidebar') ? 'rail' : el.closest('.module-footer') ? 'lesson-footer' : el.closest('#moduleContent') ? 'lesson' : el.closest('.site-footer') ? 'site-footer' : 'other';
    return { region, label: (el.tagName + ' ' + (el.getAttribute('aria-label') || el.textContent || el.id || '').trim().replace(/\s+/g, ' ').slice(0, 40)), visible, outline: cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor };
  });
  await page.focus('a.skip-link');
  const regions = {};
  let invisible = [];
  for (let i = 0; i < 70; i++) {
    await page.keyboard.press('Tab');
    const d = await describe();
    regions[d.region] = (regions[d.region] || 0) + 1;
    if (!d.visible) invisible.push(d.region + ':' + d.label + ' [' + d.outline + ']');
  }
  L(`KEY ${engine} Tab x70 on lesson: regions=${JSON.stringify(regions)} focusWithoutVisibleRing=${invisible.length}${invisible.length ? ' ' + JSON.stringify(invisible.slice(0, 5)) : ''}`);
  // The companion and rail summaries open and close from the keyboard.
  await page.focus('details.plain-companion > summary');
  await page.keyboard.press('Enter');
  const openEnter = await page.evaluate(() => document.querySelector('details.plain-companion').open);
  await page.keyboard.press('Space');
  const closedSpace = await page.evaluate(() => !document.querySelector('details.plain-companion').open);
  await page.focus('details.nav-part:not([open]) > summary');
  await page.keyboard.press('Enter');
  const railOpen = await page.evaluate(() => document.activeElement.parentElement.open);
  L(`KEY ${engine} details/summary: companion Enter->open=${openEnter} Space->closed=${closedSpace}; rail part Enter->open=${railOpen}`);
  await page.keyboard.press('Control+k');
  await page.waitForTimeout(250);
  const palette = await page.evaluate(() => ({ open: !document.getElementById('commandPalette').hidden, focus: document.activeElement.id }));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  const closed = await page.evaluate(() => document.getElementById('commandPalette').hidden);
  L(`KEY ${engine} Ctrl+K: paletteOpen=${palette.open} focus=${palette.focus}; Escape closes=${closed}`);
  await page.evaluate(() => document.getElementById('lessonTitle').focus());
  const before = await page.evaluate(() => location.hash);
  await page.keyboard.press('Alt+Shift+ArrowRight');
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => location.hash);
  L(`KEY ${engine} Alt+Shift+ArrowRight: ${before} -> ${after} (${before !== after ? 'moved' : 'DID NOT MOVE'})`);
  // Quiz options: tab to an option and check the focus ring on its row.
  await page.goto(BASE + ROUTES.quiz);
  await page.waitForSelector('#lessonTitle');
  await page.waitForTimeout(300);
  let optionRing = 'not reached';
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    const d = await page.evaluate(() => { const el = document.activeElement; if (!el.matches('.quiz-question input, .quiz-question select, .quiz-question .quiz-numeric')) return null; const row = el.closest('.quiz-option') || el; const cs = getComputedStyle(row); return cs.outlineStyle + ' ' + cs.outlineWidth; });
    if (d) { optionRing = d; break; }
  }
  L(`KEY ${engine} quiz option focus ring: ${optionRing}`);
  await ctx.close();
  // Drawer at 320 px: opens, traps focus, Escape closes and returns focus.
  const narrow = await browser.newContext({ viewport: { width: 320, height: 720 }, serviceWorkers: 'block' });
  await narrow.addInitScript(seedScript(facts, 'light', ''), [facts, 'light', '']);
  const p2 = await narrow.newPage();
  await p2.goto(BASE + ROUTES.command);
  await p2.waitForSelector('#lessonTitle');
  await p2.click('#menuToggle');
  await p2.waitForTimeout(350);
  const drawer = await p2.evaluate(() => ({ open: document.getElementById('sidebar').classList.contains('is-open'), focus: document.activeElement.id }));
  await p2.screenshot({ path: path.join(OUT, 'drawer-open-320-light.png') });
  let escaped = false;
  for (let i = 0; i < 60; i++) { await p2.keyboard.press('Tab'); if (!(await p2.evaluate(() => document.getElementById('sidebar').contains(document.activeElement)))) { escaped = true; break; } }
  await p2.keyboard.press('Escape');
  await p2.waitForTimeout(300);
  const back = await p2.evaluate(() => ({ closed: !document.getElementById('sidebar').classList.contains('is-open'), focus: document.activeElement.id }));
  const tabStops = await p2.evaluate(() => [...document.querySelectorAll('#sidebar a, #sidebar button, #sidebar summary, #sidebar select')].filter((el) => getComputedStyle(el).visibility !== 'hidden').length);
  L(`KEY ${engine} 320px drawer: opened=${drawer.open} focus=${drawer.focus} focusEscapedDrawer=${escaped} Escape closes=${back.closed} focusReturnsTo=${back.focus} closedDrawerFocusableStops=${tabStops}`);
  await narrow.close();
}


async function offline(browser, facts) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(BASE);
  const r = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return { supported: false };
    const reg = await navigator.serviceWorker.ready;
    await new Promise((res) => setTimeout(res, 1500));
    const keys = await caches.keys();
    const out = { supported: true, active: Boolean(reg.active), scope: reg.scope, keys, files: {} };
    for (const k of keys) out.files[k] = (await (await caches.open(k)).keys()).map((q) => new URL(q.url).pathname);
    return out;
  });
  const files = (r.files && r.files['ai-curriculum-v11']) || [];
  L(`SW ${engine}: registered=${r.active} caches=${JSON.stringify(r.keys)} files=${files.length} hasCompanion=${files.some((f) => f.endsWith('course-data-plain-companion.js'))} exercisesCached=${files.some((f) => /exercises/.test(f))} consoleErrors=${errors.length}`);
  await ctx.close();
}

async function reloadCheck(browser, facts) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
  await ctx.addInitScript(seedScript(facts, 'light', ''), [facts, 'light', '']);
  const page = await ctx.newPage();
  await page.goto(BASE + ROUTES.quiz);
  await page.waitForSelector('.quiz-question:not([hidden]) .quiz-options input');
  const sel = () => page.evaluate(() => { const fs = [...document.querySelectorAll('.quiz-question')].find((f) => !f.hidden); return { idx: fs ? fs.dataset.question : null, checked: fs ? [...fs.querySelectorAll('.quiz-options input')].map((i) => i.checked) : null, graded: fs ? (fs.querySelector('.quiz-feedback') ? (fs.querySelector('.quiz-feedback').textContent || '').trim().length > 0 : false) : null }; });
  await page.locator('.quiz-question:not([hidden]) .quiz-options input').nth(1).check();
  const before = await sel();
  await page.reload();
  await page.waitForSelector('.quiz-question');
  await page.waitForTimeout(500);
  const afterUnchecked = await sel();
  L(`RELOAD ${engine} select only: before=${JSON.stringify(before.checked)} after=${JSON.stringify(afterUnchecked.checked)} restored=${JSON.stringify(before.checked) === JSON.stringify(afterUnchecked.checked)} (question ${before.idx} -> ${afterUnchecked.idx})`);
  await page.locator('.quiz-question:not([hidden]) .quiz-options input').nth(1).check();
  await page.click('.quiz-question:not([hidden]) .quiz-check');
  await page.waitForTimeout(300);
  const gradedBefore = await sel();
  await page.reload();
  await page.waitForSelector('.quiz-question');
  await page.waitForTimeout(500);
  const gradedAfter = await sel();
  L(`RELOAD ${engine} after Check answer: before=${JSON.stringify(gradedBefore)} after=${JSON.stringify(gradedAfter)}`);
  await ctx.close();
}

(async () => {
  const browser = await pw[engine].launch();
  L(`engine ${engine} ${browser.version()}`);
  const facts = await courseFacts(browser);
  let pass = 0; let total = 0;
  const names = Object.keys(ROUTES).filter((name) => !(name in EXTRA));
  if (process.env.ONLY) { const v = await view(browser, facts, { width: 1440, theme: 'light', lens: '', name: process.env.ONLY }); console.log(v); await browser.close(); return; }
  if (process.argv[4] !== 'keys') for (const width of [1440, 320]) for (const theme of ['light', 'dark']) for (const lens of ['', 'teenager']) for (const name of names) {
    if (quick && (theme === 'dark' || lens)) continue;
    total++; if (await view(browser, facts, { width, theme, lens, name })) pass++;
  }
  if (process.argv[4] !== 'keys') for (const width of [1440, 320]) for (const lens of ['', 'teenager']) { total++; if (await view(browser, facts, { width, theme: 'light', lens, name: 'math', motion: 'reduce' })) pass++; }
  L(`SUMMARY ${engine}: ${pass} of ${total} views passed every check`);
  await keyboard(browser, facts);
  await offline(browser, facts);
  await reloadCheck(browser, facts);
  await browser.close();
  fs.writeFileSync(path.join(__dirname, engine + '-log.txt'), log.join('\n') + '\n');
})().catch((error) => { console.error(error); process.exit(1); });
