#!/usr/bin/env node
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { findRepositoryRoot, loadCourse, loadPersonaCatalog } from './lib/load-course.mjs';
import { validateQuizBank, questionType } from './lib/quiz-invariants.mjs';

const args = process.argv.slice(2);
const strict = args.includes('--strict');
// Strict mode also enforces the pool-growth rules (pool >= 1.5x presented; >= 2 pool questions per
// objective). Pass --no-pool to skip them while a module's pool is still being authored.
const poolGrowth = strict && !args.includes('--no-pool');
const json = args.includes('--json');
const moduleFilter = args.includes('--module') ? args[args.indexOf('--module') + 1] : '';
if (args.includes('--help') || args.includes('-h')) {
  console.log('Usage: node scripts/validate-quiz-bank.mjs [--strict] [--no-pool] [--module <id>] [--json]');
  process.exit(0);
}

const root = findRepositoryRoot(path.dirname(fileURLToPath(import.meta.url)));
const course = loadCourse(root);
const personaCatalog = loadPersonaCatalog(root);
const personaQuizLevels = (personaCatalog.profiles || []).map((profile) => profile.quizLevels).filter(Array.isArray);
const scoped = moduleFilter ? { modules: course.modules.filter((module) => module.id === moduleFilter), quizDraw: course.quizDraw, quizPresentedCount: course.quizPresentedCount } : course;
if (moduleFilter && !scoped.modules.length) {
  console.error(`Unknown module: ${moduleFilter}`);
  process.exit(2);
}
const report = validateQuizBank(scoped, { strict, poolGrowth, personaQuizLevels });

if (json) {
  console.log(JSON.stringify({ strict, poolGrowth, errors: report.errors, warnings: report.warnings, stats: report.stats }, null, 2));
} else {
  console.log(`Quiz bank: ${report.stats.questions} pool questions (${report.stats.presentedTotal || 0} presented) across ${Object.keys(report.stats.modules).length} modules (${strict ? 'strict' : 'lenient'}${poolGrowth ? '+pool' : ''} mode)`);
  console.log('By type: ' + Object.entries(report.stats.byType).map(([type, count]) => `${type}=${count}`).join(', '));
  console.log('By level: ' + Object.entries(report.stats.byLevel).map(([level, count]) => `${level}=${count}`).join(', '));
  const distribution = report.stats.answerDistribution;
  console.log('Multiple-choice answer positions: ' + Object.entries(distribution.counts).map(([index, count]) => `#${index}=${count}`).join(', ') + ` of ${distribution.total}`);
  for (const [id, entry] of Object.entries(report.stats.modules)) {
    const objectiveSummary = Object.entries(entry.objectives || {}).map(([objective, count]) => `${objective}:${count}`).join(' ');
    console.log(`  ${id}: pool ${entry.pool}, presented ${entry.presented}; types ${entry.types.join('/') || 'multiple-choice'}; levels ${Object.entries(entry.levels).map(([level, count]) => `${level}=${count}`).join(' ')}; per-objective ${objectiveSummary || 'n/a'}`);
  }
  if (report.stats.simulation) {
    console.log(`Simulation: ${report.stats.simulation.attempts} attempts x ${report.stats.simulation.modules} modules x ${report.stats.simulation.levelSets.length} lens variants (${report.stats.simulation.levelSets.join(', ')})`);
  }
  for (const warning of report.warnings) console.log('warning: ' + warning);
  for (const error of report.errors) console.log('error: ' + error);
  console.log(report.errors.length ? `${report.errors.length} error(s)` : 'No errors.');
}
process.exit(report.errors.length ? 1 : 0);
