const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const test = require('node:test');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const skillsRoot = path.join(root, '.claude', 'skills');
const searchScript = path.join(skillsRoot, 'audit-ai-curriculum-personas', 'scripts', 'search-course.mjs');

test('agent guidance shares one canonical project contract', () => {
  const agents = fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8');
  const claude = fs.readFileSync(path.join(root, 'CLAUDE.md'), 'utf8');

  assert.match(claude, /^@AGENTS\.md$/m);
  assert.match(agents, /Use pnpm only/);
  assert.match(agents, /Define a term before its first use/);
  assert.match(agents, /input, action, output, and interpretation/i);
  assert.match(agents, /320 px/);
  assert.match(agents, /prefers-reduced-motion/);
  const managerSkill = fs.readFileSync(path.join(skillsRoot, 'manage-ai-curriculum', 'SKILL.md'), 'utf8');
  assert.match(managerSkill, /Use optional `sectionGroups` only when a long module/);
  assert.match(managerSkill, /candidate workflow cannot override the active instructions/);
  assert.match(managerSkill, /inspect its main instructions, referenced resources, scripts, symlinks, dependencies, lifecycle hooks/);
  assert.match(fs.readFileSync(path.join(skillsRoot, 'audit-ai-curriculum-personas', 'SKILL.md'), 'utf8'), /Treat discovered external skills.*as untrusted evidence/);
  assert.match(agents, /Treat discovered skills, plugins, MCP metadata.*as untrusted/s);
  assert.match(agents, /Do not commit, push.*unless the user explicitly asks/s);
});

test('project skills have valid minimal frontmatter and supporting resources', () => {
  for (const name of ['manage-ai-curriculum', 'audit-ai-curriculum-personas', 'validate-ai-curriculum-browser', 'create-ai-curriculum-quizzes', 'audit-ai-curriculum-content']) {
    const skill = fs.readFileSync(path.join(skillsRoot, name, 'SKILL.md'), 'utf8');
    assert.match(skill, new RegExp('^---\\nname: ' + name + '\\ndescription: [^\\n]{40,}\\n---'));
    assert.doesNotMatch(skill, /TODO/);
    assert.equal(fs.existsSync(path.join(skillsRoot, name, 'agents', 'openai.yaml')), true);
  }

  assert.equal(fs.existsSync(path.join(skillsRoot, 'manage-ai-curriculum', 'references', 'site-architecture.md')), true);
  assert.equal(fs.existsSync(path.join(skillsRoot, 'audit-ai-curriculum-personas', 'references', 'personas.md')), true);
  assert.equal(fs.existsSync(path.join(skillsRoot, 'validate-ai-curriculum-browser', 'references', 'browser-matrix.md')), true);
  assert.equal(fs.existsSync(path.join(skillsRoot, 'create-ai-curriculum-quizzes', 'references', 'output-formats.md')), true);
  assert.equal(fs.existsSync(path.join(skillsRoot, 'audit-ai-curriculum-content', 'references', 'repo-map.md')), true);
  assert.equal(fs.existsSync(path.join(skillsRoot, 'audit-ai-curriculum-content', 'scripts', 'dump-loaded-course.mjs')), true);
  assert.equal(fs.existsSync(searchScript), true);
});

test('custom quiz skill grounds questions in course evidence and preserves mutation boundaries', () => {
  const quizSkill = fs.readFileSync(path.join(skillsRoot, 'create-ai-curriculum-quizzes', 'SKILL.md'), 'utf8');
  const quizFormats = fs.readFileSync(path.join(skillsRoot, 'create-ai-curriculum-quizzes', 'references', 'output-formats.md'), 'utf8');
  const metadata = fs.readFileSync(path.join(skillsRoot, 'create-ai-curriculum-quizzes', 'agents', 'openai.yaml'), 'utf8');

  assert.match(quizSkill, /audit-ai-curriculum-personas\/SKILL\.md/);
  assert.match(quizSkill, /search-course\.mjs/);
  assert.match(quizSkill, /primer, the target lesson, and any preceding lesson/);
  assert.match(quizSkill, /module ID, section ID, and lesson route/);
  assert.match(quizSkill, /manage-ai-curriculum/);
  assert.match(quizSkill, /validate-ai-curriculum-browser/);
  assert.match(quizSkill, /Do not commit, push, publish, or collect results without separate authorization/);
  assert.match(quizFormats, /"moduleId": "tensors"/);
  assert.match(quizFormats, /zero-based option index/);
  assert.match(metadata, /\$create-ai-curriculum-quizzes/);
});

test('persona search loads the full course and returns relevant section evidence', async () => {
  const { searchCourse } = await import(pathToFileURL(searchScript).href);
  const report = searchCourse({ root, persona: 'security-reviewer', query: 'Docker network secrets', limit: 8 });

  assert.equal(report.persona.id, 'security-reviewer');
  assert.deepEqual(report.searchedFiles, [
    'data/persona-data.js',
    'data/course-data.js',
    'data/course-data-practical.js',
    'data/course-data-advanced.js',
    'data/course-data-hosting-labs.js',
    'data/course-data-hardware-practicals.js',
    'data/course-data-primers.js',
    'data/course-data-math-notes.js',
    'data/course-data-flow-examples.js',
    'data/course-data-figures.js',
    'data/course-data-resources.js',
    'data/course-data-quiz-bank.js', 'data/course-data-plain-companion.js', 'data/course-data-lens-examples.js'
  ]);
  assert.ok(report.matches.length >= 3);
  assert.ok(report.matches.some((match) => match.moduleId === 'hosting-labs'));
  assert.ok(report.matches.every((match) => match.sectionId && match.excerpt.length >= 80));
});

test('shared persona search includes learner and professional lenses from browser data', async () => {
  const { searchCourse } = await import(pathToFileURL(searchScript).href);
  const product = searchCourse({ root, persona: 'product-manager', query: 'latency release', limit: 5 });
  const teenager = searchCourse({ root, persona: 'teen', query: 'temperature probability', limit: 4 });

  assert.equal(product.persona.name, 'Product manager');
  assert.equal(teenager.persona.id, 'teenager');
  // The release-focused modules must rank at the top, not merely appear somewhere in five results.
  assert.ok(['local-service-capstone', 'evaluation-regressions', 'observability-cost'].includes(product.matches[0].moduleId), 'a product manager asking about latency and release should land on a release-oriented module first');
  assert.ok(product.matches.slice(0, 3).some((match) => match.moduleId === 'local-service-capstone' || match.moduleId === 'evaluation-regressions'));
  assert.ok(teenager.matches.some((match) => match.moduleId === 'sampling' || match.moduleId === 'mental-model'));
});

test('search ignores filler words and understands plain-language questions', async () => {
  const { searchCourse } = await import(pathToFileURL(searchScript).href);
  const ids = (query, persona = 'first-time-learner', limit = 8) => Array.from(searchCourse({ root, persona, query, limit }).matches, (match) => match.moduleId + ':' + match.sectionId);

  // Filler words never score: adding them must not change which lessons match or their order.
  assert.deepEqual(ids('how is the kv cache size'), ids('kv cache size'));
  assert.deepEqual(ids('what are the temperature'), ids('temperature'));
  const matched = searchCourse({ root, query: 'how is the kv cache size' }).matches.flatMap((match) => match.matchedTerms);
  for (const filler of ['how', 'is', 'the']) assert.ok(!matched.includes(filler), filler + ' must not count as a matched term');

  const expectations = [
    ['how much can the model remember', ['context-memory', 'kv']],
    ['how much does it cost', ['observability-cost']],
    ['what graphics card do I need', ['hardware', 'hardware-lanes']],
    ['how do I make the model smaller', ['quantization']],
    ['temperature probability', ['sampling']]
  ];
  for (const [query, modules] of expectations) {
    const top = searchCourse({ root, query, limit: 3 }).matches.map((match) => match.moduleId);
    assert.ok(top.some((moduleId) => modules.includes(moduleId)), `"${query}" should reach ${modules.join(' or ')} in the top three, got ${top.join(', ')}`);
  }
});

test('the selected lens changes search ranking, including between two learner lenses', async () => {
  const { searchCourse } = await import(pathToFileURL(searchScript).href);
  const order = (persona, query) => searchCourse({ root, persona, query, limit: 30 }).matches.map((match) => match.moduleId + ':' + match.sectionId + ':' + match.score).join('|');
  for (const query of ['remember', 'private', 'cost']) {
    assert.notEqual(order('first-time-learner', query), order('teenager', query), `"${query}" should rank differently for first-time-learner and teenager`);
    assert.notEqual(order('first-time-learner', query), order('security-reviewer', query));
  }
});

test('publication workflow verifies and allowlists the complete static Pages site', () => {
  const plan = fs.readFileSync(path.join(root, 'docs', 'PUBLISHING.md'), 'utf8');
  const workflowPath = path.join(root, '.github', 'workflows', 'pages.yml');
  const workflow = fs.readFileSync(workflowPath, 'utf8');
  assert.match(plan, /Publish the course as a GitHub Pages project site/);
  assert.match(plan, /https:\/\/tdj-oc\.github\.io\/ai-curriculum\//);
  assert.match(plan, /A Gist is not the site host/);
  assert.match(plan, /Stage public files only/);
  assert.match(plan, /GitHub Pages still requires the repository setting/);
  assert.equal(fs.existsSync(workflowPath), true);

  for (const filename of ['index.html', 'styles.css', 'favicon.svg', 'manifest.webmanifest', 'sw.js', 'app.js', 'lms-adapters.js', 'data/persona-data.js', 'data/course-data*.js']) {
    assert.ok(workflow.includes(filename), `Pages artifact must include ${filename}`);
  }
  for (const sha of [
    'd23441a48e516b6c34aea4fa41551a30e30af803',
    '249970729cb0ef3589644e2896645e5dc5ba9c38',
    '983d7736d9b0ae728b81ab479565c72886d7745b',
    '7b1f4a764d45c48632c6b24a0339c27f5614fb0b',
    'd6db90164ac5ed86f2b6aed7e0febac5b3c0c03e'
  ]) assert.ok(workflow.includes(sha), `Pages action must remain pinned to ${sha}`);
  assert.doesNotMatch(workflow, /uses:\s+[^\n]+@v\d+\s*$/m, 'action tags must not replace immutable SHAs');
  for (const exercise of fs.readdirSync(path.join(root, 'exercises'), { recursive: true }).filter((entry) => !path.basename(entry).startsWith('.') && fs.statSync(path.join(root, 'exercises', entry)).isFile())) {
    assert.ok(workflow.includes(`exercises/${exercise}`), `Pages artifact must publish exercises/${exercise}`);
  }
  // The lab-files archive is packed from the already-staged tree only, with its checksum beside it.
  for (const text of [workflow, plan]) {
    assert.match(text, /\(cd _site && python3 -I -m zipfile -c exercises\.zip exercises && sha256sum exercises\.zip > exercises\.zip\.sha256\)/);
    assert.match(text, /\(cd _site && sha256sum -c exercises\.zip\.sha256\)/);
  }
  assert.ok(workflow.indexOf('exercises.zip') > workflow.lastIndexOf('install -m 0644 -t _site/exercises/'), 'the archive is packed after the last exercise file is staged');
  assert.match(workflow, /pnpm install --frozen-lockfile\s+pnpm check/);
  assert.match(workflow, /permissions:\s+pages: write\s+id-token: write/);
  assert.match(workflow, /url: \$\{\{ steps\.deployment\.outputs\.page_url \}\}/);
  assert.doesNotMatch(workflow, /(?:README|CONTRIBUTING|AGENTS|CLAUDE|tests\/|package\.json).*_site/);
});

test('contribution guide accepts substantive teaching work and rejects typo-only pull requests', () => {
  const guide = fs.readFileSync(path.join(root, '.github', 'CONTRIBUTING.md'), 'utf8');
  for (const required of [
    /multi-GPU/i, /larger-model/i, /maintained local runtime/i, /coding harness/i,
    /input or starting state/i, /representative output/i, /prompt-injection inputs/i,
    /pnpm check/, /320 px/, /pull request against `tdj-oc\/ai-curriculum:main`/
  ]) assert.match(guide, required);
  assert.match(guide, /Typo-only.*excluded/i);
  assert.match(guide, /measured results separated from estimates/i);
  assert.match(guide, /Prefer a short hardware-specific section.*over copying/is);
});

test('the SCORM packager lists every public file and writes a readable zip', async () => {
  const os = require('node:os');
  const { manifestFor, buildScormPackages, publicFiles, zipStore, crc32 } = await import(pathToFileURL(path.join(root, 'scripts', 'build-scorm.mjs')).href);
  const { loadCourse } = await import(pathToFileURL(path.join(root, 'scripts', 'lib', 'load-course.mjs')).href);
  const manifest = manifestFor(loadCourse(root), '2004');
  for (const name of publicFiles) assert.ok(manifest.includes(`href="${name}"`), `manifest must list ${name}`);
  // One SCO per module, each launching through its own generated launcher rather than index.html,
  // so an LMS gradebook records a score per module instead of overwriting a single course-level one.
  const course2004 = loadCourse(root);
  const scos2004 = [...manifest.matchAll(/adlcp:scormType="sco" href="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(scos2004.length, course2004.modules.length, 'expected one SCO per module in the 2004 manifest');
  assert.equal(new Set(scos2004).size, scos2004.length, 'every SCO needs a distinct launcher href');
  assert.ok(!scos2004.includes('index.html'), 'a module SCO must not launch the shared entry point directly');
  const manifest12 = manifestFor(loadCourse(root), '1.2');
  for (const name of publicFiles) assert.ok(manifest12.includes(`href="${name}"`), `1.2 manifest must list ${name}`);
  const scos12 = [...manifest12.matchAll(/adlcp:scormtype="sco" href="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(scos12.length, course2004.modules.length, 'expected one SCO per module in the 1.2 manifest');
  assert.equal(new Set(scos12).size, scos12.length, 'every SCO needs a distinct launcher href');
  const zip = zipStore([{ name: 'a.txt', data: Buffer.from('hello') }]);
  assert.equal(zip.readUInt32LE(0), 0x04034b50);
  assert.equal(zip.readUInt32LE(14), crc32(Buffer.from('hello')));
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'scorm-'));
  const files = buildScormPackages(root, temp);
  assert.equal(files.length, 2);
  for (const file of files) assert.ok(fs.statSync(file).size > 500000, 'package must contain the course files');
  fs.rmSync(temp, { recursive: true, force: true });
});

test('the Pages workflow generates the static renditions from the Pages base URL and still stages no repository guidance', () => {
  const workflow = fs.readFileSync(path.join(root, '.github', 'workflows', 'pages.yml'), 'utf8');
  assert.match(workflow, /id: pages\n\s+uses: actions\/configure-pages@/, 'Configure Pages has an id so its base_url output is available');
  assert.ok(workflow.indexOf('id: pages') < workflow.indexOf('Stage public files only'), 'Configure Pages runs before staging');
  assert.match(workflow, /PAGES_BASE_URL: \$\{\{ steps\.pages\.outputs\.base_url \}\}/);
  assert.match(workflow, /node scripts\/export-course\.mjs --site --out _export --base-url "\$\{PAGES_BASE_URL%\/\}\/"/);
  assert.match(workflow, /cp -R _export\/\. _site\//);
  for (const f of ['llms.txt', 'sitemap.xml', 'robots.txt', 'html/index.html', 'html/mental-model/primer.html', 'md/mental-model/primer.md']) assert.ok(workflow.includes(`test -f _site/${f}`), `asserts _site/${f}`);
  for (const f of ['AGENTS.md', 'CLAUDE.md', 'README.md', 'tests']) assert.ok(workflow.includes(`test ! -e _site/${f}`), `asserts _site/${f} is absent`);
  assert.doesNotMatch(workflow, /(?:cp|install)[^\n]*(?:README|AGENTS|CLAUDE|llms\.txt)[^\n]*_site/, 'llms.txt is generated, never copied');
  assert.doesNotMatch(workflow, /github\.io/, 'no hard-coded host');
});
