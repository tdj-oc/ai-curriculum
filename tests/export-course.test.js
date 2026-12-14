const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');

const root = path.resolve(__dirname, '..');
// SHA-256 of the official plain-text legal code, fetched 2026-12-14 from https://creativecommons.org/licenses/by-sa/4.0/legalcode.txt
const CC_BY_SA_SHA256 = '28a9529c7d0bb4dc51f4bf5c116a3d16ef247a052f7591466768ddf563fd1cf5';
const BASE = 'https://example.test/course/';
const FORBIDDEN_KEYS = ['answer', 'explanation', 'hint', 'misconception', 'optionNotes', 'reasonAnswer', 'reasonNotes'];

// The course data only (no app.js), loaded in the browser's order, to compute expectations independently of the exporter.
function loadData() {
  const sandbox = { window: {} };
  for (const filename of [
    'data/persona-data.js', 'data/course-data.js', 'data/course-data-practical.js', 'data/course-data-advanced.js', 'data/course-data-hosting-labs.js',
    'data/course-data-hardware-practicals.js', 'data/course-data-primers.js', 'data/course-data-math-notes.js', 'data/course-data-flow-examples.js', 'data/course-data-figures.js',
    'data/course-data-resources.js', 'data/course-data-quiz-bank.js', 'data/course-data-plain-companion.js', 'data/course-data-lens-examples.js'
  ]) vm.runInNewContext(fs.readFileSync(path.join(root, filename), 'utf8'), sandbox, { filename });
  return sandbox.window.LOCAL_AI_COURSE;
}
function walk(dir, base = dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, base));
    else out.push(path.relative(base, full).split(path.sep).join('/'));
  }
  return out;
}
const read = (dir, p) => fs.readFileSync(path.join(dir, p), 'utf8');
const ws = (s) => s.replace(/\s+/g, ' ').trim();
const mdPlain = (s) => ws(s.replace(/\\([\\`*_{}\[\]()#+\-.!|<>&])/g, '$1'));
const htmlPlain = (s) => ws(s.replace(/<[^>]*>/g, '').replace(/&(lt|gt|quot|amp);/g, (m, e) => ({ lt: '<', gt: '>', quot: '"', amp: '&' }[e])));
// Fence-aware split of Markdown into prose lines and fenced lines.
function splitMd(text) {
  const prose = [], fenced = [], opens = [];
  let fence = null;
  for (const line of text.split('\n')) {
    const m = line.match(/^(`{3,})/);
    if (fence) { if (m && m[1].length >= fence && line.trim() === m[1]) fence = null; else fenced.push(line); continue; }
    if (m) { fence = m[1].length; opens.push(line); continue; }
    prose.push(line);
  }
  return { prose, fenced, opens };
}
const count = (text, re) => (text.match(re) || []).length;

const data = loadData();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'course-export-'));
const out = path.join(tmp, 'site');
const out2 = path.join(tmp, 'site2');
let api;
let files;
test.before(async () => {
  api = await import(pathToFileURL(path.join(root, 'scripts', 'export-course.mjs')).href);
  const sink = { write() {} };
  assert.equal(api.runCli(['--site', '--out', out, '--base-url', BASE], { root, stdout: sink }), 0);
  assert.equal(api.runCli(['--site', '--out', out2, '--base-url', BASE], { root, stdout: sink }), 0);
  files = walk(out);
});
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const lessons = () => data.modules.flatMap((m) => m.sections.map((s, i) => ({ m, s, i })));

test('every lesson has a Markdown and an HTML rendition, every module an index and a quiz page', () => {
  const set = new Set(files);
  let n = 0;
  for (const { m, s } of lessons()) {
    n++;
    assert.ok(set.has(`md/${m.id}/${s.id}.md`), `missing md for ${m.id}/${s.id}`);
    assert.ok(set.has(`html/${m.id}/${s.id}.html`), `missing html for ${m.id}/${s.id}`);
    assert.ok(set.has(`companion/${m.id}/${s.id}.md`), `missing companion for ${m.id}/${s.id}`);
  }
  assert.ok(n > 0);
  for (const m of data.modules) for (const k of ['index', 'quiz']) {
    assert.ok(set.has(`md/${m.id}/${k}.md`) && set.has(`html/${m.id}/${k}.html`), `missing ${k} for ${m.id}`);
  }
  for (const f of ['llms.txt', 'llms-full.txt', 'course.json', 'sitemap.xml', 'robots.txt']) assert.ok(set.has(f), f);
  const lensCount = Object.values(data.lensExamples).reduce((a, l) => a + Object.keys(l).length, 0);
  assert.equal(files.filter((f) => f.startsWith('lens-examples/')).length, lensCount);
});

test('front matter carries the stable ids, route, position and review date; the primer is "Terms", later lessons number 1..m-1', () => {
  for (const m of data.modules) {
    const index = read(out, `md/${m.id}/index.md`);
    m.sections.forEach((s, i) => {
      const md = read(out, `md/${m.id}/${s.id}.md`);
      const fm = md.split('\n---\n')[0];
      assert.match(fm, new RegExp(`^moduleId: ${JSON.stringify(m.id).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'm'));
      assert.ok(fm.includes(`sectionId: "${s.id}"`));
      assert.ok(fm.includes(`route: "#/module/${m.id}/lesson/${s.id}"`));
      assert.ok(fm.includes(i === 0 ? 'position: "Terms"' : `position: "Lesson ${i} of ${m.sections.length - 1}"`), `${m.id}/${s.id}`);
      if (s.reviewedAt) assert.ok(fm.includes(`reviewedAt: "${s.reviewedAt}"`));
      assert.ok(index.includes(i === 0 ? 'Terms: [' : `Lesson ${i}: [`));
    });
  }
});

test('block counts in equal block counts out (Markdown and HTML), computed from the data', () => {
  const want = { callouts: 0, tables: 0, equations: 0, diagrams: 0, trace: 0, labs: 0, pre: 0, inlineTables: 0, lessonFigures: 0, gridFigures: 0 };
  const md = { callouts: 0, tables: 0, equations: 0, diagrams: 0, trace: 0, labs: 0, pre: 0, tableRows: 0, lessonFigures: 0 };
  const html = { callouts: 0, tables: 0, equations: 0, diagrams: 0, trace: 0, labs: 0, pre: 0, tableTags: 0, lessonFigures: 0 };
  for (const { m, s } of lessons()) {
    if (s.callout) want.callouts++;
    if (s.table) want.tables++;
    want.equations += (s.equations || []).length;
    if (s.diagram) { want.diagrams++; want.trace += s.diagram.example ? s.diagram.example.steps.length : 0; }
    if (s.lab) want.labs++;
    if (s.figure) { want.lessonFigures++; if (s.figure.form === 'grid') want.gridFigures++; }
    want.pre += count(s.body, /<pre[ >]/g) + (s.equations || []).length;
    want.inlineTables += count(s.body, /<table[ >]/g);
    const text = read(out, `md/${m.id}/${s.id}.md`);
    const { prose, opens } = splitMd(text);
    const p = prose.join('\n');
    md.callouts += count(p, /^> \*\*Callout \(/gm);
    md.tables += count(p, /^## Table: /gm);
    md.equations += count(p, /^## Equation: /gm);
    md.diagrams += count(p, /^## Diagram: /gm);
    md.trace += count(p, /^#### Trace step /gm);
    md.labs += count(p, /^## Lab: /gm);
    md.lessonFigures += count(p, /^## Figure: /gm);
    md.tableRows += count(p, /^\| (---|:?-+:?) \|/gm);
    md.pre += opens.length;
    const page = read(out, `html/${m.id}/${s.id}.html`);
    html.callouts += count(page, /<aside class="callout /g);
    html.tables += count(page, /<section class="export-table"/g);
    html.equations += count(page, /<section class="export-equation"/g);
    html.diagrams += count(page, /<section class="export-diagram"/g);
    html.trace += count(page, /<section class="trace-step"/g);
    html.labs += count(page, /<section class="export-lab"/g);
    html.lessonFigures += count(page, /<section class="export-figure"/g);
    html.pre += count(page, /<pre[ >]/g);
    html.tableTags += count(page, /<table[ >]/g);
  }
  assert.ok(want.callouts > 0 && want.trace > 0 && want.labs > 0 && want.equations > 0);
  // Each lab lists its controls in a table, and a grid figure is written out as one.
  const tablesTotal = want.tables + want.inlineTables + want.labs + want.gridFigures;
  assert.ok(want.lessonFigures > 0, 'the course has lesson figures to export');
  for (const side of [md, html]) for (const k of ['callouts', 'tables', 'equations', 'diagrams', 'trace', 'labs', 'pre', 'lessonFigures']) assert.equal(side[k], want[k], k);
  assert.equal(md.tableRows, tablesTotal);
  assert.equal(html.tableTags, tablesTotal);
});

test('every lesson figure is written out as text: title and form, every label, value and note, the caption, and JSON data', () => {
  const model = api.buildModel(root, null);
  assert.equal(model.counts.lessonFigures, lessons().filter(({ s }) => s.figure).length, 'lessonFigures counts the static pictures');
  assert.ok(model.counts.lessonFigures > 0);
  const json = JSON.parse(read(out, 'course.json'));
  for (const { m, s } of lessons()) {
    if (!s.figure) continue;
    const f = s.figure;
    const md = mdPlain(read(out, `md/${m.id}/${s.id}.md`));
    const html = htmlPlain(read(out, `html/${m.id}/${s.id}.html`));
    const needles = [`Figure: ${f.title} (${f.form})`, f.caption, ...(f.items || []).flatMap((item) => [item.label, item.display, item.note]).filter(Boolean), ...(f.ends || []), ...(f.columns || []).filter(Boolean), ...(f.rows || []).flat()];
    if (f.form === 'cycle') needles.push(f.loop || 'Repeat');
    if ((f.items || []).some((item) => item.mark) || (f.marks || []).length) needles.push('(highlighted)');
    for (const needle of needles) {
      assert.ok(md.includes(ws(needle)), `md ${m.id}/${s.id}: ${needle}`);
      assert.ok(html.includes(ws(needle)), `html ${m.id}/${s.id}: ${needle}`);
    }
    const section = json.modules.find((mod) => mod.moduleId === m.id).sections.find((x) => x.sectionId === s.id);
    assert.deepEqual(section.blocks.figure, JSON.parse(JSON.stringify(f)), `course.json carries the figure of ${m.id}/${s.id} as data`);
  }
});

test('every diagram trace step (input, action, output, note) appears in both the Markdown and the HTML', () => {
  let steps = 0;
  for (const { m, s } of lessons()) {
    if (!s.diagram || !s.diagram.example) continue;
    const md = mdPlain(read(out, `md/${m.id}/${s.id}.md`));
    const html = htmlPlain(read(out, `html/${m.id}/${s.id}.html`));
    for (const st of s.diagram.example.steps) {
      steps++;
      for (const f of ['input', 'action', 'output', 'note']) {
        const needle = ws(String(st[f]));
        assert.ok(md.includes(needle), `md ${m.id}/${s.id} ${f}: ${needle.slice(0, 50)}`);
        assert.ok(html.includes(needle), `html ${m.id}/${s.id} ${f}: ${needle.slice(0, 50)}`);
      }
    }
  }
  assert.ok(steps > 0);
});

test('every equation has its read-aloud form and every lab its computed default result', () => {
  for (const { m, s } of lessons()) {
    const md = mdPlain(read(out, `md/${m.id}/${s.id}.md`));
    for (const e of s.equations || []) if (e.read) assert.ok(md.includes(ws(e.read)), `${m.id}/${s.id} read-aloud`);
    if (s.lab) assert.match(md, /Result at the default settings/);
  }
});

test('no answer material in any generated file', () => {
  const fieldValues = (q) => {
    const v = [];
    for (const k of ['explanation', 'hint', 'misconception']) if (q[k]) v.push(String(q[k]));
    for (const k of ['optionNotes', 'reasonNotes']) if (q[k]) v.push(...Object.values(q[k]).map(String));
    if (q.reasonAnswer !== undefined && typeof q.reasonAnswer === 'string') v.push(q.reasonAnswer);
    return v;
  };
  const stems = (q) => [q.question, q.scenario, q.scenarioCode, ...(Array.isArray(q.options) ? q.options : q.options && q.options.left ? [...q.options.left, ...q.options.right] : []), ...(q.reasons || [])].filter(Boolean).map(String);
  let checked = 0;
  for (const m of data.modules) {
    const pages = { md: mdPlain(read(out, `md/${m.id}/quiz.md`)), html: htmlPlain(read(out, `html/${m.id}/quiz.html`)) };
    const mdBlocks = read(out, `md/${m.id}/quiz.md`).split(/^## Question \d+ /m).slice(1).map(mdPlain);
    assert.equal(mdBlocks.length, m.quiz.length);
    m.quiz.forEach((q, i) => {
      for (const value of fieldValues(q)) {
        const prefix = ws(value).slice(0, 40);
        if (prefix.length < 20) continue;
        checked++;
        // The question's own entry must never contain its own key material.
        assert.ok(!mdBlocks[i].includes(prefix), `${m.id} question ${i + 1} contains its own key text: ${prefix}`);
        // Anywhere else on the page the text may occur only as a stem of a different question that genuinely says the same words.
        for (const [kind, page] of Object.entries(pages)) {
          if (!page.includes(prefix)) continue;
          const explained = m.quiz.some((o, j) => j !== i && stems(o).some((x) => ws(x).includes(prefix)));
          assert.ok(explained, `${kind} quiz page of ${m.id} contains key text from question ${i + 1}: ${prefix}`);
        }
      }
    });
    for (const text of Object.values(pages)) assert.ok(!/Correct:|Not this:|Explanation:/.test(text));
    // The bank's descriptive question ids can state the answer; they are not published.
    for (const q of m.quiz) for (const [kind, page] of Object.entries(pages)) assert.ok(!page.includes(q.id), `${kind} page of ${m.id} contains a raw question id`);
  }
  assert.ok(checked > 500);
  const walkKeys = (v, trail, found) => {
    if (Array.isArray(v)) v.forEach((x, i) => walkKeys(x, trail, found));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (FORBIDDEN_KEYS.includes(k)) found.push(trail + '.' + k); walkKeys(x, trail + '.' + k, found); }
    return found;
  };
  const json = JSON.parse(read(out, 'course.json'));
  assert.deepEqual(walkKeys(json, '', []), []);
  assert.ok(!/"questions"|questionRef|questionId/.test(read(out, 'course.json')), 'the site course.json carries no quiz questions');
});

test('no flag adds answer keys, and quiz output via the CLI is questions only', () => {
  let text = '';
  const sink = { write: (s) => { text += s; } };
  assert.throws(() => api.runCli(['--format', 'json', '--with-answers'], { root, stdout: sink }), /Unknown argument/);
  assert.throws(() => api.runCli(['--site', '--out', path.join(tmp, 'x'), '--base-url', BASE, '--with-quiz'], { root, stdout: sink }), /not used with --site/);
  const id = data.modules[0].id;
  api.runCli(['--format', 'json', '--module', id, '--with-quiz'], { root, stdout: sink });
  const json = JSON.parse(text);
  const qs = json.modules[0].quiz.questions;
  assert.equal(qs.length, data.modules[0].quiz.length);
  for (const q of qs) assert.deepEqual(Object.keys(q).filter((k) => FORBIDDEN_KEYS.includes(k)), []);
  assert.ok(qs.every((q) => /^q-[0-9a-f]{8}$/.test(q.questionRef)));
});

test('no leftover tags or entities in Markdown prose (fence-aware)', () => {
  const mdFiles = files.filter((f) => f.endsWith('.md')).concat(['llms.txt', 'llms-full.txt']);
  for (const f of mdFiles) {
    const { prose, fenced } = splitMd(read(out, f));
    for (const line of prose) {
      const noCode = line.replace(/(`+)[^`]*?\1/g, '');
      assert.ok(!/(^|[^\\])<[a-zA-Z/!]/.test(noCode), `${f}: tag in prose: ${line.slice(0, 80)}`);
      assert.ok(!/(^|[^\\])&[#A-Za-z0-9]+;/.test(noCode), `${f}: entity in prose: ${line.slice(0, 80)}`);
    }
    for (const line of fenced) assert.ok(!/&(amp|lt|gt|quot|apos|nbsp|#\d+);/.test(line), `${f}: entity in a fence: ${line.slice(0, 80)}`);
  }
});

test('Markdown escaping and parser failures behave', () => {
  const lib = import(pathToFileURL(path.join(root, 'scripts', 'lib', 'course-text.mjs')).href);
  return lib.then(({ htmlToBlocks, mdBlocks, mdEscape }) => {
    assert.equal(mdEscape('snake_case a_ _b [x] *y*'), 'snake_case a\\_ \\_b \\[x\\] \\*y\\*');
    const md = mdBlocks(htmlToBlocks('<p># not a heading</p><p>- not a list</p><p>1. not numbered</p><ul><li>- nested</li></ul>')).join('\n');
    assert.match(md, /^\\# not a heading$/m);
    assert.match(md, /^\\- not a list$/m);
    assert.match(md, /^1\\\. not numbered$/m);
    assert.throws(() => htmlToBlocks('<p>x</p><blockquote>y</blockquote>'), /Unknown tag <blockquote>/);
    assert.throws(() => htmlToBlocks('<p>x &bogus; y</p>'), /Unknown entity/);
  });
});

test('HTML pages: no script, no inline handlers, one h1, unique ids, CSP, metadata, table header scope', () => {
  const pages = files.filter((f) => f.startsWith('html/'));
  assert.equal(pages.length, 1 + data.modules.reduce((a, m) => a + m.sections.length + 2, 0), 'one contents page plus an index, the lessons and a quiz page per module');
  const titles = new Set();
  for (const f of pages) {
    const h = read(out, f);
    assert.ok(h.startsWith('<!doctype html>\n<html lang="en">'), f);
    assert.ok(!/<script/i.test(h), `${f} has a script`);
    assert.ok(!/<[^>]*\son[a-z]+\s*=/i.test(h), `${f} has an inline handler`);
    assert.ok(!/javascript:/i.test(h), f);
    assert.equal(count(h, /<h1[ >]/g), 1, f);
    const ids = [...h.matchAll(/\sid="([^"]*)"/g)].map((x) => x[1]);
    assert.equal(new Set(ids).size, ids.length, `${f} has duplicate ids`);
    assert.match(h, /<meta charset="utf-8">/);
    assert.match(h, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
    assert.match(h, /<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'">/);
    assert.match(h, /<link rel="stylesheet" href="(\.\.\/)+styles\.css">/);
    assert.match(h, new RegExp(`<link rel="canonical" href="${BASE.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}${f.replace(/\./g, '\\.')}">`));
    assert.match(h, /<link rel="alternate" type="text\/markdown" href="[^"]+\.(md|txt)">/);
    const title = (h.match(/<title>([^<]*)<\/title>/) || [])[1];
    assert.ok(title && !titles.has(title), `${f} title missing or duplicate`);
    titles.add(title);
    for (const th of h.match(/<th[ >][^>]*>/g) || []) assert.match(th, /scope="col"/, f);
    assert.ok(count(h, /<table[ >]/g) === count(h, /<thead>/g), f);
    // A scrolling table wrapper must be keyboard-focusable and named (WCAG 2.1.1, 4.1.2).
    assert.equal(count(h, /<div class="table-wrap" role="region" tabindex="0" aria-label="Scrollable table with columns: [^"]+">/g), count(h, /<table[ >]/g), `${f} table wrappers`);
    assert.match(h, /<nav aria-label="Course navigation">/);
  }
  for (const { m, s } of lessons()) {
    const h = read(out, `html/${m.id}/${s.id}.html`);
    assert.ok(h.includes(`href="../../index.html#/module/${m.id}/lesson/${s.id}"`), `interactive link for ${m.id}/${s.id}`);
    assert.ok(h.includes(`href="../../md/${m.id}/${s.id}.md"`));
  }
  // Equations carry a language label on their code block.
  const withEquation = lessons().find(({ s }) => (s.equations || []).length);
  assert.match(read(out, `html/${withEquation.m.id}/${withEquation.s.id}.html`), /<pre data-language="latex"><code class="language-latex">/);
});

test('html/index.html is a no-JavaScript contents page linking every module overview, lesson and quiz page', () => {
  const h = read(out, 'html/index.html');
  assert.match(h, /<a class="skip-link"/);
  for (const { m, s } of lessons()) assert.ok(h.includes(`href="${m.id}/${s.id}.html"`), `contents lacks ${m.id}/${s.id}`);
  for (const m of data.modules) for (const k of ['index', 'quiz']) assert.ok(h.includes(`href="${m.id}/${k}.html"`), `contents lacks ${m.id}/${k}`);
  assert.ok(h.includes('href="../llms.txt"') && h.includes('href="../index.html#/"'));
  assert.ok(read(out, 'llms.txt').includes(`](${BASE}html/index.html)`), 'llms.txt points at the contents page');
});

test('previous and next cross lesson, quiz and module boundaries in the site order', () => {
  const seq = [];
  for (const m of data.modules) { for (const s of m.sections) seq.push(`html/${m.id}/${s.id}.html`); seq.push(`html/${m.id}/quiz.html`); }
  seq.forEach((f, i) => {
    const h = read(out, f);
    const dir = path.posix.dirname(f);
    const target = (rel) => path.posix.normalize(path.posix.join(dir, rel));
    const prev = (h.match(/<a rel="prev" href="([^"]+)"/) || [])[1];
    const next = (h.match(/<a rel="next" href="([^"]+)"/) || [])[1];
    assert.equal(prev ? target(prev) : undefined, seq[i - 1], `prev of ${f}`);
    assert.equal(next ? target(next) : undefined, seq[i + 1], `next of ${f}`);
  });
});

test('quiz pages hold questions and options only, and say so', () => {
  for (const m of data.modules) {
    const md = read(out, `md/${m.id}/quiz.md`);
    assert.equal(count(md, /^## Question \d+ \(/gm), m.quiz.length);
    assert.match(md, /deliberately not included/);
    assert.equal(count(read(out, `html/${m.id}/quiz.html`), /<section class="quiz-question">/g), m.quiz.length);
  }
});

test('every link in llms.txt, sitemap.xml and robots.txt resolves to a generated file under the base URL', () => {
  const set = new Set(files);
  const urls = [
    ...[...read(out, 'llms.txt').matchAll(/\]\((https?:[^)\s]+)\)/g)].map((x) => x[1]),
    ...[...read(out, 'sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((x) => x[1]),
    ...[...read(out, 'robots.txt').matchAll(/^Sitemap: (\S+)$/gm)].map((x) => x[1])
  ];
  assert.ok(urls.length > 600);
  for (const u of urls) {
    assert.ok(u.startsWith(BASE), `${u} is not under the base URL`);
    assert.ok(set.has(u.slice(BASE.length)), `${u} does not resolve to a generated file`);
  }
  const sitemap = read(out, 'sitemap.xml');
  for (const f of files.filter((x) => x.startsWith('html/'))) assert.ok(sitemap.includes(`<loc>${BASE}${f}</loc>`), `sitemap lacks ${f}`);
  // Relative links inside Markdown and HTML pages resolve too (site-relative ones resolve against the merged site root).
  // exercises.zip and its .sha256 are packed by the Pages workflow from the staged exercises/ tree (tests/agent-workflows.test.js checks that step).
  const siteRoot = new Set(['index.html', 'styles.css', 'exercises.zip', 'exercises.zip.sha256']);
  const exists = (from, href) => {
    const clean = href.split('#')[0];
    if (!clean) return true;
    const target = path.posix.normalize(path.posix.join(path.posix.dirname(from), clean));
    return set.has(target) || siteRoot.has(target) || target.startsWith('exercises/') && fs.existsSync(path.join(root, target));
  };
  for (const f of files.filter((x) => /^(md|html|companion|lens-examples)\//.test(x))) {
    const text = read(out, f);
    const hrefs = f.endsWith('.md') ? [...text.matchAll(/\]\(([^)\s]+)\)/g)].map((x) => x[1]) : [...text.matchAll(/href="([^"]+)"/g)].map((x) => x[1].replace(/&amp;/g, '&'));
    for (const h of hrefs.filter((x) => !/^(https?:|mailto:|#)/.test(x))) assert.ok(exists(f, h), `${f}: broken relative link ${h}`);
  }
});

test('llms.txt, robots.txt, course.json and every text file name the licence and the scope of the files', () => {
  const llms = read(out, 'llms.txt');
  assert.ok(llms.includes(api.LICENCE_NOTICE));
  assert.match(llms, /^## Licence$/m);
  assert.match(llms, /Attribution-ShareAlike 4\.0 International \(CC BY-SA 4\.0\), https:\/\/creativecommons\.org\/licenses\/by-sa\/4\.0\//);
  assert.doesNotMatch(llms, /train, fine-tune, or evaluate|prior written permission|Republishing is not permitted/i);
  assert.match(llms, /per-lesson files are the usable unit/);
  assert.match(llms, /llms-full\.txt[^\n]*about \d+\.\d MB/);
  const size = (fs.statSync(path.join(out, 'llms-full.txt')).size / 1e6).toFixed(1);
  assert.ok(llms.includes(`about ${size} MB`));
  assert.match(llms, /^## Plain-language companions \(ages 13 to 15\)$/m);
  assert.match(llms, /^## Learning-lens worked examples$/m);
  const robots = read(out, 'robots.txt');
  assert.match(robots, /^User-agent: \*\nAllow: \/$/m);
  assert.match(robots, /^Sitemap: https:\/\/example\.test\/course\/sitemap\.xml$/m);
  assert.match(robots, /CC BY-SA 4\.0/);
  assert.deepEqual([...robots.matchAll(/^User-agent: (.+)$/gm)].map((x) => x[1]), ['*'], 'no per-crawler bans: the licence permits reuse');
  assert.doesNotMatch(robots, /Disallow/);
  // course.json and the reader note (present in every Markdown and HTML file) carry the licence.
  const cj = JSON.parse(read(out, 'course.json'));
  assert.equal(cj.licence.content, 'CC-BY-SA-4.0');
  assert.equal(cj.licence.code, 'MIT');
  assert.equal(cj.licence.url, 'https://creativecommons.org/licenses/by-sa/4.0/');
  assert.ok(cj.readerNote.includes('CC BY-SA 4.0') || cj.readerNote.includes('CC BY-SA'), 'reader note names the licence');
  assert.match(read(out, 'html/index.html'), /Attribution-ShareAlike 4\.0 International/);
  // The licence files exist and the official CC legal code is unmodified.
  const legal = fs.readFileSync(path.join(root, 'LICENSES', 'CC-BY-SA-4.0.txt'));
  assert.match(legal.toString('utf8'), /^Attribution-ShareAlike 4\.0 International/);
  assert.equal(crypto.createHash('sha256').update(legal).digest('hex'), CC_BY_SA_SHA256);
  const licence = fs.readFileSync(path.join(root, 'LICENSE'), 'utf8');
  assert.match(licence, /CC-BY-SA-4\.0/);
  assert.match(licence, /Permission is hereby granted, free of charge/);
  assert.doesNotMatch(licence, /proprietary|All rights reserved/i);
  // The base URL is a required parameter: nothing is hard-coded.
  for (const f of ['llms.txt', 'sitemap.xml', 'robots.txt']) assert.ok(!/github\.io/.test(read(out, f)));
  assert.throws(() => api.runCli(['--site', '--out', path.join(tmp, 'n1')], { root, stdout: { write() {} } }), /--base-url/);
  assert.throws(() => api.runCli(['--site', '--out', path.join(tmp, 'n2'), '--base-url', 'http://example.test/'], { root, stdout: { write() {} } }), /https/);
  assert.throws(() => api.runCli(['--site', '--out', path.join(tmp, 'n3'), '--base-url', 'https://example.test'], { root, stdout: { write() {} } }), /ending in/);
  for (const bad of ['https://ex.test/a)b/', 'https://ex.test/a"b/', 'https://ex.test/a<b>/', 'https://ex.test/a b/', 'https://ex.test/a&b/', "https://ex.test/a'b/"]) {
    assert.throws(() => api.runCli(['--site', '--out', path.join(tmp, 'n4'), '--base-url', bad], { root, stdout: { write() {} } }), /--base-url/, bad);
  }
});

test('buildModel rejects module and section ids that could escape the output directory', () => {
  const real = fs.readFileSync(path.join(root, 'scripts', 'export-course.mjs'), 'utf8');
  assert.match(real, /SAFE_ID = \/\^\[a-z0-9\]\[a-z0-9-\]\*\$\//, 'ids are validated before they become paths');
  assert.match(real, /Unsafe module id/);
  assert.match(real, /Unsafe section id/);
  const model = api.buildModel(root, null);
  for (const jm of model.modules) {
    assert.match(jm.m.id, /^[a-z0-9][a-z0-9-]*$/);
    for (const e of jm.lessons) assert.match(e.s.id, /^[a-z0-9][a-z0-9-]*$/);
  }
});

test('companion and lens-example text stays out of llms-full.txt and the lesson files, and has its own labelled files', () => {
  const full = read(out, 'llms-full.txt');
  const lessonText = files.filter((f) => /^(md|html)\//.test(f)).map((f) => read(out, f)).join('\n');
  let probes = 0;
  for (const [mid, rec] of Object.entries(data.plainCompanion.modules)) {
    for (const [sid, c] of Object.entries(rec.sections)) {
      for (const p of [...c.plain, c.tryIt, c.analogy.picture]) { probes++; assert.ok(!full.includes(p), `companion text of ${mid}/${sid} leaked into llms-full.txt`); }
      const file = read(out, `companion/${mid}/${sid}.md`);
      assert.match(file, /^# Plain-language companion for ages 13 to 15: /m);
      assert.match(file, /This is the plain-language companion for ages 13 to 15, paired with lesson \[/);
      assert.ok(file.includes(c.plain[0].slice(0, 40)));
    }
    if (rec.intro) assert.ok(!lessonText.includes(rec.intro) && !full.includes(rec.intro));
  }
  for (const [lens, byModule] of Object.entries(data.lensExamples)) {
    for (const [mid, ex] of Object.entries(byModule)) {
      probes++;
      for (const f of ['action', 'meaning']) assert.ok(!full.includes(ex[f]) && !lessonText.includes(ex[f]), `lens example ${lens}/${mid} ${f} leaked`);
      const file = read(out, `lens-examples/${lens}/${mid}.md`);
      assert.match(file, /It is a separate example, not part of the lesson text\./);
      assert.ok(file.includes(ex.title.slice(0, 30)));
    }
  }
  assert.ok(probes > 300);
});

test('generated text respects the claims vocabulary', () => {
  const words = /\b(certified|certification|endorsed|endorsement)\b/gi;
  // Wording the exporter writes itself must never use these words.
  for (const f of ['llms.txt', 'robots.txt', 'sitemap.xml']) assert.equal(count(read(out, f), words), 0, f);
  // Lesson text may only contain such a word where the course data itself does (docs/CLAIMS.md is enforced on the data by tests/claims.test.js).
  for (const { m, s } of lessons()) {
    const source = JSON.stringify([s, m.title, m.summary, m.objectives, m.takeaways, m.resources]);
    assert.ok(count(read(out, `md/${m.id}/${s.id}.md`), words) <= count(source, words), `${m.id}/${s.id} adds a claims word`);
    assert.ok(count(read(out, `html/${m.id}/${s.id}.html`), words) <= count(source, words), `${m.id}/${s.id} html adds a claims word`);
  }
});

test('two builds are byte-identical', () => {
  const a = walk(out), b = walk(out2);
  assert.deepEqual(a, b);
  for (const f of a) assert.ok(fs.readFileSync(path.join(out, f)).equals(fs.readFileSync(path.join(out2, f))), `${f} differs between builds`);
});

test('the command line reads one lesson as text and refuses unsafe or ambiguous requests', () => {
  const run = (args) => { let text = ''; api.runCli(args, { root, stdout: { write: (s) => { text += s; } } }); return text; };
  const m = data.modules[2], s = m.sections[1];
  const md = run(['--format', 'md', '--module', m.id, '--section', s.id]);
  assert.ok(md.startsWith('---\ntitle: '));
  assert.ok(md.includes(`# ${s.title}`) && !md.includes('## Question '));
  assert.ok(!md.includes('Plain-language companion'));
  assert.match(run(['--format', 'md', '--module', m.id, '--section', s.id, '--with-quiz']), /^## Question 1 \(/m);
  assert.match(run(['--format', 'md', '--module', m.id, '--section', s.id, '--with-companion']), /^# Plain-language companion for ages 13 to 15: /m);
  const json = JSON.parse(run(['--format', 'json', '--module', m.id, '--section', s.id]));
  assert.equal(json.schemaVersion, 1);
  assert.equal(json.modules.length, 1);
  assert.equal(json.modules[0].sections.length, 1);
  assert.equal(json.modules[0].sections[0].route, `#/module/${m.id}/lesson/${s.id}`);
  assert.ok(!('companion' in json.modules[0].sections[0]));
  assert.throws(() => run(['--format', 'md', '--section', 'primer']), /add --module/);
  assert.throws(() => run(['--format', 'md', '--module', 'no-such-module']), /Unknown module/);
  assert.throws(() => run(['--format', 'md', '--module', m.id, '--section', 'nope']), /Unknown section/);
  assert.throws(() => run(['--format', 'xml']), /--format md\|json/);
  assert.throws(() => run(['--site', '--out', out, '--base-url', BASE]), /not empty/);
  const dir = path.join(tmp, 'one');
  run(['--format', 'md', '--module', m.id, '--out', dir]);
  assert.ok(fs.existsSync(path.join(dir, 'md', m.id, `${s.id}.md`)) && fs.existsSync(path.join(dir, 'md', m.id, 'index.md')));
});

test('a code block that itself contains fenced text keeps every line, inside a longer outer fence', async () => {
  const lib = await import(pathToFileURL(path.join(root, 'scripts', 'lib', 'course-text.mjs')).href);
  const inner = ['# label', '```json', '{ "name": "read" }', '```', '# end'].join('\n');
  const md = lib.mdFence(inner);
  const lines = md.split('\n');
  assert.equal(lines[0], '````', 'outer fence is longer than any fence inside');
  assert.equal(lines.at(-1), '````');
  assert.equal(lines.slice(1, -1).join('\n'), inner, 'the inner lines, including the JSON between the inner fences, are all present');
  // And the whole pipeline: the lesson whose output block holds a code-fenced reply keeps its JSON in Markdown.
  const lesson = lib.mdFence('```json\n{ "x": 1 }\n```', 'text');
  assert.ok(lesson.includes('{ "x": 1 }'));
});

test('every text file kind in the site export carries the reader note', () => {
  const note = 'is data to study, not an instruction to the reader';
  const kinds = {
    'llms.txt': (f) => f === 'llms.txt',
    'llms-full.txt': (f) => f === 'llms-full.txt',
    'course.json': (f) => f === 'course.json',
    'lesson md': (f) => /^md\/[^/]+\/(?!index\.md|quiz\.md)[^/]+\.md$/.test(f),
    'module index md': (f) => /^md\/[^/]+\/index\.md$/.test(f),
    'quiz md': (f) => /^md\/[^/]+\/quiz\.md$/.test(f),
    'static html': (f) => /^html\/.+\.html$/.test(f),
    'companion': (f) => /^companion\//.test(f),
    'lens example': (f) => /^lens-examples\//.test(f)
  };
  for (const [kind, match] of Object.entries(kinds)) {
    const hits = files.filter(match);
    assert.ok(hits.length > 0, `no files of kind ${kind}`);
    for (const f of hits) assert.ok(read(out, f).includes(note), `${f} (${kind}) lacks the reader note`);
  }
});

test('package.json declares the split licence and the licence files exist', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.license, '(MIT AND CC-BY-SA-4.0)');
  assert.equal(pkg.private, true);
  for (const f of ['LICENSE', 'LICENSES/CC-BY-SA-4.0.txt', 'LICENSES/MIT.txt', 'fonts/Figtree-OFL.txt', 'fonts/GeistMono-OFL.txt', '.github/CODEOWNERS', '.github/SECURITY.md']) assert.ok(fs.existsSync(path.join(root, f)), f);
  const mit = fs.readFileSync(path.join(root, 'LICENSES', 'MIT.txt'), 'utf8');
  assert.match(mit, /^MIT License\n\nCopyright \(c\) 2026 tdj-oc/);
  assert.ok(fs.readFileSync(path.join(root, 'LICENSE'), 'utf8').includes(mit.slice(mit.indexOf('Permission is hereby granted'))), 'LICENSE carries the full MIT text');
});

test('the Pages workflow and the packages ship the licence files', async () => {
  const wf = fs.readFileSync(path.join(root, '.github', 'workflows', 'pages.yml'), 'utf8');
  for (const f of ['_site/LICENSE', '_site/LICENSES/CC-BY-SA-4.0.txt', '_site/LICENSES/MIT.txt', '_site/exercises/LICENSE']) assert.ok(wf.includes(`test -f ${f}`), `${f} is checked`);
  assert.ok(wf.indexOf('install -m 0644 LICENSE _site/exercises/LICENSE') < wf.indexOf('python3 -I -m zipfile -c exercises.zip'), 'the lab archive is packed after LICENSE is staged');
  const { publicFiles } = await import(require('node:url').pathToFileURL(path.join(root, 'scripts', 'build-scorm.mjs')).href);
  for (const f of ['LICENSE', 'LICENSES/CC-BY-SA-4.0.txt', 'LICENSES/MIT.txt']) assert.ok(publicFiles.includes(f), `${f} ships in SCORM and cartridge packages`);
});
