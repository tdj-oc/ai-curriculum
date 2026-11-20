// Usage: node harness.js  (serves repo root on an ephemeral 127.0.0.1 port; runs Chromium + Firefox)
// Playwright lookup: $PW_MODULE, else the first ~/.npm/_npx/*/node_modules/playwright. Browsers need system libs on LD_LIBRARY_PATH (e.g. PW_LIBS dir).
const pw = (() => { const fs = require('fs'), os = require('os'), p = require('path'); if (process.env.PW_MODULE) return require(process.env.PW_MODULE); const root = p.join(os.homedir(), '.npm', '_npx'); for (const d of fs.readdirSync(root)) { const m = p.join(root, d, 'node_modules', 'playwright'); if (!fs.existsSync(m)) continue; try { const c = require(m); if (fs.existsSync(c.chromium.executablePath()) && fs.existsSync(c.firefox.executablePath())) return c; } catch (e) {} } throw new Error('No Playwright with installed Chromium+Firefox under ~/.npm/_npx; set PW_MODULE'); })();
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end('nf'); }
  r.setHeader('Content-Type', MIME[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f));
});
const results = { pass: 0, fail: 0, views: 0, failures: [], notes: [] };
const rec = (ok, msg) => { if (ok) results.pass++; else { results.fail++; results.failures.push(msg); console.log('FAIL ' + msg); } };
const LENSES = ['first-time-learner', 'university-student', 'software-engineer', 'agent-builder', 'local-ai-operator', 'systems-learner', 'product-manager', 'security-reviewer', 'instructor-editor'];
const TEEN = [['lifecycle','primer'],['hardware','resources'],['serving','api'],['local-service-capstone','primer'],['build-agent-harness','the-loop'],['reasoning-custom','customize']];
let BASE, facts, data;
function seed([facts, theme, lens]) {
  try {
    const history = facts.map((m) => ({ moduleId: m.id, attempt: 1, answered: m.n, correct: m.n, total: m.n, updatedAt: '2026-11-10T10:00:00.000Z', levels: '' }));
    const done = {}; facts.slice(0, 12).forEach((m) => { done[m.id] = true; });
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('local-ai-course-progress-v2', JSON.stringify({ version: 2, done, answers: {}, results: {}, history, attempts: {}, position: { moduleId: 'local-setup', stepKey: 'lesson:port-check' }, structure: 1, inherited: facts.map((m) => m.id), salt: '0000000000000000' }));
      sessionStorage.setItem('seeded', '1');
    }
    localStorage.setItem('local-ai-course-theme-v1', theme);
    if (lens) localStorage.setItem('ai-curriculum-learning-lens-v1', JSON.stringify({ personaId: lens, pathOnly: false, fullDetail: false }));
  } catch (e) {}
}
async function ctxFor(browser, width, theme, lens, motion) {
  const ctx = await browser.newContext({ viewport: { width, height: width < 500 ? 640 : 900 }, deviceScaleFactor: width < 500 ? 2 : 1, serviceWorkers: 'block', reducedMotion: motion || 'no-preference' });
  await ctx.addInitScript(seed, [facts, theme, lens]);
  const page = await ctx.newPage();
  page.__errs = [];
  page.on('console', (m) => { if (m.type() === 'error') page.__errs.push(m.text()); });
  page.on('pageerror', (e) => page.__errs.push('pageerror ' + e.message));
  return { ctx, page };
}
async function open(page, route) {
  results.views++;
  await page.goto(BASE + route);
  await page.waitForSelector('#lessonTitle');
  await page.waitForTimeout(150);
}
async function hash(page, route) { // navigate within same page
  results.views++;
  await page.evaluate((r) => { location.hash = r; }, route.replace(/^.*#/, ''));
  await page.waitForSelector('#lessonTitle'); await page.waitForTimeout(100);
}
const exInfo = (page) => page.evaluate(() => [...document.querySelectorAll('section.persona-example')].map((s) => ({ title: s.querySelector('h2').textContent, parts: [...s.querySelectorAll('.persona-example-grid > div')].map((d) => [d.querySelector('span').textContent, d.querySelector('p').textContent.trim()]) })));
const hs = (page) => page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
function checkErrs(page, tag) { rec(page.__errs.length === 0, `${tag}: console/page errors ${JSON.stringify(page.__errs)}`); page.__errs = []; }
async function common(page, tag, width) {
  checkErrs(page, tag);
  if (width <= 320) { const o = await hs(page); rec(o.sw <= o.iw, `${tag}: horizontal overflow scrollWidth=${o.sw} innerWidth=${o.iw}`); }
}
async function run(engine) {
  const browser = await pw[engine].launch();
  const ver = engine + ' ' + browser.version(); results.notes.push(ver);
  const shotOK = engine === 'chromium';
  const shots = path.join(__dirname, 'screens'); fs.mkdirSync(shots, { recursive: true });
  // Check 1
  for (const [width, theme] of [[320, 'light'], [1440, 'dark'], [320, 'dark'], [1440, 'light']]) {
    const { ctx, page } = await ctxFor(browser, width, theme, 'teenager');
    for (const [m, s] of TEEN) {
      const tag = `${engine} teen ${m}/${s} ${width} ${theme}`;
      await open(page, `#/module/${m}/lesson/${s}`);
      const r = await page.evaluate(() => { const c = document.querySelector('section.plain-companion.is-open'); if (!c) return { present: false }; const pic = c.querySelector('.plain-companion-picture'); const h = [...c.querySelectorAll('h3')].find((x) => x.textContent === 'Try it'); return { present: true, open: c.getBoundingClientRect().height > 0, pic: pic ? pic.textContent.trim() : '', tryIt: h && h.nextElementSibling ? h.nextElementSibling.textContent.trim() : '' }; });
      rec(r.present && r.open, `${tag}: companion present/open ${JSON.stringify(r)}`);
      rec(!!r.pic, `${tag}: analogy picture empty`); rec(!!r.tryIt, `${tag}: try-it missing/empty`);
      await common(page, tag, width);
      if (shotOK && ((width === 320 && theme === 'light') || (width === 1440 && theme === 'dark'))) await page.screenshot({ path: path.join(shots, `teen-${m}-${s}-${width}-${theme}.png`), fullPage: false });
    }
    await ctx.close();
  }
  // Check 2
  for (const [width, theme] of [[320, 'light'], [1440, 'dark'], [320, 'dark'], [1440, 'light']]) {
    for (const lens of LENSES) {
      const { ctx, page } = await ctxFor(browser, width, theme, lens);
      const mods = Object.keys(data[lens]); const picks = [mods[0], mods[mods.length - 1]];
      for (const m of picks) {
        const ex = data[lens][m]; const tag = `${engine} ${lens} ${m}/${ex.sectionId} ${width} ${theme}`;
        await open(page, `#/module/${m}/lesson/${ex.sectionId}`);
        const info = await exInfo(page);
        rec(info.length === 1, `${tag}: persona-example count ${info.length}`);
        if (info.length === 1) {
          rec(info[0].title === ex.title, `${tag}: title "${info[0].title}" != "${ex.title}"`);
          const names = info[0].parts.map((p) => p[0]).join(',');
          rec(names === 'Input,Action,Output,Meaning' && info[0].parts.every((p) => p[1].length > 0), `${tag}: parts ${JSON.stringify(info[0].parts.map((p) => [p[0], p[1].length]))}`);
        }
        await common(page, tag, width);
        if (shotOK && width === 320 && theme === 'light' && m === picks[0]) await page.screenshot({ path: path.join(shots, `lens-${lens}-${m}-320-light.png`) });
        const other = data.__sections[m].find((id) => id !== ex.sectionId);
        const tag2 = `${engine} ${lens} ${m}/${other} (other lesson) ${width} ${theme}`;
        await hash(page, `#/module/${m}/lesson/${other}`);
        const n = (await exInfo(page)).length; rec(n === 0, `${tag2}: persona-example count ${n}, expected 0`);
        await common(page, tag2, width);
      }
      await ctx.close();
    }
  }
  // Check 3 (chromium 1440 only)
  if (engine === 'chromium') {
    let pairs = 0, ok = 0;
    for (const lens of LENSES) {
      const { ctx, page } = await ctxFor(browser, 1440, 'light', lens);
      let first = true;
      for (const m of Object.keys(data[lens])) {
        const ex = data[lens][m]; pairs++;
        const route = `#/module/${m}/lesson/${ex.sectionId}`;
        if (first) { await open(page, route); first = false; } else await hash(page, route);
        const info = await exInfo(page);
        const good = info.length === 1 && info[0].title === ex.title && info[0].parts.length === 4 && info[0].parts.every((p) => p[1]);
        if (good) ok++; rec(good, `check3 ${lens} ${route}: ${JSON.stringify(info.map((i) => i.title))}`);
        checkErrs(page, `check3 ${lens} ${route}`);
      }
      await ctx.close();
    }
    results.notes.push(`check3 pairs=${pairs} passed=${ok}`);
  }
  // Check 4
  for (const lens of [null, 'accessible-mobile-learner']) {
    const { ctx, page } = await ctxFor(browser, 1440, 'light', lens);
    for (const [m, s] of [['lifecycle', 'primer'], ['serving', 'api'], ['hardware', 'resources']]) {
      const tag = `${engine} lens=${lens || 'none'} ${m}/${s}`;
      await open(page, `#/module/${m}/lesson/${s}`);
      const n = (await exInfo(page)).length; rec(n === 0, `${tag}: persona-example count ${n}, expected 0`);
      checkErrs(page, tag);
    }
    await ctx.close();
  }
  // Check 6
  for (const lens of ['product-manager', null]) {
    const { ctx, page } = await ctxFor(browser, 1440, 'light', lens);
    const tag = `${engine} search lens=${lens || 'none'}`;
    await open(page, '#/module/local-setup/lesson/primer');
    const mods = Object.keys(data['product-manager']); const m = mods[3]; const ex = data['product-manager'][m];
    const phrase = ex.title;
    await page.keyboard.press('Control+k'); await page.waitForTimeout(200);
    await page.keyboard.type(phrase); await page.waitForTimeout(600);
    const res = await page.evaluate(() => [...document.querySelectorAll('.palette-result')].map((a) => a.getAttribute('href')));
    const target = `#/module/${m}/lesson/${ex.sectionId}`;
    if (lens) rec(res.includes(target), `${tag}: query "${phrase}" -> ${res.length} results, anchored ${target} not among ${JSON.stringify(res.slice(0, 8))}`);
    else { results.notes.push(`${engine} search no lens: "${phrase}" -> ${res.length} results, anchored lesson present=${res.includes(target)}`); rec(true, ''); }
    checkErrs(page, tag);
    await ctx.close();
  }
  // Check 7
  for (const [lens, m, s, kind] of [['teenager', 'serving', 'api', 'both'], ['security-reviewer', Object.keys(data['security-reviewer'])[0], data['security-reviewer'][Object.keys(data['security-reviewer'])[0]].sectionId, 'ex']]) {
    for (const width of [320, 1440]) {
      const { ctx, page } = await ctxFor(browser, width, 'light', lens, 'reduce');
      const tag = `${engine} reduced-motion ${lens} ${m}/${s} ${width}`;
      await open(page, `#/module/${m}/lesson/${s}`);
      const r = await page.evaluate(() => ({ ex: document.querySelectorAll('section.persona-example').length, comp: !!document.querySelector('section.plain-companion.is-open'), rm: matchMedia('(prefers-reduced-motion: reduce)').matches }));
      rec(r.rm, `${tag}: reduced motion not active`);
      if (lens === 'teenager') rec(r.comp, `${tag}: companion missing`); else rec(r.ex === 1, `${tag}: example count ${r.ex}`);
      await common(page, tag, width); await ctx.close();
    }
  }
  await browser.close();
}
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  BASE = 'http://127.0.0.1:' + server.address().port + '/';
  console.log('serving ' + BASE);
  try {
    const b = await pw.chromium.launch(); const ctx = await b.newContext({ serviceWorkers: 'block' }); const page = await ctx.newPage();
    await page.goto(BASE); await page.waitForFunction(() => window.LOCAL_AI_COURSE && window.LOCAL_AI_COURSE.modules.length > 0);
    const d = await page.evaluate(() => { const c = window.LOCAL_AI_COURSE; const out = { __sections: {} }; c.modules.forEach((m) => { out.__sections[m.id] = (m.sections || []).map((s) => s.id); }); return { facts: c.modules.map((m) => ({ id: m.id, n: c.quizPresentedCount(m) })), le: c.lensExamples, sections: out.__sections }; });
    facts = d.facts; data = d.le; data.__sections = d.sections; await b.close();
    const missing = LENSES.filter((l) => !data[l]); if (missing.length) console.log('MISSING lensExamples for ' + missing);
    results.notes.push('total pairs across nine lenses: ' + LENSES.reduce((n, l) => n + Object.keys(data[l] || {}).length, 0));
    for (const e of ['chromium', 'firefox']) await run(e);
  } catch (e) { results.failures.push('HARNESS ERROR ' + e.stack); console.log(e); }
  server.close();
  fs.writeFileSync(path.join(__dirname, 'results.json'), JSON.stringify(results, null, 1));
  console.log(JSON.stringify({ views: results.views, pass: results.pass, fail: results.fail, notes: results.notes }));
})();
