import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

// The browser loads these files in exactly this order; every loader must match it (see AGENTS.md).
export const personaFile = 'persona-data.js';
export const courseFiles = [
  'course-data.js',
  'course-data-practical.js',
  'course-data-advanced.js',
  'course-data-hosting-labs.js',
  'course-data-hardware-practicals.js',
  'course-data-primers.js',
  'course-data-math-notes.js',
  'course-data-flow-examples.js',
  'course-data-figures.js',
  'course-data-resources.js',
  'course-data-quiz-bank.js',
  'course-data-plain-companion.js',
  'course-data-lens-examples.js'
];

export function findRepositoryRoot(start) {
  let current = path.resolve(start);
  while (true) {
    if (courseFiles.every((filename) => fs.existsSync(path.join(current, filename)))) return current;
    const parent = path.dirname(current);
    if (parent === current) throw new Error('Could not find the AI Curriculum repository root.');
    current = parent;
  }
}

export function loadCourse(root) {
  const sandbox = { window: {} };
  for (const filename of [personaFile, ...courseFiles]) {
    const source = fs.readFileSync(path.join(root, filename), 'utf8');
    vm.runInNewContext(source, sandbox, { filename });
  }
  return sandbox.window.LOCAL_AI_COURSE;
}

export function loadPersonaCatalog(root) {
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, personaFile), 'utf8'), sandbox, { filename: personaFile });
  return sandbox.window.AI_CURRICULUM_PERSONAS;
}
