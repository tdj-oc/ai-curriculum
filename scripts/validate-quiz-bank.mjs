#!/usr/bin/env node
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { findRepositoryRoot, loadCourse } from './lib/load-course.mjs';
import { validateQuizBank, questionType } from './lib/quiz-invariants.mjs';

const args = process.argv.slice(2);
const strict = args.includes('--strict');
const json = args.includes('--json');
const moduleFilter = args.includes('--module') ? args[args.indexOf('--module') + 1] : '';
if (args.includes('--help') || args.includes('-h')) {
  console.log('Usage: node scripts/validate-quiz-bank.mjs [--strict] [--module <id>] [--json]');
  process.exit(0);
}

const root = findRepositoryRoot(path.dirname(fileURLToPath(import.meta.url)));
const course = loadCourse(root);
const scoped = moduleFilter ? { modules: course.modules.filter((module) => module.id === moduleFilter) } : course;
if (moduleFilter && !scoped.modules.length) {
  console.error(`Unknown module: ${moduleFilter}`);
  process.exit(2);
}
const report = validateQuizBank(scoped, { strict });

if (json) {
  console.log(JSON.stringify({ strict, errors: report.errors, warnings: report.warnings, stats: report.stats }, null, 2));
} else {
  console.log(`Quiz bank: ${report.stats.questions} questions across ${Object.keys(report.stats.modules).length} modules (${strict ? 'strict' : 'lenient'} mode)`);
  console.log('By type: ' + Object.entries(report.stats.byType).map(([type, count]) => `${type}=${count}`).join(', '));
  console.log('By level: ' + Object.entries(report.stats.byLevel).map(([level, count]) => `${level}=${count}`).join(', '));
  const distribution = report.stats.answerDistribution;
  console.log('Multiple-choice answer positions: ' + Object.entries(distribution.counts).map(([index, count]) => `#${index}=${count}`).join(', ') + ` of ${distribution.total}`);
  for (const [id, entry] of Object.entries(report.stats.modules)) {
    console.log(`  ${id}: ${entry.count} questions; types ${entry.types.join('/') || 'multiple-choice'}; levels ${Object.entries(entry.levels).map(([level, count]) => `${level}=${count}`).join(' ')}`);
  }
  for (const warning of report.warnings) console.log('warning: ' + warning);
  for (const error of report.errors) console.log('error: ' + error);
  console.log(report.errors.length ? `${report.errors.length} error(s)` : 'No errors.');
}
process.exit(report.errors.length ? 1 : 0);
