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

test('publication plan chooses Pages without silently enabling a deployment', () => {
  const plan = fs.readFileSync(path.join(root, 'docs', 'PUBLISHING.md'), 'utf8');
  assert.match(plan, /Publish the course as a GitHub Pages project site/);
  assert.match(plan, /https:\/\/tdj-oc\.github\.io\/ai-curriculum\//);
  assert.match(plan, /A Gist is not the site host/);
  assert.match(plan, /Stage public files only/);
  assert.match(plan, /This file is a plan/);
  assert.equal(fs.existsSync(path.join(root, '.github', 'workflows', 'pages.yml')), false);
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
