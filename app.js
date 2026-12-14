/* AI Curriculum — dependency-free course application. */
(function () {
  'use strict';

  var course = window.LOCAL_AI_COURSE || { modules: [] };
  var modules = course.modules || [];
  var personaCatalog = window.AI_CURRICULUM_PERSONAS || { groups: [], profiles: [], aliases: {} };
  var personaProfiles = personaCatalog.profiles || [];
  var progressKey = 'local-ai-course-progress-v2';
  var legacyProgressKey = 'local-ai-course-progress-v1';
  // Aggregate learning events for optional, self-hosted LMS adapters (lms-adapters.js). Nothing subscribes on the public site.
  var learningEventListeners = [];
  window.LOCAL_AI_COURSE_EVENTS = {
    subscribe: function (listener) { if (typeof listener === 'function') learningEventListeners.push(listener); },
    emit: function (event) { learningEventListeners.forEach(function (listener) { try { listener(event); } catch (error) { /* An adapter must never break the course. */ } }); }
  };
  function emitLearningEvent(event) { window.LOCAL_AI_COURSE_EVENTS.emit(event); }
  var themeKey = 'local-ai-course-theme-v1';
  var personaKey = 'ai-curriculum-learning-lens-v1';
  var quizHistoryLimit = 200;
  // Progress-record structure marker. A stored record without it predates the 34-module restructure and gets the
  // one-time inherited-pass migration in loadState; every record this code writes carries it (new and cleared
  // records included), so the migration never runs twice. Bump it only with a matching migration.
  var courseStructureVersion = 1;
  var state = { done: {}, answers: {}, results: {}, history: [], attempts: {}, inheritedPasses: [], structure: courseStructureVersion, current: null, step: null, position: null, paletteIndex: 0, returnFocus: null, drawerReturnFocus: null, storageAvailable: true, personaId: '', pathOnly: false, fullDetail: false, drawSalt: '', lessonVersion: 'plain', pendingLessonVersion: '', versionStep: '' };
  // lessonVersion is in memory only: which of the two versions a lesson with a plain-language companion
  // shows (the teenager lens). Each newly opened lesson starts on the plain version unless the link that
  // opened it (a search hit in the lesson text) set pendingLessonVersion; re-rendering the same lesson
  // keeps the learner's choice. None of it is saved, so the progress record and its keys are unchanged.
  var diagramObserver = null;
  var activeDiagramCards = [];
  var diagramStepDelay = 4800;
  var routeFocusFrame = 0;
  var routeScrollFrame = 0;
  var shortcutLabels = { command: 'Ctrl K', alternate: 'Alt' };

  function $(selector, root) { return (root || document).querySelector(selector); }
  function $$(selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); }
  var htmlEscapeMap = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  var htmlEscapeExpression = /[&<>"']/g;
  function htmlEscapeReplacer(character) { return htmlEscapeMap[character]; }
  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(htmlEscapeExpression, htmlEscapeReplacer);
  }
  function slug(value) { return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''); }
  // One <title> per route, so a tab, a history entry, a bookmark and a crawler that runs scripts each name the page:
  // "<page> - <module> - AI Curriculum", or the page's own title for the overview.
  var homeTitle = typeof document !== 'undefined' && document.title ? document.title : 'AI Curriculum';
  function setPageTitle() {
    if (typeof document === 'undefined') return;
    var parts = Array.prototype.slice.call(arguments).map(function (part) { return String(part || '').replace(/\s+/g, ' ').trim(); }).filter(Boolean);
    document.title = parts.length ? parts.concat(['AI Curriculum']).join(' — ') : homeTitle;
  }
  function profileById(id) {
    var resolved = (personaCatalog.aliases || {})[id] || id;
    return personaProfiles.find(function (profile) { return profile.id === resolved; }) || null;
  }
  function selectedProfile() {
    var profile = profileById(state.personaId);
    return profile && profile.selectable !== false ? profile : null;
  }
  function activeModules() {
    var profile = selectedProfile();
    if (!profile || !state.pathOnly) return modules;
    var recommended = new Set(profile.recommendedModules || []);
    var filtered = modules.filter(function (module) { return recommended.has(module.id); });
    return filtered.length ? filtered : modules;
  }
  function isRecommendedModule(module, profile) {
    return Boolean(profile && (profile.recommendedModules || []).includes(module.id));
  }
  function moduleFocusFor(profile, module) {
    return profile && profile.moduleFocus && profile.moduleFocus[module.id] ? profile.moduleFocus[module.id] : '';
  }
  function stripHtml(value) {
    var scratch = document.createElement('div');
    // A space after every closing block tag keeps the last word of one paragraph or list item from fusing with the first word of the next in search text and snippets.
    scratch.innerHTML = String(value || '').replace(/<\/(p|li|dd|dt|h[1-6]|div|tr|td|th|pre|blockquote|ul|ol|table|section|figcaption|caption)>/gi, '$& ');
    return scratch.textContent || '';
  }
  function moduleById(id) { return modules.find(function (module) { return module.id === id; }); }
  // The course's parts are its module levels (Foundation … Capstone), in the order course.levelLadder lists
  // them; a level missing from the ladder follows in order of first appearance. Part numbers count the
  // whole course, so a lens that hides modules never renumbers a part.
  function coursePartNames() {
    var names = Array.isArray(course.levelLadder) ? course.levelLadder.filter(function (name) { return typeof name === 'string' && name; }) : [];
    modules.forEach(function (module) { if (module.level && names.indexOf(module.level) < 0) names.push(module.level); });
    return names;
  }
  function courseParts(moduleList) {
    var list = Array.isArray(moduleList) ? moduleList : modules;
    var names = coursePartNames();
    return names.map(function (name, index) {
      return { name: name, number: index + 1, total: names.length, modules: list.filter(function (module) { return module.level === name; }) };
    }).filter(function (part) { return part.modules.length > 0; });
  }
  function partForModule(module) {
    var names = coursePartNames();
    var index = module ? names.indexOf(module.level) : -1;
    return index < 0 ? null : { name: names[index], number: index + 1, total: names.length };
  }
  function moduleRangeLabel(list) {
    if (!list.length) return '';
    var first = list[0].number;
    var last = list[list.length - 1].number;
    return first === last ? 'Module ' + first : 'Modules ' + first + '–' + last;
  }
  function stepCode(module, step) { return module.number + '.' + (step.type === 'quiz' ? 'Q' : step.lessonNumber); }
  function groupForSection(module, sectionId) {
    var groups = Array.isArray(module.sectionGroups) ? module.sectionGroups : [];
    var groupIndex = groups.findIndex(function (group) { return (group.sections || []).includes(sectionId); });
    return groupIndex < 0 ? null : { group: groups[groupIndex], index: groupIndex, total: groups.length };
  }
  function moduleSteps(module) {
    var lessonTotal = module.sections.filter(function (section) { return section.id !== 'primer'; }).length;
    var lessonNumber = 0;
    var steps = module.sections.map(function (section, sectionIndex) {
      var isPrimer = section.id === 'primer';
      if (!isPrimer) lessonNumber += 1;
      return {
        key: 'lesson:' + section.id,
        type: 'lesson',
        id: section.id,
        title: section.title,
        section: section,
        sectionIndex: sectionIndex,
        lessonNumber: isPrimer ? 0 : lessonNumber,
        lessonTotal: lessonTotal,
        groupContext: groupForSection(module, section.id)
      };
    });
    steps.push({ key: 'quiz', type: 'quiz', id: 'quiz', title: 'Knowledge check', lessonTotal: lessonTotal });
    return steps;
  }
  function stepRoute(module, step) {
    var base = '#/module/' + encodeURIComponent(module.id);
    return step.type === 'quiz' ? base + '/quiz' : base + '/lesson/' + encodeURIComponent(step.id);
  }
  function moduleStartRoute(module) { return stepRoute(module, moduleSteps(module)[0]); }
  var cheatsheetKinds = ['kv-formula', 'commands', 'security'];
  function parseSiteRoute(hash) {
    var value = String(hash || '');
    var cheatsheetMatch = value.match(/^#\/cheatsheet\/([^/?#]+)\/?$/);
    if (cheatsheetMatch && cheatsheetKinds.includes(cheatsheetMatch[1])) {
      return { id: 'cheatsheet', cheatsheet: cheatsheetMatch[1], viewId: 'cheatsheetView', headingId: 'cheatsheetTitle' };
    }
    var match = value.match(/^#\/(privacy|skills|glossary|print)\/?$/);
    if (!match) return null;
    if (match[1] === 'privacy') return { id: 'privacy', viewId: 'privacyView', headingId: 'privacyTitle' };
    if (match[1] === 'skills') return { id: 'skills', viewId: 'skillsView', headingId: 'skillsTitle' };
    if (match[1] === 'glossary') return { id: 'glossary', viewId: 'glossaryView', headingId: 'glossaryTitle' };
    return { id: 'print', viewId: 'moduleView', headingId: 'lessonTitle', print: true };
  }
  function parseCourseRoute(hash) {
    var match = String(hash || '').match(/^#\/module\/([^/?#]+)(?:\/(quiz|print)|\/lesson\/([^/?#]+))?\/?$/);
    if (!match) return null;
    var moduleId = '';
    var sectionId = '';
    try {
      moduleId = decodeURIComponent(match[1]);
      sectionId = match[3] ? decodeURIComponent(match[3]) : '';
    } catch (error) { return null; }
    var module = moduleById(moduleId) || resolveLegacyModule(moduleId, sectionId);
    // A lesson that moved to another module opens there; navigateFromHash then rewrites the hash to the new route.
    if (sectionId && !match[2] && !(module && module.sections.some(function (section) { return section.id === sectionId; }))) module = movedSectionModule(moduleId, sectionId) || module;
    if (!module) return { missingModule: moduleId };
    var steps = moduleSteps(module);
    if (match[2] === 'print') return { module: module, step: steps[0], print: true };
    var step = match[2] === 'quiz' ? steps[steps.length - 1] : steps.find(function (candidate) { return candidate.type === 'lesson' && candidate.id === sectionId; });
    return { module: module, step: step || steps[0], missingLesson: Boolean(sectionId) && !step };
  }
  function adjacentCourseStep(module, step, direction, moduleSequence) {
    var sequence = Array.isArray(moduleSequence) && moduleSequence.includes(module) ? moduleSequence : modules;
    var moduleIndex = sequence.indexOf(module);
    var steps = moduleSteps(module);
    var stepIndex = steps.findIndex(function (candidate) { return candidate.key === step.key; });
    if (direction < 0) {
      if (stepIndex > 0) return { module: module, step: steps[stepIndex - 1] };
      if (moduleIndex <= 0) return null;
      var previousModule = sequence[moduleIndex - 1];
      var previousSteps = moduleSteps(previousModule);
      return { module: previousModule, step: previousSteps[previousSteps.length - 1] };
    }
    if (stepIndex < steps.length - 1) return { module: module, step: steps[stepIndex + 1] };
    if (moduleIndex >= sequence.length - 1) return null;
    var nextModule = sequence[moduleIndex + 1];
    return { module: nextModule, step: moduleSteps(nextModule)[0] };
  }
  function lessonShortcutDirection(event) {
    if (!event || event.repeat || !event.altKey || !event.shiftKey || event.ctrlKey || event.metaKey) return 0;
    if (event.key === 'ArrowLeft') return -1;
    if (event.key === 'ArrowRight') return 1;
    return 0;
  }
  function platformShortcutLabels(platform, maxTouchPoints) {
    var name = String(platform || '').toLowerCase();
    var isApple = /mac|iphone|ipad|ipod/.test(name) || (name === 'macintel' && Number(maxTouchPoints) > 1);
    return isApple ? { command: '⌘ K', alternate: 'Option' } : { command: 'Ctrl K', alternate: 'Alt' };
  }
  function applyPlatformShortcutLabels() {
    var platform = '';
    if (typeof navigator !== 'undefined') {
      platform = navigator.userAgentData && navigator.userAgentData.platform ? navigator.userAgentData.platform : navigator.platform;
      shortcutLabels = platformShortcutLabels(platform, navigator.maxTouchPoints);
    }
    var searchShortcut = $('#searchShortcut');
    if (searchShortcut) {
      searchShortcut.textContent = shortcutLabels.command;
      searchShortcut.setAttribute('aria-label', 'Search shortcut: ' + shortcutLabels.command.replace('⌘', 'Command'));
    }
  }
  function isEditableTarget(target) {
    return Boolean(target && typeof target.closest === 'function' && target.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]'));
  }
  function scrollDocumentToTop() {
    document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
    window.scrollTo(0, 0);
  }
  function resetRouteViewport(focusTarget) {
    if (routeFocusFrame) cancelAnimationFrame(routeFocusFrame);
    if (routeScrollFrame) cancelAnimationFrame(routeScrollFrame);
    var root = document.documentElement;
    root.classList.add('route-scroll-reset');
    scrollDocumentToTop();
    routeFocusFrame = requestAnimationFrame(function () {
      scrollDocumentToTop();
      if (focusTarget && document.contains(focusTarget)) focusTarget.focus({ preventScroll: true });
      routeScrollFrame = requestAnimationFrame(function () {
        scrollDocumentToTop();
        root.classList.remove('route-scroll-reset');
        routeFocusFrame = 0;
        routeScrollFrame = 0;
      });
    });
  }

  // Modules that were split; old links and saved progress map onto their replacements.
  var legacyModuleAliases = { 'first-local-model': ['local-setup', 'hardware-lanes', 'hosting-labs', 'first-local-program'] };
  function resolveLegacyModule(moduleId, sectionId) {
    var aliases = legacyModuleAliases[moduleId];
    if (!aliases) return null;
    var candidates = aliases.map(moduleById).filter(Boolean);
    if (!candidates.length) return null;
    var owner = sectionId ? candidates.find(function (candidate) { return candidate.sections.some(function (section) { return section.id === sectionId; }); }) : null;
    return owner || candidates[0];
  }
  // The module a lesson moved to (course.movedSections, keyed "oldModuleId/sectionId"), or null when the lesson
  // never moved or the recorded target no longer holds it, so an unknown id keeps falling back to the primer.
  function movedSectionModule(moduleId, sectionId) {
    var table = course.movedSections;
    var targetId = table && Object.prototype.hasOwnProperty.call(table, moduleId + '/' + sectionId) ? table[moduleId + '/' + sectionId] : '';
    var target = targetId ? moduleById(targetId) : null;
    return target && target.sections.some(function (section) { return section.id === sectionId; }) ? target : null;
  }
  var quizTypeNames = ['multiple-choice', 'multi-select', 'numeric', 'ordering', 'matching', 'scenario'];
  var quizLevels = ['core', 'stretch', 'expert'];
  function quizQuestionType(question) { return question && quizTypeNames.indexOf(question.type) >= 0 ? question.type : 'multiple-choice'; }
  function quizQuestionLevel(question) { return question && quizLevels.indexOf(question.level) >= 0 ? question.level : 'core'; }
  // The sorted, deduplicated set of quiz levels actually present in a module's question pool (in
  // quizLevels order: core, then stretch, then expert), independent of any lens filter. Used both to
  // record what "the complete question set" means for a module and, in moduleFullPass, as the
  // standard a full-pool attempt must match.
  function poolLevels(module) {
    var pool = module && Array.isArray(module.quiz) ? module.quiz : [];
    var present = {};
    pool.forEach(function (question) { present[quizQuestionLevel(question)] = true; });
    return quizLevels.filter(function (level) { return present[level]; });
  }
  function quizQuestionId(question, index) { return question && typeof question.id === 'string' && question.id ? question.id : String(index); }
  // The learning-objective index a question maps to (question.source.objective, set by the quiz bank
  // — see docs/QUIZ-POOL.md), or null when the question carries no such mapping (for example a fixture
  // used only in tests). Used to carry objective coverage into per-question reporting events.
  function quizQuestionObjective(question) {
    var objective = question && question.source && question.source.objective;
    return Number.isInteger(objective) && objective >= 0 ? objective : null;
  }
  function quizAnswerKey(moduleId, questionId) { return moduleId + ':' + questionId; }
  function quizQuestionById(module, questionId) {
    if (!module || !Array.isArray(module.quiz)) return null;
    var found = null;
    module.quiz.forEach(function (question, index) { if (!found && quizQuestionId(question, index) === String(questionId)) found = question; });
    return found;
  }
  // The number of questions a learner sees in one attempt. course.quizPresentedCount (defined by
  // data/course-data-quiz-bank.js) reads module.quizPresented, clamped to the module's question pool; a
  // fixture module without a loaded quiz bank (as in tests) falls back to the whole pool, matching
  // behaviour from before the pool could be larger than what any attempt presents.
  function presentedCountFor(module) {
    if (course.quizPresentedCount) return course.quizPresentedCount(module);
    return module && Array.isArray(module.quiz) ? module.quiz.length : 0;
  }
  function isIntegerArray(value) { return Array.isArray(value) && value.every(function (entry) { return Number.isInteger(entry); }); }
  function isPermutation(value, length) {
    if (!isIntegerArray(value) || value.length !== length) return false;
    var seen = {};
    return value.every(function (entry) { if (entry < 0 || entry >= length || seen[entry]) return false; seen[entry] = true; return true; });
  }
  function quizOptionCount(question) { return question && Array.isArray(question.options) ? question.options.length : 0; }
  function isValidQuizValue(question, value) {
    // Stored answers are numbers, integer arrays, or small numeric objects; never text a learner typed.
    if (typeof value === 'string' || value === null || value === undefined || typeof value === 'boolean') return false;
    switch (quizQuestionType(question)) {
      case 'multi-select':
        return isIntegerArray(value) && value.length > 0 && value.every(function (entry, index) { return entry >= 0 && entry < quizOptionCount(question) && value.indexOf(entry) === index; });
      case 'numeric':
        return typeof value === 'object' && !Array.isArray(value) && Number.isFinite(value.value);
      case 'ordering':
        return isPermutation(value, quizOptionCount(question));
      case 'matching':
        var left = question.options && Array.isArray(question.options.left) ? question.options.left : [];
        var right = question.options && Array.isArray(question.options.right) ? question.options.right : [];
        return isIntegerArray(value) && value.length === left.length && value.every(function (entry) { return entry >= 0 && entry < right.length; });
      case 'scenario':
        return typeof value === 'object' && !Array.isArray(value) && Number.isInteger(value.answer) && value.answer >= 0 && value.answer < quizOptionCount(question) &&
          Number.isInteger(value.reason) && value.reason >= 0 && value.reason < (Array.isArray(question.reasons) ? question.reasons.length : 0);
      default:
        return Number.isInteger(value) && value >= 0 && value < quizOptionCount(question);
    }
  }
  // Reads a typed numeric answer as a plain decimal number, or NaN when it is anything else (so the
  // answer is not locked and the "Enter a number" message shows). "1,5" is a decimal comma (1.5) when
  // it has one comma, no dot, and not exactly three digits after the comma; "1,234" and "1,234,567.5"
  // are thousands groups. Hex ("0x10"), binary ("0b1"), "Infinity", and text with units are rejected.
  function parseQuizNumber(value) {
    var text = String(value === null || value === undefined ? '' : value).trim();
    if (text.indexOf(',') >= 0) {
      var parts = text.split(',');
      if (parts.length === 2 && text.indexOf('.') < 0 && !/^\d{3}(?!\d)/.test(parts[1])) text = parts[0] + '.' + parts[1];
      else if (/^[+-]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(text)) text = text.replace(/,/g, '');
      else return NaN;
    }
    if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(text)) return NaN;
    return Number(text);
  }
  function sortedNumbers(list) { return list.slice().sort(function (l, r) { return l - r; }); }
  function sameNumbers(left, right) { return left.length === right.length && left.every(function (entry, index) { return entry === right[index]; }); }
  function gradeQuizAnswer(question, value) {
    var grade = { answered: false, correct: false, credit: 0, detail: {} };
    if (!isValidQuizValue(question, value)) return grade;
    grade.answered = true;
    switch (quizQuestionType(question)) {
      case 'multi-select': {
        var expected = sortedNumbers(question.answer || []);
        var chosen = sortedNumbers(value);
        grade.correct = sameNumbers(expected, chosen);
        grade.detail = {
          missed: expected.filter(function (entry) { return chosen.indexOf(entry) < 0; }),
          wrong: chosen.filter(function (entry) { return expected.indexOf(entry) < 0; })
        };
        break;
      }
      case 'numeric': {
        var target = question.answer || {};
        var tolerance = Number.isFinite(target.tolerance) ? Math.abs(target.tolerance) : 0;
        grade.correct = Math.abs(value.value - target.value) <= tolerance + 1e-9;
        grade.detail = { low: target.value - tolerance, high: target.value + tolerance, unit: target.unit || '' };
        break;
      }
      case 'ordering':
        grade.correct = sameNumbers(question.answer || [], value);
        grade.detail = { correctOrder: (question.answer || []).slice() };
        break;
      case 'matching':
        grade.detail = { perLeft: value.map(function (entry, index) { return entry === (question.answer || [])[index]; }) };
        grade.correct = grade.detail.perLeft.every(Boolean);
        break;
      case 'scenario':
        grade.detail = { answerCorrect: value.answer === question.answer, reasonCorrect: value.reason === question.reasonAnswer };
        grade.correct = grade.detail.answerCorrect && grade.detail.reasonCorrect;
        break;
      default:
        grade.correct = value === question.answer;
        grade.detail = { answer: question.answer };
    }
    grade.credit = grade.correct ? 1 : 0;
    return grade;
  }
  // A valid levels string is empty (meaning "unknown", e.g. a record saved before this field existed)
  // or a comma-joined, deduplicated list of known level ids in quizLevels order. Anything else — an
  // unknown id, a duplicate, or the ids out of order — is untrusted and becomes ''. '' is never treated
  // as "the full pool"; moduleFullPass only matches an exact, known levels string.
  function sanitizeQuizLevels(value) {
    if (typeof value !== 'string' || value === '') return '';
    var parts = value.split(',');
    var seen = {};
    for (var index = 0; index < parts.length; index += 1) {
      var part = parts[index];
      if (quizLevels.indexOf(part) < 0 || seen[part]) return '';
      seen[part] = true;
    }
    var canonical = quizLevels.filter(function (level) { return seen[level]; }).join(',');
    return canonical === value ? value : '';
  }
  function normalizeQuizRecord(record, module) {
    if (!record || typeof record !== 'object' || Array.isArray(record) || !module || !Array.isArray(module.quiz)) return null;
    var attempt = Number(record.attempt);
    var answered = Number(record.answered);
    var correct = Number(record.correct);
    var storedTotal = Number(record.total);
    // A record's total is the number of questions presented in that attempt (a lens, or the random
    // draw itself, may show a subset of the module's question pool); it is clamped to the module's
    // current presented count so an old record cannot claim more questions than an attempt ever shows.
    var presentedTotal = presentedCountFor(module);
    var total = Number.isInteger(storedTotal) && storedTotal >= 1 && storedTotal <= presentedTotal ? storedTotal : presentedTotal;
    if (!Number.isInteger(attempt) || attempt < 1 || !Number.isInteger(answered) || !Number.isInteger(correct)) return null;
    if (answered < 0 || answered > total || correct < 0 || correct > answered) return null;
    var updatedAt = typeof record.updatedAt === 'string' && Number.isFinite(Date.parse(record.updatedAt)) ? record.updatedAt : '';
    var levels = sanitizeQuizLevels(record.levels);
    return { moduleId: module.id, attempt: attempt, answered: answered, correct: correct, total: total, updatedAt: updatedAt, levels: levels };
  }
  function quizResultFor(module, answers, questions) {
    var list = Array.isArray(questions) ? questions : (module && Array.isArray(module.quiz) ? module.quiz : []);
    var result = { answered: 0, correct: 0, total: list.length };
    if (!module) return result;
    var credit = 0;
    list.forEach(function (question, index) {
      var chosen = answers && answers[quizAnswerKey(module.id, quizQuestionId(question, index))];
      var grade = gradeQuizAnswer(question, chosen);
      if (!grade.answered) return;
      result.answered += 1;
      credit += grade.credit;
    });
    result.correct = Math.min(result.answered, Math.round(credit));
    return result;
  }
  function quizRecordFor(module, answers, attempt, updatedAt, questions, levels) {
    var result = quizResultFor(module, answers, questions);
    return {
      moduleId: module.id,
      attempt: Math.max(1, Number.isInteger(attempt) ? attempt : 1),
      answered: result.answered,
      correct: result.correct,
      total: result.total,
      updatedAt: updatedAt || new Date().toISOString(),
      levels: typeof levels === 'string' ? levels : ''
    };
  }
  // Per-question detail for one attempt: for each presented question, its stable id, module id,
  // question type, whether it was answered, the learner's stored response value (never text — see
  // isValidQuizValue: stored answers are only numbers, integer arrays, or small numeric objects, and
  // an unanswered question reports response: null), whether it graded correct, and the objective index
  // it maps to. This backs the 'quiz-interactions' learning event (emitted alongside the existing
  // aggregate 'quiz-result' event by recordQuizResult) so an LMS or a Learning Record Store can report
  // item-level results without ever seeing question or option text.
  function quizInteractionsFor(module, answers, questions) {
    var list = Array.isArray(questions) ? questions : (module && Array.isArray(module.quiz) ? module.quiz : []);
    if (!module) return [];
    return list.map(function (question, index) {
      var id = quizQuestionId(question, index);
      var chosen = answers && answers[quizAnswerKey(module.id, id)];
      var grade = gradeQuizAnswer(question, chosen);
      return {
        id: id,
        moduleId: module.id,
        type: quizQuestionType(question),
        answered: grade.answered,
        response: grade.answered ? chosen : null,
        correct: grade.correct,
        objective: quizQuestionObjective(question)
      };
    });
  }
  function pruneQuizAnswers(answers, moduleList) {
    var list = Array.isArray(moduleList) ? moduleList : modules;
    var output = {};
    if (!answers || typeof answers !== 'object' || Array.isArray(answers)) return output;
    Object.keys(answers).forEach(function (key) {
      var separator = key.indexOf(':');
      if (separator < 0) return;
      var module = list.find(function (candidate) { return candidate.id === key.slice(0, separator); });
      var question = quizQuestionById(module, key.slice(separator + 1));
      if (question && isValidQuizValue(question, answers[key])) output[key] = answers[key];
    });
    return output;
  }
  function migrateProgressV1(legacy, moduleList) {
    // Version 1 keyed answers by question position; version 2 keys them by stable question id.
    var list = Array.isArray(moduleList) ? moduleList : modules;
    var output = { version: 2, done: {}, answers: {}, results: {}, history: [], attempts: {}, position: null };
    if (!legacy || typeof legacy !== 'object' || Array.isArray(legacy)) return output;
    ['done', 'results', 'attempts'].forEach(function (field) {
      if (legacy[field] && typeof legacy[field] === 'object' && !Array.isArray(legacy[field])) output[field] = Object.assign({}, legacy[field]);
    });
    if (Array.isArray(legacy.history)) output.history = legacy.history.slice();
    if (legacy.position && typeof legacy.position === 'object' && !Array.isArray(legacy.position)) output.position = legacy.position;
    Object.keys(legacyModuleAliases).forEach(function (oldId) {
      var aliases = legacyModuleAliases[oldId];
      if (output.done[oldId]) aliases.forEach(function (id) { output.done[id] = true; });
      delete output.done[oldId];
      ['results', 'attempts'].forEach(function (field) {
        if (output[field][oldId] !== undefined) {
          if (output[field][aliases[0]] === undefined) output[field][aliases[0]] = field === 'results' && output[field][oldId] && typeof output[field][oldId] === 'object' ? Object.assign({}, output[field][oldId], { moduleId: aliases[0] }) : output[field][oldId];
          delete output[field][oldId];
        }
      });
      output.history = output.history.map(function (record) {
        return record && record.moduleId === oldId ? Object.assign({}, record, { moduleId: aliases[0] }) : record;
      });
      if (output.position && output.position.moduleId === oldId) output.position = null;
    });
    var answers = legacy.answers && typeof legacy.answers === 'object' && !Array.isArray(legacy.answers) ? legacy.answers : {};
    Object.keys(answers).forEach(function (key) {
      var separator = key.indexOf(':');
      if (separator < 0) return;
      var moduleId = key.slice(0, separator);
      var index = Number(key.slice(separator + 1));
      var module = list.find(function (candidate) { return candidate.id === moduleId; });
      if (!module || !Array.isArray(module.quiz) || !Number.isInteger(index) || !module.quiz[index]) return;
      var question = module.quiz[index];
      if (!isValidQuizValue(question, answers[key])) return;
      output.answers[quizAnswerKey(moduleId, quizQuestionId(question, index))] = answers[key];
    });
    return output;
  }
  // A random value made once per browser and kept in the local progress record. It is mixed into the
  // quiz draw so two learners' first attempts at a module draw different questions. It identifies
  // nothing and never leaves the browser: it is not part of any learning event or export, and it is
  // discarded with the rest of the course history (a cleared history draws afresh). Without browser
  // storage it lives only as long as the page, exactly like the attempt counter.
  var drawSaltPattern = /^[0-9a-f]{16}$/;
  function makeDrawSalt() {
    var bytes = [];
    var cryptoObject = typeof window !== 'undefined' && window.crypto && typeof window.crypto.getRandomValues === 'function' ? window.crypto : null;
    if (cryptoObject) {
      var buffer = new Uint8Array(8);
      cryptoObject.getRandomValues(buffer);
      for (var index = 0; index < buffer.length; index += 1) bytes.push(buffer[index]);
    } else {
      for (var fallbackIndex = 0; fallbackIndex < 8; fallbackIndex += 1) bytes.push(Math.floor(Math.random() * 256));
    }
    return bytes.map(function (byte) { return (byte < 16 ? '0' : '') + byte.toString(16); }).join('');
  }
  function quizDrawSalt() {
    if (!drawSaltPattern.test(state.drawSalt)) {
      state.drawSalt = makeDrawSalt();
      saveState();
    }
    return state.drawSalt;
  }
  function quizAttemptNumber(moduleId) {
    var saved = Number(state.attempts[moduleId]);
    var latest = state.history.reduce(function (maximum, record) {
      return record.moduleId === moduleId ? Math.max(maximum, record.attempt) : maximum;
    }, 0);
    var current = state.results[moduleId] ? state.results[moduleId].attempt : 0;
    return Math.max(1, Number.isInteger(saved) ? saved : 0, latest, current);
  }
  // The share of presented questions that must be correct, with every one answered, to pass a module.
  // The quiz-result learning event carries the verdict computed from it, so LMS adapters never repeat it.
  var quizPassFraction = 0.8;
  function recordPasses(record) {
    return Boolean(record) && record.total > 0 && record.answered === record.total && (record.correct / record.total) >= quizPassFraction;
  }
  function recordFullPasses(record, module) {
    return recordPasses(record) && record.levels === poolLevels(module).join(',');
  }
  // answeredQuestionId (optional) names the one question just checked, so the quiz-interactions event
  // reports only that question; without it the event carries the whole presented list.
  function recordQuizResult(module, answeredQuestionId) {
    var attempt = quizAttemptNumber(module.id);
    var levels = activeQuizLevels(module).join(',');
    var questions = presentedQuizQuestions(module);
    var record = quizRecordFor(module, state.answers, attempt, undefined, questions, levels);
    state.attempts[module.id] = attempt;
    state.results[module.id] = record;
    var existingIndex = state.history.findIndex(function (entry) { return entry.moduleId === module.id && entry.attempt === attempt; });
    // A pass is never replaced by a weaker record for the same attempt. Switching learning lens after
    // a pass redraws the questions, so one more checked answer can produce a non-passing record (or a
    // lens-filtered pass over a full-pool pass); the history keeps the earlier pass so gating and
    // moduleFullPass stay correct, while state.results still shows the attempt in progress.
    var existing = existingIndex >= 0 ? state.history[existingIndex] : null;
    var keepExisting = Boolean(existing) && ((recordPasses(existing) && !recordPasses(record)) || (recordFullPasses(existing, module) && !recordFullPasses(record, module)));
    if (existingIndex >= 0) { if (!keepExisting) state.history[existingIndex] = record; } else state.history.push(record);
    state.history = state.history.slice(-quizHistoryLimit);
    emitLearningEvent({ type: 'quiz-result', moduleId: module.id, moduleTitle: module.title, attempt: record.attempt, answered: record.answered, correct: record.correct, total: record.total, complete: record.total > 0 && record.answered === record.total, passed: recordPasses(record), updatedAt: record.updatedAt, levels: record.levels });
    // A richer, per-question event for LMS cmi.interactions / xAPI item-level reporting (see
    // lms-adapters.js). Carries only stable ids, the graded response value, and the objective index —
    // never question or option text — plus this attempt's levels so a consumer can tell a full-pool
    // attempt from a lens-filtered one.
    emitLearningEvent({ type: 'quiz-interactions', moduleId: module.id, moduleTitle: module.title, attempt: record.attempt, updatedAt: record.updatedAt, levels: record.levels, interactions: quizInteractionsFor(module, state.answers, questions).filter(function (item) { return !answeredQuestionId || item.id === answeredQuestionId; }) });
    return record;
  }
  function startNewQuizAttempt(module) {
    var previousAttempt = quizAttemptNumber(module.id);
    Object.keys(state.answers).forEach(function (key) {
      if (key.indexOf(module.id + ':') === 0) delete state.answers[key];
    });
    delete state.results[module.id];
    state.attempts[module.id] = previousAttempt + 1;
    saveState();
  }
  function formatHistoryTime(value) {
    if (!value || !Number.isFinite(Date.parse(value))) return 'Saved in this browser';
    return new Date(value).toLocaleString();
  }

  // A module is passed once any recorded attempt — the current in-progress record or a past history
  // entry — answered every presented question and scored at least 80%. This mirrors the existing
  // completion rule (see the course-history summary) and never re-locks a module after a later retry.
  function modulePassed(module, results, history) {
    if (!module || !Array.isArray(module.quiz) || !module.quiz.length) return true;
    var passes = recordPasses;
    if (passes(results && results[module.id])) return true;
    return (history || []).some(function (record) { return record && record.moduleId === module.id && passes(record); });
  }
  // A stricter standard than modulePassed: true only when some attempt both passes the 80% rule and
  // was taken against the module's complete question pool (every level poolLevels(module) contains),
  // not a lens-filtered subset. A record saved before the levels field existed has levels === '' and
  // can never match a non-empty pool standard, so legacy records never earn a full-course pass. modulePassed
  // itself is untouched — gating stays lenient so a lens-filtered learner is never locked out.
  function moduleFullPass(module, results, history) {
    if (!module || !Array.isArray(module.quiz) || !module.quiz.length) return true;
    var fullPoolLevels = poolLevels(module).join(',');
    var hasFullPass = function (record) {
      return recordPasses(record) && record.levels === fullPoolLevels;
    };
    if (hasFullPass(results && results[module.id])) return true;
    return (history || []).some(function (record) { return record && record.moduleId === module.id && hasFullPass(record); });
  }
  // Gating only: a module is also unlocked when the one-time restructure migration recorded an inherited pass
  // for it. That is deliberately not a passed knowledge check, so counts, history, and completion notes keep
  // using modulePassed.
  function moduleUnlocked(module, results, history) {
    return modulePassed(module, results, history) || Boolean(module && state.inheritedPasses.indexOf(module.id) >= 0);
  }
  function firstUnpassedModuleIndex(moduleList, results, history) {
    var list = Array.isArray(moduleList) ? moduleList : [];
    for (var index = 0; index < list.length; index += 1) {
      if (!moduleUnlocked(list[index], results, history)) return index;
    }
    return -1;
  }
  function gatedModuleRedirect(module) {
    var visible = activeModules();
    var moduleIndex = visible.indexOf(module);
    if (moduleIndex < 0) return null;
    var lockIndex = firstUnpassedModuleIndex(visible, state.results, state.history);
    if (lockIndex < 0 || moduleIndex <= lockIndex) return null;
    var blockedModule = visible[lockIndex];
    var steps = moduleSteps(blockedModule);
    return { module: blockedModule, step: steps[steps.length - 1] };
  }

  function loadState() {
    if (!state.storageAvailable) return;
    try {
      var raw = localStorage.getItem(progressKey);
      var stored = raw ? JSON.parse(raw) : null;
      var migrated = false;
      if (!stored || typeof stored !== 'object' || Array.isArray(stored)) {
        var legacyRaw = localStorage.getItem(legacyProgressKey);
        var legacy = legacyRaw ? JSON.parse(legacyRaw) : null;
        stored = migrateProgressV1(legacy, modules);
        migrated = Boolean(legacy);
      }
      state.done = stored.done && typeof stored.done === 'object' && !Array.isArray(stored.done) ? stored.done : {};
      state.answers = pruneQuizAnswers(stored.answers, modules);
      state.results = {};
      if (stored.results && typeof stored.results === 'object' && !Array.isArray(stored.results)) {
        Object.keys(stored.results).forEach(function (moduleId) {
          var module = moduleById(moduleId);
          var record = normalizeQuizRecord(stored.results[moduleId], module);
          if (record) state.results[moduleId] = record;
        });
      }
      state.history = (Array.isArray(stored.history) ? stored.history : []).map(function (record) {
        return normalizeQuizRecord(record, record && moduleById(record.moduleId));
      }).filter(Boolean).slice(-quizHistoryLimit);
      state.attempts = {};
      if (stored.attempts && typeof stored.attempts === 'object' && !Array.isArray(stored.attempts)) {
        Object.keys(stored.attempts).forEach(function (moduleId) {
          var attempt = Number(stored.attempts[moduleId]);
          if (moduleById(moduleId) && Number.isInteger(attempt) && attempt > 0) state.attempts[moduleId] = attempt;
        });
      }
      state.position = stored.position && typeof stored.position === 'object' && !Array.isArray(stored.position) ? stored.position : null;
      // A resume position inside a lesson that moved modules follows the lesson, so Continue lands on it.
      var movedTarget = state.position && typeof state.position.stepKey === 'string' && state.position.stepKey.indexOf('lesson:') === 0 ? movedSectionModule(state.position.moduleId, state.position.stepKey.slice(7)) : null;
      if (movedTarget) state.position = { moduleId: movedTarget.id, stepKey: state.position.stepKey };
      var hadRecord = Boolean(raw) || migrated;
      var structure = Number(stored.structure);
      var hasMarker = Number.isInteger(structure) && structure >= 1;
      state.structure = hasMarker ? structure : courseStructureVersion;
      state.inheritedPasses = Array.isArray(stored.inherited) ? stored.inherited.filter(function (id, index, all) { return typeof id === 'string' && moduleById(id) && all.indexOf(id) === index; }) : [];
      var restructured = false;
      if (hadRecord && !hasMarker) restructured = inheritRestructurePasses();
      state.drawSalt = typeof stored.salt === 'string' && drawSaltPattern.test(stored.salt) ? stored.salt : '';
      if (migrated || restructured || (hadRecord && !hasMarker)) {
        saveState();
        try { localStorage.removeItem(legacyProgressKey); } catch (removeError) { /* The old record is harmless if it cannot be removed. */ }
      }
    } catch (error) {
      state.done = {};
      state.answers = {};
      state.results = {};
      state.history = [];
      state.attempts = {};
      state.position = null;
      state.drawSalt = '';
      state.inheritedPasses = [];
      state.structure = courseStructureVersion;
    }
  }
  // One-time migration for a progress record made before the restructure: a learner who passed the module a new
  // module grew out of (course.moduleOrigins) and has no result of their own for the new one keeps their place
  // in the sequence. Returns whether any pass was recorded. It does not count as a passed knowledge check.
  function inheritRestructurePasses() {
    var origins = course.moduleOrigins || {};
    var added = false;
    Object.keys(origins).forEach(function (moduleId) {
      var module = moduleById(moduleId);
      var origin = moduleById(origins[moduleId]);
      if (!module || !origin || state.inheritedPasses.indexOf(moduleId) >= 0) return;
      var hasOwnResult = Boolean(state.results[moduleId]) || state.history.some(function (record) { return record.moduleId === moduleId; });
      if (hasOwnResult || !modulePassed(origin, state.results, state.history)) return;
      state.inheritedPasses.push(moduleId);
      added = true;
    });
    return added;
  }
  function loadPersonaPreference() {
    if (!state.storageAvailable) return;
    try {
      var stored = JSON.parse(localStorage.getItem(personaKey) || '{}');
      var profile = profileById(stored.personaId);
      state.personaId = profile && profile.selectable !== false ? profile.id : '';
      state.pathOnly = Boolean(state.personaId && stored.pathOnly !== false);
      state.fullDetail = Boolean(stored.fullDetail);
    } catch (error) {
      state.personaId = '';
      state.pathOnly = false;
      state.fullDetail = false;
    }
  }
  function savePersonaPreference() {
    if (!state.storageAvailable) return;
    try { localStorage.setItem(personaKey, JSON.stringify({ personaId: state.personaId, pathOnly: state.pathOnly, fullDetail: state.fullDetail })); } catch (error) { /* Storage can be unavailable. */ }
  }
  function saveState() {
    if (!state.storageAvailable) return;
    try { localStorage.setItem(progressKey, JSON.stringify({ version: 2, done: state.done, answers: state.answers, results: state.results, history: state.history, attempts: state.attempts, position: state.position, salt: state.drawSalt, structure: state.structure, inherited: state.inheritedPasses })); } catch (error) { /* Storage can be unavailable. */ }
  }
  function completedCount(moduleList) { return (moduleList || modules).filter(function (module) { return Boolean(state.done[module.id]); }).length; }
  function stepWeight(module, step) {
    if (step.type === 'quiz') return Math.max(8, 1.5 * presentedCountFor(module));
    var section = step.section || {};
    var words = String(section.body || '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
    var codeBlocks = (String(section.body || '').match(/<pre/g) || []).length;
    var tableRows = section.table && Array.isArray(section.table.rows) ? section.table.rows.length : 0;
    return words / 180 + codeBlocks * 3 + (section.lab ? 8 : 0) + (section.diagram ? 6 : 0) + (section.figure ? 1 : 0) + (section.equations ? section.equations.length * 4 : 0) + tableRows * 0.3;
  }
  function estimateStepMinutes(module, step) {
    // Shares the module's authored duration across its steps by content weight; an estimate, not a measurement.
    var steps = moduleSteps(module);
    var total = steps.reduce(function (sum, candidate) { return sum + stepWeight(module, candidate); }, 0);
    var moduleMinutes = courseDurationMinutes([module]);
    if (!total || !moduleMinutes) return 0;
    var minutes = moduleMinutes * stepWeight(module, step) / total;
    return Math.max(5, Math.round(minutes / 5) * 5);
  }
  function courseDurationMinutes(moduleList) {
    return (moduleList || modules).reduce(function (total, module) {
      var match = String(module.duration || '').match(/(\d+)\s*min/i);
      return total + (match ? Number(match[1]) : 0);
    }, 0);
  }
  function formatCourseDuration(minutes) {
    var hours = Math.floor(minutes / 60);
    var remainder = minutes % 60;
    return hours + 'h' + (remainder ? ' ' + remainder + 'm' : '');
  }
  function progressPercent() {
    var visible = activeModules();
    return visible.length ? Math.round((completedCount(visible) / visible.length) * 100) : 0;
  }
  function updateProgress() {
    var percent = progressPercent();
    var profile = selectedProfile();
    var label = $('#navProgress');
    var bar = $('#globalProgress');
    var progressLabel = $('#progressLabel');
    var visible = activeModules();
    if (progressLabel) progressLabel.textContent = profile && state.pathOnly ? 'Path modules complete' : 'Modules complete';
    if (label) label.textContent = completedCount(visible) + ' of ' + visible.length;
    if (bar) {
      bar.style.width = percent + '%';
      bar.parentElement.setAttribute('aria-valuenow', String(percent));
      bar.parentElement.setAttribute('aria-label', profile && state.pathOnly ? profile.name + ' path progress' : 'Course progress');
    }
  }

  // Find the primer that first teaches an assumed-knowledge phrase, using the same term table the glossary reads.
  function primerPointerFor(text, glossary) {
    var needle = String(text || '').toLowerCase();
    var best = null;
    (glossary || []).forEach(function (entry) {
      var term = entry.term.toLowerCase();
      if (term.length < 3 || needle.indexOf(term) < 0) return;
      if (!best || term.length > best.term.length) best = entry;
    });
    return best;
  }
  var readinessChecklistCache = {};
  function readinessChecklistMarkup(profile, idPrefix, glossary) {
    // A profile's assumed-knowledge list and the glossary it is matched against are both static for
    // the life of the page, so the same (profile, idPrefix) pair always produces the same markup.
    var cacheKey = (profile ? profile.id : '') + '|' + idPrefix;
    if (Object.prototype.hasOwnProperty.call(readinessChecklistCache, cacheKey)) return readinessChecklistCache[cacheKey];
    var items = (profile && profile.assumedKnowledge) || [];
    var markup;
    if (!items.length) {
      markup = '<p>No prior artificial-intelligence knowledge is assumed.</p>';
    } else {
      var rows = items.map(function (item, index) {
        var pointer = primerPointerFor(item, glossary);
        var module = pointer && pointer.modules && pointer.modules[0];
        var checkboxId = 'ready-' + idPrefix + '-' + index;
        var hint = module ? '<small class="readiness-primer-hint"><a href="#/module/' + encodeURIComponent(module.id) + '/lesson/primer">Taught in the ' + escapeHtml(module.title) + ' primer</a></small>' : '';
        return '<li><label for="' + checkboxId + '"><input type="checkbox" id="' + checkboxId + '"><span>' + escapeHtml(item) + '</span></label>' + hint + '</li>';
      }).join('');
      markup = '<p><strong>Am I ready?</strong> Check off what you already know; these boxes are not saved, and anything else is explained in the lessons.</p><ul class="readiness-list">' + rows + '</ul>';
    }
    readinessChecklistCache[cacheKey] = markup;
    return markup;
  }
  function personaPreviewCardMarkup(profile, glossary) {
    var recommended = modules.filter(function (module) { return (profile.recommendedModules || []).includes(module.id); });
    var minutes = courseDurationMinutes(recommended);
    var condensedTitles = (profile.condensedModules || []).map(function (id) {
      var module = moduleById(id);
      return module ? module.title : id;
    });
    var condensedText = condensedTitles.length ? condensedTitles.join(', ') : 'Nothing; every recommended module keeps its full explanation.';
    return '<li class="persona-preview-card">' +
      '<h3>' + escapeHtml(profile.name) + '</h3>' +
      '<p class="persona-preview-for"><strong>Who it is for:</strong> ' + escapeHtml(profile.startingPoint) + '</p>' +
      '<p class="persona-preview-stats"><strong>' + recommended.length + '</strong> modules · about ' + escapeHtml(formatCourseDuration(minutes)) + '</p>' +
      '<p class="persona-preview-condensed"><strong>Condensed:</strong> ' + escapeHtml(condensedText) + '</p>' +
      readinessChecklistMarkup(profile, 'preview-' + slug(profile.id), glossary) +
      '<button class="btn ghost" type="button" data-persona-action="use-lens" data-persona-id="' + escapeHtml(profile.id) + '">Use this lens</button>' +
      '</li>';
  }
  function personaPreviewMarkup() {
    var selectable = personaProfiles.filter(function (profile) { return profile.selectable !== false; });
    if (!selectable.length) return '';
    var glossary = glossaryEntries();
    return '<details class="persona-preview" id="personaPreview"><summary>Preview each lens before choosing</summary><ul class="persona-preview-list">' +
      selectable.map(function (profile) { return personaPreviewCardMarkup(profile, glossary); }).join('') + '</ul></details>';
  }
  function personaOptionsMarkup() {
    var groups = personaCatalog.groups || [];
    var options = '<option value="">Full course — no learning lens</option>';
    groups.forEach(function (group) {
      var profiles = personaProfiles.filter(function (profile) { return profile.selectable !== false && profile.group === group.id; });
      if (!profiles.length) return;
      options += '<optgroup label="' + escapeHtml(group.label) + '">' + profiles.map(function (profile) {
        return '<option value="' + escapeHtml(profile.id) + '">' + escapeHtml(profile.name) + '</option>';
      }).join('') + '</optgroup>';
    });
    return options;
  }
  var personaControlsSignature = null;
  function renderPersonaControls() {
    var profile = selectedProfile();
    // Everything this function writes is a pure function of (profile, pathOnly, fullDetail); when a
    // caller (choosePersona, then navigateFromHash's renderOverview) invokes it twice in a row with
    // no state change in between, the second call is a no-op instead of rebuilding the same markup.
    var signature = (profile ? profile.id : '') + '|' + (state.pathOnly ? 1 : 0) + '|' + (state.fullDetail ? 1 : 0);
    if (signature === personaControlsSignature) return;
    personaControlsSignature = signature;
    var optionMarkup = personaOptionsMarkup();
    [$('#personaSelect'), $('#personaSelectSidebar')].forEach(function (select) {
      if (!select) return;
      if (select.dataset.ready !== 'true') { select.innerHTML = optionMarkup; select.dataset.ready = 'true'; }
      select.value = profile ? profile.id : '';
    });
    document.documentElement.dataset.persona = profile ? profile.id : 'full-course';
    document.documentElement.dataset.density = profile ? profile.density : 'full';
    var title = $('#learningPathTitle');
    var summary = $('#learningPathSummary');
    var assumptions = $('#learningPathAssumptions');
    var sidebarSummary = $('#personaSidebarSummary');
    var pathToggle = $('#pathToggle');
    var detailToggle = $('#detailToggle');
    if (!profile) {
      if (title) title.textContent = 'Full course — no learning lens';
      if (summary) summary.textContent = 'Follow all ' + modules.length + ' modules in order with every definition, example, equation, lab, and safety boundary visible.';
      if (assumptions) assumptions.innerHTML = '<p>No prior artificial-intelligence knowledge is assumed.</p>';
      if (sidebarSummary) sidebarSummary.textContent = 'All ' + modules.length + ' modules with full explanations.';
    } else {
      if (title) title.textContent = profile.name + ' learning lens';
      if (summary) summary.textContent = profile.goal + ' ' + profile.short;
      if (assumptions) assumptions.innerHTML = readinessChecklistMarkup(profile, 'active', glossaryEntries());
      if (sidebarSummary) sidebarSummary.textContent = state.pathOnly ? (profile.recommendedModules || []).length + '-module recommended path.' : 'Lens active across the full course.';
    }
    if (pathToggle) {
      pathToggle.hidden = !profile;
      pathToggle.textContent = state.pathOnly ? 'Show complete course' : 'Show recommended path';
    }
    if (detailToggle) {
      detailToggle.hidden = !profile || !(profile.condensedModules || []).length;
      detailToggle.textContent = state.fullDetail ? 'Use condensed recaps' : 'Use full explanations';
    }
    var previewWrap = $('#personaPreviewWrap');
    if (previewWrap && previewWrap.dataset.ready !== 'true') {
      previewWrap.innerHTML = personaPreviewMarkup();
      previewWrap.dataset.ready = 'true';
    }
  }
  function choosePersona(personaId) {
    var profile = profileById(personaId);
    state.personaId = profile && profile.selectable !== false ? profile.id : '';
    state.pathOnly = Boolean(state.personaId);
    state.fullDetail = false;
    savePersonaPreference();
    renderPersonaControls();
    navigateFromHash();
  }

  var navigationSignature = null;
  function renderNavigation() {
    var nav = $('#courseNav');
    if (!nav) return;
    var visible = activeModules();
    var currentModule = state.current && moduleById(state.current);
    if (currentModule && !visible.includes(currentModule)) {
      var visibleIds = new Set(visible.map(function (module) { return module.id; }).concat(currentModule.id));
      visible = modules.filter(function (module) { return visibleIds.has(module.id); });
    }
    var pathOnly = Boolean(selectedProfile() && state.pathOnly);
    nav.setAttribute('aria-label', pathOnly ? 'Recommended path modules' : 'Modules');
    var lockIndex = firstUnpassedModuleIndex(visible, state.results, state.history);
    // The rendered markup is a pure function of the visible module list, each one's done flag, which
    // module/step is current (state.step feeds the active item's href), the lock boundary, and the
    // path-only label; skip the full innerHTML rebuild when none of those changed since the last render.
    var signature = visible.map(function (module) { return module.id + ':' + (state.done[module.id] ? 1 : 0); }).join(',') +
      '|' + state.current + '|' + state.step + '|' + lockIndex + '|' + (pathOnly ? 1 : 0);
    var positionModule = state.position && moduleById(state.position.moduleId);
    var anchorModule = currentModule || (positionModule && visible.includes(positionModule) ? positionModule : null) || visible[lockIndex >= 0 ? lockIndex : 0];
    var openPart = anchorModule ? anchorModule.level : '';
    signature += '|' + openPart;
    var passedCurrent = Boolean(currentModule && modulePassed(currentModule, state.results, state.history));
    signature += '|' + (passedCurrent ? 1 : 0);
    if (signature !== navigationSignature) {
      navigationSignature = signature;
      nav.innerHTML = courseNavMarkup(visible, { current: state.current, step: state.step, lockIndex: lockIndex, done: state.done, openPart: openPart });
      renderShellNavigation(visible, currentModule, lockIndex, openPart, passedCurrent);
    }
    renderRail(currentModule ? moduleTimelineMarkup(currentModule, { step: state.step, passed: passedCurrent }) : '');
    updateProgress();
    updateRunningHead(currentModule, state.step);
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(revealCurrentInRail);
  }
  // The option E shell around the canonical contents rail: part links in the top bar, the current module's
  // steps in the sidebar and in the right-hand timeline, and an "All modules" section that holds the
  // complete contents (#courseNav) on every page. Every list comes from the same data and locking rule as
  // courseNavMarkup; nothing here is stored.
  var allModulesMode = null;
  function renderShellNavigation(visible, currentModule, lockIndex, openPart, passedCurrent) {
    var parts = $('#partLinks');
    if (parts) parts.innerHTML = partLinksMarkup(visible, { currentPart: openPart, lockIndex: lockIndex });
    var moduleIndex = currentModule ? visible.indexOf(currentModule) : -1;
    var neighbour = function (offset) {
      var index = moduleIndex + offset;
      var module = moduleIndex >= 0 ? visible[index] : null;
      return module ? { module: module, locked: lockIndex >= 0 && index > lockIndex } : null;
    };
    var moduleNav = $('#moduleNav');
    if (moduleNav) {
      moduleNav.hidden = !currentModule;
      moduleNav.innerHTML = currentModule ? moduleNavMarkup(currentModule, { step: state.step, passed: passedCurrent, previous: neighbour(-1), next: neighbour(1) }) : '';
    }
    // "All modules" starts open off the lesson pages (where it is the whole sidebar) and closed on them;
    // a learner's own toggle is kept until they move between those two kinds of page.
    var allModules = $('#allModules');
    var mode = currentModule ? 'module' : 'site';
    if (allModules && mode !== allModulesMode) { allModules.open = !currentModule; allModulesMode = mode; }
  }
  // The right rail: a timeline (the module's steps on lesson pages, the course's parts on the contents
  // page) and, on lesson pages, "On this page". Empty markup hides the rail.
  function renderRail(timelineMarkup, label) {
    var timeline = $('#moduleTimeline');
    if (timeline) { timeline.innerHTML = timelineMarkup; timeline.setAttribute('aria-label', label || 'Steps in this module'); }
    var shell = $('.main-shell');
    if (shell) shell.classList.toggle('has-page-rail', Boolean(timelineMarkup));
    var rail = $('#pageRail');
    if (rail) rail.hidden = !timelineMarkup;
  }
  // The contents page's rail: the course map as a timeline of parts, from the same statuses as the
  // course-map strip (passed knowledge checks in words, "you are here" on the resume part). Pure string function.
  function partTimelineMarkup(visible, statuses, herePart) {
    return '<h2 class="rail-title">Course progress</h2><ol class="timeline">' + courseParts(visible).map(function (part) {
      var passed = part.modules.filter(function (module) { return statuses[module.id] === 'passed'; }).length;
      var here = part.name === herePart;
      return '<li' + (here ? ' aria-current="step"' : '') + '><a href="#toc-part-' + part.number + '"><strong>Part ' + part.number + ': ' + escapeHtml(part.name) + '</strong><small>' + moduleRangeLabel(part.modules) + ' · ' + passed + ' of ' + part.modules.length + ' passed' + (here ? ' · you are here' : '') + '</small></a></li>';
    }).join('') + '</ol>';
  }
  // One link per course part, in course order, for the top bar. A part link opens the first module of that
  // part the learner may open under the quiz gate (lockIndex, as in the contents rail), or that part's group
  // on the contents page when every module in it is still locked. Pure string function.
  function partLinksMarkup(visible, info) {
    var options = info || {};
    var lockIndex = Number.isInteger(options.lockIndex) ? options.lockIndex : -1;
    return courseParts(visible).map(function (part) {
      var first = part.modules[0];
      var open = lockIndex < 0 || visible.indexOf(first) <= lockIndex;
      var current = part.name === options.currentPart;
      return '<li><a class="part-link" href="' + (open ? moduleStartRoute(first) : '#toc-part-' + part.number) + '"' + (current ? ' aria-current="true"' : '') + '><span class="part-ring" aria-hidden="true"></span><span class="sr-only">Part ' + part.number + ': </span>' + escapeHtml(part.name) + '</a></li>';
    }).join('');
  }
  var tickGlyphMarkup = '<svg class="step-tick" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  // The sidebar's section for the module being read: its steps (quiz included), the neighbouring modules
  // and their lock state. There is no per-lesson completion record, so only the knowledge check carries a
  // tick, once it is passed. A locked neighbour is plain text with the lock glyph, never a link.
  function moduleNavMarkup(module, info) {
    var options = info || {};
    var steps = moduleSteps(module);
    var items = steps.map(function (step) {
      var here = step.key === options.step;
      var passed = step.type === 'quiz' && options.passed;
      return '<li><a class="module-step" href="' + stepRoute(module, step) + '"' + (here ? ' aria-current="page"' : '') + '><span class="module-step-number">' + stepCode(module, step) + '</span><span class="module-step-title">' + escapeHtml(step.title) + '</span>' +
        (passed ? tickGlyphMarkup + '<span class="sr-only"> (passed)</span>' : '') + '</a></li>';
    }).join('');
    var neighbour = function (entry, label) {
      if (!entry) return '';
      var text = '<small>' + label + '</small>' + entry.module.number + ' ' + escapeHtml(entry.module.title);
      return entry.locked ? '<p class="module-neighbour is-locked">' + text + lockGlyphMarkup + '</p>' : '<a class="module-neighbour" href="' + moduleStartRoute(entry.module) + '">' + text + '</a>';
    };
    var neighbours = neighbour(options.previous, 'Previous module') + neighbour(options.next, 'Next module');
    return '<p class="module-nav-label" id="moduleNavLabel">Module ' + module.number + ' · ' + escapeHtml(module.title) + '</p><ol class="module-steps" aria-labelledby="moduleNavLabel">' + items + '</ol>' +
      (neighbours ? '<div class="module-neighbours">' + neighbours + '</div>' : '');
  }
  // The right-hand timeline: the same steps with ring markers, "you are here", and the per-step time
  // estimate the lesson header shows (estimateStepMinutes). Pure string function.
  function moduleTimelineMarkup(module, info) {
    var options = info || {};
    return '<h2 class="rail-title">In this module</h2><ol class="timeline">' + moduleSteps(module).map(function (step) {
      var here = step.key === options.step;
      var note = here ? 'you are here' : (step.type === 'quiz' && options.passed ? 'passed' : 'about ' + estimateStepMinutes(module, step) + ' min');
      return '<li' + (here ? ' aria-current="step"' : '') + '><a href="' + stepRoute(module, step) + '"><strong>' + stepCode(module, step) + ' ' + escapeHtml(step.title) + '</strong><small>' + note + '</small></a></li>';
    }).join('') + '</ol>';
  }
  // "On this page" entries from the rendered headings (see collectPageHeadings). Each entry is
  // { id, text, level, version }; version names the lesson region (plain or full) that holds the heading,
  // so a link into the hidden version can switch to it. Pure string function.
  function pageTocMarkup(entries) {
    return (entries || []).map(function (entry) {
      return '<li class="' + (entry.level === 3 ? 'toc-level-3' : 'toc-level-2') + '"><a href="#' + escapeHtml(entry.id) + '" data-toc-target="' + escapeHtml(entry.id) + '"' + (entry.version ? ' data-version="' + escapeHtml(entry.version) + '"' : '') + '>' + escapeHtml(entry.text) + '</a></li>';
    }).join('');
  }
  // Keep "you are here" visible: scroll the rail itself (never the page) so the current lesson, or the
  // current module, sits in the upper third of the rail's visible area when it would be off-screen.
  function revealCurrentInRail() {
    var sidebar = $('#sidebar');
    var here = sidebar && ($('.module-step[aria-current]', sidebar) || $('.nav-lesson.is-current', sidebar) || $('.nav-item.active', sidebar) || $('.nav-part[open] > summary', sidebar));
    if (!here || typeof sidebar.getBoundingClientRect !== 'function') return;
    var box = sidebar.getBoundingClientRect();
    var top = Math.max(box.top, 0);
    var bottom = Math.min(box.bottom, window.innerHeight || box.bottom);
    var rect = here.getBoundingClientRect();
    if (rect.top >= top + 8 && rect.bottom <= bottom - 8) return;
    sidebar.scrollTop += rect.top - top - Math.max(0, (bottom - top) / 3);
  }
  var lockGlyphMarkup = '<span class="nav-lock" role="img" aria-label="locked until the previous knowledge check is passed"><svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false"><rect x="3" y="7" width="10" height="7" rx="1.5" fill="currentColor"/><path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></span>';
  // The contents rail: one collapsible group per course part (module level). Only the part holding the
  // current module (or, off the lesson pages, the resume position) starts open, and the current module
  // lists its lessons so the rail always says where you are at part, module, and lesson level.
  // Pure string function of its inputs so tests can check it without a document.
  function courseNavMarkup(visible, info) {
    var options = info || {};
    var done = options.done || {};
    var lockIndex = Number.isInteger(options.lockIndex) ? options.lockIndex : -1;
    return courseParts(visible).map(function (part) {
      var isOpen = part.name === options.openPart;
      var holdsCurrent = part.modules.some(function (module) { return module.id === options.current; });
      var doneCount = part.modules.filter(function (module) { return Boolean(done[module.id]); }).length;
      var items = part.modules.map(function (module) {
        var index = visible.indexOf(module);
        var isCurrent = module.id === options.current;
        var classes = ['nav-item'];
        if (isCurrent) classes.push('active');
        if (done[module.id]) classes.push('complete');
        var locked = lockIndex >= 0 && index > lockIndex;
        if (locked) classes.push('locked');
        var steps = moduleSteps(module);
        var currentStep = isCurrent ? steps.find(function (step) { return step.key === options.step; }) : null;
        var route = currentStep ? stepRoute(module, currentStep) : moduleStartRoute(module);
        var doneMark = done[module.id] ? '<span class="nav-done"><span aria-hidden="true">✓</span><span class="sr-only"> (complete)</span></span>' : '';
        var lessons = isCurrent ? '<ol class="nav-lessons" aria-label="Lessons in module ' + module.number + '">' + steps.map(function (step) {
          var here = step.key === options.step;
          return '<li><a class="nav-lesson' + (here ? ' is-current' : '') + '" href="' + stepRoute(module, step) + '"' + (here ? ' aria-current="page"' : '') + '><span class="nav-lesson-number">' + stepCode(module, step) + '</span><span class="nav-lesson-title">' + escapeHtml(step.title) + '</span></a></li>';
        }).join('') + '</ol>' : '';
        return '<li><a class="' + classes.join(' ') + '" href="' + route + '"' + (isCurrent ? ' aria-current="true"' : '') + '><span class="nav-number">' +
          module.number + '</span><span class="nav-title">' + escapeHtml(module.title) + '</span>' + (locked ? lockGlyphMarkup : '') + doneMark + '</a>' + lessons + '</li>';
      }).join('');
      return '<details class="nav-part' + (holdsCurrent ? ' is-current' : '') + '" data-part="' + part.number + '"' + (isOpen ? ' open' : '') + '><summary><span class="nav-part-name">Part ' + part.number + ': ' + escapeHtml(part.name) + '</span>' +
        '<span class="nav-part-meta">' + moduleRangeLabel(part.modules) + ' · ' + doneCount + ' of ' + part.modules.length + ' complete' + (holdsCurrent ? ' · you are here' : '') + '</span></summary><ol class="nav-modules">' + items + '</ol></details>';
    }).join('');
  }
  // The running head in the top bar names the part and module of the page being read.
  function updateRunningHead(module, stepKey) {
    var head = $('#runningHead');
    if (!head) return;
    var part = module ? partForModule(module) : null;
    if (!module) { head.textContent = ''; head.hidden = true; return; }
    var step = moduleSteps(module).find(function (candidate) { return candidate.key === stepKey; });
    head.hidden = false;
    head.innerHTML = (part ? '<span>Part ' + part.number + ': ' + escapeHtml(part.name) + '</span>' : '') +
      '<span>Module ' + module.number + ': ' + escapeHtml(module.title) + '</span>' + (step ? '<span>' + stepCode(module, step) + '</span>' : '');
  }

  // The course-overview completion note has three distinct truths to tell, not two: every module
  // passed its knowledge check at 80% or better says nothing about whether that check covered the
  // whole question pool or a learning lens's subset of it, so a learner who only ever saw a partial
  // pool must not read the same "course complete" claim as one who covered every question.
  function courseCompletionMarkup(moduleList, results, history) {
    var list = Array.isArray(moduleList) ? moduleList : [];
    var total = list.length;
    // Count with modulePassed so this agrees with module gating and with the full-course count below,
    // all three of which accept a pass recorded in an earlier attempt. Reading results alone would
    // undercount a module that was passed and later retaken with a lower score, which could both
    // hide the completion note and report more full-course passes than passed modules.
    var passed = list.filter(function (module) { return modulePassed(module, results, history); }).length;
    var allPassed = total > 0 && passed === total;
    var fullPass = list.filter(function (module) { return moduleFullPass(module, results, history); }).length;
    if (allPassed && fullPass === total) {
      return '<p class="course-complete-note"><strong>Course complete:</strong> every knowledge check passed at 80% or better using the complete question set. Keep the evidence records from the practical modules as your proof of work.</p>';
    }
    if (allPassed) {
      return '<p class="course-complete-note"><strong>Course complete:</strong> every knowledge check passed at 80% or better. Some of those attempts used a learning lens that shows part of the question set. Retake those quizzes with no learning lens selected to record a full-course pass. ' + fullPass + ' of ' + total + ' modules have a full-course pass.</p>';
    }
    return '<p class="course-completion-rule">Completion rule: pass every module’s knowledge check at 80% or better in one attempt, then mark the module complete. Passed: ' + passed + ' of ' + total + '.</p>';
  }
  function renderCourseHistory() {
    var summary = $('#courseHistorySummary');
    var content = $('#courseHistoryContent');
    if (!summary || !content) return;
    var records = state.history.slice().reverse();
    var completed = completedCount(modules);
    var hasCurrentAnswers = Object.keys(state.answers).length > 0;
    var hasHistory = completed > 0 || records.length > 0 || hasCurrentAnswers;
    var passed = modules.filter(function (module) { return modulePassed(module, state.results, state.history); }).length;
    var inheritedCount = modules.filter(inheritedOnly).length;
    summary.textContent = completed + ' module' + (completed === 1 ? '' : 's') + ' marked complete · ' + passed + ' of ' + modules.length + ' knowledge checks passed at 80% or better' + (inheritedCount ? ' · ' + inheritedCount + ' ' + (inheritedCount === 1 ? 'module' : 'modules') + ' unlocked by earlier progress — knowledge check not yet taken' : '') + ' · ' + records.length + ' quiz attempt' + (records.length === 1 ? '' : 's');
    var storageCopy = state.storageAvailable ? 'Results are saved only in this browser. Clearing browser site data also removes them.' : 'Browser storage is unavailable, so results last only until this page is closed.';
    var list = records.length ? '<ol class="course-history-list">' + records.slice(0, 10).map(function (record) {
      var module = moduleById(record.moduleId);
      if (!module) return '';
      var quizStep = moduleSteps(module).slice(-1)[0];
      var status = record.answered === record.total ? record.correct + ' of ' + record.total + ' correct' : record.answered + ' of ' + record.total + ' answered';
      return '<li><div><strong>' + escapeHtml(module.title) + '</strong><span>Attempt ' + record.attempt + ' · ' + status + '</span><time datetime="' + escapeHtml(record.updatedAt) + '">' + escapeHtml(formatHistoryTime(record.updatedAt)) + '</time></div><a href="' + stepRoute(module, quizStep) + '">Review or redo quiz</a></li>';
    }).join('') + '</ol>' : '<p class="course-history-empty">No quiz attempts yet. Answer a knowledge-check question and the result will appear here.</p>';
    var completion = courseCompletionMarkup(modules, state.results, state.history);
    content.innerHTML = '<p>' + escapeHtml(storageCopy) + '</p>' + completion + list +
      '<button class="btn ghost history-clear" type="button" data-course-action="clear-history"' + (hasHistory ? '' : ' disabled') + '>Clear course history</button>' +
      '<p class="history-clear-note">This clears module progress, current answers, quiz results, attempt history, and the resume position. Your theme and learning lens stay.</p>';
  }

  var moduleCardCache = {};
  // One row of the contents page: number, linked title, one-line summary, time, and state in words.
  // status (optional) is the state word computed by the caller (passed, locked, in progress); without
  // it the row says only whether the module is marked complete.
  function moduleCard(module, profile, done, status) {
    // A row's markup depends only on the module, the active learning lens, whether it is marked
    // complete, and its state word; caching by those inputs avoids rebuilding every row on each
    // overview render when none of them changed.
    var stateText = done ? 'Complete' : (status || '');
    var cacheKey = module.id + '|' + (profile ? profile.id : '') + '|' + (done ? 1 : 0) + '|' + stateText;
    var cached = moduleCardCache[cacheKey];
    if (cached !== undefined) return cached;
    var recommended = isRecommendedModule(module, profile);
    var focus = recommended ? moduleFocusFor(profile, module) : '';
    var lensNote = profile ? '<p class="toc-lens">' + (recommended ? 'Recommended for this lens' : 'Reference: outside this lens’s shorter path') + '</p>' : '';
    var markup = '<li class="module-card' + (done ? ' complete' : '') + (profile ? (recommended ? ' persona-recommended' : ' persona-reference') : '') + '">' +
      '<span class="toc-number">' + module.number + '</span><div class="toc-body"><a class="toc-title" href="' + moduleStartRoute(module) + '">' + escapeHtml(module.title) + '</a>' +
      '<p class="toc-summary">' + escapeHtml(focus || module.summary) + '</p>' + lensNote + '</div><span class="toc-time">' + escapeHtml(module.duration) + '</span>' +
      '<span class="toc-state">' + escapeHtml(stateText) + '</span></li>';
    moduleCardCache[cacheKey] = markup;
    return markup;
  }
  // The state word for one contents row and course-map tick. Locked follows the same gate as the rail.
  function moduleStatus(module, index, lockIndex) {
    if (lockIndex >= 0 && index > lockIndex) return 'locked';
    if (modulePassed(module, state.results, state.history) && module.quiz && module.quiz.length) return 'passed';
    if (state.position && state.position.moduleId === module.id) return 'in progress';
    return '';
  }
  var moduleStatusLabels = { locked: 'Locked', passed: 'Passed', 'in progress': 'In progress' };
  // The contents page lists the modules part by part, each part a short ordered list.
  function tableOfContentsMarkup(visible, profile, statuses) {
    return courseParts(visible).map(function (part) {
      var rows = part.modules.map(function (module) {
        return moduleCard(module, profile, Boolean(state.done[module.id]), moduleStatusLabels[statuses[module.id]] || '');
      }).join('');
      return '<section class="toc-part" aria-labelledby="toc-part-' + part.number + '"><h3 id="toc-part-' + part.number + '">Part ' + part.number + ': ' + escapeHtml(part.name) + '</h3>' +
        '<p class="toc-part-meta">' + moduleRangeLabel(part.modules) + ' · about ' + escapeHtml(formatCourseDuration(courseDurationMinutes(part.modules))) + '</p><ol class="toc-modules">' + rows + '</ol></section>';
    }).join('');
  }
  // The course map: the parts in order with their modules, time, and passed knowledge checks in words
  // and as one tick per module, and "you are here" on the part that holds the resume position.
  // Derived entirely from module levels and the progress record.
  function courseMapMarkup(visible, statuses, herePart) {
    var parts = courseParts(visible);
    var hereIndex = parts.findIndex(function (part) { return part.name === herePart; });
    var heading = '<h2 id="courseMapTitle">Course map</h2><p class="course-map-summary">' + parts.length + ' parts' + (hereIndex >= 0 ? '. You are in part ' + parts[hereIndex].number + ' of ' + parts[hereIndex].total : '') + '.</p>';
    return heading + '<ol class="course-map">' + parts.map(function (part, index) {
      var passed = part.modules.filter(function (module) { return statuses[module.id] === 'passed'; }).length;
      var here = index === hereIndex;
      var ticks = part.modules.map(function (module) {
        var status = statuses[module.id] || '';
        return '<span class="map-tick' + (status ? ' is-' + status.replace(' ', '-') : '') + (state.done[module.id] ? ' is-complete' : '') + '"></span>';
      }).join('');
      var stateClass = passed === part.modules.length ? ' is-passed' : (here ? ' is-current' : '');
      return '<li class="map-part' + stateClass + '"' + (here ? ' aria-current="step"' : '') + '><span class="map-part-name">Part ' + part.number + ': ' + escapeHtml(part.name) + '</span>' +
        '<span class="map-part-detail">' + moduleRangeLabel(part.modules) + '</span><span class="map-part-detail">About ' + escapeHtml(formatCourseDuration(courseDurationMinutes(part.modules))) + '</span>' +
        '<span class="map-part-progress">' + passed + ' of ' + part.modules.length + ' passed</span>' + (here ? '<strong class="map-here">You are here</strong>' : '') +
        '<span class="map-ticks" aria-hidden="true">' + ticks + '</span></li>';
    }).join('') + '</ol>';
  }
  function hideSiteInfoViews() {
    ['#privacyView', '#skillsView', '#glossaryView', '#cheatsheetView'].forEach(function (selector) {
      var view = $(selector);
      if (view) view.hidden = true;
    });
    $('#moduleView').classList.remove('is-print-view');
  }
  function renderOverview() {
    setPageTitle();
    cleanupDiagramAnimations();
    state.current = null;
    state.step = null;
    hideSiteInfoViews();
    $('#courseOverview').hidden = false;
    $('#moduleView').hidden = true;
    var profile = selectedProfile();
    var visible = activeModules();
    var pathOnly = Boolean(profile && state.pathOnly);
    var lockIndex = firstUnpassedModuleIndex(visible, state.results, state.history);
    var statuses = {};
    visible.forEach(function (module, index) { statuses[module.id] = moduleStatus(module, index, lockIndex); });
    var setText = function (selector, text) { var element = $(selector); if (element) element.textContent = text; };
    var next = visible.find(function (module) { return !state.done[module.id]; }) || visible[0];
    var storedModule = state.position && moduleById(state.position.moduleId);
    var storedStep = storedModule && visible.includes(storedModule) && !state.done[storedModule.id] ? moduleSteps(storedModule).find(function (step) { return step.key === state.position.stepKey; }) : null;
    var resumeModule = storedStep ? storedModule : next;
    var grid = $('#moduleGrid');
    if (grid) grid.innerHTML = tableOfContentsMarkup(visible, profile, statuses);
    var map = $('#courseMap');
    if (map) map.innerHTML = courseMapMarkup(visible, statuses, resumeModule ? resumeModule.level : '');
    setText('#moduleCount', String(visible.length));
    setText('#moduleCountLabel', pathOnly ? 'recommended modules' : 'modules');
    setText('#quizCount', String(visible.reduce(function (sum, module) { return sum + presentedQuizCount(module); }, 0)));
    setText('#quizCountLabel', pathOnly ? 'knowledge-check questions on this path' : (profile ? 'knowledge-check questions for this lens' : 'knowledge-check questions'));
    setText('#courseTime', formatCourseDuration(courseDurationMinutes(visible)));
    // The static markup keeps the label flush against the time; the space belongs to the rendered text.
    setText('#courseTimeLabel', pathOnly ? ' recommended path time' : ' guided study time');
    setText('#curriculumTitle', pathOnly ? 'Contents: ' + profile.name + ' recommended path' : 'Contents');
    setText('#curriculumDescription', pathOnly ? 'The full course remains available. This shorter path keeps the modules most relevant to your stated goal in their original order.' : 'Modules in order, grouped into parts. Each module starts with its terms and ends with a knowledge check.');
    var continueButton = $('#continueBtn');
    if (continueButton && resumeModule) {
      var resumeStep = storedStep || moduleSteps(resumeModule)[0];
      continueButton.dataset.route = stepRoute(resumeModule, resumeStep);
      continueButton.innerHTML = (storedStep || completedCount(visible) ? 'Continue: ' + stepCode(resumeModule, resumeStep) + ' ' + escapeHtml(resumeStep.title) : (pathOnly ? 'Start the ' + escapeHtml(profile.name) + ' path' : 'Start with module 1')) + ' <span aria-hidden="true">→</span>';
    }
    renderPersonaControls();
    renderNavigation();
    renderPageToc(null);
    renderRail(partTimelineMarkup(visible, statuses, resumeModule ? resumeModule.level : ''), 'Course progress');
    renderCourseHistory();
    // #curriculum and #toc-part-N (a part link or breadcrumb whose modules are still locked) open the
    // contents page at that group instead of the top.
    var groupAnchor = /^#toc-part-\d+$/.test(location.hash) ? document.getElementById(location.hash.slice(1)) : null;
    if (groupAnchor) {
      if (routeFocusFrame) cancelAnimationFrame(routeFocusFrame);
      var root = document.documentElement;
      root.classList.add('route-scroll-reset');
      routeFocusFrame = requestAnimationFrame(function () {
        routeFocusFrame = 0;
        groupAnchor.setAttribute('tabindex', '-1');
        groupAnchor.scrollIntoView({ block: 'start' });
        groupAnchor.focus({ preventScroll: true });
        requestAnimationFrame(function () { root.classList.remove('route-scroll-reset'); });
      });
    } else if (location.hash !== '#curriculum') resetRouteViewport($('#courseTitle'));
  }

  // id (optional) is a stable anchor such as "equation-<module>-<section>-1"; the cheat sheet omits it.
  function renderEquation(equation, id) {
    if (typeof equation === 'string') equation = { latex: equation };
    var symbols = (equation.symbols || []).map(function (entry) {
      return '<div class="notation-row"><dt><code>' + escapeHtml(entry[0]) + '</code></dt><dd>' + escapeHtml(entry[1]) + '</dd></div>';
    }).join('');
    return '<figure class="equation-card"' + (id ? ' id="' + escapeHtml(id) + '"' : '') + '><header><span>' + escapeHtml(equation.label || 'Equation') +
      '</span></header><div class="equation" role="math" tabindex="0" aria-label="' + escapeHtml(equation.read || equation.latex || '') + '">' + escapeHtml(equation.latex || '') + '</div>' +
      (equation.read ? '<p class="equation-reading"><strong>Read it aloud:</strong> ' + escapeHtml(equation.read) + '</p>' : '') +
      (equation.explain ? '<figcaption class="equation-explain"><strong>What it does:</strong> ' + escapeHtml(equation.explain) + '</figcaption>' : '') +
      ((symbols || equation.shape || equation.example) ? '<details class="notation-help"><summary>Decode this notation</summary>' +
        (symbols ? '<dl class="notation-list">' + symbols + '</dl>' : '') +
        (equation.shape ? '<p class="notation-check"><strong>Shape and unit check:</strong> ' + escapeHtml(equation.shape) + '</p>' : '') +
        (equation.example ? '<p class="notation-example"><strong>Worked example:</strong> ' + escapeHtml(equation.example) + '</p>' : '') + '</details>' : '') + '</figure>';
  }
  function diagramPosition(index, columns, nodeWidth, xGap, yGap) {
    var row = Math.floor(index / columns);
    var offset = index % columns;
    var column = row % 2 ? columns - 1 - offset : offset;
    return { x: 24 + column * (nodeWidth + xGap), y: 24 + row * yGap };
  }
  function renderDiagram(diagram, sectionId, headingTag) {
    headingTag = headingTag || 'h3';
    var steps = diagram.steps || [];
    if (!steps.length) return '';
    var example = diagram.example || { scenario: '', steps: [] };
    var exampleSteps = example.steps || [];
    var flowOrder = example.order && example.order.length === steps.length ? example.order : steps.map(function (_, index) { return index; });
    var columns = steps.length <= 4 ? steps.length : Math.min(3, steps.length);
    var nodeWidth = columns === 1 ? 260 : 188;
    var nodeHeight = 68;
    var xGap = 48;
    var yGap = 118;
    var rows = Math.ceil(steps.length / columns);
    var width = 48 + columns * nodeWidth + (columns - 1) * xGap;
    var height = 48 + rows * nodeHeight + (rows - 1) * (yGap - nodeHeight);
    var positions = steps.map(function (_, index) { return diagramPosition(index, columns, nodeWidth, xGap, yGap); });
    var edges = diagram.edges && diagram.edges.length ? diagram.edges : steps.slice(1).map(function (_, index) { return [index, index + 1]; });
    var markerId = 'arrow-' + slug(sectionId + '-' + diagram.title);
    var edgeMarkup = edges.map(function (edge, edgeIndex) {
      var from = Number(Array.isArray(edge) ? edge[0] : edge.from);
      var to = Number(Array.isArray(edge) ? edge[1] : edge.to);
      var label = Array.isArray(edge) ? edge[2] : edge.label;
      if (!positions[from] || !positions[to]) return '';
      var a = positions[from], b = positions[to];
      var ax = a.x + nodeWidth / 2, ay = a.y + nodeHeight / 2, bx = b.x + nodeWidth / 2, by = b.y + nodeHeight / 2;
      // Nodes are opaque, so each edge stops at the target block's border (plus a small gap) where its
      // arrowhead stays visible; a curved back edge approaches from its control point.
      var curved = from > to;
      var cx = width - 10, cy = Math.min(ay, by) - 45;
      var fromX = curved ? cx : ax, fromY = curved ? cy : ay;
      var dx = bx - fromX, dy = by - fromY;
      var reach = Math.min(dx ? (nodeWidth / 2 + 4) / Math.abs(dx) : Infinity, dy ? (nodeHeight / 2 + 4) / Math.abs(dy) : Infinity);
      var ex = Math.round(bx - dx * Math.min(1, reach)), ey = Math.round(by - dy * Math.min(1, reach));
      var path = curved ? 'M' + ax + ',' + ay + ' Q' + cx + ',' + cy + ' ' + ex + ',' + ey : 'M' + ax + ',' + ay + ' L' + ex + ',' + ey;
      return '<path class="diagram-edge" data-edge="' + edgeIndex + '" data-from="' + from + '" data-to="' + to + '" d="' + path + '" marker-end="url(#' + markerId + ')"></path>' +
        (label ? '<text class="diagram-edge-label" data-edge="' + edgeIndex + '" data-from="' + from + '" data-to="' + to + '" x="' + ((ax + bx) / 2) + '" y="' + (((ay + by) / 2) - 7) + '">' + escapeHtml(label) + '</text>' : '');
    }).join('');
    var nodeMarkup = steps.map(function (step, index) {
      var position = positions[index];
      return '<g class="diagram-node" data-step="' + index + '"><rect x="' + position.x + '" y="' + position.y + '" width="' + nodeWidth + '" height="' + nodeHeight + '" rx="9"></rect>' +
        '<text x="' + (position.x + nodeWidth / 2) + '" y="' + (position.y + 28) + '" text-anchor="middle">' + escapeHtml(step.label) + '</text>' +
        '<text x="' + (position.x + nodeWidth / 2) + '" y="' + (position.y + 47) + '" text-anchor="middle" opacity=".62">' + escapeHtml(step.detail || '') + '</text></g>';
    }).join('');
    var diagramId = 'diagram-' + slug(sectionId + '-' + diagram.title);
    var traceId = diagramId + '-trace';
    var firstTrace = exampleSteps[flowOrder[0]] || { input: 'Example data', action: '', output: '', note: '' };
    var tracePanel = '<section class="diagram-example" id="' + traceId + '" aria-label="Practical data trace"><div class="diagram-example-heading"><div><p class="eyebrow">Practical example with data</p><strong class="diagram-trace-title">Starting data</strong></div><span>input → change → output</span></div>' +
      '<p class="diagram-scenario">' + escapeHtml(example.scenario || '') + '</p><div class="diagram-data-grid"><div class="diagram-data-cell"><span>Input data</span><code class="diagram-trace-input">' + escapeHtml(firstTrace.input) + '</code></div>' +
      '<span class="diagram-data-arrow" aria-hidden="true">→</span><div class="diagram-data-cell diagram-data-action"><span>What happens</span><p class="diagram-trace-action">Press Play flow to follow these values through each block.</p></div>' +
      '<span class="diagram-data-arrow" aria-hidden="true">→</span><div class="diagram-data-cell"><span>Output data</span><code class="diagram-trace-output">Waiting for step 1</code></div></div>' +
      '<p class="diagram-trace-note">The example updates with the highlighted block; the numbered list keeps every result visible.</p></section>';
    return '<figure class="diagram-card" data-flow-state="ready" data-flow-step="-1" data-flow-node="-1" data-flow-order="' + flowOrder.join(',') + '"><header><div><p class="eyebrow">Interactive building-block flow</p><' + headingTag + '>' + escapeHtml(diagram.title) + '</' + headingTag + '><p>' + escapeHtml(diagram.description || '') +
      '</p></div><button class="btn ghost diagram-play" type="button" aria-controls="' + diagramId + ' ' + traceId + '">Play flow</button></header>' +
      '<p class="diagram-instruction">Watch concrete data enter each highlighted block, see what changes, and inspect the resulting output. Pause at any point, or use the numbered list as the static version.</p>' +
      '<div class="diagram-stage" id="' + diagramId + '" tabindex="0" role="group" aria-label="Diagram: ' + escapeHtml(diagram.title) + ' (scrolls sideways on narrow screens)"><svg viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="' + escapeHtml(diagram.title) + '"><defs>' +
      '<marker id="' + markerId + '" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto"><path class="diagram-arrow" d="M0,0 L0,6 L7,3 z"></path></marker>' +
      '</defs>' + edgeMarkup + nodeMarkup + '</svg></div><div class="diagram-progress"><span class="diagram-status" aria-live="polite">Ready: ' + steps.length + ' building blocks</span><span aria-hidden="true">Step <b class="diagram-count">0</b> / ' + steps.length + '</span></div>' +
      tracePanel + '<ol class="diagram-key">' + flowOrder.map(function (stepIndex, flowIndex) {
        var step = steps[stepIndex];
        var trace = exampleSteps[stepIndex] || { input: '', action: '', output: '', note: '' };
        return '<li data-step="' + stepIndex + '" data-trace-input="' + escapeHtml(trace.input) + '" data-trace-action="' + escapeHtml(trace.action) + '" data-trace-output="' + escapeHtml(trace.output) + '" data-trace-note="' + escapeHtml(trace.note) + '"><span class="diagram-key-number">' + (flowIndex + 1) + '</span><span class="diagram-key-copy"><strong>' + escapeHtml(step.label) + '</strong><span class="diagram-key-detail">' + escapeHtml(step.detail || '') + '</span><small class="diagram-key-example"><span>Example output</span><code>' + escapeHtml(trace.output) + '</code></small></span></li>';
      }).join('') + '</ol></figure>';
  }

  // Static figures: a lesson's picture (data/course-data-figures.js) and a companion entry's sketch. Plain data
  // drawn as semantic HTML and CSS: no SVG, no canvas, no animation, so it reflows at 320 px, prints, is
  // searchable and reads in order in a screen reader. idBase must be unique on the page; variant 'teen'
  // adds a class and the "Sketch" eyebrow ("Picture" is the lesson figure's). Bar widths and block heights
  // are data attributes that applyFigureSizes sets through the CSSOM (a strict style-src policy forbids
  // inline style attributes); the display text always carries the value, so the figure still reads
  // correctly if that never runs.
  var figureForms = ['flow', 'cycle', 'compare', 'stack', 'scale', 'grid'];
  // The class each form gives its <figure> (written out so the stylesheet's selectors can be traced here).
  var figureFormClasses = { flow: 'figure-flow', cycle: 'figure-cycle', compare: 'figure-compare', stack: 'figure-stack', scale: 'figure-scale', grid: 'figure-grid' };
  // How many boxes share a row in the wide flow and cycle layout: up to four, more than four wrap.
  var figureColumnClasses = ['figure-cols-1', 'figure-cols-2', 'figure-cols-3', 'figure-cols-4'];
  // Stack blocks are drawn between these heights (rem). A stack is proportional only when its smallest
  // value is at least FIGURE_STACK_MIN / FIGURE_STACK_MAX of its largest, so no block is clamped.
  var FIGURE_STACK_MIN = 3.5;
  var FIGURE_STACK_MAX = 9;
  // Address-like or code-like text (127.0.0.1:11434, OLLAMA_PORT=11435, choices[0].message.content) is set
  // in the code face and may break after its punctuation; ordinary words never break inside.
  var FIGURE_CODE_BREAK = /[-_.:\/@=\[\]{}$~,\\]/;
  function figureCodeLike(token) {
    var core = token.replace(/[.,;:!?)]+$/, '');
    if (core.length < 8) return false;
    // A plain slash compound or unit (tokens/s, FLOP/byte, Key/value) is ordinary text, not code.
    if (/^[A-Za-z]+\/[A-Za-z]+$/.test(core)) return false;
    if (/[_:\/@=\[\]{}$~\\]/.test(core.slice(1))) return true;
    if ((core.match(/\./g) || []).length >= 2) return true;
    if (/^--?[A-Za-z]/.test(core) && core.length >= 8) return true;
    return /\./.test(core) && core.length >= 12;
  }
  // A code-like token split after each punctuation run: the pieces a line may break between.
  function figureCodePieces(token) {
    var pieces = [];
    var current = '';
    for (var index = 0; index < token.length; index += 1) {
      var ch = token.charAt(index);
      current += ch;
      var next = token.charAt(index + 1);
      // Never a piece of punctuation alone: a leading "/", "--" or "~/" stays with what follows.
      if (FIGURE_CODE_BREAK.test(ch) && next && !FIGURE_CODE_BREAK.test(next) && /[^-_.:\/@=\[\]{}$~,\\]/.test(current)) { pieces.push(current); current = ''; }
    }
    if (current) pieces.push(current);
    return pieces;
  }
  // Escaped figure text; code-like tokens become <code> with <wbr> after their punctuation. The raw token
  // is split first and each piece escaped, so a break never lands inside an entity.
  function figureText(text) {
    return String(text == null ? '' : text).split(/(\s+)/).map(function (token) {
      if (!token || /^\s+$/.test(token) || !figureCodeLike(token)) return escapeHtml(token);
      return '<code class="figure-code">' + figureCodePieces(token).map(escapeHtml).join('<wbr>') + '</code>';
    }).join('');
  }
  // The longest run of the text that a line cannot break inside, in characters.
  function figureLongestRun(text) {
    var longest = 0;
    String(text == null ? '' : text).split(/\s+/).forEach(function (token) {
      var pieces = figureCodeLike(token) ? figureCodePieces(token) : token.split(/-(?=[A-Za-z])/);
      pieces.forEach(function (piece) { if (piece.length > longest) longest = piece.length; });
    });
    return longest;
  }
  // The narrowest figure body (rem) at which `count` boxes fit side by side without breaking a word.
  // Average glyph widths are estimates for the bundled face (labels are bold, notes smaller); the
  // breakpoints are deliberately generous, and the browser sweep checks every figure at four widths.
  function figureRowWidth(items, count, variant, boxPadding, gap) {
    var teen = variant === 'teen';
    var widest = items.reduce(function (largest, item) {
      var label = figureLongestRun(item.label) * (teen ? 10.4 : 9.2);
      var note = figureLongestRun(item.note) * (teen ? 8.4 : 7.8);
      var value = figureLongestRun(figureValueText(item)) * (teen ? 8.4 : 8.2);
      return Math.max(largest, label, note, value);
    }, 0);
    return (count * (widest + boxPadding) + (count - 1) * gap) * 1.1 / 16;
  }
  // The container-width breakpoints the stylesheet knows (rem); 99 means "never at a figure's width".
  var FIGURE_FULL_STEPS = [26, 32, 38, 44, 99];
  var FIGURE_TWO_STEPS = [26, 30, 34, 99];
  var figureFullClasses = { 26: 'figure-full-26', 32: 'figure-full-32', 38: 'figure-full-38', 44: 'figure-full-44', 99: 'figure-full-99' };
  var figureTwoClasses = { 26: 'figure-two-26', 30: 'figure-two-30', 34: 'figure-two-34', 99: 'figure-two-99' };
  function figureStep(steps, rem) {
    for (var index = 0; index < steps.length; index += 1) if (rem <= steps[index]) return steps[index];
    return 99;
  }
  // Layout classes: figure-full-N, the narrowest body (rem) at which the row layout fits (flow, cycle,
  // horizontal scale); figure-two-N, the same for two flow columns. Below them the stylesheet uses two
  // columns (flow only) or one column (a cycle has one row or one column, never a wrapped row).
  function figureLayoutClasses(form, items, variant) {
    if (form === 'flow' || form === 'cycle') {
      var perRow = items.length <= 4 ? Math.max(1, items.length) : Math.ceil(items.length / 2);
      var full = form === 'cycle' && items.length > 4 ? 99 : figureStep(FIGURE_FULL_STEPS, figureRowWidth(items, perRow, variant, 31, 32));
      var two = figureStep(FIGURE_TWO_STEPS, figureRowWidth(items, Math.min(2, perRow), variant, 31, 32));
      return ' ' + figureFullClasses[full] + ' ' + figureTwoClasses[two];
    }
    if (form === 'scale') return ' ' + figureFullClasses[figureStep(FIGURE_FULL_STEPS, figureRowWidth(items, items.length, variant, 12, 0))];
    return '';
  }
  function figureValueText(item) {
    if (item.display != null && item.display !== '') return String(item.display);
    return typeof item.value === 'number' && isFinite(item.value) ? String(item.value) : '';
  }
  function figureItemCopy(item) {
    var value = figureValueText(item);
    return '<strong class="figure-label">' + figureText(item.label) + '</strong>' +
      (value ? '<span class="figure-value">' + figureText(value) + '</span>' : '') +
      (item.note ? '<span class="figure-note">' + figureText(item.note) + '</span>' : '');
  }
  // Share of the largest value, as a percentage with at most two decimals ('' when not applicable). Only a
  // zero value gets "0"; any positive value keeps at least 0.01 so it still draws a visible sliver.
  function figureShare(value, max) {
    if (typeof value !== 'number' || !isFinite(value) || !(max > 0)) return '';
    if (value <= 0) return '0';
    return String(Math.max(0.01, Math.round(value / max * 10000) / 100));
  }
  function renderFigure(figure, idBase, headingTag, variant) {
    if (!figure || figureForms.indexOf(figure.form) < 0) return '';
    headingTag = headingTag || 'h3';
    var form = figure.form;
    var titleId = idBase + '-title';
    var items = Array.isArray(figure.items) ? figure.items.filter(function (item) { return item && item.label; }) : [];
    var max = items.reduce(function (largest, item) { return typeof item.value === 'number' && item.value > largest ? item.value : largest; }, 0);
    var marked = function (item) { return item.mark === true ? ' is-marked' : ''; };
    var columns = items.length <= 4 ? Math.max(1, items.length) : Math.ceil(items.length / 2);
    var body = '';
    if (form === 'flow' || form === 'cycle') {
      body = '<ol class="figure-steps">' + items.map(function (item) {
        return '<li class="figure-step' + marked(item) + '">' + figureItemCopy(item) + '</li>';
      }).join('') + '</ol>';
      if (form === 'cycle') {
        body += '<p class="figure-loop"><span class="figure-loop-text">' + figureText(figure.loop || 'Repeat') + '</span>' +
          '<span class="figure-loop-target">Back to step 1: ' + figureText(items.length ? items[0].label : '') + '</span></p>';
      }
    } else if (form === 'compare') {
      body = '<dl class="figure-bars">' + items.map(function (item) {
        return '<div class="figure-bar-row' + marked(item) + '"><dt><strong class="figure-label">' + figureText(item.label) + '</strong>' +
          (item.note ? '<span class="figure-note">' + figureText(item.note) + '</span>' : '') + '</dt>' +
          '<dd><span class="figure-bar" aria-hidden="true"><span class="figure-bar-fill" data-figure-share="' + figureShare(item.value, max) + '"></span></span>' +
          '<span class="figure-value">' + figureText(figureValueText(item)) + '</span></dd></div>';
      }).join('') + '</dl>';
    } else if (form === 'stack') {
      // Proportional only when every block can take its true share of FIGURE_STACK_MAX without falling
      // under FIGURE_STACK_MIN; otherwise every block has the same height and the values carry the sizes.
      var numeric = items.length > 0 && items.every(function (item) { return typeof item.value === 'number' && isFinite(item.value); });
      var smallest = numeric ? items.reduce(function (least, item) { return Math.min(least, item.value); }, Infinity) : 0;
      var sized = numeric && max > 0 && smallest / max >= FIGURE_STACK_MIN / FIGURE_STACK_MAX;
      body = '<ol class="figure-stack' + (sized ? ' is-proportional' : '') + '"' + (sized ? ' data-figure-proportional="true"' : '') + '>' + items.map(function (item) {
        var value = figureValueText(item);
        return '<li class="figure-block' + marked(item) + '"' + (sized ? ' data-figure-share="' + figureShare(item.value, max) + '"' : '') + '>' +
          '<span class="figure-block-head"><strong class="figure-label">' + figureText(item.label) + '</strong>' + (value ? '<span class="figure-value">' + figureText(value) + '</span>' : '') + '</span>' +
          (item.note ? '<span class="figure-note">' + figureText(item.note) + '</span>' : '') + '</li>';
      }).join('') + '</ol>';
    } else if (form === 'scale') {
      // The named ends sit on their own row above the line (start left, end right), not in side columns.
      var ends = Array.isArray(figure.ends) && figure.ends.length === 2 ? figure.ends : null;
      body = '<div class="figure-scale-wrap">' + (ends ? '<p class="figure-end figure-end-start">' + figureText(ends[0]) + '</p>' : '') +
        '<ol class="figure-scale">' + items.map(function (item) {
          return '<li class="figure-tick' + marked(item) + '">' + figureItemCopy(item) + '</li>';
        }).join('') + '</ol>' + (ends ? '<p class="figure-end figure-end-end">' + figureText(ends[1]) + '</p>' : '') + '</div>';
    } else if (form === 'grid') {
      var header = Array.isArray(figure.columns) ? figure.columns : [];
      var marks = {};
      (figure.marks || []).forEach(function (mark) { if (Array.isArray(mark)) marks[mark[0] + ':' + mark[1]] = true; });
      body = '<div class="table-wrap figure-table-wrap" tabindex="0" role="region" aria-label="' + escapeHtml('Table: ' + figure.title) + '"><table class="figure-grid"><thead><tr>' +
        header.map(function (cell, index) { return index === 0 && !cell ? '<td class="figure-corner"></td>' : '<th scope="col">' + figureText(cell) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        (figure.rows || []).map(function (row, rowIndex) {
          return '<tr>' + row.map(function (cell, cellIndex) {
            if (cellIndex === 0) return '<th scope="row">' + figureText(cell) + '</th>';
            return marks[rowIndex + ':' + cellIndex] ? '<td class="is-marked"><strong>' + figureText(cell) + '</strong></td>' : '<td>' + figureText(cell) + '</td>';
          }).join('') + '</tr>';
        }).join('') + '</tbody></table></div>';
    }
    return '<figure class="figure-card ' + figureFormClasses[form] + ' ' + figureColumnClasses[Math.min(4, columns) - 1] + figureLayoutClasses(form, items, variant) + (variant === 'teen' ? ' figure-teen' : '') + '" aria-labelledby="' + escapeHtml(titleId) + '">' +
      '<p class="eyebrow">' + (variant === 'teen' ? 'Sketch' : 'Picture') + '</p><' + headingTag + ' class="figure-title" id="' + escapeHtml(titleId) + '">' + escapeHtml(figure.title) + '</' + headingTag + '>' +
      '<div class="figure-body">' + body + '</div><figcaption>' + escapeHtml(figure.caption) + '</figcaption></figure>';
  }
  // Bars take their share of the track. A proportional stack gives each block its share of
  // FIGURE_STACK_MAX; then, where the stack is laid out, any block whose text needs more height than its
  // share turns the whole stack to equal heights, so a block never looks bigger than its value. Runs after
  // any markup with a figure is inserted, when a closed companion opens, and after a resize (a stack that
  // was turned equal is tried again, because a wider page may fit it).
  function applyFigureSizes(root) {
    if (!root || !root.querySelectorAll) return;
    Array.prototype.forEach.call(root.querySelectorAll('.figure-bar-fill[data-figure-share]'), function (fill) {
      var share = parseFloat(fill.getAttribute('data-figure-share'));
      if (isFinite(share)) fill.style.width = Math.min(100, Math.max(0, share)) + '%';
    });
    var rootFont = 16;
    try { rootFont = parseFloat(window.getComputedStyle(document.documentElement).fontSize) || 16; } catch (error) { /* No layout here: keep 16. */ }
    Array.prototype.forEach.call(root.querySelectorAll('.figure-stack[data-figure-proportional]'), function (stack) {
      var blocks = Array.prototype.filter.call(stack.children || [], function (block) { return block.hasAttribute && block.hasAttribute('data-figure-share'); });
      if (stack.classList) stack.classList.add('is-proportional');
      var targets = blocks.map(function (block) {
        var share = parseFloat(block.getAttribute('data-figure-share'));
        var rem = isFinite(share) ? Math.round(share * FIGURE_STACK_MAX) / 100 : 0;
        block.style.minHeight = rem ? rem + 'rem' : '';
        return rem * rootFont;
      });
      var measured = blocks.length && blocks.every(function (block) { return block.offsetHeight > 0; });
      var overfull = measured && blocks.some(function (block, index) { return block.offsetHeight > targets[index] + 1.5; });
      if (overfull) {
        stack.classList.remove('is-proportional');
        blocks.forEach(function (block) { block.style.minHeight = ''; });
      }
    });
  }
  function figureSearchText(figure) {
    if (!figure) return '';
    var parts = [figure.title, figure.caption, figure.loop].concat(figure.ends || [], figure.columns || []);
    (figure.items || []).forEach(function (item) { parts.push(item.label, item.note, item.display); });
    (figure.rows || []).forEach(function (row) { parts = parts.concat(row); });
    return parts.filter(Boolean).join(' ');
  }
  function prefersReducedMotion() {
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  function clearDiagramTimer(card) {
    if (card && card._flowTimer) {
      window.clearTimeout(card._flowTimer);
      card._flowTimer = null;
    }
  }
  function diagramStepText(card, step) {
    var item = $('.diagram-key li[data-step="' + step + '"]', card);
    if (!item) return 'Step ' + (step + 1);
    var strong = $('strong', item);
    var number = $('.diagram-key-number', item);
    var detail = $('.diagram-key-detail', item);
    var label = strong ? strong.textContent : 'Block';
    return 'Step ' + (number ? number.textContent : step + 1) + ': ' + label + (detail && detail.textContent ? ' — ' + detail.textContent : '');
  }
  function diagramOrder(card) {
    return String(card.dataset.flowOrder || '').split(',').filter(Boolean).map(Number).filter(function (value) { return Number.isInteger(value); });
  }
  function updateDiagramTrace(card, nodeIndex) {
    var panel = $('.diagram-example', card);
    var firstItem = $('.diagram-key li', card);
    var item = nodeIndex >= 0 ? $('.diagram-key li[data-step="' + nodeIndex + '"]', card) : firstItem;
    if (!panel || !item) return;
    var title = $('.diagram-trace-title', panel);
    var input = $('.diagram-trace-input', panel);
    var action = $('.diagram-trace-action', panel);
    var output = $('.diagram-trace-output', panel);
    var note = $('.diagram-trace-note', panel);
    if (nodeIndex < 0) {
      if (title) title.textContent = 'Starting data';
      if (input) input.textContent = item.dataset.traceInput || 'Example data';
      if (action) action.textContent = 'Press Play flow to follow these values through each block.';
      if (output) output.textContent = 'Waiting for step 1';
      if (note) note.textContent = 'The example updates with the highlighted block; the numbered list keeps every result visible.';
    } else {
      if (title) title.textContent = diagramStepText(card, nodeIndex);
      if (input) input.textContent = item.dataset.traceInput || '';
      if (action) action.textContent = item.dataset.traceAction || '';
      if (output) output.textContent = item.dataset.traceOutput || '';
      if (note) note.textContent = item.dataset.traceNote || '';
    }
    panel.classList.remove('is-updating');
    if (!prefersReducedMotion()) {
      void panel.offsetWidth;
      panel.classList.add('is-updating');
    }
  }
  function setDiagramStep(card, step) {
    var nodes = $$('.diagram-node', card);
    var keys = $$('.diagram-key li', card);
    var edges = $$('.diagram-edge', card);
    var labels = $$('.diagram-edge-label', card);
    var order = diagramOrder(card);
    if (!order.length) order = nodes.map(function (_, index) { return index; });
    var bounded = Math.max(-1, Math.min(step, order.length - 1));
    var currentNode = bounded >= 0 ? order[bounded] : -1;
    var completedNodes = bounded < 0 ? [] : order.slice(0, bounded);
    card.dataset.flowStep = String(bounded);
    card.dataset.flowNode = String(currentNode);
    nodes.forEach(function (node, index) {
      node.classList.toggle('is-active', index === currentNode);
      node.classList.toggle('is-complete', completedNodes.includes(index));
    });
    keys.forEach(function (item) {
      var nodeIndex = Number(item.dataset.step);
      item.classList.toggle('is-active', nodeIndex === currentNode);
      item.classList.toggle('is-complete', completedNodes.includes(nodeIndex));
      if (nodeIndex === currentNode) item.setAttribute('aria-current', 'step'); else item.removeAttribute('aria-current');
    });
    function updateEdge(edge) {
      var from = Number(edge.dataset.from);
      var to = Number(edge.dataset.to);
      var arrivesNow = to === currentNode && completedNodes.includes(from);
      var returnsNow = from === currentNode && completedNodes.includes(to);
      edge.classList.toggle('is-active', arrivesNow || returnsNow);
      edge.classList.toggle('is-complete', completedNodes.includes(from) && completedNodes.includes(to));
    }
    edges.forEach(updateEdge);
    labels.forEach(updateEdge);
    var count = $('.diagram-count', card);
    if (count) count.textContent = String(bounded + 1);
    var status = $('.diagram-status', card);
    var currentKey = currentNode >= 0 ? $('.diagram-key li[data-step="' + currentNode + '"]', card) : null;
    var outputSummary = currentKey && currentKey.dataset.traceOutput ? '. Output: ' + currentKey.dataset.traceOutput : '';
    if (status) status.textContent = bounded < 0 ? 'Ready: ' + order.length + ' building blocks with example data' : diagramStepText(card, currentNode) + outputSummary;
    updateDiagramTrace(card, currentNode);
  }
  function finishDiagram(card) {
    clearDiagramTimer(card);
    card.dataset.flowState = 'complete';
    $$('.diagram-node,.diagram-key li,.diagram-edge,.diagram-edge-label', card).forEach(function (element) {
      element.classList.remove('is-active');
      element.classList.add('is-complete');
      element.removeAttribute('aria-current');
    });
    var count = $('.diagram-count', card);
    var total = diagramOrder(card).length || $$('.diagram-node', card).length;
    if (count) count.textContent = String(total);
    var status = $('.diagram-status', card);
    if (status) status.textContent = 'Flow complete: all ' + total + ' building blocks connected';
    var button = $('.diagram-play', card);
    if (button) button.textContent = 'Replay flow';
  }
  function advanceReducedMotionDiagram(card) {
    var total = diagramOrder(card).length || $$('.diagram-node', card).length;
    var next = Number(card.dataset.flowStep || -1) + 1;
    if (next >= total) { finishDiagram(card); return; }
    setDiagramStep(card, next);
    card.dataset.flowState = 'paused';
    var button = $('.diagram-play', card);
    if (button) button.textContent = next === total - 1 ? 'Finish flow' : 'Next block';
  }
  function playDiagram(card) {
    if (!card) return;
    if (prefersReducedMotion()) {
      if (card.dataset.flowState === 'complete') setDiagramStep(card, -1);
      advanceReducedMotionDiagram(card);
      return;
    }
    clearDiagramTimer(card);
    if (card.dataset.flowState === 'complete') setDiagramStep(card, -1);
    card.dataset.flowState = 'running';
    var button = $('.diagram-play', card);
    if (button) button.textContent = 'Pause flow';
    function tick() {
      if (card.dataset.flowState !== 'running') return;
      var next = Number(card.dataset.flowStep || -1) + 1;
      if (next >= (diagramOrder(card).length || $$('.diagram-node', card).length)) { finishDiagram(card); return; }
      setDiagramStep(card, next);
      card._flowTimer = window.setTimeout(tick, diagramStepDelay);
    }
    tick();
  }
  function pauseDiagram(card) {
    clearDiagramTimer(card);
    card.dataset.flowState = 'paused';
    var button = $('.diagram-play', card);
    if (button) button.textContent = 'Continue flow';
    var status = $('.diagram-status', card);
    if (status) status.textContent = 'Paused at ' + diagramStepText(card, Number(card.dataset.flowNode || 0)).toLowerCase();
  }
  function toggleDiagram(card) {
    card.dataset.autoplayed = 'true';
    // A deliberate manual pause/play is never the scroll-driven pause below, so it always clears the
    // scroll flag: scrolling this card away later re-pauses it if it is running, and scrolling it back
    // will not auto-resume a pause the learner chose on purpose.
    delete card.dataset.pausedOffscreen;
    var status = $('.diagram-status', card);
    if (status) status.setAttribute('aria-live', 'polite');
    if (card.dataset.flowState === 'running') pauseDiagram(card); else playDiagram(card);
  }
  function cleanupDiagramAnimations() {
    if (diagramObserver) { diagramObserver.disconnect(); diagramObserver = null; }
    activeDiagramCards.forEach(clearDiagramTimer);
    activeDiagramCards = [];
  }
  function initializeDiagramAnimations(root) {
    cleanupDiagramAnimations();
    activeDiagramCards = $$('.diagram-card', root);
    activeDiagramCards.forEach(function (card) {
      card.classList.add('flow-ready');
      setDiagramStep(card, -1);
      if (prefersReducedMotion()) {
        card.dataset.motion = 'reduced';
        var button = $('.diagram-play', card);
        if (button) button.textContent = 'Show first block';
      }
    });
    if (prefersReducedMotion() || typeof window.IntersectionObserver !== 'function') return;
    // Keeps observing every card for as long as the lesson is on screen (never unobserves) so a
    // playing diagram that scrolls out of view is paused instead of continuing its setTimeout chain
    // and infinite CSS animations off-screen, and resumes automatically if the learner scrolls back
    // to it before finishing or pausing it themselves.
    diagramObserver = new window.IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var card = entry.target;
        if (entry.isIntersecting) {
          if (card.dataset.autoplayed !== 'true') {
            card.dataset.autoplayed = 'true';
            var autoplayStatus = $('.diagram-status', card);
            if (autoplayStatus) autoplayStatus.setAttribute('aria-live', 'off');
            playDiagram(card);
            return;
          }
          if (card.dataset.pausedOffscreen === 'true' && card.dataset.flowState === 'paused') {
            delete card.dataset.pausedOffscreen;
            playDiagram(card);
          }
          return;
        }
        if (card.dataset.flowState === 'running') {
          card.dataset.pausedOffscreen = 'true';
          pauseDiagram(card);
        }
      });
    }, { threshold: 0.15 });
    activeDiagramCards.forEach(function (card) { diagramObserver.observe(card); });
  }
  // A lesson body may carry a second table as raw <table> markup when the section's structured
  // table slot is already used. Those tables have no data-label cells, so the narrow-screen
  // stacking rules cannot apply to them; wrapping each in a scrollable, focusable region keeps the
  // right-hand columns reachable at 320 px instead of clipped by the shell's overflow-x: clip.
  function wrapInlineTables(html, title) {
    var label = title ? 'Table in ' + title : 'Table in this lesson';
    return scopeInlineHeaders(String(html || '')).replace(/<table\b([^>]*)>/g, function (match, attrs) {
      return '<div class="table-wrap table-wrap-inline" tabindex="0" role="region" aria-label="' + escapeHtml(label) + '"><table class="inline-table"' + attrs + '>';
    }).replace(/<\/table>/g, '</table></div>');
  }
  // A header row (a <thead>, or a first row made only of <th> cells) gets scope="col" on each header cell
  // that has no scope yet, so assistive technology and text extractors know which column a cell heads.
  function scopeInlineHeaders(html) {
    var addScope = function (row) { return row.replace(/<th\b(?![^>]*\sscope=)([^>]*)>/g, '<th scope="col"$1>'); };
    return html.replace(/<table\b[^>]*>[\s\S]*?<\/table>/g, function (table) {
      if (/<thead\b/.test(table)) return table.replace(/<thead\b[\s\S]*?<\/thead>/, addScope);
      return table.replace(/<tr\b[^>]*>[\s\S]*?<\/tr>/, function (row) { return /<td\b/.test(row) ? row : addScope(row); });
    });
  }
  function renderTable(table, title) {
    var label = table.caption || (title ? 'Table: ' + title : 'Comparison table');
    // Explicit table roles keep the row and cell semantics when narrow screens restyle rows as blocks.
    return '<div class="table-wrap" tabindex="0" role="region" aria-label="' + escapeHtml(label) + '"><table class="data-table" role="table"><thead role="rowgroup"><tr role="row">' +
      (table.headers || []).map(function (header) { return '<th scope="col" role="columnheader">' + escapeHtml(header) + '</th>'; }).join('') + '</tr></thead><tbody role="rowgroup">' +
      (table.rows || []).map(function (row) { return '<tr role="row">' + row.map(function (cell, index) {
        var label = (table.headers || [])[index] || '';
        return (index === 0 ? '<th scope="row" role="rowheader"' : '<td role="cell"') + ' data-label="' + escapeHtml(label) + '">' + escapeHtml(cell) + (index === 0 ? '</th>' : '</td>');
      }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  function renderLab(lab, sectionId, headingTag) {
    headingTag = headingTag || 'h3';
    var labId = slug(sectionId + '-' + lab.title);
    return '<section class="lab-card" data-lab="' + labId + '"><p class="eyebrow">Interactive calculator</p><' + headingTag + '>' + escapeHtml(lab.title) + '</' + headingTag + '><p>' +
      escapeHtml(lab.intro || '') + '</p><div class="lab-controls">' + (lab.controls || []).map(function (control) {
        var inputId = labId + '-' + control.id;
        return '<label class="lab-control" for="' + inputId + '"><span>' + escapeHtml(control.label) + '<output data-output-for="' + control.id + '">' +
          escapeHtml(control.value) + (control.unit ? ' ' + escapeHtml(control.unit) : '') + '</output></span><input id="' + inputId + '" data-control="' + escapeHtml(control.id) +
          '" data-unit="' + escapeHtml(control.unit || '') + '" type="range" min="' + escapeHtml(control.min) + '" max="' + escapeHtml(control.max) + '" step="' +
          escapeHtml(control.step) + '" value="' + escapeHtml(control.value) + '"></label>';
      }).join('') + '</div><div class="lab-output" aria-live="polite"></div><p class="lab-note">' + escapeHtml(lab.output || '') + '</p></section>';
  }
  function formatBytes(bytes) {
    if (bytes >= 1024 ** 3) return (bytes / 1024 ** 3).toFixed(2) + ' GiB';
    if (bytes >= 1024 ** 2) return (bytes / 1024 ** 2).toFixed(1) + ' MiB';
    return Math.round(bytes / 1024) + ' KiB';
  }
  function metric(label, value) { return '<div class="lab-metric"><strong>' + escapeHtml(value) + '</strong><span>' + escapeHtml(label) + '</span></div>'; }
  function calculateLabMetrics(values) {
    if (values.params != null && values.bits != null) {
      var rawGb = values.params * values.bits / 8;
      return [['raw weights', rawGb.toFixed(2) + ' GB'], ['with 25% overhead', (rawGb * 1.25).toFixed(2) + ' GB'], ['smaller than the 16-bit original by', (16 / values.bits).toFixed(1) + '×']];
    }
    if (values.layers != null && values['kv-heads'] != null && values['head-dim'] != null && values.context != null) {
      var bytesPerElement = values.bytes || 2;
      var concurrency = values.concurrency || 1;
      var perToken = 2 * values.layers * values['kv-heads'] * values['head-dim'] * bytesPerElement;
      var total = perToken * values.context * concurrency;
      return [['KV per token', formatBytes(perToken)], ['active KV total', formatBytes(total)], ['per sequence', formatBytes(total / concurrency)]];
    }
    if (values.temperature != null) {
      var logits = [4, 3, 2, 1];
      var exps = logits.map(function (logit) { return Math.exp((logit - 4) / Math.max(.05, values.temperature)); });
      var sum = exps.reduce(function (a, b) { return a + b; }, 0);
      var probabilities = exps.map(function (value) { return value / sum; });
      var entropy = -probabilities.reduce(function (total, value) { return total + value * Math.log2(value); }, 0);
      return [['top-token probability', (probabilities[0] * 100).toFixed(1) + '%'], ['entropy', entropy.toFixed(2) + ' bits'], ['distribution', probabilities.map(function (p) { return (p * 100).toFixed(0); }).join(' / ') + '%']];
    }
    if (values.bandwidth != null && (values['model-size'] != null || values.model != null)) {
      var modelSize = values['model-size'] || values.model;
      var utilization = (values.utilization || 70) / 100;
      var ceiling = values.bandwidth * utilization / modelSize;
      return [['bandwidth ceiling', ceiling.toFixed(1) + ' tok/s'], [values.concurrency ? 'if requests take turns (no batching), each gets' : 'bytes per decode', values.concurrency ? (ceiling / values.concurrency).toFixed(1) + ' tok/s' : modelSize.toFixed(1) + ' GB'], ['effective bandwidth', (values.bandwidth * utilization).toFixed(0) + ' GB/s']];
    }
    if (values.references != null && values.tools != null && values.steps != null) {
      return [['context sources', values.references + ' files'], ['at most (tool calls)', (values.tools * values.steps).toLocaleString()], ['capability surface', values.tools + ' tools × ' + values.steps + ' steps']];
    }
    if (values.system != null && values.history != null && values.retrieval != null && values.output != null && values.window != null) {
      var used = values.system + values.history + values.retrieval + values.output;
      var remaining = values.window - used;
      return [['budget used', used.toLocaleString() + ' tokens'], [remaining >= 0 ? 'headroom' : 'over budget', Math.abs(remaining).toLocaleString() + ' tokens'], ['window utilization', (used / values.window * 100).toFixed(1) + '%']];
    }
    if (values['training-samples'] != null && values.epochs != null && values['adapter-rank'] != null) {
      var exposures = values['training-samples'] * values.epochs;
      var ratio = exposures / Math.max(1, values['adapter-rank']);
      var risk = values.epochs >= 5 && values['training-samples'] < 2000 ? 'high—watch holdout loss' : 'measure on holdout';
      return [['sample exposures', exposures.toLocaleString()], ['examples per rank', ratio.toFixed(0)], ['overfit signal', risk]];
    }
    if (values.verified != null && values.template != null && values.stop != null && values.bound != null) {
      var gates = [['checksum', values.verified], ['chat template', values.template], ['cancel path', values.stop], ['loopback bind', values.bound]];
      var passed = gates.filter(function (gate) { return gate[1] === 1; }).length;
      var nextGate = gates.find(function (gate) { return gate[1] !== 1; });
      return [['gates passed', passed + ' / 4'], ['release state', passed === 4 ? 'ready for local test' : 'blocked'], ['next gate', nextGate ? nextGate[0] : 'archive command']];
    }
    if (values.n != null && values.base != null && values.candidate != null) {
      var baseRate = values.base / values.n * 100;
      var candidateRate = values.candidate / values.n * 100;
      var validCounts = values.base <= values.n && values.candidate <= values.n;
      if (!validCounts) return [['input error', 'passes exceed cases'], ['cases', values.n.toLocaleString()], ['fix', 'lower passes or raise N']];
      return [['baseline pass rate', baseRate.toFixed(1) + '%'], ['candidate pass rate', candidateRate.toFixed(1) + '%'], ['quality delta', (candidateRate - baseRate >= 0 ? '+' : '') + (candidateRate - baseRate).toFixed(1) + ' points']];
    }
    if (values.vision != null && values.embedding != null && values.stream != null && values.capacity != null) {
      var families = [];
      if (values.vision) families.push('VLM');
      if (values.embedding) families.push('encoder');
      if (values.stream) families.push('decoder');
      if (values.capacity) families.push('MoE');
      return [['active constraints', String(values.vision + values.embedding + values.stream + values.capacity)], ['candidate families', families.length ? families.join(' + ') : 'dense decoder baseline'], ['verify next', 'runtime operators']];
    }
    if (values.examples != null && values.batch != null && values.accumulation != null && values.epochs != null) {
      var effectiveBatch = values.batch * values.accumulation;
      var optimizerSteps = Math.ceil(values.examples / effectiveBatch) * values.epochs;
      return [['effective batch', effectiveBatch.toLocaleString() + ' examples'], ['optimizer steps', optimizerSteps.toLocaleString()], ['sample exposures', (values.examples * values.epochs).toLocaleString()]];
    }
    if (values.documents != null && values['chunks-per-doc'] != null && values['top-k'] != null && values['rerank-k'] != null) {
      var totalChunks = values.documents * values['chunks-per-doc'];
      return [['indexed chunks', totalChunks.toLocaleString()], ['retrieval candidates', values['top-k'].toLocaleString()], ['reranked into context', Math.min(values['top-k'], values['rerank-k']).toLocaleString()]];
    }
    var sampleCount = values['sample-count'] || values.samples || values.cases;
    var baseline = values['baseline-pass'] || values.baseline;
    var candidate = values['candidate-pass'] || values.candidate;
    if (sampleCount != null && baseline != null && candidate != null) {
      var delta = candidate - baseline;
      var standardError = Math.sqrt(Math.max(.0001, (candidate / 100) * (1 - candidate / 100) / sampleCount)) * 100;
      return [['quality delta', (delta >= 0 ? '+' : '') + delta.toFixed(1) + ' points'], ['candidate passes', Math.round(sampleCount * candidate / 100) + ' / ' + sampleCount], ['approx. uncertainty', '±' + (1.96 * standardError).toFixed(1) + ' points']];
    }
    return [['configured inputs', Object.keys(values).length.toString()], ['status', 'scenario ready'], ['next step', 'change one variable']];
  }
  function updateLab(labElement) {
    var values = {};
    $$('[data-control]', labElement).forEach(function (input) {
      values[input.dataset.control] = Number(input.value);
      var output = $('[data-output-for="' + input.dataset.control + '"]', labElement);
      if (output) output.textContent = input.value + (input.dataset.unit ? ' ' + input.dataset.unit : '');
    });
    var outputElement = $('.lab-output', labElement);
    if (!outputElement) return;
    outputElement.innerHTML = calculateLabMetrics(values).map(function (entry) { return metric(entry[0], entry[1]); }).join('');
  }

  // The worked example for the active lens: the per-module one from data/course-data-lens-examples.js when the
  // lens has an entry for this module (shown on the lesson it is anchored to), otherwise the single
  // profile.example (shown on that module's primer). One block per page; never both.
  function personaExampleMarkup(profile, module, step) {
    if (!profile || step.type !== 'lesson') return '';
    var byLens = course.lensExamples && course.lensExamples[profile.id];
    var lensExample = byLens && byLens[module.id];
    var example = null;
    if (lensExample) {
      if (step.id === lensExample.sectionId) example = lensExample;
    } else if (profile.example && profile.example.moduleId === module.id && step.id === 'primer') {
      example = profile.example;
    }
    if (!example) return '';
    return '<section class="persona-example" aria-labelledby="persona-example-title"><p class="eyebrow">Practical example for this learning lens</p><h2 id="persona-example-title">' + escapeHtml(example.title) + '</h2><div class="persona-example-grid">' +
      '<div><span>Input</span><p>' + escapeHtml(example.input) + '</p></div>' +
      '<div><span>Action</span><p>' + escapeHtml(example.action) + '</p></div>' +
      '<div><span>Output</span><p>' + escapeHtml(example.output) + '</p></div>' +
      '<div><span>Meaning</span><p>' + escapeHtml(example.meaning) + '</p></div>' +
      '</div></section>';
  }
  function personaGuideMarkup(profile, module, step) {
    if (!profile) return '';
    var recommended = isRecommendedModule(module, profile);
    var focus = moduleFocusFor(profile, module) || (recommended ? profile.short : 'This module is outside the shorter recommended path, but the learning lens still highlights the parts relevant to your goal.');
    var condensed = step.type === 'lesson' && step.id === 'primer' && !state.fullDetail && (profile.condensedModules || []).includes(module.id);
    return '<aside class="persona-guide"><div><p class="eyebrow">' + escapeHtml(profile.name) + ' lens · ' + (recommended ? 'recommended' : 'reference') + '</p><h2>' + (condensed ? 'Fast recap before the lesson' : 'Why this matters for your goal') + '</h2><p>' + escapeHtml(focus) + '</p></div>' +
      (condensed ? '<button class="btn ghost" type="button" data-persona-action="full-detail">Use full explanations</button>' : '') + '</aside>' + personaExampleMarkup(profile, module, step);
  }
  function condensedPrimerMarkup(module, section, profile) {
    var rows = section.table && Array.isArray(section.table.rows) ? section.table.rows.slice(0, 8) : [];
    var remaining = section.table && Array.isArray(section.table.rows) ? Math.max(0, section.table.rows.length - rows.length) : 0;
    return '<section class="persona-recap" aria-labelledby="persona-recap-title"><p class="eyebrow">Condensed foundation</p><h2 id="persona-recap-title">Essential terms for ' + escapeHtml(module.title) + '</h2><p>' + escapeHtml(module.summary) + '</p><p><strong>This recap assumes:</strong> ' + escapeHtml((profile.assumedKnowledge || []).join('; ')) + '. If a definition is unfamiliar, open the complete terms before continuing.</p>' +
      (rows.length ? '<dl class="persona-recap-terms">' + rows.map(function (row) {
        return '<div><dt>' + escapeHtml(row[0]) + '</dt><dd>' + escapeHtml(row[1]) + '<small>Example: ' + escapeHtml(row[2]) + '</small></dd></div>';
      }).join('') + '</dl>' : '') +
      (remaining ? '<p class="persona-recap-more">The complete reference contains ' + remaining + ' more defined term' + (remaining === 1 ? '' : 's') + ' and examples.</p>' : '') + '</section>';
  }

  // The plain-language companion (data/course-data-plain-companion.js) for one lesson step. A lens whose
  // profile sets plainCompanion: 'open' (the teenager lens) shows it open above the lesson with a
  // "The full lesson" divider; every other lens and the full course get the same text in a closed
  // <details>. Quiz steps and the print view never include it. Missing data renders nothing.
  var PLAIN_COMPANION_ADULT_LINE = 'For the adult: the full lesson on this page has the detailed warnings. Please read them before you help.';
  function plainCompanionMarkup(module, step, profile) {
    if (!module || !step || step.type !== 'lesson' || !step.section) return '';
    var companion = course.plainCompanion;
    var record = companion && companion.modules && companion.modules[module.id];
    var entry = record && record.sections && record.sections[step.section.id];
    if (!entry || !Array.isArray(entry.plain) || !entry.analogy) return '';
    var open = Boolean(profile && profile.plainCompanion === 'open');
    var analogy = entry.analogy;
    var pairs = function (list, className, leftLabel, rightLabel) {
      return '<dl class="' + className + '">' + list.filter(function (pair) { return Array.isArray(pair) && pair.length === 2; }).map(function (pair) {
        return '<div><dt>' + (leftLabel ? '<span class="plain-companion-label">' + leftLabel + '</span>' : '') + escapeHtml(pair[0]) + '</dt><dd>' + (rightLabel ? '<span class="plain-companion-label">' + rightLabel + '</span>' : '') + escapeHtml(pair[1]) + '</dd></div>';
      }).join('') + '</dl>';
    };
    // On the primer step the module intro leads (it introduces the whole module). Then the big idea and
    // the sketch when the entry has them, the analogy (picture, mapping, where it stops working), the plain
    // paragraphs, words, the ask-first boundary, and the try-it step it guards.
    var inner = '<h2 id="plain-companion-title"' + (open ? '' : ' class="sr-only"') + '>Plain-language version</h2>' +
      (open ? '<p class="plain-companion-audience">Written for ages 13 to 15. The full lesson has every detail.</p>' : '') +
      (step.section.id === 'primer' && record.intro ? '<p class="plain-companion-intro">' + escapeHtml(record.intro) + '</p>' : '') +
      (entry.idea ? '<h3>The big idea</h3><p class="plain-companion-idea">' + escapeHtml(entry.idea) + '</p>' : '') +
      (entry.sketch ? renderFigure(entry.sketch, 'sketch-' + module.id + '-' + step.section.id, 'h3', 'teen') : '') +
      // Open, the analogy is its own collapsible panel (open by default); the heading sits in the summary.
      (open ? '<details class="plain-companion-analogy" open><summary>' : '') + '<h3>Picture it like this</h3>' + (open ? '</summary><div class="plain-companion-analogy-body">' : '') +
      '<p class="plain-companion-picture">' + escapeHtml(analogy.picture) + '</p>' +
      (Array.isArray(analogy.maps) && analogy.maps.length ? pairs(analogy.maps, 'plain-companion-map', 'In the picture', 'In the lesson') : '') +
      '<p class="plain-companion-breaks"><strong>Where the picture stops working:</strong> ' + escapeHtml(analogy.breaks) + '</p>' + (open ? '</div></details>' : '') +
      '<h3>In plain words</h3>' +
      entry.plain.map(function (paragraph) { return '<p>' + escapeHtml(paragraph) + '</p>'; }).join('') +
      (Array.isArray(entry.words) && entry.words.length ? '<h3>Words to know</h3>' + pairs(entry.words, 'plain-companion-words', '', '') : '') +
      // The ask-first caution comes right before the step it guards, so a reader meets it before doing anything.
      // The closing line is one fixed sentence for the adult, so no lesson entry carries its own copy.
      (entry.askFirst ? '<aside class="callout warning plain-companion-ask"><h3>Ask first</h3><p>' + escapeHtml(entry.askFirst) + '</p><p class="plain-companion-adult">' + escapeHtml(PLAIN_COMPANION_ADULT_LINE) + '</p></aside>' : '') +
      (entry.tryIt ? '<h3>Try it</h3><p>' + escapeHtml(entry.tryIt) + '</p>' : '');
    if (open) return '<section class="plain-companion is-open" aria-labelledby="plain-companion-title">' + inner + '</section><h2 class="plain-companion-divider">The full lesson</h2>';
    return '<details class="plain-companion"><summary>Plain-language version with an analogy (written for ages 13 to 15)</summary><div class="plain-companion-body">' + inner + '</div></details>';
  }

  // The body of a lesson page. When the plain-language companion shows open (the teenager lens) the page
  // carries a two-button switch and two sibling regions, the plain version and the full lesson. Both
  // regions are always in the markup and neither is hidden here: applyLessonVersion hides one after the
  // page renders, so a failed script, print, search, "On this page" and deep links still reach the full
  // lesson. Every other lens, and the full course, get the lesson exactly as before with no switch.
  function lessonBodyMarkup(module, step, profile, fullLesson) {
    var companion = plainCompanionMarkup(module, step, profile);
    var divider = '<h2 class="plain-companion-divider">The full lesson</h2>';
    if (!companion || companion.slice(-divider.length) !== divider) return companion + fullLesson;
    return '<div class="version-switch" role="group" aria-label="Choose a version of this lesson" hidden>' +
      '<button class="version-option" type="button" data-lesson-version="plain" aria-controls="lessonVersionPlain" aria-pressed="false">Plain version</button>' +
      '<button class="version-option" type="button" data-lesson-version="full" aria-controls="lessonVersionFull" aria-pressed="false">Full lesson</button></div>' +
      '<div class="lesson-version" id="lessonVersionPlain" data-version="plain">' + companion.slice(0, -divider.length) + '</div>' +
      '<div class="lesson-version" id="lessonVersionFull" data-version="full">' + divider + fullLesson + '</div>';
  }

  // idPrefix (print view only) is the module id; every module has a "primer" section, so the print-all
  // view would otherwise repeat id="section-primer". Lesson pages leave it empty, so their ids and links stay as they were.
  // moduleId (optional) makes the callout and equation anchors stable: "callout-<module>-<section>" and
  // "equation-<module>-<section>-<n>". The lesson's own headings (callout, diagram, lab) sit one level below
  // the section heading, or directly below the page's h1 on a lesson page, which has no section heading.
  function renderSection(section, index, headingLevel, standalone, idPrefix, moduleId) {
    var callout = section.callout;
    var isPrimer = section.id === 'primer';
    var isNotation = section.id.indexOf('notation-') === 0;
    var headingTag = headingLevel === 'h3' ? 'h3' : 'h2';
    var heading = standalone ? '' : '<' + headingTag + ' class="lesson-heading"><span class="section-index">' + (isPrimer ? 'Terms' : String(index)) + '</span>' + escapeHtml(section.title) + '</' + headingTag + '>';
    var reviewed = section.reviewedAt ? '<p class="reviewed-note">Commands and version-sensitive details checked on <time datetime="' + escapeHtml(section.reviewedAt) + '">' + escapeHtml(section.reviewedAt) + '</time>. Re-check flags, versions, and sizes against the official documentation before you run anything.</p>' : '';
    // A note-like callout (a definition, a practice tip, a worked formula) is set at the start of the
    // section so wide screens can hang it in the right margin beside the text; narrow screens and print
    // keep it inline there. Warnings, dangers, security and version cautions stay after the text as
    // ruled notes, next to the action they govern.
    var marginNote = callout && marginCalloutTypes.indexOf(callout.type) >= 0;
    var childTag = standalone ? 'h2' : (headingLevel === 'h3' ? 'h4' : 'h3');
    var anchorBase = moduleId ? escapeHtml(moduleId) + '-' + escapeHtml(section.id) : '';
    var calloutMarkup = callout ? '<aside class="callout ' + escapeHtml(callout.type || '') + (marginNote ? ' margin-note' : '') + '"' + (anchorBase ? ' id="callout-' + anchorBase + '"' : '') + '><' + childTag + '>' + escapeHtml(callout.title || 'Note') + '</' + childTag + '><p>' + escapeHtml(callout.body || '') + '</p></aside>' : '';
    var equationMarkup = section.equations ? section.equations.map(function (equation, equationIndex) { return renderEquation(equation, anchorBase ? 'equation-' + anchorBase + '-' + (equationIndex + 1) : ''); }).join('') : '';
    return '<section class="content-section' + (isPrimer ? ' primer-section' : '') + (isNotation ? ' notation-section' : '') + (marginNote ? ' has-margin-note' : '') + '" id="section-' + (idPrefix ? escapeHtml(idPrefix) + '-' : '') + escapeHtml(section.id) + '"' + (standalone ? ' aria-labelledby="lessonTitle"' : '') + '>' + heading + reviewed + (marginNote ? calloutMarkup : '') + '<div class="prose">' + wrapInlineTables(section.body, section.title) + '</div>' +
      (section.equations ? '<div class="equations">' + equationMarkup + '</div>' : '') +
      (section.figure ? renderFigure(section.figure, 'figure-' + (moduleId ? moduleId + '-' : (idPrefix ? idPrefix + '-' : '')) + section.id, childTag, 'lesson') : '') +
      (marginNote ? '' : calloutMarkup) +
      (section.diagram ? renderDiagram(section.diagram, section.id, childTag) : '') + (section.table ? renderTable(section.table, section.title) : '') + (section.lab ? renderLab(section.lab, section.id, childTag) : '') + '</section>';
  }
  // Callout types short and note-like enough for the margin. Every other type (warning, danger,
  // security, pitfall, version, decision, runbook, and any new type) stays inline by default.
  var marginCalloutTypes = ['definition', 'practice', 'formula', 'measurement', 'tradeoff', 'experiment', 'info'];
  function renderQuizResultPanel(module) {
    var result = quizResultFor(module, state.answers, presentedQuizQuestions(module));
    var attempt = quizAttemptNumber(module.id);
    var records = state.history.filter(function (record) { return record.moduleId === module.id; }).slice().reverse();
    // One source for the status sentence, so the first render and later in-place updates always agree.
    var status = quizResultPanelState(module).status;
    var persistence = state.storageAvailable ? 'Your result and attempt history stay only in this browser.' : 'Browser storage is unavailable; this result will disappear when the page closes.';
    var history = records.length ? '<details class="quiz-attempt-history"><summary>Attempt history (' + records.length + ')</summary><ol>' + records.map(function (record) {
      var recordStatus = record.answered === record.total ? record.correct + ' of ' + record.total + ' correct' : record.answered + ' of ' + record.total + ' answered';
      return '<li><span>Attempt ' + record.attempt + ' · ' + recordStatus + '</span><time datetime="' + escapeHtml(record.updatedAt) + '">' + escapeHtml(formatHistoryTime(record.updatedAt)) + '</time></li>';
    }).join('') + '</ol></details>' : '';
    return '<section class="quiz-result-panel" id="quizResultPanel" tabindex="-1" aria-labelledby="quizResultTitle"><div class="quiz-result-heading"><h3 id="quizResultTitle">Your result</h3>' +
      '<button class="btn ghost quiz-redo" type="button" data-quiz-action="redo"' + (result.answered ? '' : ' hidden') + '>Start a new attempt</button></div>' +
      '<p id="quizResultStatus" role="status" aria-live="polite">' + escapeHtml(status) + '</p><table class="quiz-result-metrics"><caption class="sr-only">Result for this attempt</caption><tbody><tr><th scope="row">Attempt</th><td data-metric="attempt">' + attempt + '</td></tr><tr><th scope="row">Answered</th><td data-metric="answered">' + result.answered + ' of ' + result.total + '</td></tr><tr><th scope="row">Correct</th><td data-metric="correct">' + result.correct + ' of ' + result.total + '</td></tr></tbody></table><p class="quiz-storage-note">' + escapeHtml(persistence) + '</p><div class="quiz-attempt-history-slot">' + history + '</div></section>';
  }
  var inheritedPassLabel = 'Unlocked by earlier progress — knowledge check not yet taken';
  function inheritedOnly(module) { return state.inheritedPasses.indexOf(module.id) >= 0 && !modulePassed(module, state.results, state.history); }
  function quizResultPanelState(module) {
    var result = quizResultFor(module, state.answers, presentedQuizQuestions(module));
    return {
      attempt: quizAttemptNumber(module.id),
      result: result,
      status: result.answered === 0 ? (inheritedOnly(module) ? inheritedPassLabel + '.' : 'No answers saved for this attempt yet.') :
        (result.answered === result.total ? result.correct + ' of ' + result.total + ' correct. This attempt is complete.' : result.answered + ' of ' + result.total + ' answered. Keep going to complete this attempt.')
    };
  }
  function updateQuizResultPanel(module) {
    // Patch the existing panel in place so the live status region announces the change
    // instead of being replaced by a new, already-populated node that assistive technology may skip.
    var panel = document.getElementById('quizResultPanel');
    if (!panel) return;
    var fresh = document.createElement('div');
    fresh.innerHTML = renderQuizResultPanel(module);
    var current = quizResultPanelState(module);
    var status = document.getElementById('quizResultStatus');
    if (status && status.textContent !== current.status) status.textContent = current.status;
    ['attempt', 'answered', 'correct'].forEach(function (metric) {
      var target = $('[data-metric="' + metric + '"]', panel);
      var source = $('[data-metric="' + metric + '"]', fresh);
      if (target && source && target.textContent !== source.textContent) target.textContent = source.textContent;
    });
    var redo = $('.quiz-redo', panel);
    if (redo) redo.hidden = current.result.answered === 0;
    var slot = $('.quiz-attempt-history-slot', panel);
    var freshSlot = $('.quiz-attempt-history-slot', fresh);
    if (slot && freshSlot) {
      var wasOpen = Boolean($('details[open]', slot));
      slot.innerHTML = freshSlot.innerHTML;
      var details = $('details', slot);
      if (details && wasOpen) details.open = true;
    }
  }
  function quizQuestionsFor(module, profile) {
    var all = module && Array.isArray(module.quiz) ? module.quiz : [];
    if (!profile || !Array.isArray(profile.quizLevels) || !profile.quizLevels.length) return all;
    var filtered = all.filter(function (question) { return profile.quizLevels.indexOf(quizQuestionLevel(question)) >= 0; });
    return filtered.length ? filtered : all;
  }
  // The quiz levels actually in effect for this module right now: the active lens's quizLevels
  // filter, intersected with the levels this module's pool actually has (so a lens permitting a level
  // the module has no questions for cannot inflate what was really tested), sorted in quizLevels
  // order. When the active lens has no filter (or every level it permits is absent from this module's
  // pool, mirroring quizQuestionsFor's and course.quizDraw's "no matches — show the whole pool"
  // fallback), the full pool's levels are what was actually in effect, so that is what is returned.
  function activeQuizLevels(module) {
    var pool = poolLevels(module);
    var profile = selectedProfile();
    var requested = profile && Array.isArray(profile.quizLevels) && profile.quizLevels.length ? profile.quizLevels : null;
    if (!requested) return pool;
    var inEffect = pool.filter(function (level) { return requested.indexOf(level) >= 0; });
    return inEffect.length ? inEffect : pool;
  }
  function presentedQuizQuestions(module) {
    var profile = selectedProfile();
    // course.quizDraw (defined by data/course-data-quiz-bank.js) draws a deterministic, attempt-specific
    // subset from the module's question pool so every attempt need not show the same questions; a
    // fixture module used without a loaded quiz bank (as in tests) falls back to the pre-draw
    // behaviour of simply filtering the whole pool by the lens's allowed levels.
    if (course.quizDraw) {
      var levels = profile && Array.isArray(profile.quizLevels) && profile.quizLevels.length ? profile.quizLevels : null;
      return course.quizDraw(module, quizAttemptNumber(module.id), levels, quizDrawSalt());
    }
    return quizQuestionsFor(module, profile);
  }
  // Same inputs and fallback as presentedQuizQuestions, but only the count a full draw would return
  // (course.quizDrawCount mirrors quizDraw's count formula without building the drawn question list),
  // so the course-overview knowledge-check total does not run the whole draw once per visible module.
  function presentedQuizCount(module) {
    var profile = selectedProfile();
    if (course.quizDrawCount) {
      var levels = profile && Array.isArray(profile.quizLevels) && profile.quizLevels.length ? profile.quizLevels : null;
      return course.quizDrawCount(module, levels);
    }
    return quizQuestionsFor(module, profile).length;
  }
  function quizOptionMarkup(moduleId, qIndex, groupSuffix, optionIndex, option, inputType, note) {
    var noteMarkup = typeof note === 'string' && note ? '<small class="quiz-option-note">' + escapeHtml(note) + '</small>' : '';
    return '<label class="quiz-option"><input type="' + inputType + '" name="quiz-' + escapeHtml(moduleId) + '-' + qIndex + groupSuffix + '" value="' + optionIndex + '"><span class="quiz-option-text">' + escapeHtml(option) + '</span>' + noteMarkup + '</label>';
  }
  function optionRows(fieldset, selector) { return $$(selector || '.quiz-option', fieldset); }
  function addQuizMark(element, state, text) {
    if (!element) return;
    var mark = $('.quiz-mark', element);
    if (!mark) { mark = document.createElement('span'); mark.className = 'quiz-mark'; element.appendChild(mark); }
    element.classList.add(state);
    mark.textContent = text;
  }
  function markChoiceRows(rows, chosenSet, answerSet, correct) {
    rows.forEach(function (row, index) {
      var isAnswer = answerSet.indexOf(index) >= 0;
      var isChosen = chosenSet.indexOf(index) >= 0;
      if (isAnswer && isChosen) addQuizMark(row, 'is-correct', correct ? '✓ Your answer (correct)' : '✓ Correct');
      else if (isAnswer) addQuizMark(row, 'is-missed', 'Correct answer');
      else if (isChosen) addQuizMark(row, 'is-incorrect', '✗ Your answer');
    });
  }
  var quizTypes = {
    'multiple-choice': {
      instruction: function () { return 'Choose one answer.'; },
      incomplete: 'Choose an option before checking.',
      render: function (question, qIndex, moduleId) {
        // Some multiple-choice questions carry a situation the stem refers to; show it before the options.
        var situation = question.scenario ? '<div class="quiz-scenario"><p>' + escapeHtml(question.scenario) + '</p>' + (question.scenarioCode ? '<pre><code>' + escapeHtml(question.scenarioCode) + '</code></pre>' : '') + '</div>' : '';
        return situation + '<div class="quiz-options">' + question.options.map(function (option, optionIndex) { return quizOptionMarkup(moduleId, qIndex, '', optionIndex, option, 'radio', question.optionNotes && question.optionNotes[optionIndex]); }).join('') + '</div>';
      },
      read: function (fieldset) { var checked = $('.quiz-options input:checked', fieldset); return checked ? Number(checked.value) : undefined; },
      restore: function (fieldset, question, value) { var input = $('.quiz-options input[value="' + value + '"]', fieldset); if (input) input.checked = true; },
      mark: function (fieldset, question, value, grade) { markChoiceRows(optionRows(fieldset), [value], [question.answer], grade.correct); },
      key: function (question) { return 'Answer: ' + escapeHtml(question.options[question.answer]); }
    },
    'multi-select': {
      instruction: function () { return 'Select every option that applies, then check.'; },
      incomplete: 'Select at least one option before checking.',
      render: function (question, qIndex, moduleId) {
        return '<div class="quiz-options">' + question.options.map(function (option, optionIndex) { return quizOptionMarkup(moduleId, qIndex, '', optionIndex, option, 'checkbox', question.optionNotes && question.optionNotes[optionIndex]); }).join('') + '</div>';
      },
      read: function (fieldset) { var chosen = $$('.quiz-options input:checked', fieldset).map(function (input) { return Number(input.value); }); return chosen.length ? sortedNumbers(chosen) : undefined; },
      restore: function (fieldset, question, value) { value.forEach(function (entry) { var input = $('.quiz-options input[value="' + entry + '"]', fieldset); if (input) input.checked = true; }); },
      mark: function (fieldset, question, value, grade) { markChoiceRows(optionRows(fieldset), value, question.answer, grade.correct); },
      key: function (question) { return 'Answers: ' + question.answer.map(function (index) { return escapeHtml(question.options[index]); }).join('; '); }
    },
    numeric: {
      instruction: function (question) { return 'Enter a number' + (question.answer && question.answer.unit ? ' in ' + escapeHtml(question.answer.unit) : '') + '. Round as the question asks; a small tolerance is accepted.'; },
      incomplete: 'Enter a number before checking.',
      render: function (question, qIndex, moduleId) {
        var inputId = 'quiz-' + escapeHtml(moduleId) + '-' + qIndex + '-value';
        var unit = question.answer && question.answer.unit ? '<span class="quiz-unit">' + escapeHtml(question.answer.unit) + '</span>' : '';
        return '<div class="quiz-numeric-row"><label class="sr-only" for="' + inputId + '">Your answer</label><input id="' + inputId + '" class="quiz-numeric" type="text" inputmode="decimal" autocomplete="off" spellcheck="false">' + unit + '</div>';
      },
      read: function (fieldset) { var input = $('.quiz-numeric', fieldset); var number = parseQuizNumber(input ? input.value : ''); return Number.isFinite(number) ? { value: number } : undefined; },
      restore: function (fieldset, question, value) { var input = $('.quiz-numeric', fieldset); if (input) input.value = String(value.value); },
      mark: function (fieldset, question, value, grade) {
        var row = $('.quiz-numeric-row', fieldset);
        var unit = grade.detail.unit ? ' ' + grade.detail.unit : '';
        addQuizMark(row, grade.correct ? 'is-correct' : 'is-incorrect', (grade.correct ? '✓ ' : '✗ ') + 'Accepted: ' + formatQuizNumber(grade.detail.low) + ' to ' + formatQuizNumber(grade.detail.high) + unit);
      },
      key: function (question) { return 'Answer: ' + formatQuizNumber(question.answer.value) + (question.answer.unit ? ' ' + escapeHtml(question.answer.unit) : '') + ' (±' + formatQuizNumber(question.answer.tolerance) + ')'; }
    },
    ordering: {
      instruction: function () { return 'Arrange the items into the correct order with the move buttons, then check.'; },
      incomplete: 'Arrange the items before checking.',
      render: function (question) {
        return '<ol class="quiz-ordering">' + question.options.map(function (option, optionIndex) { return orderingItemMarkup(option, optionIndex); }).join('') + '</ol>';
      },
      read: function (fieldset) { return $$('.quiz-ordering li', fieldset).map(function (item) { return Number(item.dataset.option); }); },
      restore: function (fieldset, question, value) {
        var list = $('.quiz-ordering', fieldset);
        if (!list) return;
        value.forEach(function (optionIndex) { var item = $('li[data-option="' + optionIndex + '"]', list); if (item) list.appendChild(item); });
        renumberOrdering(list);
      },
      mark: function (fieldset, question, value, grade) {
        $$('.quiz-ordering li', fieldset).forEach(function (item, position) {
          var option = Number(item.dataset.option);
          var correctPosition = grade.detail.correctOrder.indexOf(option) + 1;
          if (grade.detail.correctOrder[position] === option) addQuizMark(item, 'is-correct', '✓ Position ' + (position + 1));
          else addQuizMark(item, 'is-incorrect', '✗ Belongs at position ' + correctPosition);
        });
      },
      key: function (question) { return 'Order: ' + question.answer.map(function (index, position) { return (position + 1) + '. ' + escapeHtml(question.options[index]); }).join(' '); }
    },
    matching: {
      instruction: function () { return 'Match every item on the left with one item on the right, then check.'; },
      incomplete: 'Match every item before checking.',
      render: function (question, qIndex, moduleId) {
        var right = question.options.right;
        return '<div class="quiz-matching">' + question.options.left.map(function (left, leftIndex) {
          var selectId = 'quiz-' + escapeHtml(moduleId) + '-' + qIndex + '-match-' + leftIndex;
          return '<div class="quiz-match-row"><label for="' + selectId + '">' + escapeHtml(left) + '</label><select id="' + selectId + '" class="quiz-match" data-left="' + leftIndex + '"><option value="">Choose…</option>' +
            right.map(function (item, rightIndex) { return '<option value="' + rightIndex + '">' + escapeHtml(item) + '</option>'; }).join('') + '</select></div>';
        }).join('') + '</div>';
      },
      read: function (fieldset) { var values = $$('.quiz-match', fieldset).map(function (select) { return select.value === '' ? NaN : Number(select.value); }); return values.every(Number.isInteger) ? values : undefined; },
      restore: function (fieldset, question, value) { $$('.quiz-match', fieldset).forEach(function (select, index) { select.value = String(value[index]); }); },
      mark: function (fieldset, question, value, grade) {
        $$('.quiz-match-row', fieldset).forEach(function (row, index) {
          if (grade.detail.perLeft[index]) addQuizMark(row, 'is-correct', '✓ Correct');
          else addQuizMark(row, 'is-incorrect', '✗ Correct match: ' + question.options.right[question.answer[index]]);
        });
      },
      key: function (question) { return 'Matches: ' + question.options.left.map(function (left, index) { return escapeHtml(left) + ' → ' + escapeHtml(question.options.right[question.answer[index]]); }).join('; '); }
    },
    scenario: {
      instruction: function () { return 'Read the situation, choose what to do, then choose why. Both parts must be right.'; },
      incomplete: 'Choose both an action and a reason before checking.',
      render: function (question, qIndex, moduleId) {
        var code = question.scenarioCode ? '<pre><code>' + escapeHtml(question.scenarioCode) + '</code></pre>' : '';
        return '<div class="quiz-scenario"><p>' + escapeHtml(question.scenario) + '</p>' + code + '</div>' +
          '<div class="quiz-subgroup" role="group" aria-label="What should you do?"><p>What should you do?</p><div class="quiz-options" data-tier="answer">' +
          question.options.map(function (option, optionIndex) { return quizOptionMarkup(moduleId, qIndex, '-a', optionIndex, option, 'radio', question.optionNotes && question.optionNotes[optionIndex]); }).join('') + '</div></div>' +
          '<div class="quiz-subgroup" role="group" aria-label="Why?"><p>Why?</p><div class="quiz-options" data-tier="reason">' +
          question.reasons.map(function (reason, reasonIndex) { return quizOptionMarkup(moduleId, qIndex, '-r', reasonIndex, reason, 'radio', question.reasonNotes && question.reasonNotes[reasonIndex]); }).join('') + '</div></div>';
      },
      read: function (fieldset) {
        var answer = $('[data-tier="answer"] input:checked', fieldset);
        var reason = $('[data-tier="reason"] input:checked', fieldset);
        return answer && reason ? { answer: Number(answer.value), reason: Number(reason.value) } : undefined;
      },
      restore: function (fieldset, question, value) {
        var answer = $('[data-tier="answer"] input[value="' + value.answer + '"]', fieldset);
        var reason = $('[data-tier="reason"] input[value="' + value.reason + '"]', fieldset);
        if (answer) answer.checked = true;
        if (reason) reason.checked = true;
      },
      mark: function (fieldset, question, value, grade) {
        markChoiceRows(optionRows(fieldset, '[data-tier="answer"] .quiz-option'), [value.answer], [question.answer], grade.detail.answerCorrect);
        markChoiceRows(optionRows(fieldset, '[data-tier="reason"] .quiz-option'), [value.reason], [question.reasonAnswer], grade.detail.reasonCorrect);
      },
      key: function (question) { return 'Action: ' + escapeHtml(question.options[question.answer]) + ' — Reason: ' + escapeHtml(question.reasons[question.reasonAnswer]); }
    }
  };
  function quizTypeFor(question) { return quizTypes[quizQuestionType(question)] || quizTypes['multiple-choice']; }
  function formatQuizNumber(value) {
    if (!Number.isFinite(value)) return '';
    var rounded = Math.round(value * 10000) / 10000;
    return String(rounded);
  }
  function orderingItemMarkup(option, optionIndex) {
    var label = escapeHtml(option);
    return '<li data-option="' + optionIndex + '"><span class="quiz-order-index">' + (optionIndex + 1) + '</span><span class="quiz-order-text">' + label + '</span><span class="quiz-order-controls">' +
      '<button type="button" class="icon-btn" data-quiz-action="move-up" aria-label="Move “' + label + '” up">↑</button>' +
      '<button type="button" class="icon-btn" data-quiz-action="move-down" aria-label="Move “' + label + '” down">↓</button></span></li>';
  }
  function renumberOrdering(list) {
    var items = $$('li', list);
    items.forEach(function (item, position) {
      var index = $('.quiz-order-index', item);
      if (index) index.textContent = String(position + 1);
      var up = $('[data-quiz-action="move-up"]', item);
      var down = $('[data-quiz-action="move-down"]', item);
      if (up) up.disabled = position === 0 || list.closest('.is-graded') !== null;
      if (down) down.disabled = position === items.length - 1 || list.closest('.is-graded') !== null;
    });
  }
  function moveOrderingItem(button, direction) {
    var item = button.closest('li');
    var list = item && item.parentNode;
    if (!item || !list || list.closest('.is-graded')) return;
    var sibling = direction < 0 ? item.previousElementSibling : item.nextElementSibling;
    if (!sibling) return;
    if (direction < 0) list.insertBefore(item, sibling); else list.insertBefore(sibling, item);
    renumberOrdering(list);
    var same = $('[data-quiz-action="' + button.dataset.quizAction + '"]', item);
    var fallback = $('[data-quiz-action="' + (direction < 0 ? 'move-down' : 'move-up') + '"]', item);
    if (same && !same.disabled) same.focus(); else if (fallback) fallback.focus();
    var note = $('.quiz-check-note', item.closest('.quiz-question'));
    var position = $$('li', list).indexOf(item) + 1;
    if (note) note.textContent = 'Moved “' + ($('.quiz-order-text', item) || {}).textContent + '” to position ' + position + '.';
  }
  function answerKeyMarkup(question) {
    var route = question.source && question.source.moduleId && question.source.sectionId ? '#/module/' + encodeURIComponent(question.source.moduleId) + '/lesson/' + encodeURIComponent(question.source.sectionId) : '';
    return '<p class="eyebrow">Instructor answer key</p><p>' + quizTypeFor(question).key(question) + '</p>' +
      (question.misconception ? '<p><strong>Misconception targeted:</strong> ' + escapeHtml(question.misconception) + '</p>' : '') +
      '<p><span class="quiz-level">' + escapeHtml(quizQuestionLevel(question)) + '</span>' + (question.bloom ? ' <span class="quiz-level">' + escapeHtml(question.bloom) + '</span>' : '') +
      (route ? ' <a href="' + escapeHtml(route) + '">Source lesson</a>' : '') + '</p>';
  }
  // Printed or PDF output carries answers only in one closing appendix. A question printed in the body has
  // no key, no explanation and no per-option note; this builds the appendix entry for it, numbered as the
  // printed question is ("Question N", N counting from 1 within its module).
  function printAnswerEntry(question, number) {
    var route = question.source && question.source.moduleId && question.source.sectionId ? '#/module/' + encodeURIComponent(question.source.moduleId) + '/lesson/' + encodeURIComponent(question.source.sectionId) : '';
    var notes = function (list, labels) {
      if (!Array.isArray(list) || !Array.isArray(labels)) return '';
      var items = list.map(function (note, index) { return note && labels[index] !== undefined ? '<li><em>' + String.fromCharCode(97 + index) + '. ' + escapeHtml(String(labels[index])) + '</em> ' + escapeHtml(note) + '</li>' : ''; }).join('');
      return items ? '<ul class="print-answer-notes">' + items + '</ul>' : '';
    };
    return '<li class="print-answer-entry"><h4 class="print-answer-number">Question ' + number + '</h4><p>' + quizTypeFor(question).key(question) + '</p>' +
      (question.explanation ? '<p>' + escapeHtml(question.explanation) + '</p>' : '') +
      notes(question.optionNotes, Array.isArray(question.options) ? question.options : null) + notes(question.reasonNotes, question.reasons) +
      (question.misconception ? '<p><strong>Common mix-up:</strong> ' + escapeHtml(question.misconception) + '</p>' : '') +
      (route ? '<p><a href="' + escapeHtml(route) + '">Source lesson</a></p>' : '') + '</li>';
  }
  // groups: [{ module, questions }]. One section, last in the printed output, starting a new page. Empty
  // when no group has a question, so output with no quiz gets no appendix.
  function printAppendixMarkup(groups, extraClass) {
    var filled = groups.filter(function (group) { return group.questions.length; });
    if (!filled.length) return '';
    return '<section class="print-appendix' + (extraClass ? ' ' + extraClass : '') + '" aria-labelledby="printAppendixTitle"><h2 id="printAppendixTitle">Appendix: answers</h2>' +
      '<p class="print-appendix-intro">Answers and explanations for the knowledge-check questions, in course order. Numbers match the printed questions.</p>' +
      filled.map(function (group) {
        return '<section class="print-answer-module"><h3>Module ' + group.module.number + ': ' + escapeHtml(group.module.title) + '</h3><ol class="print-answer-list">' +
          group.questions.map(function (question) { return printAnswerEntry(question.question, question.number); }).join('') + '</ol></section>';
      }).join('') + '</section>';
  }
  // A second, bottom-of-card navigation row. It stays hidden (via the `hidden` attribute) until the
  // question is graded, then applyQuizGrade/restoreQuiz reveal it — this is the natural next Tab
  // stop after the feedback paragraph, and it reuses the exact same data-quiz-action handlers as
  // the stepper at the top of the quiz so "Next"/"Previous" behave identically from either control.
  function quizBottomNavMarkup(qIndex, total) {
    var isLast = !Number.isInteger(total) || qIndex >= total - 1;
    var prev = qIndex > 0 ? '<button type="button" class="btn ghost quiz-bottom-prev" data-quiz-action="prev"><span aria-hidden="true">←</span><span>Previous</span></button>' : '';
    var next = '<button type="button" class="btn primary quiz-bottom-next" data-quiz-action="next"><span>' + (isLast ? 'Finish' : 'Next question') + '</span><span aria-hidden="true">→</span></button>';
    return '<div class="quiz-bottom-nav" role="group" aria-label="Question navigation" hidden>' + prev + next + '</div>';
  }
  function renderQuizQuestion(question, qIndex, moduleId, options) {
    var type = quizQuestionType(question);
    var handler = quizTypeFor(question);
    var forPrint = Boolean(options && options.forPrint);
    // Printed questions carry no per-option feedback and no hint in their markup at all (not merely hidden
    // by CSS): every answer and explanation belongs to the closing appendix (printAppendixMarkup).
    var shown = forPrint ? Object.assign({}, question, { optionNotes: undefined, reasonNotes: undefined, hint: undefined }) : question;
    var hint = shown.hint ? '<details class="quiz-hint"><summary>Hint</summary><p>' + escapeHtml(question.hint) + '</p></details>' : '';
    var answerKey = options && options.answerKey ? '<div class="quiz-answer-key">' + answerKeyMarkup(question) + '</div>' : '';
    var hidden = options && options.hidden ? ' hidden' : '';
    var total = options && Number.isInteger(options.total) ? options.total : 0;
    return '<fieldset class="quiz-question quiz-type-' + type + '" data-question="' + qIndex + '" data-question-id="' + escapeHtml(quizQuestionId(question, qIndex)) + '" data-question-type="' + type + '"' + hidden + '>' +
      '<legend tabindex="-1"><span class="quiz-number">Question ' + (qIndex + 1) + (total ? ' of ' + total : '') + '</span><span class="quiz-level">' + escapeHtml(quizQuestionLevel(question)) + ' level</span><span class="quiz-stem">' + escapeHtml(question.question) + '</span></legend>' +
      hint + '<p class="quiz-instruction">' + handler.instruction(question) + '</p><div class="quiz-body">' + handler.render(shown, qIndex, moduleId) + '</div>' +
      '<div class="quiz-actions"><button class="btn primary quiz-check" type="button" data-quiz-action="check">Check answer</button><span class="quiz-check-note" role="status"></span></div>' +
      '<p class="feedback" role="status" tabindex="-1"></p>' + answerKey + quizBottomNavMarkup(qIndex, total) + '</fieldset>';
  }
  function quizStepDotLabel(number, answered) {
    return 'Question ' + number + ', ' + (answered ? 'answered' : 'not answered');
  }
  function renderQuizStepper(module, questions) {
    var total = questions.length;
    if (!total) return '';
    var dots = questions.map(function (question, qIndex) {
      var answered = isValidQuizValue(question, state.answers[quizAnswerKey(module.id, quizQuestionId(question, qIndex))]);
      var number = qIndex + 1;
      return '<button type="button" class="quiz-step-dot' + (qIndex === 0 ? ' is-current' : '') + (answered ? ' is-answered' : '') + '" data-quiz-action="jump" data-quiz-jump="' + qIndex + '"' + (qIndex === 0 ? ' aria-current="step"' : '') + ' aria-label="' + escapeHtml(quizStepDotLabel(number, answered)) + '">' + number + '</button>';
    }).join('');
    return '<div class="quiz-stepper" data-quiz-total="' + total + '">' +
      '<div class="quiz-stepper-nav">' +
      '<button type="button" class="btn quiz-step-prev" data-quiz-action="prev" disabled><span aria-hidden="true">←</span><span>Previous</span></button>' +
      '<p class="quiz-step-status" role="status">Question 1 of ' + total + '</p>' +
      '<button type="button" class="btn primary quiz-step-next" data-quiz-action="next"><span>' + (total > 1 ? 'Next' : 'Finish') + '</span><span aria-hidden="true">→</span></button>' +
      '</div>' +
      '<div class="quiz-step-dots" role="group" aria-label="Jump to a question">' + dots + '</div>' +
      '<button type="button" class="btn ghost quiz-show-all" data-quiz-action="show-all" aria-pressed="false">Show all questions</button>' +
      '</div>';
  }
  function renderQuiz(module) {
    var profile = selectedProfile();
    var questions = presentedQuizQuestions(module);
    var presentedTarget = presentedCountFor(module);
    var poolSize = module && Array.isArray(module.quiz) ? module.quiz.length : 0;
    // Once a module's question pool grows past its presented count, every attempt draws from more
    // questions than it shows, so a fresh attempt (see "Start a new attempt" below) can present a
    // different set even for a learner with no lens selected.
    var randomDrawNote = poolSize > presentedTarget ? ' A new attempt may draw a different set of questions from this module’s question pool.' : '';
    var intro = questions.length < presentedTarget && profile
      ? '<p class="quiz-intro">' + questions.length + ' of ' + presentedTarget + ' questions are shown for the ' + escapeHtml(profile.name) + ' lens. Choose “Full course” to see every question.' + randomDrawNote + '</p>'
      : '<p class="quiz-intro">' + questions.length + ' question' + (questions.length === 1 ? '' : 's') + '.' + randomDrawNote + ' Your first checked answer counts for this attempt.</p>';
    return '<section class="quiz" data-quiz-current="0" aria-labelledby="quiz-title"><h2 id="quiz-title">Check your understanding</h2>' + intro + renderQuizStepper(module, questions) +
      questions.map(function (question, qIndex) { return renderQuizQuestion(question, qIndex, module.id, { answerKey: Boolean(profile && profile.quizAnswerKey), hidden: qIndex !== 0, total: questions.length }); }).join('') +
      renderQuizResultPanel(module) + '</section>';
  }
  // The quiz step's own closing appendix: hidden on screen, printed last (after the takeaways and resources),
  // for exactly the questions this attempt presents, numbered as the learner sees them.
  function quizStepPrintAppendix(module) {
    return printAppendixMarkup([{ module: module, questions: presentedQuizQuestions(module).map(function (question, qIndex) { return { question: question, number: qIndex + 1 }; }) }], 'print-only');
  }
  function renderObjectives(module) {
    return '<section class="objectives"><h2>What this module will help you do</h2><ol>' + module.objectives.map(function (objective) { return '<li>' + escapeHtml(objective) + '</li>'; }).join('') + '</ol></section>';
  }
  function renderTakeaways(module) {
    return '<section class="takeaways"><h2>Carry these forward</h2><ul>' + module.takeaways.map(function (takeaway) { return '<li>' + escapeHtml(takeaway) + '</li>'; }).join('') + '</ul></section>';
  }
  // idSuffix (print-all view) keeps the heading id unique when many modules share one page.
  function renderResources(module, idSuffix) {
    var resources = (Array.isArray(module.resources) ? module.resources : []).filter(function (resource) {
      return resource && typeof resource.href === 'string' && resource.href.indexOf('https://') === 0;
    });
    if (!resources.length) return '';
    var titleId = 'additionalResourcesTitle' + (idSuffix ? '-' + idSuffix : '');
    return '<section class="additional-resources" aria-labelledby="' + titleId + '"><div class="additional-resources-heading"><div><p class="eyebrow">Continue learning</p><h2 id="' + titleId + '">Additional resources</h2></div><p>These optional primary and official sources take the topic further. They are not required for the next module.</p></div><ul>' + resources.map(function (resource) {
      var label = resource.title + ' — external site, opens in a new tab';
      return '<li><div><span class="resource-kind">' + escapeHtml(resource.kind) + '</span><a href="' + escapeHtml(resource.href) + '" target="_blank" rel="external noopener noreferrer" referrerpolicy="no-referrer" aria-label="' + escapeHtml(label) + '">' + escapeHtml(resource.title) + ' <span aria-hidden="true">↗</span></a></div><p>' + escapeHtml(resource.why) + '</p></li>';
    }).join('') + '</ul><p class="external-resource-notice"><strong>External-site note:</strong> the course does not load these pages automatically. If you open one, that site’s privacy, cookie, account, and accessibility policies apply. Do not upload private course, work, or personal data to an interactive tool.</p></section>';
  }
  function renderStepHeader(module, step, steps) {
    var stepIndex = steps.findIndex(function (candidate) { return candidate.key === step.key; });
    var stepNumber = stepIndex + 1;
    var descriptor = step.type === 'quiz' ? 'Knowledge check' : (step.id === 'primer' ? 'Terms first' : 'Lesson ' + step.lessonNumber + ' of ' + step.lessonTotal);
    var lede = step.type === 'quiz' ? 'Answer each question and press Check answer. The first checked answer counts for this attempt; read the explanation and keep the module’s main ideas for the next module.' : (step.id === 'primer' ? 'Start here. These definitions appear in the lessons that follow, with a concrete example for every term.' : (step.groupContext ? step.groupContext.group.summary : module.summary));
    var part = partForModule(module);
    // A long module's sectionGroups are its stages; "part" is reserved for the course's levels.
    var stageMarkup = step.groupContext ? '<p class="lesson-stage">Stage ' + (step.groupContext.index + 1) + ' of ' + step.groupContext.total + ': ' + escapeHtml(step.groupContext.group.title) + '</p>' : '';
    var label = step.type === 'quiz' ? 'Knowledge check ' + stepCode(module, step) : 'Section ' + stepCode(module, step);
    // One breadcrumb line: contents (home icon), the part (its group on the contents page), the module.
    return '<header class="module-header lesson-page-header"><nav class="breadcrumb" aria-label="Breadcrumb"><a class="breadcrumb-home" href="#/"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M12 3 2 12h3v8h5v-6h4v6h5v-8h3z" fill="currentColor"/></svg><span class="sr-only">Contents</span></a><span class="breadcrumb-sep" aria-hidden="true">›</span>' +
      (part ? '<a href="#toc-part-' + part.number + '">Part ' + part.number + ': ' + escapeHtml(part.name) + '</a><span class="breadcrumb-sep" aria-hidden="true">›</span>' : '') +
      '<a class="breadcrumb-current" href="' + moduleStartRoute(module) + '">Module ' + module.number + ': ' + escapeHtml(module.title) + '</a></nav>' +
      '<p class="section-label">' + label + '</p><h1 id="lessonTitle" tabindex="-1">' + escapeHtml(step.title) + '</h1><p class="lede">' + escapeHtml(lede) + '</p>' + stageMarkup +
      '<p class="module-meta"><span>About ' + estimateStepMinutes(module, step) + ' min</span><span>' + escapeHtml(descriptor) + '</span><span>Step ' + stepNumber + ' of ' + steps.length + ' in this module</span><a class="print-link" href="#/module/' + encodeURIComponent(module.id) + '/print">Print this module</a></p></header>';
  }
  function renderCourseStep(module, step) {
    cleanupDiagramAnimations();
    state.current = module.id;
    state.step = step.key;
    state.position = { moduleId: module.id, stepKey: step.key };
    saveState();
    hideSiteInfoViews();
    $('#courseOverview').hidden = true;
    $('#moduleView').hidden = false;
    $('#moduleView').classList.toggle('is-quiz-page', step.type === 'quiz');
    var content = $('#moduleContent');
    var steps = moduleSteps(module);
    setPageTitle(step.type === 'quiz' ? 'Knowledge check' : step.title, 'Module ' + module.number + ': ' + module.title);
    var profile = selectedProfile();
    var condensedPrimer = profile && step.type === 'lesson' && step.id === 'primer' && !state.fullDetail && (profile.condensedModules || []).includes(module.id);
    var fullLesson = step.type === 'quiz' ? renderQuiz(module) + renderTakeaways(module) + renderResources(module) + quizStepPrintAppendix(module) : renderSection(step.section, step.sectionIndex, 'h2', true, '', module.id) + (step.id === 'primer' ? renderObjectives(module) : '');
    var body = condensedPrimer ? condensedPrimerMarkup(module, step.section, profile) + '<details class="persona-full-foundation"><summary>Review every term, concrete example, and objective</summary><div>' + fullLesson + '</div></details>' : fullLesson;
    content.innerHTML = pageTocCompactMarkup + renderStepHeader(module, step, steps) + personaGuideMarkup(profile, module, step) + '<div class="lesson-page-body">' + lessonBodyMarkup(module, step, profile, body) + '</div>';
    $$('.lab-card', content).forEach(updateLab);
    applyFigureSizes(content);
    initializeDiagramAnimations(content);
    if (step.type === 'quiz') restoreQuiz(module);
    var versionStep = module.id + ':' + step.key;
    if (state.pendingLessonVersion) state.lessonVersion = state.pendingLessonVersion;
    else if (versionStep !== state.versionStep) state.lessonVersion = 'plain';
    state.pendingLessonVersion = '';
    state.versionStep = versionStep;
    renderPageToc(content);
    applyLessonVersion();
    updateStepButtons(module, step);
    renderNavigation();
    resetRouteViewport($('#lessonTitle', content));
  }
  var pageTocCompactMarkup = '<details class="page-toc-compact" id="pageTocCompact" hidden><summary>On this page</summary><ul class="page-toc-list" id="pageTocCompactList"></ul></details>';
  // Headings that "On this page" lists: the lesson's own h2 and h3 headings in reading order, without the
  // page header, the lens note, callout labels, quiz questions, visually hidden headings, or headings
  // folded inside a closed <details>. Headings without an id get a stable one, plus tabindex -1 so the
  // list can move focus to them.
  function collectPageHeadings(content) {
    var used = {};
    return $$('h2, h3', content).filter(function (heading) {
      if (heading.classList.contains('sr-only') || heading.closest('.module-header, .persona-guide, .callout, .quiz-question, .quiz-result-panel, .page-toc-compact, .print-only')) return false;
      var folded = heading.closest('details');
      return !(folded && !folded.open && !heading.closest('summary'));
    }).map(function (heading) {
      var text = (heading.textContent || '').replace(/\s+/g, ' ').trim();
      if (!heading.id) {
        var base = 'on-page-' + (slug(text) || 'heading');
        var id = base, counter = 2;
        while (used[id] || document.getElementById(id)) { id = base + '-' + counter; counter += 1; }
        heading.id = id;
      }
      used[heading.id] = true;
      if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
      var region = heading.closest('.lesson-version');
      return { id: heading.id, text: text, level: heading.tagName === 'H3' ? 3 : 2, version: region ? region.dataset.version : '' };
    }).filter(function (entry) { return entry.text; });
  }
  function renderPageToc(content) {
    var entries = content ? collectPageHeadings(content) : [];
    var markup = pageTocMarkup(entries);
    var railList = $('#pageTocList');
    if (railList) railList.innerHTML = markup;
    var railNav = $('#pageToc');
    if (railNav) railNav.hidden = !entries.length;
    var compact = document.getElementById('pageTocCompact');
    var compactList = document.getElementById('pageTocCompactList');
    if (compactList) compactList.innerHTML = markup;
    if (compact) compact.hidden = !entries.length;
  }
  // Show one version of a lesson that has a plain-language companion; the switch stays hidden (and both
  // regions stay visible) until this runs.
  function applyLessonVersion() {
    var content = $('#moduleContent');
    var toggle = content && $('.version-switch', content);
    if (!toggle) return;
    var version = state.lessonVersion === 'full' ? 'full' : 'plain';
    toggle.hidden = false;
    $$('.lesson-version', content).forEach(function (region) { region.hidden = region.dataset.version !== version; });
    $$('[data-lesson-version]', toggle).forEach(function (button) { button.setAttribute('aria-pressed', String(button.dataset.lessonVersion === version)); });
  }
  // Move to a heading or anchor inside the current page, first showing the lesson version that holds it.
  function revealInPage(target) {
    if (!target) return false;
    var region = target.closest('.lesson-version');
    if (region && region.hidden) { state.lessonVersion = region.dataset.version; applyLessonVersion(); }
    var compact = document.getElementById('pageTocCompact');
    if (compact) compact.open = false;
    target.scrollIntoView({ block: 'start' });
    if (!target.hasAttribute('tabindex') && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA|SUMMARY)$/.test(target.tagName)) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
    return true;
  }
  // The chosen wrong option's note (if the question carries optionNotes/reasonNotes) is read out first
  // in the feedback paragraph, right after the explanation and before the misconception line.
  function chosenWrongOptionNote(question, value, grade) {
    if (!grade || grade.correct) return '';
    var type = quizQuestionType(question);
    if (type === 'multiple-choice' && Array.isArray(question.optionNotes) && typeof value === 'number') {
      return question.optionNotes[value] || '';
    }
    if (type === 'multi-select' && Array.isArray(question.optionNotes) && grade.detail && Array.isArray(grade.detail.wrong)) {
      return grade.detail.wrong.map(function (index) { return question.optionNotes[index]; }).filter(Boolean).join(' ');
    }
    if (type === 'scenario' && value && grade.detail) {
      var parts = [];
      if (!grade.detail.answerCorrect && Array.isArray(question.optionNotes) && question.optionNotes[value.answer]) parts.push(question.optionNotes[value.answer]);
      if (!grade.detail.reasonCorrect && Array.isArray(question.reasonNotes) && question.reasonNotes[value.reason]) parts.push(question.reasonNotes[value.reason]);
      return parts.join(' ');
    }
    return '';
  }
  function applyQuizGrade(fieldset, question, value, grade) {
    quizTypeFor(question).mark(fieldset, question, value, grade);
    fieldset.classList.add('is-graded');
    $$('input, select, button[data-quiz-action]', fieldset).forEach(function (element) {
      if (!element.closest('.quiz-bottom-nav')) element.disabled = true;
    });
    var check = $('.quiz-check', fieldset);
    if (check) check.setAttribute('aria-disabled', 'true');
    var note = $('.quiz-check-note', fieldset);
    if (note) note.textContent = 'Answer locked for this attempt.';
    var feedback = $('.feedback', fieldset);
    if (feedback) {
      var chosenNote = chosenWrongOptionNote(question, value, grade);
      feedback.className = 'feedback ' + (grade.correct ? 'correct' : 'incorrect');
      feedback.textContent = (grade.correct ? 'Correct. ' : (grade.detail && grade.detail.answerCorrect && !grade.detail.reasonCorrect ? 'Right decision, wrong reason. ' : 'Not quite. ')) +
        question.explanation + (chosenNote ? ' ' + chosenNote : '') + (!grade.correct && question.misconception ? ' Common mix-up: ' + question.misconception : '');
    }
    var bottomNav = $('.quiz-bottom-nav', fieldset);
    if (bottomNav) bottomNav.hidden = false;
  }
  function quizFieldsets(section) { return section ? $$('.quiz-question', section) : []; }
  function currentQuizStepIndex(section) {
    var stored = section && Number(section.dataset.quizCurrent);
    if (Number.isInteger(stored) && stored >= 0) return stored;
    var fieldsets = quizFieldsets(section);
    var index = fieldsets.findIndex(function (fieldset) { return !fieldset.hidden; });
    return index >= 0 ? index : 0;
  }
  function markQuizStepAnswered(fieldset) {
    var section = fieldset && fieldset.closest('.quiz');
    if (!section) return;
    var dot = $('.quiz-step-dot[data-quiz-jump="' + fieldset.dataset.question + '"]', section);
    if (!dot || dot.classList.contains('is-answered')) return;
    dot.classList.add('is-answered');
    dot.setAttribute('aria-label', quizStepDotLabel(Number(fieldset.dataset.question) + 1, true));
  }
  function goToQuizStep(section, index) {
    var fieldsets = quizFieldsets(section);
    var total = fieldsets.length;
    if (!total) return;
    var bounded = Math.max(0, Math.min(index, total - 1));
    section.dataset.quizCurrent = String(bounded);
    // The bottom Next/Previous buttons sit inside the fieldset that is about to be hidden; hiding it
    // would drop focus to <body>. Remember that case and move focus to the newly shown question.
    var focusedBefore = document.activeElement;
    var focusWasInside = Boolean(focusedBefore) && fieldsets.some(function (fieldset, position) { return position !== bounded && fieldset.contains(focusedBefore); });
    fieldsets.forEach(function (fieldset, position) { fieldset.hidden = position !== bounded; });
    if (focusWasInside) {
      var shownLegend = $('legend', fieldsets[bounded]);
      if (shownLegend && typeof shownLegend.focus === 'function') shownLegend.focus();
    }
    var status = $('.quiz-step-status', section);
    if (status) status.textContent = 'Question ' + (bounded + 1) + ' of ' + total;
    var previous = $('.quiz-step-prev', section);
    if (previous) previous.disabled = bounded === 0;
    var next = $('.quiz-step-next', section);
    if (next) {
      var nextLabel = $('span', next);
      if (nextLabel) nextLabel.textContent = bounded === total - 1 ? 'Finish' : 'Next';
    }
    $$('.quiz-step-dot', section).forEach(function (dot, position) {
      dot.classList.toggle('is-current', position === bounded);
      if (position === bounded) dot.setAttribute('aria-current', 'step'); else dot.removeAttribute('aria-current');
    });
  }
  function focusQuizResultPanel(section) {
    var panel = $('#quizResultPanel', section) || document.getElementById('quizResultPanel');
    if (panel) panel.focus({ preventScroll: false });
  }
  function toggleQuizShowAll(button) {
    var section = button.closest('.quiz');
    if (!section) return;
    var showingAll = !section.classList.contains('is-show-all');
    section.classList.toggle('is-show-all', showingAll);
    button.setAttribute('aria-pressed', String(showingAll));
    button.textContent = showingAll ? 'Show one question at a time' : 'Show all questions';
    if (showingAll) {
      quizFieldsets(section).forEach(function (fieldset) { fieldset.hidden = false; });
    } else {
      goToQuizStep(section, currentQuizStepIndex(section));
    }
  }
  function checkQuizQuestion(fieldset) {
    var module = moduleById(state.current);
    if (!module || !fieldset) return;
    var questionId = fieldset.dataset.questionId;
    var question = quizQuestionById(module, questionId);
    if (!question) return;
    var key = quizAnswerKey(module.id, questionId);
    if (isValidQuizValue(question, state.answers[key])) return;
    var handler = quizTypeFor(question);
    var value = handler.read(fieldset, question);
    var note = $('.quiz-check-note', fieldset);
    if (!isValidQuizValue(question, value)) {
      if (note) note.textContent = handler.incomplete;
      var first = $('input:not([disabled]), select:not([disabled])', fieldset);
      if (first) first.focus();
      return;
    }
    var wasPassed = modulePassed(module, state.results, state.history);
    state.answers[key] = value;
    recordQuizResult(module, questionId);
    saveState();
    applyQuizGrade(fieldset, question, value, gradeQuizAnswer(question, value));
    markQuizStepAnswered(fieldset);
    updateQuizResultPanel(module);
    renderCourseHistory();
    if (!wasPassed && modulePassed(module, state.results, state.history)) {
      var passedStep = moduleSteps(module).find(function (candidate) { return candidate.key === state.step; });
      if (passedStep) updateStepButtons(module, passedStep);
      renderNavigation();
      var status = $('#historyStatus');
      if (status) status.textContent = 'Module passed. The next module is now unlocked.';
    }
    var feedback = $('.feedback', fieldset);
    if (feedback) feedback.focus({ preventScroll: true });
  }
  function restoreQuiz(module) {
    $$('.quiz-question', $('#moduleContent')).forEach(function (fieldset) {
      var question = quizQuestionById(module, fieldset.dataset.questionId);
      if (!question) return;
      var saved = state.answers[quizAnswerKey(module.id, fieldset.dataset.questionId)];
      if (quizQuestionType(question) === 'ordering') renumberOrdering($('.quiz-ordering', fieldset));
      if (!isValidQuizValue(question, saved)) return;
      quizTypeFor(question).restore(fieldset, question, saved);
      applyQuizGrade(fieldset, question, saved, gradeQuizAnswer(question, saved));
      markQuizStepAnswered(fieldset);
    });
  }
  function updateStepButtons(module, step) {
    var previous = adjacentCourseStep(module, step, -1, activeModules());
    var next = adjacentCourseStep(module, step, 1, activeModules());
    var complete = Boolean(state.done[module.id]);
    var markButton = $('#markComplete');
    var previousButton = $('#prevModule');
    var nextButton = $('#nextModule');
    var nextNote = $('#nextModuleNote');
    var footer = $('.module-footer');
    if (footer) footer.classList.toggle('has-no-previous', !previous);
    markButton.hidden = step.type !== 'quiz';
    markButton.textContent = complete ? '✓ Module complete' : 'Mark module complete';
    previousButton.hidden = !previous;
    previousButton.disabled = !previous;
    previousButton.dataset.route = previous ? stepRoute(previous.module, previous.step) : '';
    // The visible text names the direction and the destination, so it is also the accessible name.
    previousButton.innerHTML = '<span class="nav-dir"><span aria-hidden="true">← </span>' + (previous && previous.step.type === 'quiz' ? 'Previous module quiz' : 'Previous lesson') + '<kbd class="nav-shortcut" aria-hidden="true">' + shortcutLabels.alternate + ' Shift ←</kbd></span>' +
      (previous ? '<span class="nav-dest">' + stepCode(previous.module, previous.step) + ' ' + escapeHtml(previous.step.title) + '</span>' : '');
    previousButton.removeAttribute('aria-label');
    previousButton.title = previous ? 'Previous lesson (' + shortcutLabels.alternate + ' + Shift + Left Arrow)' : '';
    var crossingModule = Boolean(next && next.module.id !== module.id);
    var blockedByQuiz = crossingModule && !moduleUnlocked(module, state.results, state.history);
    nextButton.hidden = !next;
    nextButton.disabled = !next || blockedByQuiz;
    nextButton.dataset.route = next ? stepRoute(next.module, next.step) : '';
    nextButton.innerHTML = '<span class="nav-dir">' + (next ? (next.step.type === 'quiz' ? 'Start quiz' : (next.module.id === module.id ? 'Next lesson' : 'Next module')) : 'Course complete') + '<span aria-hidden="true"> →</span><kbd class="nav-shortcut" aria-hidden="true">' + shortcutLabels.alternate + ' Shift →</kbd></span>' +
      (next ? '<span class="nav-dest">' + (blockedByQuiz ? 'Locked: pass this module’s knowledge check first' : stepCode(next.module, next.step) + ' ' + escapeHtml(next.step.title)) + '</span>' : '');
    nextButton.removeAttribute('aria-label');
    nextButton.title = next && !blockedByQuiz ? 'Next lesson (' + shortcutLabels.alternate + ' + Shift + Right Arrow)' : '';
    if (nextNote) {
      nextNote.hidden = !blockedByQuiz;
      nextNote.textContent = blockedByQuiz ? "Pass this module's knowledge check (80% or better) to unlock the next module." : '';
    }
  }
  function renderSiteInfoRoute(route) {
    cleanupDiagramAnimations();
    state.current = null;
    state.step = null;
    $('#courseOverview').hidden = true;
    $('#moduleView').hidden = true;
    hideSiteInfoViews();
    if (route.print) { renderPrintView(modules, 'The complete course'); return; }
    var view = $('#' + route.viewId);
    if (view) view.hidden = false;
    if (route.id === 'glossary') renderGlossary($('#glossaryFilter') ? $('#glossaryFilter').value : '');
    if (route.id === 'cheatsheet') renderCheatsheet(route.cheatsheet);
    var heading = $('#' + route.headingId);
    setPageTitle(heading ? heading.textContent : '');
    renderNavigation();
    renderPageToc(null);
    resetRouteViewport(heading);
  }
  var glossaryEntriesCache = null;
  function glossaryEntries() {
    // Course data never changes at runtime, so the term table (and its locale-aware sort) is built
    // once and reused; renderPersonaControls previously rebuilt this on every persona render.
    if (glossaryEntriesCache) return glossaryEntriesCache;
    var seen = {};
    var entries = [];
    modules.forEach(function (module) {
      var primer = module.sections[0];
      var rows = primer && primer.table && Array.isArray(primer.table.rows) ? primer.table.rows : [];
      rows.forEach(function (row) {
        if (!Array.isArray(row) || row.length < 2) return;
        var key = String(row[0]).toLowerCase().trim();
        if (seen[key]) { seen[key].modules.push(module); return; }
        var entry = { term: String(row[0]), meaning: String(row[1]), example: String(row[2] || ''), modules: [module] };
        seen[key] = entry;
        entries.push(entry);
      });
    });
    glossaryEntriesCache = entries.sort(function (left, right) { return left.term.localeCompare(right.term, 'en', { sensitivity: 'base' }); });
    return glossaryEntriesCache;
  }
  function renderGlossary(filter) {
    var content = $('#glossaryContent');
    var count = $('#glossaryCount');
    if (!content) return;
    var needle = String(filter || '').trim().toLowerCase();
    var entries = glossaryEntries().filter(function (entry) {
      return !needle || (entry.term + ' ' + entry.meaning + ' ' + entry.example).toLowerCase().indexOf(needle) >= 0;
    });
    var letter = '';
    var markup = '';
    entries.forEach(function (entry) {
      var initial = entry.term.charAt(0).toUpperCase();
      if (initial !== letter) {
        letter = initial;
        markup += (markup ? '</dl></section>' : '') + '<section class="glossary-letter"><h2>' + escapeHtml(letter) + '</h2><dl>';
      }
      markup += '<div class="glossary-entry"><dt>' + escapeHtml(entry.term) + '</dt><dd>' + escapeHtml(entry.meaning) + (entry.example ? ' <small>Example: ' + escapeHtml(entry.example) + '</small>' : '') +
        '<span class="glossary-links">' + entry.modules.map(function (module) { return '<a href="#/module/' + encodeURIComponent(module.id) + '/lesson/primer">Module ' + module.number + '</a>'; }).join(' ') + '</span></dd></div>';
    });
    content.innerHTML = markup ? markup + '</dl></section>' : '<p class="course-history-empty">No term matches that filter.</p>';
    if (count) count.textContent = entries.length + ' term' + (entries.length === 1 ? '' : 's') + (needle ? ' match “' + filter.trim() + '”' : ' defined across the module primers');
  }

  // Printable cheat sheets derive their content from existing course data instead of duplicating hand-written prose.
  var cheatsheetMeta = {
    'kv-formula': {
      eyebrow: 'Printable cheat sheet',
      title: 'KV cache formula cheat sheet',
      scope: 'The exact KV-cache sizing equation, its symbols, and two worked byte totals pulled directly from the KV cache module, for quick reference while budgeting a context window.'
    },
    commands: {
      eyebrow: 'Printable cheat sheet',
      title: 'Local hosting command cheat sheet',
      scope: 'Every reviewed command from the bounded local setup, hardware lane, and hosting lab modules, grouped by module and lesson for reference at a terminal.'
    },
    security: {
      eyebrow: 'Printable cheat sheet',
      title: 'Security callout checklist',
      scope: 'Every security callout in the course collected into one checklist. Check off each control as you verify it, then follow the link back to its full lesson.'
    }
  };
  function kvFormulaCheatsheetMarkup() {
    var module = moduleById('kv');
    var section = module && module.sections.find(function (candidate) { return candidate.id === 'formula'; });
    var equation = section && (section.equations || [])[0];
    if (!module || !section || !equation) return '<p>The KV cache formula section was not found in the current course data.</p>';
    return '<p class="cheatsheet-source"><a href="#/module/' + encodeURIComponent(module.id) + '/lesson/' + encodeURIComponent(section.id) + '">Full lesson: ' + escapeHtml(module.title) + ' — ' + escapeHtml(section.title) + '</a></p>' +
      renderEquation(equation) +
      '<div class="prose cheatsheet-note">' + (section.body || '') + '</div>';
  }
  function commandCheatsheetMarkup() {
    var ids = ['local-setup', 'hardware-lanes', 'hosting-labs'];
    var figureExpression = /<figure class="command-example">[\s\S]*?<\/figure>/g;
    var markup = '';
    ids.forEach(function (id) {
      var module = moduleById(id);
      if (!module) return;
      var moduleMarkup = '';
      module.sections.forEach(function (section) {
        var blocks = String(section.body || '').match(figureExpression);
        if (!blocks || !blocks.length) return;
        moduleMarkup += '<div class="cheatsheet-command-section"><h3>' + escapeHtml(section.title) + '</h3>' + blocks.join('') + '</div>';
      });
      if (moduleMarkup) markup += '<section class="cheatsheet-module-group"><h2>' + escapeHtml(module.title) + '</h2>' + moduleMarkup + '</section>';
    });
    return markup || '<p>No command examples were found in the current course data.</p>';
  }
  function securityCalloutItems() {
    var items = [];
    modules.forEach(function (module) {
      module.sections.forEach(function (section) {
        if (section.callout && section.callout.type === 'security') items.push({ module: module, section: section, callout: section.callout });
      });
    });
    return items;
  }
  function securityCheatsheetMarkup() {
    var items = securityCalloutItems();
    if (!items.length) return '<p>No security callouts were found in the current course data.</p>';
    return '<ul class="cheatsheet-security-list">' + items.map(function (item, index) {
      var checkboxId = 'cheatsheet-security-' + index;
      return '<li><label for="' + checkboxId + '"><input type="checkbox" id="' + checkboxId + '"><span><strong>' + escapeHtml(item.callout.title) + '</strong> — ' + escapeHtml(item.callout.body) + '</span></label>' +
        '<small><a href="#/module/' + encodeURIComponent(item.module.id) + '/lesson/' + encodeURIComponent(item.section.id) + '">' + escapeHtml(item.module.title) + ' — ' + escapeHtml(item.section.title) + '</a></small></li>';
    }).join('') + '</ul>';
  }
  function cheatsheetContentMarkup(kind) {
    if (kind === 'kv-formula') return kvFormulaCheatsheetMarkup();
    if (kind === 'commands') return commandCheatsheetMarkup();
    if (kind === 'security') return securityCheatsheetMarkup();
    return '';
  }
  function renderCheatsheet(kind) {
    var meta = cheatsheetMeta[kind];
    var content = $('#cheatsheetContent');
    if (!meta || !content) return;
    var eyebrow = $('#cheatsheetEyebrow');
    var heading = $('#cheatsheetTitle');
    var scope = $('#cheatsheetScope');
    if (eyebrow) eyebrow.textContent = meta.eyebrow;
    if (heading) heading.textContent = meta.title;
    if (scope) scope.textContent = meta.scope;
    content.innerHTML = cheatsheetContentMarkup(kind);
  }
  function renderPrintView(moduleList, title) {
    cleanupDiagramAnimations();
    state.current = null;
    state.step = null;
    hideSiteInfoViews();
    $('#courseOverview').hidden = true;
    $('#moduleView').hidden = false;
    $('#moduleView').classList.add('is-print-view');
    renderPageToc(null);
    var single = moduleList.length === 1;
    setPageTitle(single ? 'Printable version' : title, single ? 'Module ' + moduleList[0].number + ': ' + moduleList[0].title : '');
    var body = moduleList.map(function (module) {
      var sections = module.sections.map(function (section, index) { return renderSection(section, index, single ? 'h2' : 'h3', false, single ? '' : module.id, module.id); }).join('');
      var quiz = '<section class="quiz print-quiz"><h2>Knowledge check: ' + escapeHtml(module.title) + '</h2>' + (module.quiz.length > presentedCountFor(module) ? '<p class="quiz-intro">Full question pool: ' + module.quiz.length + ' questions. Each online attempt draws ' + presentedCountFor(module) + ' of them.</p>' : '') + module.quiz.map(function (question, qIndex) { return renderQuizQuestion(question, qIndex, module.id, { total: module.quiz.length, forPrint: true }); }).join('') + '</section>';
      return '<article class="print-module">' + (single ? '' : '<h2 class="print-module-title">Module ' + module.number + ': ' + escapeHtml(module.title) + '</h2><p class="lede">' + escapeHtml(module.summary) + '</p>') + sections + quiz + renderTakeaways(module) + renderResources(module, single ? '' : module.id) + '</article>';
    }).join('') + printAppendixMarkup(moduleList.map(function (module) { return { module: module, questions: module.quiz.map(function (question, qIndex) { return { question: question, number: qIndex + 1 }; }) }; }));
    var lead = single ? moduleList[0] : null;
    var header = '<header class="module-header lesson-page-header"><a class="breadcrumb" href="' + (lead ? '#/module/' + encodeURIComponent(lead.id) + '/lesson/primer' : '#/') + '">← ' + (lead ? 'Back to the module' : 'Contents') + '</a><p class="eyebrow">' + (lead ? 'Module ' + String(lead.number).padStart(2, '0') + ' · ' : '') + 'Printable version</p><h1 id="lessonTitle" tabindex="-1">' + escapeHtml(lead ? lead.title : title) + '</h1><p class="lede">' + escapeHtml(lead ? lead.summary : 'Every module, lesson, and knowledge check in reading order, with all answers in one appendix at the end. Use your browser’s print dialog to save a PDF.') + '</p><button class="btn primary" type="button" data-course-action="print">Print or save as PDF</button></header>';
    var content = $('#moduleContent');
    content.innerHTML = header + '<div class="lesson-page-body print-body">' + body + '</div>';
    $$('input, select, button[data-quiz-action]', content).forEach(function (element) { element.disabled = true; });
    $$('.lab-card', content).forEach(updateLab);
    applyFigureSizes(content);
    $$('.diagram-card', content).forEach(function (card) { card.classList.add('flow-ready'); setDiagramStep(card, -1); });
    renderNavigation();
    resetRouteViewport($('#lessonTitle', content));
  }
  // A block that scrolls sideways must be reachable from the keyboard, or a keyboard-only reader
  // cannot see the end of a long command. Chromium focuses such a container on its own, but Firefox
  // and WebKit do not, so the element needs an explicit tab stop. Only blocks that actually overflow
  // get one, so short blocks do not add pointless stops to the tab order, and the flag is removed
  // again when a resize makes a block fit. Named so a screen reader says what the stop is for.
  function markScrollableBlocks(container) {
    var scope = container || document;
    if (!scope.querySelectorAll) return;
    var blocks = scope.querySelectorAll('pre');
    Array.prototype.forEach.call(blocks, function (block) {
      // Where the source names a language (<code class="language-x">), expose it as a label.
      var codeElement = block.querySelector('code[class*="language-"]');
      var named = codeElement && /(?:^|\s)language-([\w+#.-]+)/.exec(codeElement.className);
      if (named && !block.hasAttribute('data-language')) block.setAttribute('data-language', named[1]);
      var overflows = block.scrollWidth > block.clientWidth + 1;
      if (overflows) {
        block.setAttribute('tabindex', '0');
        if (!block.getAttribute('aria-label')) block.setAttribute('aria-label', 'Scrollable code block');
        block.setAttribute('role', 'group');
      } else {
        block.removeAttribute('tabindex');
        block.removeAttribute('role');
        if (block.getAttribute('aria-label') === 'Scrollable code block') block.removeAttribute('aria-label');
      }
    });
  }
  var lastRouteHash = '';
  function navigateFromHash() {
    // A plain #anchor (not a route) that names an element on the open lesson page scrolls to it, showing
    // the lesson version that holds it, and the address goes back to the lesson's own route.
    // The skip link (#mainContent) is such an anchor on every page: it moves focus without re-rendering.
    var anchorMatch = String(location.hash || '').match(/^#([A-Za-z][\w-]*)$/);
    var anchorTarget = anchorMatch && lastRouteHash ? document.getElementById(anchorMatch[1]) : null;
    var anchorRegion = anchorTarget && anchorTarget.closest('.lesson-version');
    if (anchorTarget && $('#mainContent').contains(anchorTarget) && (anchorTarget.getClientRects().length > 0 || (anchorRegion && anchorRegion.hidden))) {
      replaceRoute(lastRouteHash);
      revealInPage(anchorTarget);
      return;
    }
    var siteRoute = parseSiteRoute(location.hash);
    var route = parseCourseRoute(location.hash);
    if (siteRoute) renderSiteInfoRoute(siteRoute);
    else if (route && route.module && route.print) renderPrintView([route.module], route.module.title);
    else if (route && route.module) {
      var gated = gatedModuleRedirect(route.module);
      if (gated) {
        renderCourseStep(gated.module, gated.step);
        var gatedCanonical = stepRoute(gated.module, gated.step);
        if (location.hash !== gatedCanonical) replaceRoute(gatedCanonical);
        showRouteNotice(document.getElementById('moduleContent'), 'Finish the knowledge check for ' + route.module.title + ' first.');
      } else {
        renderCourseStep(route.module, route.step);
        var canonical = stepRoute(route.module, route.step);
        if (location.hash !== canonical) replaceRoute(canonical);
        if (route.missingLesson) showRouteNotice(document.getElementById('moduleContent'), 'That lesson link was not found in this module, so this page shows the module’s first step.');
      }
    } else {
      renderOverview();
      if (route && route.missingModule) {
        replaceRoute('#/');
        showRouteNotice(document.getElementById('courseOverview'), 'That module link was not found. The course overview is shown instead.');
      }
    }
    lastRouteHash = location.hash || '#/';
    closeSidebar();
    markScrollableBlocks(document);
  }
  function replaceRoute(hash) {
    try { history.replaceState(null, '', location.pathname + location.search + hash); } catch (error) { /* Older browsers keep the original hash. */ }
  }
  function showRouteNotice(container, message) {
    if (!container) return;
    var notice = document.createElement('p');
    notice.className = 'route-notice';
    notice.setAttribute('role', 'status');
    notice.textContent = message;
    container.insertBefore(notice, container.firstChild);
  }

  function searchableSectionText(module, section) {
    var groupContext = groupForSection(module, section.id);
    var tableText = section.table ? (section.table.headers || []).concat((section.table.rows || []).flat()).join(' ') : '';
    var resourceText = (module.resources || []).map(function (resource) { return [resource.title, resource.kind, resource.why].join(' '); }).join(' ');
    var equationText = section.equations ? section.equations.map(function (equation) {
      return [equation.label, equation.latex, equation.explain, equation.read, equation.shape, equation.example]
        .concat((equation.symbols || []).flat()).join(' ');
    }).join(' ') : '';
    var diagramText = section.diagram ? [section.diagram.title, section.diagram.description, section.diagram.example && section.diagram.example.scenario]
      .concat((section.diagram.steps || []).map(function (diagramStep) { return diagramStep.label + ' ' + diagramStep.detail; }))
      .concat(((section.diagram.example && section.diagram.example.steps) || []).map(function (exampleStep) { return [exampleStep.input, exampleStep.action, exampleStep.output, exampleStep.note].join(' '); })).join(' ') : '';
    return [module.title, module.summary, module.eyebrow, section.title, stripHtml(section.body), section.callout && section.callout.body,
      groupContext && groupContext.group.title, groupContext && groupContext.group.summary, tableText, equationText, diagramText, figureSearchText(section.figure), resourceText].join(' ');
  }
  var searchIndex = null;
  function indexedSectionText(module, section) {
    // Build the searchable text once per lesson instead of re-parsing every lesson body on each keystroke.
    if (!searchIndex) searchIndex = new Map();
    var key = module.id + ':' + section.id;
    var entry = searchIndex.get(key);
    if (!entry) {
      var raw = searchableSectionText(module, section).replace(/\s+/g, ' ').trim();
      var groupContext = groupForSection(module, section.id);
      var table = section.table || {};
      var moduleHeading = [module.title, module.summary, module.eyebrow].join(' ').replace(/\s+/g, ' ').trim();
      entry = {
        raw: raw, lower: raw.toLowerCase(),
        lessonStart: raw.indexOf(moduleHeading) === 0 ? moduleHeading.length : 0,
        // Fields used by AI_CURRICULUM_PERSONAS.rankSections (data/persona-data.js): title, module context, term-table cells, lesson text.
        title: (section.title + ' ' + (groupContext ? groupContext.group.title : '')).toLowerCase(),
        context: [module.title, module.summary, module.eyebrow].concat(module.objectives || []).join(' ').toLowerCase(),
        terms: (table.headers || []).concat((table.rows || []).flat()).map(function (cell) { return String(cell).toLowerCase(); }),
        text: raw.toLowerCase(),
        // Plain-language companion text (data/course-data-plain-companion.js), ranked as its own lower-weight field.
        plain: (typeof course.plainCompanionText === 'function' ? course.plainCompanionText(module.id, section.id) : '').toLowerCase()
      };
      searchIndex.set(key, entry);
    }
    return entry;
  }
  function searchSnippet(entry, words) {
    var position = -1;
    var matched = '';
    words.forEach(function (word) {
      var index = entry.lower.indexOf(word);
      if (index >= 0 && (position < 0 || index < position)) { position = index; matched = word; }
    });
    if (position < 0) return '';
    var start = Math.max(0, position - 60);
    var end = Math.min(entry.raw.length, position + matched.length + 90);
    var before = escapeHtml(entry.raw.slice(start, position));
    var hit = escapeHtml(entry.raw.slice(position, position + matched.length));
    var after = escapeHtml(entry.raw.slice(position + matched.length, end));
    return (start > 0 ? '…' : '') + before + '<mark>' + hit + '</mark>' + after + (end < entry.raw.length ? '…' : '');
  }
  function debounce(fn, wait) {
    var timer = 0;
    return function () {
      var context = this, args = arguments;
      window.clearTimeout(timer);
      timer = window.setTimeout(function () { fn.apply(context, args); }, wait);
    };
  }
  function searchCourseEntries(query) {
    // Ranking lives in data/persona-data.js so this box and the repository search script behave the same:
    // stopwords never score, title and term-table hits outweigh body hits, body hits are damped by lesson
    // length, learner phrases map to course vocabulary, and the selected lens adds its signals.
    var profile = selectedProfile();
    var catalog = window.AI_CURRICULUM_PERSONAS;
    var candidates = [];
    modules.forEach(function (module) {
      moduleSteps(module).forEach(function (step) {
        if (step.type === 'quiz') return;
        var entry = indexedSectionText(module, step.section);
        // The active lens's worked example for this lesson (data/course-data-lens-examples.js) joins the companion
        // field so it can be found; with no lens, or another lens, the field is exactly what it was.
        var lensText = profile && typeof course.lensExampleText === 'function' ? course.lensExampleText(profile.id, module.id, step.section.id).toLowerCase() : '';
        candidates.push({ module: module, step: step, entry: entry, rank: { moduleId: module.id, title: entry.title, context: entry.context, terms: entry.terms, text: entry.text, plain: lensText ? (entry.plain + ' ' + lensText).trim() : entry.plain } });
      });
    });
    var snippetWords = catalog.searchGroups(query).reduce(function (all, group) { return all.concat(group.alternatives); }, []);
    if (!snippetWords.length) {
      // No query (the empty command palette): list lessons in course order, lens-recommended modules first.
      return candidates.map(function (candidate) {
        var index = profile ? (profile.recommendedModules || []).indexOf(candidate.module.id) : -1;
        return { module: candidate.module, step: candidate.step, recommended: index >= 0, snippet: '', personaScore: index >= 0 ? 1000 - index : 0 };
      }).sort(function (left, right) { return right.personaScore - left.personaScore || left.module.number - right.module.number || left.step.sectionIndex - right.step.sectionIndex; });
    }
    return catalog.rankSections(candidates.map(function (candidate) { return candidate.rank; }), query, profile).map(function (hit) {
      var candidate = candidates[hit.index];
      var recommendedIndex = profile ? (profile.recommendedModules || []).indexOf(candidate.module.id) : -1;
      // A hit found only in the lesson's own text (not its module heading, not its plain companion) opens the full version.
      var lessonText = candidate.entry.lower.slice(candidate.entry.lessonStart || 0);
      var inLesson = snippetWords.some(function (word) { return lessonText.indexOf(word) >= 0; });
      var inPlain = snippetWords.some(function (word) { return candidate.entry.plain.indexOf(word) >= 0; });
      return { module: candidate.module, step: candidate.step, recommended: recommendedIndex >= 0, snippet: snippetWords.length ? searchSnippet(candidate.entry, snippetWords) : '', personaScore: hit.score, openFull: inLesson && !inPlain };
    });
  }
  function resultMarkup(result, className, index) {
    var profile = selectedProfile();
    var lensLabel = profile && result.recommended ? ' · Recommended for ' + profile.name : '';
    return '<a class="' + className + (index === state.paletteIndex && className === 'palette-result' ? ' active' : '') + '" data-result-index="' + index + '" href="' +
      stepRoute(result.module, result.step) + '"' + (result.openFull ? ' data-open-version="full"' : '') + (className === 'palette-result' ? ' role="listitem"' : '') + '><strong>' + escapeHtml(result.step.title) + '</strong><small>Module ' + result.module.number + ' · ' + escapeHtml(result.module.title + lensLabel) + '</small>' + (result.snippet ? '<span class="result-snippet">' + result.snippet + '</span>' : '') + '</a>';
  }
  function renderSearch(query, target, palette) {
    var trimmed = String(query || '').trim();
    var owner = palette ? $('#paletteInput') : $('#searchInput');
    if (!trimmed && !palette) { target.hidden = true; target.innerHTML = ''; owner.setAttribute('aria-expanded', 'false'); return; }
    var results = searchCourseEntries(trimmed).slice(0, palette ? 15 : 7);
    state.paletteIndex = Math.min(state.paletteIndex, Math.max(0, results.length - 1));
    target.innerHTML = results.length ? results.map(function (result, index) { return resultMarkup(result, palette ? 'palette-result' : 'search-result', index); }).join('') : '<p class="no-results">No matching lessons. Try a broader word or question.</p>';
    target.hidden = false;
    owner.setAttribute('aria-expanded', 'true');
  }
  function setBackgroundInert(inert) {
    var shell = document.getElementById('app');
    if (shell) shell.inert = inert;
  }
  function openPalette() {
    state.returnFocus = document.activeElement;
    setBackgroundInert(true);
    $('#commandPalette').hidden = false;
    state.paletteIndex = 0;
    $('#paletteInput').value = '';
    renderSearch('', $('#paletteResults'), true);
    requestAnimationFrame(function () { $('#paletteInput').focus(); });
  }
  function closePalette() {
    var palette = $('#commandPalette');
    if (palette.hidden) return;
    palette.hidden = true;
    setBackgroundInert(false);
    $('#paletteInput').setAttribute('aria-expanded', 'false');
    if (state.returnFocus && typeof state.returnFocus.focus === 'function') state.returnFocus.focus();
    state.returnFocus = null;
  }
  function openSidebar() {
    state.drawerReturnFocus = document.activeElement;
    $('#sidebar').classList.add('is-open');
    $('#sidebar').setAttribute('aria-modal', 'true');
    $('#sidebar').setAttribute('role', 'dialog');
    $('#menuToggle').setAttribute('aria-expanded', 'true');
    $('#sidebarScrim').hidden = false;
    $('#mainContent').inert = true;
    requestAnimationFrame(function () { revealCurrentInRail(); $('#menuClose').focus(); });
  }
  function closeSidebar() {
    var wasOpen = $('#sidebar').classList.contains('is-open');
    $('#sidebar').classList.remove('is-open');
    $('#sidebar').removeAttribute('aria-modal');
    $('#sidebar').removeAttribute('role');
    $('#menuToggle').setAttribute('aria-expanded', 'false');
    $('#sidebarScrim').hidden = true;
    $('#mainContent').inert = false;
    if (wasOpen && state.drawerReturnFocus && typeof state.drawerReturnFocus.focus === 'function') state.drawerReturnFocus.focus();
    state.drawerReturnFocus = null;
  }
  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    $('#themeToggle').setAttribute('aria-label', 'Switch to ' + (theme === 'dark' ? 'light' : 'dark') + ' theme');
  }
  function clearCourseHistory() {
    if (!window.confirm('Clear module progress, current quiz answers, saved results, attempt history, and the resume position on this device? Your theme and learning lens will stay.')) return false;
    state.done = {};
    state.answers = {};
    state.results = {};
    state.history = [];
    state.attempts = {};
    state.position = null;
    state.drawSalt = '';
    // A cleared record is a new learner: no inherited passes, and the marker stops the migration from rerunning.
    state.inheritedPasses = [];
    state.structure = courseStructureVersion;
    saveState();
    try { localStorage.removeItem(legacyProgressKey); } catch (error) { /* Nothing else to clear. */ }
    navigateFromHash();
    var status = $('#historyStatus');
    if (status) status.textContent = 'Course history cleared. Quizzes are ready for a new attempt.';
    return true;
  }
  function trapFocus(event, container) {
    if (event.key !== 'Tab') return false;
    var focusable = $$('a[href], summary, button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', container).filter(function (element) { return !element.hidden && element.getClientRects().length > 0; });
    if (!focusable.length) return false;
    var first = focusable[0], last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); return true; }
    if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); return true; }
    return false;
  }

  function bindEvents() {
    window.addEventListener('hashchange', navigateFromHash);
    // A block that fits at one width can overflow at another, so the tab stops are recomputed when
    // the viewport changes. Debounced, because resize fires continuously while a window is dragged.
    var scrollableBlocksTimer = null;
    window.addEventListener('resize', function () {
      if (scrollableBlocksTimer) clearTimeout(scrollableBlocksTimer);
      scrollableBlocksTimer = setTimeout(function () { markScrollableBlocks(document); applyFigureSizes(document.getElementById('moduleContent')); }, 150);
    });
    // A stack in a closed companion cannot be measured until it opens (toggle does not bubble: capture it).
    document.addEventListener('toggle', function (event) {
      var target = event.target;
      if (target && target.open && target.querySelector && target.querySelector('.figure-stack[data-figure-proportional]')) applyFigureSizes(target);
    }, true);
    [$('#personaSelect'), $('#personaSelectSidebar')].forEach(function (select) {
      select.addEventListener('change', function () { choosePersona(this.value); });
    });
    $('#pathToggle').addEventListener('click', function () {
      if (!selectedProfile()) return;
      state.pathOnly = !state.pathOnly;
      savePersonaPreference();
      renderPersonaControls();
      navigateFromHash();
    });
    $('#detailToggle').addEventListener('click', function () {
      if (!selectedProfile()) return;
      state.fullDetail = !state.fullDetail;
      savePersonaPreference();
      renderPersonaControls();
      navigateFromHash();
    });
    $('#continueBtn').addEventListener('click', function () { if (this.dataset.route) location.hash = this.dataset.route; });
    $('#markComplete').addEventListener('click', function () {
      if (!state.current) return;
      state.done[state.current] = !state.done[state.current];
      if (state.done[state.current]) {
        var completedModule = moduleById(state.current);
        emitLearningEvent({ type: 'module-complete', moduleId: state.current, moduleTitle: completedModule ? completedModule.title : '', completed: completedCount(modules), total: modules.length, allComplete: completedCount(modules) === modules.length });
      }
      saveState();
      var module = moduleById(state.current);
      var step = module && moduleSteps(module).find(function (candidate) { return candidate.key === state.step; });
      if (module && step) updateStepButtons(module, step);
      renderNavigation();
    });
    $('#prevModule').addEventListener('click', function () { if (this.dataset.route) location.hash = this.dataset.route; });
    $('#nextModule').addEventListener('click', function () { if (this.dataset.route) location.hash = this.dataset.route; });
    $('#resetProgress').addEventListener('click', clearCourseHistory);
    $('#themeToggle').addEventListener('click', function () {
      var theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(theme);
      try { localStorage.setItem(themeKey, theme); } catch (error) { /* Ignore unavailable storage. */ }
    });
    $('#menuToggle').addEventListener('click', openSidebar);
    $('#menuClose').addEventListener('click', closeSidebar);
    $('#sidebarScrim').addEventListener('click', closeSidebar);
    var glossaryFilter = $('#glossaryFilter');
    if (glossaryFilter) glossaryFilter.addEventListener('input', debounce(function () { renderGlossary(this.value); }, 120));
    $('#searchInput').addEventListener('input', debounce(function () { renderSearch(this.value, $('#searchResults'), false); }, 120));
    $('#searchInput').addEventListener('keydown', function (event) {
      if (event.key === 'Escape') { this.value = ''; renderSearch('', $('#searchResults'), false); this.blur(); }
      if (event.key === 'ArrowDown') { var first = $('.search-result'); if (first) { event.preventDefault(); first.focus(); } }
    });
    $('#searchResults').addEventListener('keydown', function (event) {
      var results = $$('.search-result', this);
      var index = results.indexOf(document.activeElement);
      if (event.key === 'Escape') { event.preventDefault(); this.hidden = true; $('#searchInput').setAttribute('aria-expanded', 'false'); $('#searchInput').focus(); }
      if (['ArrowDown', 'ArrowUp'].includes(event.key) && index >= 0) { event.preventDefault(); results[(index + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length].focus(); }
    });
    $('#paletteInput').addEventListener('input', debounce(function () { state.paletteIndex = 0; renderSearch(this.value, $('#paletteResults'), true); }, 120));
    $('#paletteClose').addEventListener('click', closePalette);
    $('#commandPalette').addEventListener('click', function (event) { if (event.target === this) closePalette(); });
    document.addEventListener('input', function (event) {
      if (event.target.matches('[data-control]')) updateLab(event.target.closest('.lab-card'));
    });
    document.addEventListener('change', function (event) {
      if (event.target.matches('[data-control]')) updateLab(event.target.closest('.lab-card'));
    });
    document.addEventListener('click', function (event) {
      var courseAction = event.target.closest('[data-course-action]');
      if (courseAction && courseAction.dataset.courseAction === 'clear-history') {
        clearCourseHistory();
        return;
      }
      if (courseAction && courseAction.dataset.courseAction === 'print') { window.print(); return; }
      var quizAction = event.target.closest('[data-quiz-action]');
      if (quizAction && quizAction.dataset.quizAction === 'check') { checkQuizQuestion(quizAction.closest('.quiz-question')); return; }
      if (quizAction && quizAction.dataset.quizAction === 'move-up') { moveOrderingItem(quizAction, -1); return; }
      if (quizAction && quizAction.dataset.quizAction === 'move-down') { moveOrderingItem(quizAction, 1); return; }
      if (quizAction && quizAction.dataset.quizAction === 'next') {
        var nextSection = quizAction.closest('.quiz');
        var nextOwnFieldset = quizAction.closest('.quiz-question');
        var nextFieldsets = quizFieldsets(nextSection);
        var nextIndex = nextOwnFieldset ? nextFieldsets.indexOf(nextOwnFieldset) : currentQuizStepIndex(nextSection);
        if (nextSection.classList.contains('is-show-all') && nextOwnFieldset) {
          var nextCard = nextFieldsets[nextIndex + 1];
          if (nextCard) nextCard.scrollIntoView({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' }); else focusQuizResultPanel(nextSection);
          return;
        }
        if (nextIndex >= nextFieldsets.length - 1) { focusQuizResultPanel(nextSection); return; }
        goToQuizStep(nextSection, nextIndex + 1);
        return;
      }
      if (quizAction && quizAction.dataset.quizAction === 'prev') {
        var prevSection = quizAction.closest('.quiz');
        var prevOwnFieldset = quizAction.closest('.quiz-question');
        var prevFieldsets = quizFieldsets(prevSection);
        var prevIndex = prevOwnFieldset ? prevFieldsets.indexOf(prevOwnFieldset) : currentQuizStepIndex(prevSection);
        if (prevSection.classList.contains('is-show-all') && prevOwnFieldset) {
          var prevCard = prevFieldsets[prevIndex - 1];
          if (prevCard) prevCard.scrollIntoView({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
          return;
        }
        goToQuizStep(prevSection, prevIndex - 1);
        return;
      }
      if (quizAction && quizAction.dataset.quizAction === 'jump') {
        var jumpSection = quizAction.closest('.quiz');
        goToQuizStep(jumpSection, Number(quizAction.dataset.quizJump));
        return;
      }
      if (quizAction && quizAction.dataset.quizAction === 'show-all') { toggleQuizShowAll(quizAction); return; }
      if (quizAction && quizAction.dataset.quizAction === 'redo' && state.current) {
        var quizModule = moduleById(state.current);
        if (!quizModule || !window.confirm('Start a new attempt for this quiz? Your current score will remain in attempt history, and the selected answers will be cleared.')) return;
        startNewQuizAttempt(quizModule);
        navigateFromHash();
        return;
      }
      var personaAction = event.target.closest('[data-persona-action]');
      if (personaAction && personaAction.dataset.personaAction === 'full-detail') {
        state.fullDetail = true;
        savePersonaPreference();
        renderPersonaControls();
        navigateFromHash();
        return;
      }
      if (personaAction && personaAction.dataset.personaAction === 'use-lens') {
        choosePersona(personaAction.dataset.personaId || '');
        return;
      }
      var versionButton = event.target.closest('.version-switch [data-lesson-version]');
      if (versionButton) { state.lessonVersion = versionButton.dataset.lessonVersion; applyLessonVersion(); renderPageToc($('#moduleContent')); return; }
      var tocLink = event.target.closest('[data-toc-target]');
      if (tocLink) {
        var tocTarget = document.getElementById(tocLink.dataset.tocTarget);
        if (tocTarget) { event.preventDefault(); revealInPage(tocTarget); }
        return;
      }
      var versionLink = event.target.closest('[data-open-version]');
      if (versionLink) {
        if (versionLink.getAttribute('href') === location.hash) { state.lessonVersion = versionLink.dataset.openVersion; applyLessonVersion(); }
        else state.pendingLessonVersion = versionLink.dataset.openVersion;
      }
      var diagramButton = event.target.closest('.diagram-play');
      if (diagramButton) toggleDiagram(diagramButton.closest('.diagram-card'));
      if (event.target.closest('.search-result')) { $('#searchResults').hidden = true; $('#searchInput').setAttribute('aria-expanded', 'false'); }
      if (!event.target.closest('.search-wrap')) { $('#searchResults').hidden = true; $('#searchInput').setAttribute('aria-expanded', 'false'); }
      if (event.target.closest('.palette-result')) closePalette();
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' && event.target && event.target.matches && event.target.matches('.quiz-numeric')) {
        event.preventDefault();
        var numericCheck = $('.quiz-check', event.target.closest('.quiz-question'));
        if (numericCheck && !numericCheck.disabled) numericCheck.click();
        return;
      }
      if ((event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && typeof event.key === 'string' && event.key.toLowerCase() === 'k') { event.preventDefault(); openPalette(); return; }
      if (event.key === 'Escape') { closePalette(); closeSidebar(); return; }
      if (!$('#commandPalette').hidden) {
        if (trapFocus(event, $('.palette-panel'))) return;
        if (!['ArrowDown', 'ArrowUp', 'Enter'].includes(event.key)) return;
        var results = $$('.palette-result');
        if (!results.length) return;
        // Enter opens the highlighted result only from the search box; a focused result link or the
        // Close button activates itself natively, so it is neither hijacked nor default-prevented.
        if (event.key === 'Enter') {
          if (event.target && event.target.id === 'paletteInput') { event.preventDefault(); results[state.paletteIndex].click(); }
          return;
        }
        event.preventDefault();
        state.paletteIndex = (state.paletteIndex + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
        results.forEach(function (result, index) { result.classList.toggle('active', index === state.paletteIndex); });
        results[state.paletteIndex].scrollIntoView({ block: 'nearest' });
        return;
      }
      if ($('#sidebar').classList.contains('is-open')) { trapFocus(event, $('#sidebar')); return; }
      var shortcutDirection = lessonShortcutDirection(event);
      if (!shortcutDirection || !state.current || isEditableTarget(event.target)) return;
      var shortcutButton = shortcutDirection < 0 ? $('#prevModule') : $('#nextModule');
      if (!shortcutButton || shortcutButton.hidden || shortcutButton.disabled || !shortcutButton.dataset.route) return;
      event.preventDefault();
      location.hash = shortcutButton.dataset.route;
    });
  }
  function init() {
    try {
      localStorage.setItem('local-ai-storage-test', '1');
      localStorage.removeItem('local-ai-storage-test');
    } catch (error) {
      state.storageAvailable = false;
      $('#storageNotice').hidden = false;
    }
    loadState();
    loadPersonaPreference();
    var storedTheme;
    try { storedTheme = localStorage.getItem(themeKey); } catch (error) { /* Ignore unavailable storage. */ }
    applyTheme(storedTheme === 'light' || storedTheme === 'dark' ? storedTheme : (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
    applyPlatformShortcutLabels();
    renderPersonaControls();
    bindEvents();
    navigateFromHash();
    registerOfflineCache();
  }
  function registerOfflineCache() {
    // Cache-first offline copy of the static course; only over HTTP(S), never for file:// where workers are unsupported.
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
    try {
      // A controller already present when this page registers means an earlier visit's service
      // worker is serving this load; a later controllerchange is then a real update taking over,
      // not the very first install claiming an uncontrolled tab (which also fires controllerchange
      // once, but there is nothing stale to warn about).
      var hadController = Boolean(navigator.serviceWorker.controller);
      navigator.serviceWorker.register('sw.js', { scope: './' }).catch(function () { /* Offline support is optional. */ });
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (!hadController) { hadController = true; return; }
        if (window.__aiCurriculumReloadedForUpdate) return; // never reload more than once per tab
        // A quiz page holds answers the learner has chosen but not yet checked (radio/checkbox
        // state, a typed number, a reordered list) that a reload would silently discard, so an
        // update arriving while state.step is the quiz step only announces itself instead of
        // reloading; every other page has nothing unsaved to lose.
        if (state.step === 'quiz') {
          var status = $('#historyStatus');
          if (status) status.textContent = 'The course was updated; reload to get the latest lessons.';
          return;
        }
        window.__aiCurriculumReloadedForUpdate = true;
        location.reload();
      });
    } catch (error) { /* Ignore registration failures. */ }
  }
  window.LOCAL_AI_COURSE_INTERNALS = {
    state: state,
    calculateLabMetrics: calculateLabMetrics,
    formatBytes: formatBytes,
    renderDiagram: renderDiagram,
    renderFigure: renderFigure,
    applyFigureSizes: applyFigureSizes,
    renderEquation: renderEquation,
    courseDurationMinutes: courseDurationMinutes,
    formatCourseDuration: formatCourseDuration,
    estimateStepMinutes: estimateStepMinutes,
    glossaryEntries: glossaryEntries,
    moduleSteps: moduleSteps,
    stepRoute: stepRoute,
    parseSiteRoute: parseSiteRoute,
    parseCourseRoute: parseCourseRoute,
    adjacentCourseStep: adjacentCourseStep,
    lessonShortcutDirection: lessonShortcutDirection,
    platformShortcutLabels: platformShortcutLabels,
    quizResultFor: quizResultFor,
    quizRecordFor: quizRecordFor,
    recordQuizResult: recordQuizResult,
    parseQuizNumber: parseQuizNumber,
    renderSection: renderSection,
    renderResources: renderResources,
    wrapInlineTables: wrapInlineTables,
    setPageTitle: setPageTitle,
    plainCompanionMarkup: plainCompanionMarkup,
    personaExampleMarkup: personaExampleMarkup,
    searchCourseEntries: searchCourseEntries,
    normalizeQuizRecord: normalizeQuizRecord,
    quizTypeNames: quizTypeNames,
    quizQuestionsFor: quizQuestionsFor,
    presentedQuizQuestions: presentedQuizQuestions,
    presentedQuizCount: presentedQuizCount,
    presentedCountFor: presentedCountFor,
    quizAttemptNumber: quizAttemptNumber,
    quizDrawSalt: quizDrawSalt,
    loadState: loadState,
    saveState: saveState,
    renderQuizQuestion: renderQuizQuestion,
    renderQuiz: renderQuiz,
    quizStepPrintAppendix: quizStepPrintAppendix,
    quizAnswerKey: quizAnswerKey,
    quizQuestionId: quizQuestionId,
    quizQuestionById: quizQuestionById,
    quizQuestionObjective: quizQuestionObjective,
    quizInteractionsFor: quizInteractionsFor,
    isValidQuizValue: isValidQuizValue,
    gradeQuizAnswer: gradeQuizAnswer,
    pruneQuizAnswers: pruneQuizAnswers,
    migrateProgressV1: migrateProgressV1,
    primerPointerFor: primerPointerFor,
    readinessChecklistMarkup: readinessChecklistMarkup,
    personaPreviewCardMarkup: personaPreviewCardMarkup,
    personaPreviewMarkup: personaPreviewMarkup,
    cheatsheetMeta: cheatsheetMeta,
    cheatsheetContentMarkup: cheatsheetContentMarkup,
    kvFormulaCheatsheetMarkup: kvFormulaCheatsheetMarkup,
    commandCheatsheetMarkup: commandCheatsheetMarkup,
    securityCalloutItems: securityCalloutItems,
    securityCheatsheetMarkup: securityCheatsheetMarkup,
    modulePassed: modulePassed,
    moduleUnlocked: moduleUnlocked,
    movedSectionModule: movedSectionModule,
    moduleFullPass: moduleFullPass,
    poolLevels: poolLevels,
    activeQuizLevels: activeQuizLevels,
    courseCompletionMarkup: courseCompletionMarkup,
    firstUnpassedModuleIndex: firstUnpassedModuleIndex,
    moduleCard: moduleCard,
    courseParts: courseParts,
    courseNavMarkup: courseNavMarkup,
    partLinksMarkup: partLinksMarkup,
    moduleNavMarkup: moduleNavMarkup,
    moduleTimelineMarkup: moduleTimelineMarkup,
    partTimelineMarkup: partTimelineMarkup,
    pageTocMarkup: pageTocMarkup,
    lessonBodyMarkup: lessonBodyMarkup,
    renderCourseStep: renderCourseStep,
    renderPrintView: renderPrintView,
    stepWeight: stepWeight,
    courseMapMarkup: courseMapMarkup,
    tableOfContentsMarkup: tableOfContentsMarkup,
    renderStepHeader: renderStepHeader,
    marginCalloutTypes: marginCalloutTypes,
    moduleCardCache: moduleCardCache
  };
  if (typeof document === 'undefined') return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
}());
