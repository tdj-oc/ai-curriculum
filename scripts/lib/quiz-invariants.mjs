// Structural and pedagogical invariants for the canonical quiz bank.
// Lenient checks always fail; strict checks describe the target the rewritten bank must meet.

export const quizTypes = ['multiple-choice', 'multi-select', 'numeric', 'ordering', 'matching', 'scenario'];
export const quizLevels = ['core', 'stretch', 'expert'];
export const quizBlooms = ['remember', 'understand', 'apply', 'analyze', 'evaluate'];
const idPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function questionType(question) {
  return quizTypes.includes(question.type) ? question.type : 'multiple-choice';
}

function isIntArray(value) {
  return Array.isArray(value) && value.every((entry) => Number.isInteger(entry));
}

function normalizeStem(text) {
  return String(text || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}

// Lenient shape check for optionNotes/reasonNotes: an array aligned one-to-one with the items it
// annotates, of strings, where the note for a correct item starts with "Correct:" and every other
// note starts with "Not this:". `items` is the aligned array (question.options or question.reasons).
function checkNotesArray(question, fieldName, items, correctIndexes, fail) {
  const notes = question[fieldName];
  if (!Array.isArray(notes)) { fail(question, `${fieldName} must be an array when present`); return; }
  if (!Array.isArray(items)) { fail(question, `${fieldName} needs an aligned options/reasons array`); return; }
  if (notes.length !== items.length) { fail(question, `${fieldName} length (${notes.length}) must match the aligned list length (${items.length})`); return; }
  notes.forEach((note, index) => {
    if (typeof note !== 'string' || !note) { fail(question, `${fieldName}[${index}] must be a non-empty string`); return; }
    const isCorrect = correctIndexes.has(index);
    if (isCorrect && !note.startsWith('Correct:')) fail(question, `${fieldName}[${index}] is the correct item and must start with "Correct:"`);
    if (!isCorrect && !note.startsWith('Not this:')) fail(question, `${fieldName}[${index}] is an incorrect item and must start with "Not this:"`);
  });
}

export function isHeavyModule(module) {
  return Array.isArray(module.sectionGroups) || (module.sections || []).length >= 6;
}

export function answerDistribution(course) {
  const counts = {};
  let total = 0;
  for (const module of course.modules) {
    for (const question of module.quiz || []) {
      if (questionType(question) !== 'multiple-choice') continue;
      counts[question.answer] = (counts[question.answer] || 0) + 1;
      total += 1;
    }
  }
  return { counts, total };
}

export function validateQuizBank(course, { strict = false } = {}) {
  const errors = [];
  const warnings = [];
  const stats = { questions: 0, byType: {}, byLevel: {}, byBloom: {}, modules: {} };
  const stems = new Map();
  const idsAcrossModules = new Map();

  for (const module of course.modules) {
    const quiz = Array.isArray(module.quiz) ? module.quiz : [];
    const sectionIds = new Set((module.sections || []).map((section) => section.id));
    const objectiveCount = (module.objectives || []).length;
    const objectiveHits = new Set();
    const ids = new Set();
    const moduleStats = { count: quiz.length, types: new Set(), levels: {}, blooms: {} };
    const fail = (question, message) => errors.push(`${module.id}/${question && question.id ? question.id : '?'}: ${message}`);

    for (const question of quiz) {
      stats.questions += 1;
      const type = questionType(question);
      stats.byType[type] = (stats.byType[type] || 0) + 1;
      moduleStats.types.add(type);
      const level = question.level || 'core';
      stats.byLevel[level] = (stats.byLevel[level] || 0) + 1;
      moduleStats.levels[level] = (moduleStats.levels[level] || 0) + 1;
      if (question.bloom) {
        stats.byBloom[question.bloom] = (stats.byBloom[question.bloom] || 0) + 1;
        moduleStats.blooms[question.bloom] = (moduleStats.blooms[question.bloom] || 0) + 1;
      }

      if (typeof question.id !== 'string' || !idPattern.test(question.id)) fail(question, 'needs a kebab-case id');
      else if (ids.has(question.id)) fail(question, 'duplicate id within module');
      else {
        ids.add(question.id);
        if (idsAcrossModules.has(question.id)) warnings.push(`${module.id}/${question.id}: id also used in ${idsAcrossModules.get(question.id)}`);
        idsAcrossModules.set(question.id, module.id);
      }
      if (question.type !== undefined && !quizTypes.includes(question.type)) fail(question, `unknown type ${question.type}`);
      if (typeof question.question !== 'string' || question.question.length <= 8) fail(question, 'stem is too short');
      if (typeof question.explanation !== 'string' || question.explanation.length <= 12) fail(question, 'explanation is too short');
      if (question.level !== undefined && !quizLevels.includes(question.level)) fail(question, `unknown level ${question.level}`);
      if (question.bloom !== undefined && !quizBlooms.includes(question.bloom)) fail(question, `unknown bloom ${question.bloom}`);
      if (question.source !== undefined) {
        if (!question.source || typeof question.source !== 'object') fail(question, 'source must be an object');
        else {
          if (question.source.moduleId !== module.id) fail(question, 'source.moduleId must match the module');
          if (!sectionIds.has(question.source.sectionId)) fail(question, `source.sectionId ${question.source.sectionId} does not exist`);
          if (question.source.objective !== undefined) {
            if (!Number.isInteger(question.source.objective) || question.source.objective < 0 || question.source.objective >= objectiveCount) fail(question, 'source.objective is out of range');
            else objectiveHits.add(question.source.objective);
          }
        }
      }
      for (const forbidden of ['response', 'expected', 'sample', 'learnerText']) {
        if (forbidden in question) fail(question, `must not declare a ${forbidden} field`);
      }
      const stem = normalizeStem(question.question);
      if (stem) {
        if (stems.has(stem)) fail(question, `duplicate stem also in ${stems.get(stem)}`);
        stems.set(stem, `${module.id}/${question.id}`);
      }

      const options = question.options;
      switch (type) {
        case 'multiple-choice':
          if (!Array.isArray(options) || options.length < 3) fail(question, 'needs at least three options');
          else if (!Number.isInteger(question.answer) || question.answer < 0 || question.answer >= options.length) fail(question, 'answer must be an in-range option index');
          else if (strict) {
            const mean = options.reduce((sum, option) => sum + String(option).length, 0) / options.length;
            if (String(options[question.answer]).length > 1.6 * mean) fail(question, 'correct option is conspicuously longer than the others');
          }
          break;
        case 'multi-select':
          if (!Array.isArray(options) || options.length < 4) fail(question, 'multi-select needs at least four options');
          else if (!isIntArray(question.answer) || new Set(question.answer).size !== question.answer.length || question.answer.some((entry) => entry < 0 || entry >= options.length)) fail(question, 'answer must be unique in-range indices');
          else if (question.answer.length < 2 || options.length - question.answer.length < 2) fail(question, 'multi-select needs at least two correct and two incorrect options');
          else if ([...question.answer].sort((l, r) => l - r).some((entry, index) => entry !== question.answer[index])) fail(question, 'multi-select answer must be sorted');
          break;
        case 'numeric':
          if (!question.answer || typeof question.answer !== 'object' || !Number.isFinite(question.answer.value)) fail(question, 'numeric answer needs a finite value');
          else if (!Number.isFinite(question.answer.tolerance) || question.answer.tolerance < 0) fail(question, 'numeric answer needs a tolerance >= 0');
          else if (typeof question.answer.unit !== 'string') fail(question, 'numeric answer needs a unit string (may be empty)');
          break;
        case 'ordering':
          if (!Array.isArray(options) || options.length < 3) fail(question, 'ordering needs at least three items');
          else if (!isIntArray(question.answer) || question.answer.length !== options.length || new Set(question.answer).size !== options.length || question.answer.some((entry) => entry < 0 || entry >= options.length)) fail(question, 'ordering answer must be a permutation of item indices');
          else if (question.answer.every((entry, index) => entry === index)) fail(question, 'ordering items must not already be in the correct order');
          break;
        case 'matching': {
          const left = options && Array.isArray(options.left) ? options.left : null;
          const right = options && Array.isArray(options.right) ? options.right : null;
          if (!left || !right || left.length < 3 || right.length < left.length) fail(question, 'matching needs left items and at least as many right items');
          else if (!isIntArray(question.answer) || question.answer.length !== left.length || question.answer.some((entry) => entry < 0 || entry >= right.length) || new Set(question.answer).size !== question.answer.length) fail(question, 'matching answer must map every left item to a distinct right index');
          break;
        }
        case 'scenario':
          if (typeof question.scenario !== 'string' || question.scenario.length < 20) fail(question, 'scenario text is required');
          if (!Array.isArray(options) || options.length < 3 || !Number.isInteger(question.answer) || question.answer < 0 || question.answer >= options.length) fail(question, 'scenario needs options and an in-range answer');
          if (!Array.isArray(question.reasons) || question.reasons.length < 3 || !Number.isInteger(question.reasonAnswer) || question.reasonAnswer < 0 || question.reasonAnswer >= question.reasons.length) fail(question, 'scenario needs reasons and an in-range reasonAnswer');
          break;
        default:
          break;
      }

      // Lenient, always-on shape check for the optional per-option/per-reason feedback text. It only
      // runs when the field is present, so existing questions without notes are unaffected; the
      // integrator flips this to a required field once content lands across the bank.
      if (question.optionNotes !== undefined) {
        const correctIndexes = type === 'multi-select' ? new Set(question.answer || []) : new Set([question.answer]);
        checkNotesArray(question, 'optionNotes', options, correctIndexes, fail);
      }
      if (question.reasonNotes !== undefined) {
        if (type !== 'scenario') fail(question, 'reasonNotes is only valid for scenario questions');
        else checkNotesArray(question, 'reasonNotes', question.reasons, new Set([question.reasonAnswer]), fail);
      }

      if (strict) {
        if (['multiple-choice', 'multi-select', 'scenario'].includes(type) && question.optionNotes === undefined) fail(question, 'strict: optionNotes (why each option is right or wrong) are required');
        if (type === 'scenario' && question.reasonNotes === undefined) fail(question, 'strict: reasonNotes are required for scenario questions');
        const sentences = (String(question.explanation || '').match(/[.!?](\s|$)/g) || []).length;
        if (sentences < 2 && String(question.explanation || '').length < 250) fail(question, 'strict: explanation must say why the answer is right and why the strongest distractor is wrong (two sentences or more)');
        if (!question.level) fail(question, 'strict: level is required');
        if (!question.bloom) fail(question, 'strict: bloom is required');
        if (!question.source) fail(question, 'strict: source is required');
        if (type === 'multiple-choice' && !question.misconception) fail(question, 'strict: misconception is required for multiple choice');
      }
    }

    stats.modules[module.id] = { count: quiz.length, types: [...moduleStats.types], levels: moduleStats.levels, blooms: moduleStats.blooms };
    if (quiz.length < 3) errors.push(`${module.id}: needs at least three questions`);
    if (strict) {
      const heavy = isHeavyModule(module);
      const [min, max] = heavy ? [12, 16] : [8, 10];
      if (quiz.length < min || quiz.length > max) errors.push(`${module.id}: strict: ${quiz.length} questions, expected ${min}-${max}`);
      if ((moduleStats.levels.core || 0) < 3) errors.push(`${module.id}: strict: needs at least three core questions`);
      if ((moduleStats.levels.stretch || 0) < 1) errors.push(`${module.id}: strict: needs at least one stretch question`);
      if (moduleStats.types.size < 2) errors.push(`${module.id}: strict: needs at least two question types`);
      for (let index = 0; index < objectiveCount; index += 1) {
        if (!objectiveHits.has(index)) errors.push(`${module.id}: strict: objective ${index} ("${module.objectives[index]}") is never assessed`);
      }
    }
  }

  const distribution = answerDistribution(course);
  stats.answerDistribution = distribution;
  if (strict && distribution.total >= 20) {
    for (let index = 0; index < 4; index += 1) {
      const share = (distribution.counts[index] || 0) / distribution.total;
      if (share < 0.15 || share > 0.35) errors.push(`strict: option index ${index} holds ${(share * 100).toFixed(1)}% of multiple-choice answers; expected 15-35%`);
    }
    if (stats.questions < 250 || stats.questions > 400) errors.push(`strict: ${stats.questions} questions in total; expected 250-400`);
  }
  return { errors, warnings, stats };
}
