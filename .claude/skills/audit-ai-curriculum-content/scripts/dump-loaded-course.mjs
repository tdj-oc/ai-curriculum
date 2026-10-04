#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { findRepositoryRoot, loadCourse } from '../../../../scripts/lib/load-course.mjs';

function usage() {
  return [
    'Write each module exactly as the browser loads it, one JSON file per module.',
    '',
    'Usage:',
    '  node dump-loaded-course.mjs --out <directory outside the repository> [--with-quiz]',
    '  node dump-loaded-course.mjs --outline',
    '',
    'The loaded form includes primers, math notes, flow traces, resources, appended practical',
    'examples, and the string swaps applied at load time, so it is the text a learner reads.'
  ].join('\n');
}

function parseArgs(argv) {
  const options = { out: '', withQuiz: false, outline: false };
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === '--out') options.out = argv[++index];
    else if (value === '--with-quiz') options.withQuiz = true;
    else if (value === '--outline') options.outline = true;
    else if (value === '--help' || value === '-h') options.help = true;
    else throw new Error('Unknown argument: ' + value);
  }
  return options;
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help || (!options.out && !options.outline)) {
    console.log(usage());
    return;
  }

  const root = findRepositoryRoot(path.dirname(fileURLToPath(import.meta.url)));
  const course = loadCourse(root);

  if (options.outline) {
    course.modules.forEach((module, index) => {
      const sections = module.sections.map((section) => section.id).join(', ');
      console.log(String(index + 1).padStart(2, '0') + ' ' + module.id + ' — ' + module.title);
      console.log('   sections: ' + sections);
      console.log('   quiz pool ' + (module.quiz || []).length + ', presented ' + module.quizPresented);
    });
    return;
  }

  const out = path.resolve(options.out);
  const relative = path.relative(root, out);
  if (!relative.startsWith('..') && !path.isAbsolute(relative)) {
    throw new Error('--out must be outside the repository so audit scratch files are never committed.');
  }
  fs.mkdirSync(out, { recursive: true });
  course.modules.forEach((module, index) => {
    const filename = String(index + 1).padStart(2, '0') + '-' + module.id + '.json';
    const text = JSON.stringify(module, (key, value) => (key === 'quiz' && !options.withQuiz ? undefined : value), 1);
    fs.writeFileSync(path.join(out, filename), text + '\n');
    console.log(filename + ' ' + text.length + ' bytes');
  });
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
