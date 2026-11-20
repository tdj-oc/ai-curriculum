// Usage: LD_LIBRARY_PATH=... node shots.js [filter]
// Serves the repo root on an ephemeral 127.0.0.1 port and writes Chromium screenshots of the option E
// interface to screens/. Seeds progress the same way harness.js does (modules are locked otherwise).
// Prints console errors, non-loopback requests, 404s and horizontal overflow for each shot.
const pw = (() => { const fs = require('fs'), os = require('os'), p = require('path'); if (process.env.PW_MODULE) return require(process.env.PW_MODULE); const root = p.join(os.homedir(), '.npm', '_npx'); for (const d of fs.readdirSync(root)) { const m = p.join(root, d, 'node_modules', 'playwright'); if (!fs.existsSync(m)) continue; try { const c = require(m); if (fs.existsSync(c.chromium.executablePath())) return c; } catch (e) {} } throw new Error('No Playwright under ~/.npm/_npx; set PW_MODULE'); })();
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.txt': 'text/plain' };
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end('nf'); }
  r.setHeader('Content-Type', MIME[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f));
});
function seed([facts, theme, lens]) {
  try {
    const history = facts.map((m) => ({ moduleId: m.id, attempt: 1, answered: m.n, correct: m.n, total: m.n, updatedAt: '2026-11-10T10:00:00.000Z', levels: '' }));
    const done = {}; facts.slice(0, 12).forEach((m) => { done[m.id] = true; });
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('local-ai-course-progress-v2', JSON.stringify({ version: 2, done, answers: {}, results: {}, history, attempts: {}, position: { moduleId: 'local-setup', stepKey: 'lesson:port-check' }, structure: 1, inherited: facts.map((m) => m.id), salt: '0000000000000000' }));
      sessionStorage.setItem('seeded', '1');
    }
    localStorage.setItem('local-ai-course-theme-v1', theme);
    if (lens) localStorage.setItem('ai-curriculum-learning-lens-v1', JSON.stringify({ personaId: lens, pathOnly: false, fullDetail: false })); else localStorage.removeItem('ai-curriculum-learning-lens-v1');
  } catch (e) {}
}
const L = 'local-setup';
// [name, route, width, theme, lens, action]
const SHOTS = [
  ['lesson-teen-1440-light', `#/module/${L}/lesson/reading-a-command`, 1440, 'light', 'teenager'],
  ['lesson-teen-1440-dark', `#/module/${L}/lesson/reading-a-command`, 1440, 'dark', 'teenager'],
  ['lesson-teen-1100-light', `#/module/${L}/lesson/reading-a-command`, 1100, 'light', 'teenager'],
  ['lesson-teen-320-light', `#/module/${L}/lesson/reading-a-command`, 320, 'light', 'teenager'],
  ['lesson-teen-full-1440-light', `#/module/${L}/lesson/reading-a-command`, 1440, 'light', 'teenager', 'full'],
  ['lesson-nolens-1440-light', `#/module/${L}/lesson/reading-a-command`, 1440, 'light', null],
  ['lesson-nolens-320-light', `#/module/${L}/lesson/reading-a-command`, 320, 'light', null],
  ['diagram-1440-light', '#/module/lifecycle/lesson/phases', 1440, 'light', null],
  ['diagram-320-light', '#/module/lifecycle/lesson/phases', 320, 'light', null],
  ['lab-1440-light', '#/module/context-memory/lesson/budget', 1440, 'light', null],
  ['lab-320-light', '#/module/context-memory/lesson/budget', 320, 'light', null],
  ['equations-1440-light', '#/module/attention/lesson/math', 1440, 'light', null],
  ['equations-320-light', '#/module/attention/lesson/math', 320, 'light', null],
  ['contents-1440-light', '#/', 1440, 'light', null],
  ['contents-1440-dark', '#/', 1440, 'dark', null],
  ['contents-320-light', '#/', 320, 'light', null],
  ['quiz-mid-1440-light', `#/module/${L}/quiz`, 1440, 'light', null],
  ['quiz-mid-320-light', `#/module/${L}/quiz`, 320, 'light', null],
  ['quiz-checked-1440-light', `#/module/${L}/quiz`, 1440, 'light', null, 'check'],
  ['quiz-checked-320-light', `#/module/${L}/quiz`, 320, 'light', null, 'check'],
  ['quiz-result-1440-light', `#/module/${L}/quiz`, 1440, 'light', null, 'result'],
  ['quiz-result-320-light', `#/module/${L}/quiz`, 320, 'light', null, 'result'],
  ['glossary-1440-light', '#/glossary', 1440, 'light', null],
  ['privacy-1440-light', '#/privacy', 1440, 'light', null],
  ['skills-1440-light', '#/skills', 1440, 'light', null],
  ['cheatsheet-1440-light', '#/cheatsheet/commands', 1440, 'light', null],
  ['search-1440-light', `#/module/${L}/lesson/reading-a-command`, 1440, 'light', null, 'search'],
  ['drawer-320-light', `#/module/${L}/lesson/reading-a-command`, 320, 'light', 'teenager', 'drawer'],
  ['print-module', `#/module/${L}/lesson/reading-a-command`, 1100, 'light', 'teenager', 'print'],
  ['lesson-teen-768-light', `#/module/${L}/lesson/reading-a-command`, 768, 'light', 'teenager', 'top'],
  ['lesson-teen-1024-light', `#/module/${L}/lesson/reading-a-command`, 1024, 'light', 'teenager', 'top'],
  ['lesson-teen-1280-light', `#/module/${L}/lesson/reading-a-command`, 1280, 'light', 'teenager', 'top'],
  ['glossary-320-light', '#/glossary', 320, 'light', null, 'top'],
  ['privacy-320-light', '#/privacy', 320, 'light', null, 'top'],
  ['skills-320-light', '#/skills', 320, 'light', null, 'top'],
  ['cheatsheet-320-light', '#/cheatsheet/security', 320, 'light', null, 'top'],
  ['forced-colors-1440', `#/module/${L}/lesson/reading-a-command`, 1440, 'light', 'teenager', 'forced'],
  ['crop-persona-example-1440', '#/module/mental-model/lesson/worked', 1440, 'light', 'university-student', 'crop:section.persona-example'],
  ['crop-persona-example-320', '#/module/mental-model/lesson/worked', 320, 'light', 'university-student', 'crop:section.persona-example'],
  ['crop-equations-320', '#/module/attention/lesson/math', 320, 'light', null, 'crop:.equations'],
  ['crop-equations-1440', '#/module/attention/lesson/math', 1440, 'light', null, 'crop:.equations'],
  ['crop-lab-320', '#/module/context-memory/lesson/budget', 320, 'light', null, 'crop:.lab-card'],
  ['crop-diagram-320', '#/module/lifecycle/lesson/phases', 320, 'light', null, 'crop:.diagram-card'],
  ['crop-quiz-mid-320', `#/module/${L}/quiz`, 320, 'light', null, 'crop:.quiz'],
  ['crop-quiz-checked-320', `#/module/${L}/quiz`, 320, 'light', null, 'checkcrop'],
  ['drawer-320-bottom', `#/module/${L}/lesson/reading-a-command`, 320, 'light', 'teenager', 'drawerbottom']
];
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port + '/';
  const out = path.join(__dirname, 'screens'); fs.mkdirSync(out, { recursive: true });
  const b = await pw.chromium.launch();
  const c0 = await b.newContext({ serviceWorkers: 'block' }); const p0 = await c0.newPage();
  await p0.goto(BASE); await p0.waitForFunction(() => window.LOCAL_AI_COURSE && window.LOCAL_AI_COURSE.modules.length > 0);
  const facts = await p0.evaluate(() => window.LOCAL_AI_COURSE.modules.map((m) => ({ id: m.id, n: window.LOCAL_AI_COURSE.quizPresentedCount(m) })));
  await c0.close();
  const filter = process.argv[2] ? new RegExp(process.argv[2]) : null;
  let bad = 0;
  for (let [name, route, width, theme, lens, action] of SHOTS) {
    if (filter && !filter.test(name)) continue;
    const ctx = await b.newContext({ viewport: { width, height: width < 500 ? 640 : 900 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
    await ctx.addInitScript(seed, [facts, theme, lens]);
    const page = await ctx.newPage(); const errs = [], remote = [], failed = [];
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('request', (q) => { if (!q.url().startsWith(BASE) && !q.url().startsWith('data:')) remote.push(q.url()); });
    page.on('response', (q) => { if (q.status() >= 400) failed.push(q.url().replace(BASE, '')); });
    await page.goto(BASE + route); await page.waitForFunction(() => [...document.querySelectorAll('h1')].some((h) => h.getClientRects().length > 0)); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(250);
    let full = !/^(glossary|privacy|skills|cheatsheet)/.test(name);
    if (action === 'full') await page.click('[data-lesson-version="full"]');
    if (action === 'check' || action === 'result') {
      const answerOne = async () => { const opt = await page.$('.quiz-question:not([hidden]) .quiz-option input'); if (opt) await opt.check(); await page.click('.quiz-question:not([hidden]) .quiz-check'); await page.waitForTimeout(100); };
      await answerOne();
      if (action === 'result') {
        await page.click('[data-quiz-action="show-all"]'); await page.waitForTimeout(100);
        const cards = await page.$$('.quiz-question');
        for (const card of cards) {
          if (await card.evaluate((el) => el.classList.contains('is-graded'))) continue;
          const opt = await card.$('.quiz-option input'); if (opt) await opt.check();
          const num = await card.$('.quiz-numeric'); if (num) await num.fill('1');
          const check = await card.$('.quiz-check'); if (check) await check.click(); await page.waitForTimeout(40);
        }
        await page.evaluate(() => { const p = document.getElementById('quizResultPanel'); if (p) p.scrollIntoView(); }); full = false;
      }
    }
    if (action === 'search') { await page.fill('#searchInput', 'port'); await page.waitForTimeout(400); full = false; }
    if (action === 'drawer') { await page.click('#menuToggle'); await page.waitForTimeout(350); full = false; }
    if (action === 'print') await page.emulateMedia({ media: 'print' });
    if (action === 'top') full = false;
    if (action === 'forced') { await page.emulateMedia({ forcedColors: 'active' }); full = false; }
    if (action === 'drawerbottom') { await page.click('#menuToggle'); await page.waitForTimeout(350); await page.evaluate(() => { const s = document.getElementById('sidebar'); s.scrollTop = s.scrollHeight; }); await page.waitForTimeout(100); full = false; }
    if (action === 'checkcrop') { const opt = await page.$('.quiz-question:not([hidden]) .quiz-option input'); if (opt) await opt.check(); await page.click('.quiz-question:not([hidden]) .quiz-check'); await page.waitForTimeout(150); action = 'crop:.quiz-question:not([hidden])'; }
    await page.waitForTimeout(150);
    const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    if (action && action.startsWith('crop:')) await page.locator(action.slice(5)).first().screenshot({ path: path.join(out, name + '.png') });
    else await page.screenshot({ path: path.join(out, name + '.png'), fullPage: full });
    if (width <= 500 && full && !(action && action.startsWith('crop:'))) await page.screenshot({ path: path.join(out, name + '-top.png') });
    const ok = (width > 320 || o.sw <= o.iw) && !errs.length && !remote.length && !failed.length; if (!ok) bad++;
    console.log((ok ? 'OK  ' : 'BAD ') + name + ' scrollWidth=' + o.sw + '/' + o.iw + (errs.length ? ' errors=' + JSON.stringify(errs) : '') + (remote.length ? ' REMOTE=' + JSON.stringify(remote) : '') + (failed.length ? ' 404=' + JSON.stringify(failed) : ''));
    await ctx.close();
  }
  await b.close(); server.close(); process.exit(bad ? 1 : 0);
})();
