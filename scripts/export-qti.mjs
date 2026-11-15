#!/usr/bin/env node
// Export the canonical quiz bank as QTI 3.0 (targets the imsqtiasi_v3p0 assessment/item/section
// information model — https://www.imsglobal.org/spec/qti/v3p0), the 1EdTech standard for moving
// question banks between Moodle, Canvas, Blackboard, and other LMS platforms. One item file per
// question, one qti-assessment-test referencing them by module section, and an IMS Content
// Package imsmanifest.xml so the output directory can be zipped and imported directly.
//
// Manifest resource types: `imsqti_item_xmlv3p0` for an item and `imsqti_test_xmlv3p0` for a test.
// Verified 2026-09-13 against the worked imsmanifest.xml example in the 1EdTech QTI 3 Beginner's
// Guide (https://www.imsglobal.org/spec/qti/v3p0/guide); they are enumerated in the QTI 3 profile
// of IMS Content Packaging 1.2, not in the assessment binding.
//
// Not verified: this output has never been checked against the official XSD, because doing so needs
// a schema validator and the package policy forbids the dependency. The tests here prove the XML is
// well formed, not that it is schema valid. Import once into a real platform before relying on it.
//
// House pattern follows scripts/export-quiz-bank.mjs: parseArgs, usage, a main guard, and
// exported pure functions so tests can call the builders directly without spawning a process.
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { findRepositoryRoot, loadCourse } from './lib/load-course.mjs';
import { questionType } from './lib/quiz-invariants.mjs';

const QTI_NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const QTI_XSD = 'https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0_v1p0.xsd';
const CP_NS = 'http://www.imsglobal.org/xsd/imscp_v1p1';

// --- CLI --------------------------------------------------------------------

export function parseArgs(argv) {
  const options = { out: '', module: '', levels: null };
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === '--out') options.out = argv[++index];
    else if (value === '--module') options.module = argv[++index];
    else if (value === '--level') options.levels = String(argv[++index]).split(',').map((entry) => entry.trim()).filter(Boolean);
    else if (value === '--help' || value === '-h') options.help = true;
    else throw new Error('Unknown argument: ' + value);
  }
  return options;
}

export function usage() {
  return [
    'Export the AI Curriculum quiz bank as QTI 3.0.',
    '',
    'Usage: node scripts/export-qti.mjs --out <dir> [--module <id>] [--level core,stretch] [--help]',
    '',
    'Writes one qti-assessment-item file per question, one qti-assessment-test file that groups',
    'items into a section per module (with a qti-selection matching this course\'s per-attempt draw',
    'size, so the importing LMS performs the randomised draw and grading itself), and an',
    'imsmanifest.xml (IMS Content Package 1.2) listing every file so the directory can be zipped',
    'and imported into Moodle, Canvas, Blackboard, or another QTI 3.0-capable platform.'
  ].join('\n');
}

// --- XML helpers -------------------------------------------------------------

// Escapes text for use in both element content and quoted attribute values. Over-escaping `>`,
// `"`, and `'` inside plain text is valid XML even though only `&` and `<` strictly require it;
// doing it uniformly means one function is safe to use everywhere. Non-ASCII characters pass
// through unescaped — files are written as UTF-8, which XML permits directly.
export function xmlEscape(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// XML identifiers (xsd:NCName) cannot start with a digit or contain characters outside
// letters/digits/./-/_. Question and module ids in the bank are already kebab-case, but prefixing
// defends against any future id that starts with a digit.
function safeIdent(prefix, raw) {
  const cleaned = String(raw).replace(/[^A-Za-z0-9._-]/g, '-');
  return `${prefix}-${cleaned}`;
}

function itemIdentifier(module, question) {
  return safeIdent('item', `${module.id}-${question.id}`);
}

function choiceIdentifier(kind, index) {
  return safeIdent(kind, String(index));
}

// --- Response processing (shared across all six types) ---------------------

// One condition is {responseId, op: 'match' | 'equal', tolerance}. `match` compares the captured
// response to the declared qti-correct-response for that response variable (works for single,
// multiple, and ordered cardinality alike — QTI's match operator does set equality for `multiple`
// and sequence equality for `ordered`). `equal` is used only for the numeric type, where the
// stored tolerance must be honoured instead of an exact match.
function conditionXml(condition) {
  if (condition.op === 'equal') {
    return `<qti-equal tolerance-mode="absolute" tolerance="${xmlEscape(condition.tolerance)}"><qti-variable identifier="${condition.responseId}"/><qti-correct identifier="${condition.responseId}"/></qti-equal>`;
  }
  return `<qti-match><qti-variable identifier="${condition.responseId}"/><qti-correct identifier="${condition.responseId}"/></qti-match>`;
}

function responseProcessingXml(conditions) {
  const test = conditions.length > 1
    ? `<qti-and>${conditions.map(conditionXml).join('')}</qti-and>`
    : conditionXml(conditions[0]);
  return [
    '<qti-response-processing>',
    '  <qti-response-condition>',
    '    <qti-response-if>',
    `      ${test}`,
    '      <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>',
    '      <qti-set-outcome-value identifier="FEEDBACK"><qti-base-value base-type="identifier">EXPLANATION</qti-base-value></qti-set-outcome-value>',
    '    </qti-response-if>',
    '    <qti-response-else>',
    '      <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">0</qti-base-value></qti-set-outcome-value>',
    '      <qti-set-outcome-value identifier="FEEDBACK"><qti-base-value base-type="identifier">EXPLANATION</qti-base-value></qti-set-outcome-value>',
    '    </qti-response-else>',
    '  </qti-response-condition>',
    '</qti-response-processing>'
  ].join('\n');
}

function outcomeDeclarationsXml() {
  return [
    '<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="1" normal-minimum="0">',
    '  <qti-default-value><qti-value>0</qti-value></qti-default-value>',
    '</qti-outcome-declaration>',
    '<qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>'
  ].join('\n');
}

function modalFeedbackXml(explanation) {
  return `<qti-modal-feedback outcome-identifier="FEEDBACK" identifier="EXPLANATION" show-hide="show"><qti-content-body><p>${xmlEscape(explanation)}</p></qti-content-body></qti-modal-feedback>`;
}

// --- Per-type body + declaration builders ------------------------------------

// A choice-style interaction (multiple-choice, multi-select, and each half of scenario). `notes`
// is the optionNotes/reasonNotes array, aligned to `options`, or null when the data has none.
function choiceInteractionXml({ responseId, options, correctIndexes, notes, promptText, multiple, choicePrefix }) {
  const maxChoices = multiple ? 0 : 1;
  const choices = options.map((option, index) => {
    const identifier = choiceIdentifier(choicePrefix, index);
    const note = Array.isArray(notes) && notes[index]
      ? `<qti-feedback-inline outcome-identifier="FEEDBACK" identifier="${identifier}" show-hide="show"><p>${xmlEscape(notes[index])}</p></qti-feedback-inline>`
      : '';
    return `    <qti-simple-choice identifier="${identifier}">${xmlEscape(option)}${note}</qti-simple-choice>`;
  }).join('\n');
  const correctValues = correctIndexes.map((index) => `<qti-value>${choiceIdentifier(choicePrefix, index)}</qti-value>`).join('');
  const responseDeclaration = [
    `<qti-response-declaration identifier="${responseId}" cardinality="${multiple ? 'multiple' : 'single'}" base-type="identifier">`,
    `  <qti-correct-response>${correctValues}</qti-correct-response>`,
    '</qti-response-declaration>'
  ].join('\n');
  const body = [
    `  <qti-choice-interaction response-identifier="${responseId}" shuffle="false" max-choices="${maxChoices}">`,
    `    <qti-prompt>${xmlEscape(promptText)}</qti-prompt>`,
    choices,
    '  </qti-choice-interaction>'
  ].join('\n');
  return { responseDeclaration, body, condition: { responseId, op: 'match' } };
}

function buildMultipleChoice(question) {
  return choiceInteractionXml({
    responseId: 'RESPONSE',
    options: question.options,
    correctIndexes: [question.answer],
    notes: question.optionNotes,
    promptText: question.question,
    multiple: false,
    choicePrefix: 'choice'
  });
}

function buildMultiSelect(question) {
  return choiceInteractionXml({
    responseId: 'RESPONSE',
    options: question.options,
    correctIndexes: question.answer,
    notes: question.optionNotes,
    promptText: question.question,
    multiple: true,
    choicePrefix: 'choice'
  });
}

function buildScenario(question) {
  const action = choiceInteractionXml({
    responseId: 'RESPONSE_ACTION',
    options: question.options,
    correctIndexes: [question.answer],
    notes: question.optionNotes,
    promptText: `${question.question} Choose the best action.`,
    multiple: false,
    choicePrefix: 'action'
  });
  const reason = choiceInteractionXml({
    responseId: 'RESPONSE_REASON',
    options: question.reasons,
    correctIndexes: [question.reasonAnswer],
    notes: question.reasonNotes,
    promptText: 'Choose the reason that best supports that action.',
    multiple: false,
    choicePrefix: 'reason'
  });
  const scenarioParagraph = question.scenario ? `  <p>${xmlEscape(question.scenario)}</p>\n` : '';
  const scenarioCode = question.scenarioCode ? `  <pre>${xmlEscape(question.scenarioCode)}</pre>\n` : '';
  return {
    responseDeclarations: [action.responseDeclaration, reason.responseDeclaration].join('\n'),
    body: `${scenarioParagraph}${scenarioCode}${action.body}\n${reason.body}`,
    conditions: [action.condition, reason.condition]
  };
}

function buildNumeric(question) {
  const answer = question.answer;
  const responseDeclaration = [
    '<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="float">',
    `  <qti-correct-response><qti-value>${xmlEscape(answer.value)}</qti-value></qti-correct-response>`,
    '</qti-response-declaration>'
  ].join('\n');
  const unit = answer.unit ? ` (${xmlEscape(answer.unit)})` : '';
  const body = `  <p>${xmlEscape(question.question)}${unit} <qti-text-entry-interaction response-identifier="RESPONSE" expected-length="10"/></p>`;
  return { responseDeclaration, body, condition: { responseId: 'RESPONSE', op: 'equal', tolerance: answer.tolerance } };
}

function buildOrdering(question) {
  const identifiers = question.options.map((_, index) => choiceIdentifier('choice', index));
  const choices = question.options.map((option, index) => `    <qti-simple-choice identifier="${identifiers[index]}">${xmlEscape(option)}</qti-simple-choice>`).join('\n');
  const correctValues = question.answer.map((optionIndex) => `<qti-value>${identifiers[optionIndex]}</qti-value>`).join('');
  const responseDeclaration = [
    '<qti-response-declaration identifier="RESPONSE" cardinality="ordered" base-type="identifier">',
    `  <qti-correct-response>${correctValues}</qti-correct-response>`,
    '</qti-response-declaration>'
  ].join('\n');
  const body = [
    '  <qti-order-interaction response-identifier="RESPONSE" shuffle="false">',
    `    <qti-prompt>${xmlEscape(question.question)}</qti-prompt>`,
    choices,
    '  </qti-order-interaction>'
  ].join('\n');
  return { responseDeclaration, body, condition: { responseId: 'RESPONSE', op: 'match' } };
}

function buildMatching(question) {
  const left = question.options.left;
  const right = question.options.right;
  const leftIds = left.map((_, index) => choiceIdentifier('left', index));
  const rightIds = right.map((_, index) => choiceIdentifier('right', index));
  const leftChoices = left.map((text, index) => `      <qti-simple-associable-choice identifier="${leftIds[index]}" match-max="1">${xmlEscape(text)}</qti-simple-associable-choice>`).join('\n');
  const rightChoices = right.map((text, index) => `      <qti-simple-associable-choice identifier="${rightIds[index]}" match-max="1">${xmlEscape(text)}</qti-simple-associable-choice>`).join('\n');
  const correctValues = question.answer.map((rightIndex, leftIndex) => `<qti-value>${leftIds[leftIndex]} ${rightIds[rightIndex]}</qti-value>`).join('');
  const responseDeclaration = [
    '<qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="directedPair">',
    `  <qti-correct-response>${correctValues}</qti-correct-response>`,
    '</qti-response-declaration>'
  ].join('\n');
  const body = [
    `  <qti-match-interaction response-identifier="RESPONSE" shuffle="false" max-associations="${left.length}">`,
    `    <qti-prompt>${xmlEscape(question.question)}</qti-prompt>`,
    '    <qti-simple-match-set>',
    leftChoices,
    '    </qti-simple-match-set>',
    '    <qti-simple-match-set>',
    rightChoices,
    '    </qti-simple-match-set>',
    '  </qti-match-interaction>'
  ].join('\n');
  return { responseDeclaration, body, condition: { responseId: 'RESPONSE', op: 'match' } };
}

// --- Item assembly ------------------------------------------------------------

export function itemFor(module, question) {
  const type = questionType(question);
  const identifier = itemIdentifier(module, question);
  const label = `module=${module.id} level=${question.level || 'core'} bloom=${question.bloom || ''} objective=${question.source && Number.isInteger(question.source.objective) ? question.source.objective : ''}`;

  let responseDeclarations;
  let bodyInner;
  let conditions;
  if (type === 'multi-select') {
    const built = buildMultiSelect(question);
    responseDeclarations = built.responseDeclaration;
    bodyInner = built.body;
    conditions = [built.condition];
  } else if (type === 'scenario') {
    const built = buildScenario(question);
    responseDeclarations = built.responseDeclarations;
    bodyInner = built.body;
    conditions = built.conditions;
  } else if (type === 'numeric') {
    const built = buildNumeric(question);
    responseDeclarations = built.responseDeclaration;
    bodyInner = built.body;
    conditions = [built.condition];
  } else if (type === 'ordering') {
    const built = buildOrdering(question);
    responseDeclarations = built.responseDeclaration;
    bodyInner = built.body;
    conditions = [built.condition];
  } else if (type === 'matching') {
    const built = buildMatching(question);
    responseDeclarations = built.responseDeclaration;
    bodyInner = built.body;
    conditions = [built.condition];
  } else {
    const built = buildMultipleChoice(question);
    responseDeclarations = built.responseDeclaration;
    bodyInner = built.body;
    conditions = [built.condition];
  }

  if (type !== 'scenario' && question.scenario) {
    // Non-scenario types (some multiple-choice questions) can still carry a situation the stem refers to.
    const situation = `  <p>${xmlEscape(question.scenario)}</p>\n` + (question.scenarioCode ? `  <pre>${xmlEscape(question.scenarioCode)}</pre>\n` : '');
    bodyInner = situation + bodyInner;
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<qti-assessment-item xmlns="${QTI_NS}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="${QTI_NS} ${QTI_XSD}" identifier="${identifier}" title="${xmlEscape(question.id)}" adaptive="false" time-dependent="false" label="${xmlEscape(label)}">`,
    responseDeclarations,
    outcomeDeclarationsXml(),
    '<qti-item-body>',
    bodyInner,
    '</qti-item-body>',
    responseProcessingXml(conditions),
    // qti-modal-feedback is a child of qti-assessment-item and must follow qti-response-processing,
    // not sit inside qti-item-body. Order taken from AssessmentItemDType in the official schema
    // (imsqti_asiv3p0_v1p0.xsd): declarations, item-body, catalog-info, response-processing,
    // modal-feedback. tests/qti.test.js asserts this order for every emitted item.
    modalFeedbackXml(question.explanation),
    '</qti-assessment-item>',
    ''
  ].join('\n');

  return { identifier, filename: `items/${module.id}/${question.id}.xml`, xml, type, level: question.level || 'core' };
}

// --- Test + manifest ----------------------------------------------------------

export function testXml(course, moduleItems, levels) {
  const sections = moduleItems.map(({ module, items }) => {
    const drawCount = typeof course.quizDrawCount === 'function'
      ? Math.min(items.length, course.quizDrawCount(module, levels))
      : items.length;
    const refs = items.map((item) => `    <qti-assessment-item-ref identifier="ref-${item.identifier}" href="${xmlEscape(item.filename)}"/>`).join('\n');
    return [
      `  <qti-assessment-section identifier="${safeIdent('section', module.id)}" title="${xmlEscape(module.title)}" visible="true">`,
      `    <qti-selection select="${drawCount}" with-replacement="false"/>`,
      '    <qti-ordering shuffle="true"/>',
      refs,
      '  </qti-assessment-section>'
    ].join('\n');
  }).join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<qti-assessment-test xmlns="${QTI_NS}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="${QTI_NS} ${QTI_XSD}" identifier="test-ai-curriculum-quiz-bank" title="AI Curriculum quiz bank">`,
    '  <qti-test-part identifier="part-1" navigation-mode="linear" submission-mode="individual">',
    sections,
    '  </qti-test-part>',
    '</qti-assessment-test>',
    ''
  ].join('\n');
}

export function manifestXml(itemFiles, testFilename) {
  const itemResources = itemFiles.map((item) => [
    `  <resource identifier="${item.identifier}" type="imsqti_item_xmlv3p0" href="${xmlEscape(item.filename)}">`,
    `    <file href="${xmlEscape(item.filename)}"/>`,
    `    <metadata><lom xmlns="http://ltsc.ieee.org/xsd/LOM"><general><keyword><langstring>type:${xmlEscape(item.type)}</langstring></keyword><keyword><langstring>level:${xmlEscape(item.level)}</langstring></keyword></general></lom></metadata>`,
    '  </resource>'
  ].join('\n')).join('\n');

  const testDependencies = itemFiles.map((item) => `    <dependency identifierref="${item.identifier}"/>`).join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<manifest identifier="manifest-ai-curriculum-qti" xmlns="${CP_NS}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="${CP_NS} http://www.imsglobal.org/xsd/imscp_v1p1.xsd">`,
    '  <metadata><schema>QTIv3.0</schema><schemaversion>3.0.0</schemaversion></metadata>',
    '  <organizations/>',
    '  <resources>',
    `    <resource identifier="test-ai-curriculum-quiz-bank" type="imsqti_test_xmlv3p0" href="${xmlEscape(testFilename)}">`,
    `      <file href="${xmlEscape(testFilename)}"/>`,
    testDependencies,
    '    </resource>',
    itemResources,
    '  </resources>',
    '</manifest>',
    ''
  ].join('\n');
}

// --- Selection + orchestration -------------------------------------------------

export function selectEntries(course, { moduleId = '', levels = null } = {}) {
  const groups = [];
  for (const module of course.modules) {
    if (moduleId && module.id !== moduleId) continue;
    const pool = (module.quiz || []).filter((question) => !levels || levels.includes(question.level || 'core'));
    if (!pool.length) continue;
    groups.push({ module, questions: pool });
  }
  return groups;
}

export function exportQti({ root, outDir, moduleId = '', levels = null }) {
  const course = loadCourse(root);
  const groups = selectEntries(course, { moduleId, levels });
  if (moduleId && groups.length === 0) throw new Error('Unknown module: ' + moduleId);

  const itemFiles = [];
  const moduleItems = [];
  for (const { module, questions } of groups) {
    const items = questions.map((question) => itemFor(module, question));
    for (const item of items) itemFiles.push(item);
    moduleItems.push({ module, items });
  }

  const testFilename = 'assessment-test.xml';
  const manifestFilename = 'imsmanifest.xml';

  fs.mkdirSync(outDir, { recursive: true });
  for (const item of itemFiles) {
    const fullPath = path.join(outDir, item.filename);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, item.xml);
  }
  fs.writeFileSync(path.join(outDir, testFilename), testXml(course, moduleItems, levels));
  fs.writeFileSync(path.join(outDir, manifestFilename), manifestXml(itemFiles, testFilename));

  return { itemCount: itemFiles.length, moduleCount: moduleItems.length, testFile: testFilename, manifestFile: manifestFilename, outDir };
}

// --- CLI entry -----------------------------------------------------------------

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let options;
  try { options = parseArgs(process.argv.slice(2)); } catch (error) { console.error(error.message); console.error(usage()); process.exit(2); }
  if (options.help) { console.log(usage()); process.exit(0); }
  if (!options.out) { console.error('Missing required --out <dir>'); console.error(usage()); process.exit(2); }
  const root = findRepositoryRoot(path.dirname(fileURLToPath(import.meta.url)));
  try {
    const result = exportQti({ root, outDir: path.resolve(options.out), moduleId: options.module, levels: options.levels });
    console.log(`Wrote ${result.itemCount} QTI 3.0 items across ${result.moduleCount} module section(s) to ${result.outDir} (${result.testFile}, ${result.manifestFile}).`);
  } catch (error) {
    console.error(error.message);
    process.exit(2);
  }
}
