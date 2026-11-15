#!/usr/bin/env node
// Export the canonical quiz bank as JSON, GIFT (Moodle/Canvas import), or a Markdown handout with a separate key.
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { findRepositoryRoot, loadCourse, loadPersonaCatalog } from './lib/load-course.mjs';
import { questionType } from './lib/quiz-invariants.mjs';

function parseArgs(argv) {
  const options = { format: 'json', module: '', levels: null, persona: '', answerKey: false, out: '' };
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === '--format') options.format = argv[++index];
    else if (value === '--module') options.module = argv[++index];
    else if (value === '--level') options.levels = String(argv[++index]).split(',').map((entry) => entry.trim()).filter(Boolean);
    else if (value === '--persona') options.persona = argv[++index];
    else if (value === '--answer-key') options.answerKey = true;
    else if (value === '--out') options.out = argv[++index];
    else if (value === '--help' || value === '-h') options.help = true;
    else throw new Error('Unknown argument: ' + value);
  }
  if (!['json', 'gift', 'markdown'].includes(options.format)) throw new Error('--format must be json, gift, or markdown');
  return options;
}

function usage() {
  return [
    'Export the AI Curriculum quiz bank.',
    '',
    'Usage: node scripts/export-quiz-bank.mjs --format json|gift|markdown [--module <id>] [--level core,stretch] [--persona <id>] [--answer-key] [--out <file>]',
    '',
    'The JSON export mirrors the canonical schema plus a lesson route. GIFT keeps every machine-graded type importable;',
    'ordering and scenario questions become essay items with the expected answer in a comment. Markdown prints the questions first and the key last.'
  ].join('\n');
}

export function routeFor(module, question) {
  const sectionId = question.source && question.source.sectionId ? question.source.sectionId : 'primer';
  return `#/module/${encodeURIComponent(module.id)}/lesson/${encodeURIComponent(sectionId)}`;
}

export function selectQuestions(course, { moduleId = '', levels = null, persona = null } = {}) {
  const allowed = levels || (persona && Array.isArray(persona.quizLevels) ? persona.quizLevels : null);
  const output = [];
  for (const module of course.modules) {
    if (moduleId && module.id !== moduleId) continue;
    for (const question of module.quiz || []) {
      const level = question.level || 'core';
      if (allowed && !allowed.includes(level)) continue;
      output.push({ module, question });
    }
  }
  return output;
}

function correctText(question) {
  const type = questionType(question);
  if (type === 'multiple-choice') return question.options[question.answer];
  if (type === 'multi-select') return question.answer.map((index) => question.options[index]).join('; ');
  if (type === 'numeric') return `${question.answer.value}${question.answer.unit ? ' ' + question.answer.unit : ''} (±${question.answer.tolerance})`;
  if (type === 'ordering') return question.answer.map((index, position) => `${position + 1}. ${question.options[index]}`).join(' ');
  if (type === 'matching') return question.options.left.map((left, index) => `${left} → ${question.options.right[question.answer[index]]}`).join('; ');
  if (type === 'scenario') return `Action: ${question.options[question.answer]} — Reason: ${question.reasons[question.reasonAnswer]}`;
  return '';
}

export function toJson(entries) {
  return entries.map(({ module, question }) => ({
    id: question.id,
    type: questionType(question),
    level: question.level || 'core',
    bloom: question.bloom || null,
    question: question.question,
    scenario: question.scenario || undefined,
    scenarioCode: question.scenarioCode || undefined,
    options: question.options,
    reasons: question.reasons,
    answer: question.answer,
    reasonAnswer: question.reasonAnswer,
    explanation: question.explanation,
    misconception: question.misconception || undefined,
    hint: question.hint || undefined,
    optionNotes: question.optionNotes || undefined,
    reasonNotes: question.reasonNotes || undefined,
    source: { moduleId: module.id, sectionId: question.source ? question.source.sectionId : 'primer', route: routeFor(module, question), kind: question.source && question.source.kind ? question.source.kind : 'course-teaching' }
  }));
}

export function giftEscape(text) {
  return String(text).replace(/\\/g, '\\\\').replace(/([~=#{}:])/g, '\\$1').replace(/\r?\n/g, ' ');
}

export function toGift(entries) {
  const blocks = [];
  for (const { module, question } of entries) {
    const type = questionType(question);
    const title = `::${module.id}/${question.id}::`;
    const feedback = `####${giftEscape(question.explanation)}`;
    let body;
    if (type === 'multiple-choice') {
      body = '{' + question.options.map((option, index) => (index === question.answer ? '=' : '~') + giftEscape(option)).join(' ') + feedback + '}';
    } else if (type === 'multi-select') {
      const correctShare = (100 / question.answer.length).toFixed(2);
      const wrongShare = (-100 / (question.options.length - question.answer.length)).toFixed(2);
      body = '{' + question.options.map((option, index) => `~%${question.answer.includes(index) ? correctShare : wrongShare}%${giftEscape(option)}`).join(' ') + feedback + '}';
    } else if (type === 'numeric') {
      body = `{#${question.answer.value}:${question.answer.tolerance}${feedback}}`;
    } else if (type === 'matching') {
      body = '{' + question.options.left.map((left, index) => `=${giftEscape(left)} -> ${giftEscape(question.options.right[question.answer[index]])}`).join(' ') + feedback + '}';
    } else {
      body = `{${feedback}}\n// Expected: ${giftEscape(correctText(question))}`;
    }
    const stem = question.scenario ? `${giftEscape(question.scenario)} ${giftEscape(question.question)}` : giftEscape(question.question);
    blocks.push(`${title}${stem}\n${body}`);
  }
  return blocks.join('\n\n') + '\n';
}

function optionLines(question) {
  const type = questionType(question);
  // A scenario-type question prints its own situation below; any other type that carries a scenario
  // (some multiple-choice questions do) needs it printed too or the stem is unanswerable.
  if (type !== 'scenario' && question.scenario) {
    const code = question.scenarioCode ? '\n\n   ```\n' + question.scenarioCode.split('\n').map((line) => '   ' + line).join('\n') + '\n   ```\n' : '\n';
    return `   Situation: ${question.scenario}${code}${optionLines({ ...question, scenario: undefined, scenarioCode: undefined })}`;
  }
  if (type === 'multiple-choice' || type === 'multi-select') return question.options.map((option, index) => `   ${String.fromCharCode(97 + index)}. ${option}`).join('\n');
  if (type === 'ordering') return question.options.map((option, index) => `   ${index + 1}. ${option}`).join('\n') + '\n   (Arrange into the correct order.)';
  if (type === 'matching') return `   Left: ${question.options.left.join(' | ')}\n   Right: ${question.options.right.join(' | ')}`;
  if (type === 'scenario') {
    // Fence the snippet so angle-bracket placeholders and indentation survive Markdown rendering.
    const code = question.scenarioCode ? '\n\n   ```\n' + question.scenarioCode.split('\n').map((line) => '   ' + line).join('\n') + '\n   ```\n' : '\n';
    return `   Situation: ${question.scenario}${code}   Actions: ${question.options.map((option, index) => `${String.fromCharCode(97 + index)}. ${option}`).join(' ')}\n   Reasons: ${question.reasons.map((reason, index) => `${index + 1}. ${reason}`).join(' ')}`;
  }
  if (type === 'numeric') return `   Answer with a number${question.answer.unit ? ' in ' + question.answer.unit : ''}.`;
  return '';
}

export function toMarkdown(entries, { answerKey = true, title = 'AI Curriculum quiz bank' } = {}) {
  const lines = [`# ${title}`, '', `${entries.length} questions. Practice material generated from the canonical course; check every answer against the cited lesson.`, ''];
  let number = 0;
  let currentModule = '';
  for (const { module, question } of entries) {
    if (module.id !== currentModule) { currentModule = module.id; lines.push(`## Module ${module.number}: ${module.title}`, ''); }
    number += 1;
    lines.push(`${number}. [${question.level || 'core'}${question.bloom ? ', ' + question.bloom : ''}] ${question.question}`);
    const options = optionLines(question);
    if (options) lines.push(options);
    if (question.hint) lines.push(`   Hint: ${question.hint}`);
    lines.push('');
  }
  if (answerKey) {
    lines.push('---', '', '## Answer key', '');
    number = 0;
    for (const { module, question } of entries) {
      number += 1;
      lines.push(`${number}. **${correctText(question)}** — ${question.explanation}${question.misconception ? ' Common mix-up: ' + question.misconception : ''} (${routeFor(module, question)})`);
      if (Array.isArray(question.optionNotes)) {
        question.optionNotes.forEach((note, index) => lines.push(`   - ${String.fromCharCode(97 + index)}. ${note}`));
      }
      if (Array.isArray(question.reasonNotes)) {
        question.reasonNotes.forEach((note, index) => lines.push(`   - reason ${index + 1}. ${note}`));
      }
    }
    lines.push('');
  }
  return lines.join('\n');
}

export function exportQuizBank({ root, format = 'json', moduleId = '', levels = null, personaId = '', answerKey = false }) {
  const course = loadCourse(root);
  const persona = personaId ? (loadPersonaCatalog(root).profiles || []).find((profile) => profile.id === personaId) : null;
  if (personaId && !persona) throw new Error('Unknown persona: ' + personaId);
  const entries = selectQuestions(course, { moduleId, levels, persona });
  if (format === 'json') return JSON.stringify({ title: 'AI Curriculum quiz bank', persona: personaId || null, count: entries.length, questions: toJson(entries) }, null, 2) + '\n';
  if (format === 'gift') return toGift(entries);
  return toMarkdown(entries, { answerKey });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let options;
  try { options = parseArgs(process.argv.slice(2)); } catch (error) { console.error(error.message); console.error(usage()); process.exit(2); }
  if (options.help) { console.log(usage()); process.exit(0); }
  const root = findRepositoryRoot(path.dirname(fileURLToPath(import.meta.url)));
  let output;
  try {
    output = exportQuizBank({ root, format: options.format, moduleId: options.module, levels: options.levels, personaId: options.persona, answerKey: options.answerKey || options.format !== 'markdown' });
  } catch (error) { console.error(error.message); process.exit(2); }
  if (options.out) { fs.writeFileSync(options.out, output); console.error(`Wrote ${options.out}`); } else process.stdout.write(output);
}
