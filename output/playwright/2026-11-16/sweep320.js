// Usage: LD_LIBRARY_PATH=<dir with extracted system libs> node sweep320.js
// Serves repo root on an ephemeral 127.0.0.1 port. 320x640 light sweeps; see README "320 px sweep".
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
const R = { counts: {}, failures: [], notes: [], longest: {} };
const fail = (check, msg) => { R.failures.push({ check, msg }); console.log('FAIL [' + check + '] ' + msg); };
const LENSES = ['first-time-learner', 'university-student', 'software-engineer', 'agent-builder', 'local-ai-operator', 'systems-learner', 'product-manager', 'security-reviewer', 'instructor-editor'];
let BASE, facts, data, allSections;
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
async function newPage(browser, lens) {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.addInitScript(seed, [facts, 'light', lens]);
  const page = await ctx.newPage(); page.__errs = [];
  page.on('console', (m) => { if (m.type() === 'error') page.__errs.push(m.text()); });
  page.on('pageerror', (e) => page.__errs.push('pageerror ' + e.message));
  page.__first = true;
  return { ctx, page };
}
async function go(page, route) {
  if (page.__first) { await page.goto(BASE + route); page.__first = false; }
  else await page.evaluate((r) => { location.hash = r.replace(/^.*#/, ''); }, route);
  await page.waitForSelector('#lessonTitle'); await page.waitForTimeout(80);
}
// Overflow probes run in page. sel = block selector.
const probe = (sel) => page_probe(sel);
function page_probe(sel) {
  return (sel) => {
    const out = { sw: document.documentElement.scrollWidth, iw: window.innerWidth, blocks: 0, bad: [], title: '', maxTok: '' };
    const els = [...document.querySelectorAll(sel)]; out.blocks = els.length;
    els.forEach((b) => {
      const kids = [b, ...b.querySelectorAll('*')];
      kids.forEach((k) => { if (k.scrollWidth > k.clientWidth + 1 && k.clientWidth > 0) out.bad.push({ el: k.tagName.toLowerCase() + (k.className ? '.' + String(k.className).split(' ')[0] : ''), sw: k.scrollWidth, cw: k.clientWidth, text: k.textContent.trim().slice(0, 140) }); });
      const r = b.getBoundingClientRect(); if (r.right > window.innerWidth + 1 || r.left < -1) out.bad.push({ el: 'block-rect', sw: Math.round(r.right), cw: window.innerWidth, text: 'left=' + r.left + ' right=' + r.right });
      const h = b.querySelector('h2'); if (h) out.title = h.textContent;
      const t = b.textContent.split(/\s+/).sort((a, c) => c.length - a.length)[0] || ''; out.maxTok = t;
    });
    return out;
  };
}
async function lensSweep(browser, engine, lenses, shotsForLongest) {
  let pairs = 0, ok = 0;
  for (const lens of lenses) {
    const { ctx, page } = await newPage(browser, lens);
    let longest = { len: 0 };
    for (const m of Object.keys(data[lens])) {
      const ex = data[lens][m]; pairs++;
      const tag = `${engine} ${lens} ${m}/${ex.sectionId}`; let bad = false;
      await go(page, `#/module/${m}/lesson/${ex.sectionId}`);
      const r = await page.evaluate(page_probe(), 'section.persona-example');
      if (r.blocks !== 1) { fail('1', `${tag}: persona-example count ${r.blocks}`); bad = true; }
      else if (r.title !== ex.title) { fail('1', `${tag}: title "${r.title}" != "${ex.title}"`); bad = true; }
      if (r.sw > r.iw) { fail('1', `${tag}: page overflow scrollWidth=${r.sw} innerWidth=${r.iw}`); bad = true; }
      for (const b of r.bad) { fail('1', `${tag}: block overflow <${b.el}> scrollWidth=${b.sw} clientWidth=${b.cw} text="${b.text}"`); bad = true; }
      if (page.__errs.length) { fail('5', `${tag}: errors ${JSON.stringify(page.__errs)}`); page.__errs = []; }
      if (!bad) ok++;
      if (r.maxTok.length > longest.len) longest = { len: r.maxTok.length, m, s: ex.sectionId, tok: r.maxTok };
    }
    R.longest[engine + ':' + lens] = longest;
    await ctx.close();
  }
  R.counts[`check${engine === 'chromium' ? 1 : 3} ${engine} pairs`] = `${ok}/${pairs} clean`;
}
async function teenSweep(browser) {
  const { ctx, page } = await newPage(browser, 'teenager'); let n = 0, ok = 0;
  for (const m of Object.keys(allSections)) for (const s of allSections[m]) {
    n++; const tag = `chromium teen ${m}/${s}`; let bad = false;
    await go(page, `#/module/${m}/lesson/${s}`);
    const c = await page.evaluate(() => {
      const sec = document.querySelector('section.plain-companion.is-open');
      const out = { present: !!sec, open: false, tryIt: '', sw: document.documentElement.scrollWidth, iw: window.innerWidth, bad: [] };
      if (sec) {
        out.open = sec.getBoundingClientRect().height > 0;
        const h = [...sec.querySelectorAll('h3')].find((x) => x.textContent.trim() === 'Try it'); out.tryIt = h && h.nextElementSibling ? h.nextElementSibling.textContent.trim() : '';
        [sec, ...sec.querySelectorAll('*')].forEach((k) => { if (k.scrollWidth > k.clientWidth + 1 && k.clientWidth > 0) out.bad.push({ el: k.tagName.toLowerCase() + (k.className ? '.' + String(k.className).split(' ')[0] : ''), sw: k.scrollWidth, cw: k.clientWidth, text: k.textContent.trim().slice(0, 140) }); });
      }
      return out;
    });
    if (!c.present || !c.open) { fail('2', `${tag}: companion present=${c.present} open=${c.open}`); bad = true; }
    if (!c.tryIt) { fail('2', `${tag}: try-it empty`); bad = true; }
    if (c.sw > c.iw) { fail('2', `${tag}: page overflow scrollWidth=${c.sw} innerWidth=${c.iw}`); bad = true; }
    for (const b of c.bad) { fail('2', `${tag}: companion overflow <${b.el}> scrollWidth=${b.sw} clientWidth=${b.cw} text="${b.text}"`); bad = true; }
    if (page.__errs.length) { fail('5', `${tag}: errors ${JSON.stringify(page.__errs)}`); page.__errs = []; }
    if (!bad) ok++;
  }
  R.counts['check2 teen lessons'] = `${ok}/${n} clean`;
  await ctx.close();
}
async function shots(browser) {
  const dir = path.join(__dirname, 'screens', 'blocks'); fs.mkdirSync(dir, { recursive: true });
  let { ctx, page } = await newPage(browser, null); await ctx.close();
  for (const lens of LENSES) {
    ({ ctx, page } = await newPage(browser, lens));
    let m, s;
    if (R.longest['chromium:' + lens] && (lens === 'local-ai-operator' || lens === 'software-engineer')) ({ m, s } = R.longest['chromium:' + lens]);
    else { m = Object.keys(data[lens])[0]; s = data[lens][m].sectionId; }
    await go(page, `#/module/${m}/lesson/${s}`);
    const f = `persona-${lens}-${m}-${s}.png`;
    await page.locator('section.persona-example').screenshot({ path: path.join(dir, f) }); R.notes.push('shot ' + f); await ctx.close();
  }
  for (const f of R.failures.filter((x) => x.check === '1' && /^chromium /.test(x.msg) && /block overflow <section/.test(x.msg))) {
    const mm = f.msg.match(/^chromium (\S+) (\S+)\/(\S+):/); if (!mm) continue;
    ({ ctx, page } = await newPage(browser, mm[1])); await go(page, `#/module/${mm[2]}/lesson/${mm[3]}`);
    const fn = `FAILING-persona-${mm[1]}-${mm[2]}-${mm[3]}.png`; await page.locator('section.persona-example').screenshot({ path: path.join(dir, fn) }); R.notes.push('shot ' + fn); await ctx.close();
  }
  ({ ctx, page } = await newPage(browser, 'teenager'));
  for (const [m, s] of [['hardware', 'resources'], ['lifecycle', 'primer'], ['operations', 'observe'], ['serving', 'primer']]) {
    await go(page, `#/module/${m}/lesson/${s}`);
    const f = `companion-${m}-${s}.png`;
    await page.locator('section.plain-companion.is-open').screenshot({ path: path.join(dir, f) }); R.notes.push('shot ' + f);
  }
  await ctx.close();
}
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  BASE = 'http://127.0.0.1:' + server.address().port + '/';
  console.log('serving ' + BASE);
  try {
    const b = await pw.chromium.launch(); const ctx = await b.newContext({ serviceWorkers: 'block' }); const page = await ctx.newPage();
    await page.goto(BASE); await page.waitForFunction(() => window.LOCAL_AI_COURSE && window.LOCAL_AI_COURSE.modules.length > 0);
    const d = await page.evaluate(() => { const c = window.LOCAL_AI_COURSE; const sec = {}; c.modules.forEach((m) => { sec[m.id] = (m.sections || []).map((s) => s.id); }); return { facts: c.modules.map((m) => ({ id: m.id, n: c.quizPresentedCount(m) })), le: c.lensExamples, sec }; });
    facts = d.facts; data = d.le; allSections = d.sec; await b.close();
    R.counts.pairs = LENSES.reduce((n, l) => n + Object.keys(data[l] || {}).length, 0);
    R.counts.lessons = Object.values(allSections).reduce((n, a) => n + a.length, 0);
    const ch = await pw.chromium.launch(); R.notes.push('chromium ' + ch.version());
    await lensSweep(ch, 'chromium', LENSES);
    await teenSweep(ch);
    await shots(ch);
    await ch.close();
    const ff = await pw.firefox.launch(); R.notes.push('firefox ' + ff.version());
    await lensSweep(ff, 'firefox', ['local-ai-operator', 'software-engineer']);
    await ff.close();
  } catch (e) { fail('harness', e.stack); }
  server.close();
  R.counts.failures = R.failures.length;
  fs.writeFileSync(path.join(__dirname, 'results-sweep320.json'), JSON.stringify(R, null, 1));
  console.log(JSON.stringify({ counts: R.counts, notes: R.notes }));
})();
