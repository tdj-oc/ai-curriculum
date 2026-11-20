// Usage: LD_LIBRARY_PATH=... node keyboard.js
// Keyboard, focus, version-switch, "On this page", drawer, deep-link, search and reduced-motion checks
// for the option E shell. Serves the repo root on an ephemeral 127.0.0.1 port; Chromium and Firefox.
const pw = (() => { const fs = require('fs'), os = require('os'), p = require('path'); if (process.env.PW_MODULE) return require(process.env.PW_MODULE); const root = p.join(os.homedir(), '.npm', '_npx'); for (const d of fs.readdirSync(root)) { const m = p.join(root, d, 'node_modules', 'playwright'); if (!fs.existsSync(m)) continue; try { const c = require(m); if (fs.existsSync(c.chromium.executablePath()) && fs.existsSync(c.firefox.executablePath())) return c; } catch (e) {} } throw new Error('No Playwright with Chromium+Firefox under ~/.npm/_npx; set PW_MODULE'); })();
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.txt': 'text/plain' };
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end('nf'); }
  r.setHeader('Content-Type', MIME[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f));
});
function seed([facts, lens]) {
  try {
    const history = facts.map((m) => ({ moduleId: m.id, attempt: 1, answered: m.n, correct: m.n, total: m.n, updatedAt: '2026-11-10T10:00:00.000Z', levels: '' }));
    const done = {}; facts.slice(0, 12).forEach((m) => { done[m.id] = true; });
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('local-ai-course-progress-v2', JSON.stringify({ version: 2, done, answers: {}, results: {}, history, attempts: {}, position: { moduleId: 'local-setup', stepKey: 'lesson:port-check' }, structure: 1, inherited: facts.map((m) => m.id), salt: '0000000000000000' }));
      sessionStorage.setItem('seeded', '1');
    }
    localStorage.setItem('local-ai-course-theme-v1', 'light');
    if (lens) localStorage.setItem('ai-curriculum-learning-lens-v1', JSON.stringify({ personaId: lens, pathOnly: false, fullDetail: false }));
  } catch (e) {}
}
const R = { pass: 0, fail: 0, failures: [], notes: [] };
const rec = (ok, msg) => { if (ok) R.pass++; else { R.fail++; R.failures.push(msg); console.log('FAIL ' + msg); } };
const LESSON = '#/module/local-setup/lesson/reading-a-command';
const describe = () => { const e = document.activeElement; if (!e || e === document.body) return 'body'; const where = e.closest('.topbar') ? 'topbar' : e.closest('#sidebar') ? 'sidebar' : e.closest('#pageRail') ? 'rail' : e.closest('#mainContent') ? 'main' : e.closest('.site-footer') ? 'footer' : e.classList.contains('skip-link') ? 'skip' : 'other'; const cs = getComputedStyle(e); const ring = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 1; return { where, tag: e.tagName.toLowerCase(), text: (e.getAttribute('aria-label') || e.textContent || e.id || '').trim().slice(0, 40), ring }; };
async function run(engine, facts, BASE) {
  const browser = await pw[engine].launch();
  R.notes.push(engine + ' ' + browser.version());
  const ctxFor = async (width, lens, motion) => {
    const ctx = await browser.newContext({ viewport: { width, height: width < 500 ? 640 : 900 }, serviceWorkers: 'block', reducedMotion: motion || 'no-preference' });
    await ctx.addInitScript(seed, [facts, lens]);
    const page = await ctx.newPage(); page.__errs = [];
    page.on('console', (m) => { if (m.type() === 'error') page.__errs.push(m.text()); });
    page.on('pageerror', (e) => page.__errs.push('pageerror ' + e.message));
    await page.goto(BASE + LESSON); await page.waitForSelector('#lessonTitle'); await page.waitForTimeout(200);
    return { ctx, page };
  };
  const errs = (page, tag) => { rec(page.__errs.length === 0, `${engine} ${tag}: console errors ${JSON.stringify(page.__errs)}`); page.__errs = []; };

  // 1. Tab order from the top of a lesson, visible focus ring on every stop.
  {
    const { ctx, page } = await ctxFor(1440, 'teenager');
    // Start from the skip link (the first focusable element) and confirm nothing precedes it.
    await page.evaluate(() => { window.scrollTo(0, 0); document.querySelector('.skip-link').focus(); });
    const stops = [await page.evaluate(describe)];
    await page.keyboard.press('Shift+Tab');
    rec(await page.evaluate(() => !document.activeElement || document.activeElement === document.body || !document.getElementById('app').contains(document.activeElement)), `${engine} nothing in the page precedes the skip link`);
    await page.evaluate(() => document.querySelector('.skip-link').focus());
    for (let i = 0; i < 60; i++) { await page.keyboard.press('Tab'); stops.push(await page.evaluate(describe)); }
    const regions = stops.map((s) => s.where);
    const firstIndex = (name) => regions.indexOf(name);
    rec(regions[0] === 'skip', `${engine} tab 1 is the skip link (${JSON.stringify(stops[0])})`);
    rec(firstIndex('topbar') > 0 && firstIndex('topbar') < firstIndex('sidebar') && firstIndex('sidebar') < firstIndex('main'), `${engine} tab order skip > topbar > sidebar > main: ${regions.slice(0, 40).join(',')}`);
    const noRing = stops.filter((s) => s !== 'body' && !s.ring);
    rec(noRing.length === 0, `${engine} every tab stop shows a focus ring; missing: ${JSON.stringify(noRing.slice(0, 5))}`);
    R.notes.push(`${engine} first 30 tab stops: ` + stops.slice(0, 30).map((s) => s.where + ':' + s.tag + ':' + s.text.replace(/\s+/g, ' ').slice(0, 24)).join(' | '));
    // Skip link moves focus to main.
    await page.evaluate(() => document.querySelector('.skip-link').focus()); await page.keyboard.press('Enter'); await page.waitForTimeout(100);
    rec(await page.evaluate(() => document.activeElement && document.activeElement.id === 'mainContent'), `${engine} skip link moves focus to the main content`);
    errs(page, 'tab order'); await ctx.close();
  }

  // 2. Version switch and "On this page" by keyboard (1440, rail).
  {
    const { ctx, page } = await ctxFor(1440, 'teenager');
    const vis = () => page.evaluate(() => ({ plain: !document.getElementById('lessonVersionPlain').hidden, full: !document.getElementById('lessonVersionFull').hidden, sw: !document.querySelector('.version-switch').hidden }));
    rec(JSON.stringify(await vis()) === JSON.stringify({ plain: true, full: false, sw: true }), `${engine} default shows the plain version with the switch: ${JSON.stringify(await vis())}`);
    await page.focus('[data-lesson-version="full"]'); await page.keyboard.press('Enter'); await page.waitForTimeout(100);
    let v = await vis(); rec(v.full && !v.plain, `${engine} Enter on "Full lesson" shows the full lesson ${JSON.stringify(v)}`);
    rec(await page.evaluate(() => document.querySelector('[data-lesson-version="full"]').getAttribute('aria-pressed') === 'true' && document.activeElement.dataset.lessonVersion === 'full'), `${engine} aria-pressed follows and focus stays on the button`);
    await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Space'); await page.waitForTimeout(100);
    v = await vis(); rec(v.plain && !v.full, `${engine} Space on "Plain version" switches back ${JSON.stringify(v)}`);
    // Rail "On this page": a link into the hidden full lesson switches to it and focuses the heading.
    const link = await page.$('#pageTocList a[data-version="full"]');
    rec(Boolean(link), `${engine} the rail list includes headings of the hidden full lesson`);
    if (link) {
      const id = await link.getAttribute('data-toc-target');
      await link.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
      v = await vis();
      const st = await page.evaluate((target) => ({ focus: document.activeElement && document.activeElement.id, hash: location.hash }), id);
      rec(v.full && st.focus === id && st.hash === '#/module/local-setup/lesson/reading-a-command', `${engine} rail link opens the full lesson, focuses #${id}, keeps the route: ${JSON.stringify(st)} ${JSON.stringify(v)}`);
    }
    errs(page, 'version switch'); await ctx.close();
  }

  // 3. Deep link, search hit, part link, contents group.
  {
    const { ctx, page } = await ctxFor(1440, 'teenager');
    await page.evaluate(() => { location.hash = '#section-reading-a-command'; }); await page.waitForTimeout(250);
    const st = await page.evaluate(() => ({ full: !document.getElementById('lessonVersionFull').hidden, hash: location.hash, title: document.getElementById('lessonTitle') && document.getElementById('lessonTitle').textContent }));
    rec(st.full && st.hash === '#/module/local-setup/lesson/reading-a-command', `${engine} an anchor into the full lesson reveals it and restores the route: ${JSON.stringify(st)}`);
    await page.click('[data-lesson-version="plain"]');
    await page.fill('#searchInput', 'Out-Null'); await page.waitForTimeout(400);
    const hit = await page.$('.search-result[href="#/module/local-setup/lesson/reading-a-command"]');
    rec(Boolean(hit), `${engine} search finds the lesson body text`);
    if (hit) { rec((await hit.getAttribute('data-open-version')) === 'full', `${engine} a body hit is marked to open the full lesson`); await hit.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(250); rec(await page.evaluate(() => !document.getElementById('lessonVersionFull').hidden), `${engine} following the hit shows the full lesson`); }
    const parts = await page.$$eval('#partLinks a', (as) => as.map((a) => ({ href: a.getAttribute('href'), current: a.getAttribute('aria-current'), text: a.textContent })));
    rec(parts.length === 7 && parts.filter((p) => p.current === 'true').length === 1, `${engine} seven part links, one current: ${JSON.stringify(parts)}`);
    const locked = parts.find((p) => /^#toc-part-/.test(p.href));
    if (locked) {
      await page.click(`#partLinks a[href="${locked.href}"]`); await page.waitForTimeout(300);
      const g = await page.evaluate((id) => ({ overview: !document.getElementById('courseOverview').hidden, focus: document.activeElement && document.activeElement.id, top: Math.round(document.getElementById(id).getBoundingClientRect().top) }), locked.href.slice(1));
      rec(g.overview && g.focus === locked.href.slice(1) && Math.abs(g.top) < 40, `${engine} a part with no open module opens its contents group: ${JSON.stringify(g)}`);
    } else R.notes.push(`${engine} no locked part to test with this seed`);
    errs(page, 'deep link / search / parts'); await ctx.close();
  }
  // 3b. A new learner (nothing passed): later parts are locked, so their links open the contents group.
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
    const page = await ctx.newPage(); page.__errs = [];
    page.on('console', (m) => { if (m.type() === 'error') page.__errs.push(m.text()); });
    page.on('pageerror', (e) => page.__errs.push('pageerror ' + e.message));
    await page.goto(BASE + '#/module/mental-model/lesson/primer'); await page.waitForSelector('#lessonTitle'); await page.waitForTimeout(200);
    const parts = await page.$$eval('#partLinks a', (as) => as.map((a) => ({ href: a.getAttribute('href'), current: a.getAttribute('aria-current') })));
    rec(parts.length === 7 && parts[0].href === '#/module/mental-model/lesson/primer' && parts[0].current === 'true' && parts.slice(1).every((p) => /^#toc-part-\d+$/.test(p.href)), `${engine} new learner: part 1 opens its first module, locked parts link to their contents group: ${JSON.stringify(parts)}`);
    const neighbour = await page.evaluate(() => { const n = document.querySelector('.module-neighbour.is-locked'); return n ? n.tagName : ''; });
    rec(neighbour === 'P', `${engine} the locked next module in the sidebar is not a link (${neighbour})`);
    await page.click('#partLinks a[href="#toc-part-3"]'); await page.waitForTimeout(300);
    const g = await page.evaluate(() => ({ overview: !document.getElementById('courseOverview').hidden, focus: document.activeElement && document.activeElement.id, top: Math.round(document.getElementById('toc-part-3').getBoundingClientRect().top) }));
    rec(g.overview && g.focus === 'toc-part-3' && Math.abs(g.top) < 40, `${engine} a locked part opens its contents group: ${JSON.stringify(g)}`);
    errs(page, 'new learner parts'); await ctx.close();
  }

  // 3c. The analogy panel toggles from a click on its heading text and from the keyboard; the next lesson
  // opens on the plain version again; a search hit found in the plain text keeps the plain version.
  {
    const { ctx, page } = await ctxFor(1440, 'teenager');
    const isOpen = () => page.evaluate(() => document.querySelector('.plain-companion-analogy').open);
    await page.click('.plain-companion-analogy > summary h3'); await page.waitForTimeout(100);
    const afterClick = await isOpen();
    await page.click('.plain-companion-analogy > summary h3'); await page.waitForTimeout(100);
    const afterSecond = await isOpen();
    rec(afterClick === false && afterSecond === true, `${engine} clicking the analogy heading closes and reopens the panel (${afterClick}, ${afterSecond})`);
    await page.focus('.plain-companion-analogy > summary'); await page.keyboard.press('Enter'); await page.waitForTimeout(100);
    rec((await isOpen()) === false, `${engine} Enter on the analogy summary toggles it`);
    await page.click('[data-lesson-version="full"]');
    await page.evaluate(() => { location.hash = '#/module/local-setup/lesson/prerequisites'; }); await page.waitForTimeout(300);
    rec(await page.evaluate(() => !document.getElementById('lessonVersionPlain').hidden && document.getElementById('lessonVersionFull').hidden), `${engine} the next lesson opens on the plain version`);
    await page.fill('#searchInput', 'Select-String'); await page.waitForTimeout(400);
    const hit = await page.$('.search-result[href="#/module/local-setup/lesson/reading-a-command"]');
    if (hit) { rec((await hit.getAttribute('data-open-version')) === null, `${engine} a hit also in the plain text keeps the plain version`); await hit.click(); await page.waitForTimeout(300); rec(await page.evaluate(() => !document.getElementById('lessonVersionPlain').hidden), `${engine} following it shows the plain version`); }
    else rec(false, `${engine} search for Select-String found the lesson`);
    errs(page, 'analogy and version reset'); await ctx.close();
  }

  // 4. Drawer at 320: opens, keeps focus inside, Escape closes and returns focus; compact "On this page".
  {
    const { ctx, page } = await ctxFor(320, 'teenager');
    await page.focus('#menuToggle'); await page.keyboard.press('Enter'); await page.waitForTimeout(350);
    let st = await page.evaluate(() => ({ open: document.getElementById('sidebar').classList.contains('is-open'), role: document.getElementById('sidebar').getAttribute('role'), focus: document.activeElement && document.activeElement.id, expanded: document.getElementById('menuToggle').getAttribute('aria-expanded') }));
    rec(st.open && st.role === 'dialog' && st.focus === 'menuClose' && st.expanded === 'true', `${engine} drawer opens with focus on Close: ${JSON.stringify(st)}`);
    let escaped = false;
    for (let i = 0; i < 80; i++) { await page.keyboard.press('Tab'); if (!(await page.evaluate(() => document.getElementById('sidebar').contains(document.activeElement)))) { escaped = true; break; } }
    rec(!escaped, `${engine} Tab stays inside the open drawer`);
    for (let i = 0; i < 5; i++) await page.keyboard.press('Shift+Tab');
    rec(await page.evaluate(() => document.getElementById('sidebar').contains(document.activeElement)), `${engine} Shift+Tab stays inside the open drawer`);
    const allModules = await page.evaluate(() => { const d = document.getElementById('allModules'); return { open: d.open, parts: d.querySelectorAll('.nav-part').length }; });
    rec(allModules.parts === 7, `${engine} the drawer holds every part under "All modules" (${JSON.stringify(allModules)})`);
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    st = await page.evaluate(() => ({ open: document.getElementById('sidebar').classList.contains('is-open'), focus: document.activeElement && document.activeElement.id, vis: getComputedStyle(document.getElementById('sidebar')).visibility }));
    rec(!st.open && st.focus === 'menuToggle' && st.vis === 'hidden', `${engine} Escape closes the drawer and returns focus: ${JSON.stringify(st)}`);
    await page.focus('#pageTocCompact > summary'); await page.keyboard.press('Enter'); await page.waitForTimeout(100);
    rec(await page.evaluate(() => document.getElementById('pageTocCompact').open), `${engine} compact "On this page" opens from the keyboard`);
    await page.keyboard.press('Tab'); const target = await page.evaluate(() => document.activeElement.dataset.tocTarget);
    await page.keyboard.press('Enter'); await page.waitForTimeout(150);
    st = await page.evaluate(() => ({ focus: document.activeElement && document.activeElement.id, open: document.getElementById('pageTocCompact').open, sw: document.documentElement.scrollWidth, iw: innerWidth }));
    rec(st.focus === target && !st.open, `${engine} a compact list link focuses #${target} and closes the list: ${JSON.stringify(st)}`);
    rec(st.sw <= st.iw, `${engine} no horizontal scroll at 320 (${st.sw})`);
    errs(page, 'drawer 320'); await ctx.close();
  }

  // 5. Reduced motion: nothing animates or transitions on a diagram lesson and while opening the drawer.
  {
    const { ctx, page } = await ctxFor(320, null, 'reduce');
    await page.evaluate(() => { location.hash = '#/module/lifecycle/lesson/phases'; }); await page.waitForSelector('.diagram-card'); await page.waitForTimeout(300);
    const play = await page.$('.diagram-play'); if (play) { await play.click(); await page.waitForTimeout(300); }
    await page.click('#menuToggle'); await page.waitForTimeout(50);
    const motion = await page.evaluate(() => {
      const running = document.getAnimations().filter((a) => a.playState === 'running' && (a.effect && a.effect.getComputedTiming().duration > 1));
      const sidebar = getComputedStyle(document.getElementById('sidebar'));
      return { running: running.length, transition: sidebar.transitionDuration, smooth: getComputedStyle(document.documentElement).scrollBehavior };
    });
    rec(motion.running === 0 && /^(0s|1e-05s|0\.00001s)(, (0s|1e-05s|0\.00001s))*$/.test(motion.transition) && motion.smooth === 'auto', `${engine} reduced motion: ${JSON.stringify(motion)}`);
    errs(page, 'reduced motion'); await ctx.close();
  }
  await browser.close();
}
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port + '/';
  try {
    const b = await pw.chromium.launch(); const c = await b.newContext({ serviceWorkers: 'block' }); const p = await c.newPage();
    await p.goto(BASE); await p.waitForFunction(() => window.LOCAL_AI_COURSE && window.LOCAL_AI_COURSE.modules.length > 0);
    const facts = await p.evaluate(() => window.LOCAL_AI_COURSE.modules.map((m) => ({ id: m.id, n: window.LOCAL_AI_COURSE.quizPresentedCount(m) }))); await b.close();
    for (const engine of ['chromium', 'firefox']) await run(engine, facts, BASE);
  } catch (e) { R.fail++; R.failures.push('HARNESS ERROR ' + e.stack); console.log(e); }
  server.close();
  fs.writeFileSync(path.join(__dirname, 'results-keyboard.json'), JSON.stringify(R, null, 1));
  console.log(JSON.stringify({ pass: R.pass, fail: R.fail, notes: R.notes }, null, 1));
})();
