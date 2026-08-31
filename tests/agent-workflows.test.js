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
  for (const name of ['manage-ai-curriculum', 'audit-ai-curriculum-personas', 'validate-ai-curriculum-browser']) {
    const skill = fs.readFileSync(path.join(skillsRoot, name, 'SKILL.md'), 'utf8');
    assert.match(skill, new RegExp('^---\\nname: ' + name + '\\ndescription: [^\\n]{40,}\\n---'));
    assert.doesNotMatch(skill, /TODO/);
    assert.equal(fs.existsSync(path.join(skillsRoot, name, 'agents', 'openai.yaml')), true);
  }

  assert.equal(fs.existsSync(path.join(skillsRoot, 'manage-ai-curriculum', 'references', 'site-architecture.md')), true);
  assert.equal(fs.existsSync(path.join(skillsRoot, 'audit-ai-curriculum-personas', 'references', 'personas.md')), true);
  assert.equal(fs.existsSync(path.join(skillsRoot, 'validate-ai-curriculum-browser', 'references', 'browser-matrix.md')), true);
  assert.equal(fs.existsSync(searchScript), true);
});

test('persona search loads the full course and returns relevant section evidence', async () => {
  const { searchCourse } = await import(pathToFileURL(searchScript).href);
  const report = searchCourse({ root, persona: 'security-reviewer', query: 'Docker network secrets', limit: 8 });

  assert.equal(report.persona.id, 'security-reviewer');
  assert.deepEqual(report.searchedFiles, [
    'persona-data.js',
    'course-data.js',
    'course-data-practical.js',
    'course-data-advanced.js',
    'course-data-hosting-labs.js',
    'course-data-hardware-practicals.js',
    'course-data-primers.js',
    'course-data-math-notes.js',
    'course-data-flow-examples.js',
    'course-data-resources.js'
  ]);
  assert.ok(report.matches.length >= 3);
  assert.ok(report.matches.some((match) => match.moduleId === 'first-local-model'));
  assert.ok(report.matches.every((match) => match.sectionId && match.excerpt.length >= 80));
});

test('shared persona search includes learner and professional lenses from browser data', async () => {
  const { searchCourse } = await import(pathToFileURL(searchScript).href);
  const product = searchCourse({ root, persona: 'product-manager', query: 'latency release', limit: 4 });
  const teenager = searchCourse({ root, persona: 'teen', query: 'temperature probability', limit: 4 });

  assert.equal(product.persona.name, 'Product manager');
  assert.equal(teenager.persona.id, 'teenager');
  assert.ok(product.matches.some((match) => match.moduleId === 'local-service-capstone' || match.moduleId === 'evaluation-regressions'));
  assert.ok(teenager.matches.some((match) => match.moduleId === 'sampling' || match.moduleId === 'mental-model'));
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

  for (const filename of ['index.html', 'styles.css', 'favicon.svg', 'app.js', 'persona-data.js', 'course-data*.js']) {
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
  assert.match(workflow, /pnpm install --frozen-lockfile\s+pnpm check/);
  assert.match(workflow, /permissions:\s+pages: write\s+id-token: write/);
  assert.match(workflow, /url: \$\{\{ steps\.deployment\.outputs\.page_url \}\}/);
  assert.doesNotMatch(workflow, /(?:README|CONTRIBUTING|AGENTS|CLAUDE|tests\/|package\.json).*_site/);
});

test('contribution guide accepts substantive teaching work and rejects typo-only pull requests', () => {
  const guide = fs.readFileSync(path.join(root, 'CONTRIBUTING.md'), 'utf8');
  for (const required of [
    /multi-GPU/i, /larger-model/i, /maintained local runtime/i, /coding harness/i,
    /input or starting state/i, /representative output/i, /prompt-injection inputs/i,
    /pnpm check/, /320 px/, /pull request against `tdj-oc\/ai-curriculum:main`/
  ]) assert.match(guide, required);
  assert.match(guide, /Typo-only.*excluded/i);
  assert.match(guide, /measured results separated from estimates/i);
  assert.match(guide, /Prefer a short hardware-specific section.*over copying/is);
});
