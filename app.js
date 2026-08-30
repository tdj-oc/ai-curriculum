/* AI Curriculum — dependency-free course application. */
(function () {
  'use strict';

  var course = window.LOCAL_AI_COURSE || { modules: [] };
  var modules = course.modules || [];
  var personaCatalog = window.AI_CURRICULUM_PERSONAS || { groups: [], profiles: [], aliases: {} };
  var personaProfiles = personaCatalog.profiles || [];
  var progressKey = 'local-ai-course-progress-v1';
  var themeKey = 'local-ai-course-theme-v1';
  var personaKey = 'ai-curriculum-learning-lens-v1';
  var quizHistoryLimit = 200;
  var state = { done: {}, answers: {}, results: {}, history: [], attempts: {}, current: null, step: null, position: null, paletteIndex: 0, returnFocus: null, drawerReturnFocus: null, storageAvailable: true, personaId: '', pathOnly: false, fullDetail: false };
  var diagramObserver = null;
  var activeDiagramCards = [];
  var diagramStepDelay = 4800;
  var routeFocusFrame = 0;
  var routeScrollFrame = 0;
  var shortcutLabels = { command: 'Ctrl K', alternate: 'Alt' };

  function $(selector, root) { return (root || document).querySelector(selector); }
  function $$(selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); }
  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (character) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
    });
  }
  function slug(value) { return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''); }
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
    scratch.innerHTML = String(value || '');
    return scratch.textContent || '';
  }
  function moduleById(id) { return modules.find(function (module) { return module.id === id; }); }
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
  function parseCourseRoute(hash) {
    var match = String(hash || '').match(/^#\/module\/([^/?#]+)(?:\/(quiz)|\/lesson\/([^/?#]+))?\/?$/);
    if (!match) return null;
    var moduleId = '';
    var sectionId = '';
    try {
      moduleId = decodeURIComponent(match[1]);
      sectionId = match[3] ? decodeURIComponent(match[3]) : '';
    } catch (error) { return null; }
    var module = moduleById(moduleId);
    if (!module) return null;
    var steps = moduleSteps(module);
    var step = match[2] === 'quiz' ? steps[steps.length - 1] : steps.find(function (candidate) { return candidate.type === 'lesson' && candidate.id === sectionId; });
    return { module: module, step: step || steps[0] };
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

  function normalizeQuizRecord(record, module) {
    if (!record || typeof record !== 'object' || Array.isArray(record) || !module || !Array.isArray(module.quiz)) return null;
    var attempt = Number(record.attempt);
    var answered = Number(record.answered);
    var correct = Number(record.correct);
    var total = module.quiz.length;
    if (!Number.isInteger(attempt) || attempt < 1 || !Number.isInteger(answered) || !Number.isInteger(correct)) return null;
    if (answered < 0 || answered > total || correct < 0 || correct > answered) return null;
    var updatedAt = typeof record.updatedAt === 'string' && Number.isFinite(Date.parse(record.updatedAt)) ? record.updatedAt : '';
    return { moduleId: module.id, attempt: attempt, answered: answered, correct: correct, total: total, updatedAt: updatedAt };
  }
  function quizAnswerKey(moduleId, questionIndex) { return moduleId + ':' + questionIndex; }
  function quizResultFor(module, answers) {
    var result = { answered: 0, correct: 0, total: module && Array.isArray(module.quiz) ? module.quiz.length : 0 };
    if (!module || !Array.isArray(module.quiz)) return result;
    module.quiz.forEach(function (question, questionIndex) {
      var chosen = answers && answers[quizAnswerKey(module.id, questionIndex)];
      if (!Number.isInteger(chosen) || chosen < 0 || chosen >= question.options.length) return;
      result.answered += 1;
      if (chosen === question.answer) result.correct += 1;
    });
    return result;
  }
  function quizRecordFor(module, answers, attempt, updatedAt) {
    var result = quizResultFor(module, answers);
    return {
      moduleId: module.id,
      attempt: Math.max(1, Number.isInteger(attempt) ? attempt : 1),
      answered: result.answered,
      correct: result.correct,
      total: result.total,
      updatedAt: updatedAt || new Date().toISOString()
    };
  }
  function quizAttemptNumber(moduleId) {
    var saved = Number(state.attempts[moduleId]);
    var latest = state.history.reduce(function (maximum, record) {
      return record.moduleId === moduleId ? Math.max(maximum, record.attempt) : maximum;
    }, 0);
    var current = state.results[moduleId] ? state.results[moduleId].attempt : 0;
    return Math.max(1, Number.isInteger(saved) ? saved : 0, latest, current);
  }
  function recordQuizResult(module) {
    var attempt = quizAttemptNumber(module.id);
    var record = quizRecordFor(module, state.answers, attempt);
    state.attempts[module.id] = attempt;
    state.results[module.id] = record;
    var existingIndex = state.history.findIndex(function (entry) { return entry.moduleId === module.id && entry.attempt === attempt; });
    if (existingIndex >= 0) state.history[existingIndex] = record; else state.history.push(record);
    state.history = state.history.slice(-quizHistoryLimit);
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

  function loadState() {
    if (!state.storageAvailable) return;
    try {
      var stored = JSON.parse(localStorage.getItem(progressKey) || '{}');
      state.done = stored.done && typeof stored.done === 'object' && !Array.isArray(stored.done) ? stored.done : {};
      state.answers = stored.answers && typeof stored.answers === 'object' && !Array.isArray(stored.answers) ? stored.answers : {};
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
    } catch (error) {
      state.done = {};
      state.answers = {};
      state.results = {};
      state.history = [];
      state.attempts = {};
      state.position = null;
    }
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
    try { localStorage.setItem(progressKey, JSON.stringify({ done: state.done, answers: state.answers, results: state.results, history: state.history, attempts: state.attempts, position: state.position })); } catch (error) { /* Storage can be unavailable. */ }
  }
  function completedCount(moduleList) { return (moduleList || modules).filter(function (module) { return Boolean(state.done[module.id]); }).length; }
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
    if (progressLabel) progressLabel.textContent = profile && state.pathOnly ? 'Path progress' : 'Course progress';
    if (label) label.textContent = percent + '%';
    if (bar) {
      bar.style.width = percent + '%';
      bar.parentElement.setAttribute('aria-valuenow', String(percent));
      bar.parentElement.setAttribute('aria-label', profile && state.pathOnly ? profile.name + ' path progress' : 'Course progress');
    }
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
  function renderPersonaControls() {
    var profile = selectedProfile();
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
      if (summary) summary.textContent = 'Follow all 25 modules in order with every definition, example, equation, lab, and safety boundary visible.';
      if (assumptions) assumptions.textContent = 'No prior artificial-intelligence knowledge is assumed.';
      if (sidebarSummary) sidebarSummary.textContent = 'All 25 modules with full explanations.';
    } else {
      if (title) title.textContent = profile.name + ' learning lens';
      if (summary) summary.textContent = profile.goal + ' ' + profile.short;
      if (assumptions) assumptions.textContent = 'This path assumes: ' + (profile.assumedKnowledge || []).join('; ') + '. Anything else remains explained or expandable.';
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

  function renderNavigation() {
    var nav = $('#courseNav');
    if (!nav) return;
    var visible = activeModules();
    var currentModule = state.current && moduleById(state.current);
    if (currentModule && !visible.includes(currentModule)) {
      var visibleIds = new Set(visible.map(function (module) { return module.id; }).concat(currentModule.id));
      visible = modules.filter(function (module) { return visibleIds.has(module.id); });
    }
    nav.setAttribute('aria-label', selectedProfile() && state.pathOnly ? 'Recommended path modules' : 'Modules');
    nav.innerHTML = visible.map(function (module) {
      var classes = ['nav-item'];
      if (module.id === state.current) classes.push('active');
      if (state.done[module.id]) classes.push('complete');
      var route = module.id === state.current && state.step ? stepRoute(module, moduleSteps(module).find(function (step) { return step.key === state.step; }) || moduleSteps(module)[0]) : moduleStartRoute(module);
      return '<a class="' + classes.join(' ') + '" href="' + route + '"' +
        (module.id === state.current ? ' aria-current="page"' : '') + '><span class="nav-number">' +
        String(module.number).padStart(2, '0') + '</span><span>' + escapeHtml(module.title) + '</span></a>';
    }).join('');
    updateProgress();
  }

  function renderCourseHistory() {
    var summary = $('#courseHistorySummary');
    var content = $('#courseHistoryContent');
    if (!summary || !content) return;
    var records = state.history.slice().reverse();
    var completed = completedCount(modules);
    var hasCurrentAnswers = Object.keys(state.answers).length > 0;
    var hasHistory = completed > 0 || records.length > 0 || hasCurrentAnswers;
    summary.textContent = completed + ' module' + (completed === 1 ? '' : 's') + ' complete · ' + records.length + ' quiz attempt' + (records.length === 1 ? '' : 's');
    var storageCopy = state.storageAvailable ? 'Results are saved only in this browser. Clearing browser site data also removes them.' : 'Browser storage is unavailable, so results last only until this page is closed.';
    var list = records.length ? '<ol class="course-history-list">' + records.slice(0, 10).map(function (record) {
      var module = moduleById(record.moduleId);
      if (!module) return '';
      var quizStep = moduleSteps(module).slice(-1)[0];
      var status = record.answered === record.total ? record.correct + ' of ' + record.total + ' correct' : record.answered + ' of ' + record.total + ' answered';
      return '<li><div><strong>' + escapeHtml(module.title) + '</strong><span>Attempt ' + record.attempt + ' · ' + status + '</span><time datetime="' + escapeHtml(record.updatedAt) + '">' + escapeHtml(formatHistoryTime(record.updatedAt)) + '</time></div><a href="' + stepRoute(module, quizStep) + '">Review or redo quiz</a></li>';
    }).join('') + '</ol>' : '<p class="course-history-empty">No quiz attempts yet. Answer a knowledge-check question and the result will appear here.</p>';
    content.innerHTML = '<p>' + escapeHtml(storageCopy) + '</p>' + list +
      '<button class="btn ghost history-clear" type="button" data-course-action="clear-history"' + (hasHistory ? '' : ' disabled') + '>Clear course history</button>' +
      '<p class="history-clear-note">This clears module progress, current answers, quiz results, attempt history, and the resume position. Your theme and learning lens stay.</p>';
  }

  function moduleCard(module) {
    var profile = selectedProfile();
    var recommended = isRecommendedModule(module, profile);
    var focus = recommended ? moduleFocusFor(profile, module) : '';
    var badge = profile ? '<span class="persona-module-badge">' + (recommended ? 'Recommended' : 'Reference') + '</span>' : '';
    return '<a class="module-card' + (state.done[module.id] ? ' complete' : '') + (profile ? (recommended ? ' persona-recommended' : ' persona-reference') : '') + '" href="' + moduleStartRoute(module) + '"><div>' +
      '<span class="card-number">MODULE ' + String(module.number).padStart(2, '0') + '</span><h3>' + escapeHtml(module.title) + '</h3><p>' +
      escapeHtml(focus || module.summary) + '</p>' + badge + '</div><div class="module-meta">' + escapeHtml(module.duration) + ' · ' + escapeHtml(module.level) +
      '</div><span class="card-arrow" aria-hidden="true">↗</span></a>';
  }
  function renderOverview() {
    cleanupDiagramAnimations();
    state.current = null;
    state.step = null;
    $('#courseOverview').hidden = false;
    $('#moduleView').hidden = true;
    var profile = selectedProfile();
    var visible = activeModules();
    $('#moduleGrid').innerHTML = visible.map(moduleCard).join('');
    $('#moduleCount').textContent = visible.length;
    $('#quizCount').textContent = visible.reduce(function (sum, module) { return sum + (module.quiz || []).length; }, 0);
    $('#courseTime').textContent = formatCourseDuration(courseDurationMinutes(visible));
    $('#moduleCountLabel').textContent = profile && state.pathOnly ? 'recommended modules' : 'deep modules';
    $('#quizCountLabel').textContent = profile && state.pathOnly ? 'path knowledge checks' : 'knowledge checks';
    $('#courseTimeLabel').textContent = profile && state.pathOnly ? 'recommended path time' : 'guided study time';
    $('#curriculumTitle').textContent = profile && state.pathOnly ? profile.name + ' recommended path' : 'How the whole system fits together';
    $('#curriculumDescription').textContent = profile && state.pathOnly ? 'The full course remains available. This shorter path keeps the modules most relevant to your stated goal in their original prerequisite order.' : 'Follow the lessons in order, beginning with definitions, or search for one idea you want to understand.';
    var next = visible.find(function (module) { return !state.done[module.id]; }) || visible[0];
    if (next) {
      var storedModule = state.position && moduleById(state.position.moduleId);
      var storedStep = storedModule && visible.includes(storedModule) && !state.done[storedModule.id] ? moduleSteps(storedModule).find(function (step) { return step.key === state.position.stepKey; }) : null;
      var resumeModule = storedStep ? storedModule : next;
      var resumeStep = storedStep || moduleSteps(next)[0];
      $('#continueBtn').dataset.route = stepRoute(resumeModule, resumeStep);
      $('#continueBtn').innerHTML = (storedStep || completedCount(visible) ? 'Continue: ' + escapeHtml(resumeStep.title) : (profile && state.pathOnly ? 'Start ' + escapeHtml(profile.name) + ' path' : 'Start with the terms')) + ' <span aria-hidden="true">→</span>';
    }
    renderPersonaControls();
    renderNavigation();
    renderCourseHistory();
    if (location.hash !== '#curriculum') resetRouteViewport($('#courseTitle'));
  }

  function renderEquation(equation) {
    if (typeof equation === 'string') equation = { latex: equation };
    var symbols = (equation.symbols || []).map(function (entry) {
      return '<div class="notation-row"><dt><code>' + escapeHtml(entry[0]) + '</code></dt><dd>' + escapeHtml(entry[1]) + '</dd></div>';
    }).join('');
    return '<figure class="equation-card"><header><span>' + escapeHtml(equation.label || 'Equation') +
      '</span><span>plain-language guide included</span></header><div class="equation" role="math" aria-label="' + escapeHtml(equation.read || equation.latex || '') + '">' + escapeHtml(equation.latex || '') + '</div>' +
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
  function renderDiagram(diagram, sectionId) {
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
      var path = from > to ? 'M' + ax + ',' + ay + ' Q' + (width - 10) + ',' + (Math.min(ay, by) - 45) + ' ' + bx + ',' + by : 'M' + ax + ',' + ay + ' L' + bx + ',' + by;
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
    return '<figure class="diagram-card" data-flow-state="ready" data-flow-step="-1" data-flow-node="-1" data-flow-order="' + flowOrder.join(',') + '"><header><div><p class="eyebrow">Interactive building-block flow</p><h3>' + escapeHtml(diagram.title) + '</h3><p>' + escapeHtml(diagram.description || '') +
      '</p></div><button class="btn ghost diagram-play" type="button" aria-controls="' + diagramId + ' ' + traceId + '" aria-pressed="false">Play flow</button></header>' +
      '<p class="diagram-instruction">Watch concrete data enter each highlighted block, see what changes, and inspect the resulting output. Pause at any point, or use the numbered list as the static version.</p>' +
      '<div class="diagram-stage" id="' + diagramId + '"><svg viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="' + escapeHtml(diagram.title) + '"><defs>' +
      '<marker id="' + markerId + '" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto"><path class="diagram-arrow" d="M0,0 L0,6 L7,3 z"></path></marker>' +
      '</defs>' + edgeMarkup + nodeMarkup + '</svg></div><div class="diagram-progress"><span class="diagram-status" aria-live="polite">Ready: ' + steps.length + ' building blocks</span><span aria-hidden="true">Step <b class="diagram-count">0</b> / ' + steps.length + '</span></div>' +
      tracePanel + '<ol class="diagram-key">' + flowOrder.map(function (stepIndex, flowIndex) {
        var step = steps[stepIndex];
        var trace = exampleSteps[stepIndex] || { input: '', action: '', output: '', note: '' };
        return '<li data-step="' + stepIndex + '" data-trace-input="' + escapeHtml(trace.input) + '" data-trace-action="' + escapeHtml(trace.action) + '" data-trace-output="' + escapeHtml(trace.output) + '" data-trace-note="' + escapeHtml(trace.note) + '"><span class="diagram-key-number">' + (flowIndex + 1) + '</span><span class="diagram-key-copy"><strong>' + escapeHtml(step.label) + '</strong><span class="diagram-key-detail">' + escapeHtml(step.detail || '') + '</span><small class="diagram-key-example"><span>Example output</span><code>' + escapeHtml(trace.output) + '</code></small></span></li>';
      }).join('') + '</ol></figure>';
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
    if (button) { button.textContent = 'Replay flow'; button.setAttribute('aria-pressed', 'false'); }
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
    if (button) { button.textContent = 'Pause flow'; button.setAttribute('aria-pressed', 'true'); }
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
    if (button) { button.textContent = 'Continue flow'; button.setAttribute('aria-pressed', 'false'); }
    var status = $('.diagram-status', card);
    if (status) status.textContent = 'Paused at ' + diagramStepText(card, Number(card.dataset.flowNode || 0)).toLowerCase();
  }
  function toggleDiagram(card) {
    card.dataset.autoplayed = 'true';
    if (diagramObserver) diagramObserver.unobserve(card);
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
    diagramObserver = new window.IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting || entry.target.dataset.autoplayed === 'true') return;
        entry.target.dataset.autoplayed = 'true';
        if (diagramObserver) diagramObserver.unobserve(entry.target);
        playDiagram(entry.target);
      });
    }, { threshold: 0.15 });
    activeDiagramCards.forEach(function (card) { diagramObserver.observe(card); });
  }
  function renderTable(table) {
    return '<div class="table-wrap" tabindex="0" role="region" aria-label="Comparison table"><table class="data-table"><thead><tr>' +
      (table.headers || []).map(function (header) { return '<th scope="col">' + escapeHtml(header) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      (table.rows || []).map(function (row) { return '<tr>' + row.map(function (cell, index) {
        var label = (table.headers || [])[index] || '';
        return (index === 0 ? '<th scope="row"' : '<td') + ' data-label="' + escapeHtml(label) + '">' + escapeHtml(cell) + (index === 0 ? '</th>' : '</td>');
      }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  function renderLab(lab, sectionId) {
    var labId = slug(sectionId + '-' + lab.title);
    return '<section class="lab-card" data-lab="' + labId + '"><p class="eyebrow">Interactive calculator</p><h3>' + escapeHtml(lab.title) + '</h3><p>' +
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
      return [['raw weights', rawGb.toFixed(2) + ' GB'], ['with 25% overhead', (rawGb * 1.25).toFixed(2) + ' GB'], ['compression vs FP16', (16 / values.bits).toFixed(1) + '×']];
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
      return [['bandwidth ceiling', ceiling.toFixed(1) + ' tok/s'], [values.concurrency ? 'ceiling per sequence' : 'bytes per decode', values.concurrency ? (ceiling / values.concurrency).toFixed(1) + ' tok/s' : modelSize.toFixed(1) + ' GB'], ['effective bandwidth', (values.bandwidth * utilization).toFixed(0) + ' GB/s']];
    }
    if (values.references != null && values.tools != null && values.steps != null) {
      return [['context sources', values.references + ' files'], ['maximum tool calls', (values.tools * values.steps).toLocaleString()], ['capability surface', values.tools + ' tools × ' + values.steps + ' steps']];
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

  function personaExampleMarkup(profile, module, step) {
    var example = profile && profile.example;
    if (!example || example.moduleId !== module.id || step.type !== 'lesson' || step.id !== 'primer') return '';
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

  function renderSection(section, index, headingLevel, standalone) {
    var callout = section.callout;
    var isPrimer = section.id === 'primer';
    var isNotation = section.id.indexOf('notation-') === 0;
    var headingTag = headingLevel === 'h3' ? 'h3' : 'h2';
    var heading = standalone ? '' : '<' + headingTag + ' class="lesson-heading"><span class="section-index">' + (isPrimer ? 'TERMS' : String(index + 1).padStart(2, '0')) + '</span>' + escapeHtml(section.title) + '</' + headingTag + '>';
    return '<section class="content-section' + (isPrimer ? ' primer-section' : '') + (isNotation ? ' notation-section' : '') + '" id="section-' + escapeHtml(section.id) + '"' + (standalone ? ' aria-labelledby="lessonTitle"' : '') + '>' + heading + '<div class="prose">' + (section.body || '') + '</div>' +
      (section.equations ? '<div class="equations">' + section.equations.map(renderEquation).join('') + '</div>' : '') +
      (callout ? '<aside class="callout ' + escapeHtml(callout.type || '') + '"><h3>' + escapeHtml(callout.title || 'Note') + '</h3><p>' + escapeHtml(callout.body || '') + '</p></aside>' : '') +
      (section.diagram ? renderDiagram(section.diagram, section.id) : '') + (section.table ? renderTable(section.table) : '') + (section.lab ? renderLab(section.lab, section.id) : '') + '</section>';
  }
  function renderQuizResultPanel(module) {
    var result = quizResultFor(module, state.answers);
    var attempt = quizAttemptNumber(module.id);
    var records = state.history.filter(function (record) { return record.moduleId === module.id; }).slice().reverse();
    var status = result.answered === 0 ? 'No answers saved for this attempt yet.' :
      (result.answered === result.total ? result.correct + ' of ' + result.total + ' correct. This attempt is complete.' : result.answered + ' of ' + result.total + ' answered. Keep going to complete this attempt.');
    var persistence = state.storageAvailable ? 'Your result and attempt history stay only in this browser.' : 'Browser storage is unavailable; this result will disappear when the page closes.';
    var history = records.length ? '<details class="quiz-attempt-history"><summary>Attempt history (' + records.length + ')</summary><ol>' + records.map(function (record) {
      var recordStatus = record.answered === record.total ? record.correct + ' of ' + record.total + ' correct' : record.answered + ' of ' + record.total + ' answered';
      return '<li><span>Attempt ' + record.attempt + ' · ' + recordStatus + '</span><time datetime="' + escapeHtml(record.updatedAt) + '">' + escapeHtml(formatHistoryTime(record.updatedAt)) + '</time></li>';
    }).join('') + '</ol></details>' : '';
    return '<section class="quiz-result-panel" id="quizResultPanel" aria-labelledby="quizResultTitle"><div class="quiz-result-heading"><div><p class="eyebrow">Saved locally</p><h3 id="quizResultTitle">Your quiz result</h3></div>' +
      (result.answered ? '<button class="btn ghost quiz-redo" type="button" data-quiz-action="redo">Start a new attempt</button>' : '') + '</div>' +
      '<p id="quizResultStatus" role="status" aria-live="polite">' + escapeHtml(status) + '</p><dl class="quiz-result-metrics"><div><dt>Attempt</dt><dd>' + attempt + '</dd></div><div><dt>Answered</dt><dd>' + result.answered + ' / ' + result.total + '</dd></div><div><dt>Correct</dt><dd>' + result.correct + ' / ' + result.total + '</dd></div></dl><p class="quiz-storage-note">' + escapeHtml(persistence) + '</p>' + history + '</section>';
  }
  function updateQuizResultPanel(module) {
    var panel = document.getElementById('quizResultPanel');
    if (panel) panel.outerHTML = renderQuizResultPanel(module);
  }
  function renderQuiz(module) {
    return '<section class="quiz" aria-labelledby="quiz-title"><p class="eyebrow">Knowledge check</p><h2 id="quiz-title">Test the mental model</h2>' + module.quiz.map(function (question, qIndex) {
      return '<fieldset class="quiz-question" data-question="' + qIndex + '"><legend><span>Q' + (qIndex + 1) + '</span>' + escapeHtml(question.question) + '</legend><div class="quiz-options">' +
        question.options.map(function (option, optionIndex) { return '<label class="quiz-option"><input type="radio" name="quiz-' + escapeHtml(module.id) + '-' + qIndex +
          '" value="' + optionIndex + '"><span>' + escapeHtml(option) + '</span></label>'; }).join('') + '</div><p class="feedback" aria-live="polite" hidden></p></fieldset>';
    }).join('') + renderQuizResultPanel(module) + '</section>';
  }
  function renderObjectives(module) {
    return '<section class="objectives"><h2>What this module will help you do</h2><ol>' + module.objectives.map(function (objective) { return '<li>' + escapeHtml(objective) + '</li>'; }).join('') + '</ol></section>';
  }
  function renderTakeaways(module) {
    return '<section class="takeaways"><h2>Carry these forward</h2><ul>' + module.takeaways.map(function (takeaway) { return '<li>' + escapeHtml(takeaway) + '</li>'; }).join('') + '</ul></section>';
  }
  function renderResources(module) {
    var resources = Array.isArray(module.resources) ? module.resources : [];
    if (!resources.length) return '';
    return '<section class="additional-resources" aria-labelledby="additionalResourcesTitle"><div class="additional-resources-heading"><div><p class="eyebrow">Continue learning</p><h2 id="additionalResourcesTitle">Additional resources</h2></div><p>These optional primary and official sources take the topic further. They are not required for the next module.</p></div><ul>' + resources.map(function (resource) {
      var label = resource.title + ' — external site, opens in a new tab';
      return '<li><div><span class="resource-kind">' + escapeHtml(resource.kind) + '</span><a href="' + escapeHtml(resource.href) + '" target="_blank" rel="external noopener noreferrer" referrerpolicy="no-referrer" aria-label="' + escapeHtml(label) + '">' + escapeHtml(resource.title) + ' <span aria-hidden="true">↗</span></a></div><p>' + escapeHtml(resource.why) + '</p></li>';
    }).join('') + '</ul><p class="external-resource-notice"><strong>External-site note:</strong> the course does not load these pages automatically. If you open one, that site’s privacy, cookie, account, and accessibility policies apply. Do not upload private course, work, or personal data to an interactive tool.</p></section>';
  }
  function renderStepHeader(module, step, steps) {
    var stepIndex = steps.findIndex(function (candidate) { return candidate.key === step.key; });
    var stepNumber = stepIndex + 1;
    var percent = Math.round((stepNumber / steps.length) * 100);
    var descriptor = step.type === 'quiz' ? 'Knowledge check' : (step.id === 'primer' ? 'Terms first' : 'Lesson ' + step.lessonNumber + ' of ' + step.lessonTotal);
    var lede = step.type === 'quiz' ? 'Answer each question, read the explanation, and keep the module’s main ideas for the next module.' : (step.id === 'primer' ? 'Start here. These definitions appear in the lessons that follow, with a concrete example for every term.' : (step.groupContext ? step.groupContext.group.summary : module.summary));
    var groupMarkup = step.groupContext ? '<div class="lesson-part-context"><span>Part ' + (step.groupContext.index + 1) + ' of ' + step.groupContext.total + '</span><strong>' + escapeHtml(step.groupContext.group.title) + '</strong></div>' : '';
    return '<header class="module-header lesson-page-header"><a class="breadcrumb" href="#/">← All modules</a><p class="eyebrow">Module ' + String(module.number).padStart(2, '0') + ' of ' + modules.length + ' · ' + escapeHtml(module.eyebrow) + '</p><p class="module-context-title">' + escapeHtml(module.title) + '</p><h1 id="lessonTitle" tabindex="-1">' + escapeHtml(step.title) + '</h1><p class="lede">' + escapeHtml(lede) + '</p>' + groupMarkup + '<div class="module-meta"><span>' + escapeHtml(module.duration) + '</span><span>' + escapeHtml(module.level) + '</span><span>' + escapeHtml(descriptor) + '</span><span>Step ' + stepNumber + ' of ' + steps.length + '</span></div><div class="lesson-progress-track" role="progressbar" aria-label="Progress through this module" aria-valuemin="1" aria-valuemax="' + steps.length + '" aria-valuenow="' + stepNumber + '"><span style="width:' + percent + '%"></span></div></header>';
  }
  function renderCourseStep(module, step) {
    cleanupDiagramAnimations();
    state.current = module.id;
    state.step = step.key;
    state.position = { moduleId: module.id, stepKey: step.key };
    saveState();
    $('#courseOverview').hidden = true;
    $('#moduleView').hidden = false;
    $('#moduleView').classList.toggle('is-quiz-page', step.type === 'quiz');
    var content = $('#moduleContent');
    var steps = moduleSteps(module);
    var profile = selectedProfile();
    var condensedPrimer = profile && step.type === 'lesson' && step.id === 'primer' && !state.fullDetail && (profile.condensedModules || []).includes(module.id);
    var fullLesson = step.type === 'quiz' ? renderQuiz(module) + renderTakeaways(module) + renderResources(module) : renderSection(step.section, step.sectionIndex, 'h2', true) + (step.id === 'primer' ? renderObjectives(module) : '');
    var body = condensedPrimer ? condensedPrimerMarkup(module, step.section, profile) + '<details class="persona-full-foundation"><summary>Review every term, concrete example, and objective</summary><div>' + fullLesson + '</div></details>' : fullLesson;
    content.innerHTML = renderStepHeader(module, step, steps) + personaGuideMarkup(profile, module, step) + '<div class="lesson-page-body">' + body + '</div>';
    $$('.lab-card', content).forEach(updateLab);
    initializeDiagramAnimations(content);
    if (step.type === 'quiz') restoreQuiz(module);
    updateStepButtons(module, step);
    renderNavigation();
    resetRouteViewport($('#lessonTitle', content));
  }
  function gradeQuestion(fieldset, module, questionIndex, chosen, persist) {
    var question = module.quiz[questionIndex];
    var correct = chosen === question.answer;
    $$('.quiz-option', fieldset).forEach(function (label, index) {
      label.classList.toggle('correct', index === question.answer);
      label.classList.toggle('incorrect', index === chosen && !correct);
    });
    var feedback = $('.feedback', fieldset);
    feedback.hidden = false;
    feedback.className = 'feedback ' + (correct ? 'correct' : 'incorrect');
    feedback.textContent = (correct ? 'Correct. ' : 'Not quite. ') + question.explanation;
    if (persist) {
      state.answers[quizAnswerKey(module.id, questionIndex)] = chosen;
      recordQuizResult(module);
      saveState();
      updateQuizResultPanel(module);
      renderCourseHistory();
    }
  }
  function restoreQuiz(module) {
    $$('.quiz-question', $('#moduleContent')).forEach(function (fieldset) {
      var qIndex = Number(fieldset.dataset.question);
      var saved = state.answers[quizAnswerKey(module.id, qIndex)];
      if (!Number.isInteger(saved) || saved < 0 || saved >= module.quiz[qIndex].options.length) return;
      var input = $$('input', fieldset).find(function (candidate) { return Number(candidate.value) === saved; });
      if (input) input.checked = true;
      gradeQuestion(fieldset, module, qIndex, Number(saved), false);
    });
  }
  function updateStepButtons(module, step) {
    var previous = adjacentCourseStep(module, step, -1, activeModules());
    var next = adjacentCourseStep(module, step, 1, activeModules());
    var complete = Boolean(state.done[module.id]);
    var markButton = $('#markComplete');
    var previousButton = $('#prevModule');
    var nextButton = $('#nextModule');
    var footer = $('.module-footer');
    if (footer) footer.classList.toggle('has-no-previous', !previous);
    markButton.hidden = step.type !== 'quiz';
    markButton.textContent = complete ? '✓ Module complete' : 'Mark module complete';
    markButton.setAttribute('aria-pressed', String(complete));
    previousButton.hidden = !previous;
    previousButton.disabled = !previous;
    previousButton.dataset.route = previous ? stepRoute(previous.module, previous.step) : '';
    previousButton.innerHTML = '<span aria-hidden="true">←</span><span>' + (previous && previous.step.type === 'quiz' ? 'Previous module quiz' : 'Previous lesson') + '</span><kbd class="nav-shortcut" aria-hidden="true">' + shortcutLabels.alternate + ' Shift ←</kbd>';
    previousButton.setAttribute('aria-label', previous ? 'Go to ' + previous.module.title + ': ' + previous.step.title : 'No previous lesson');
    previousButton.title = previous ? 'Previous lesson (' + shortcutLabels.alternate + ' + Shift + Left Arrow)' : '';
    nextButton.hidden = !next;
    nextButton.disabled = !next;
    nextButton.dataset.route = next ? stepRoute(next.module, next.step) : '';
    nextButton.innerHTML = '<span>' + (next ? (next.step.type === 'quiz' ? 'Start quiz' : (next.module.id === module.id ? 'Next lesson' : 'Next module')) : 'Course complete') + '</span><span aria-hidden="true">→</span><kbd class="nav-shortcut" aria-hidden="true">' + shortcutLabels.alternate + ' Shift →</kbd>';
    nextButton.setAttribute('aria-label', next ? 'Go to ' + next.module.title + ': ' + next.step.title : 'Course complete');
    nextButton.title = next ? 'Next lesson (' + shortcutLabels.alternate + ' + Shift + Right Arrow)' : '';
  }
  function navigateFromHash() {
    var route = parseCourseRoute(location.hash);
    if (route) renderCourseStep(route.module, route.step); else renderOverview();
    closeSidebar();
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
      groupContext && groupContext.group.title, groupContext && groupContext.group.summary, tableText, equationText, diagramText, resourceText].join(' ').toLowerCase();
  }
  function searchCourseEntries(query) {
    var profile = selectedProfile();
    var stopWords = new Set(['a', 'an', 'and', 'are', 'do', 'does', 'for', 'how', 'in', 'is', 'of', 'the', 'to', 'what', 'why']);
    var rawWords = String(query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    var words = rawWords.filter(function (word) { return !stopWords.has(word); });
    if (!words.length) words = rawWords;
    return modules.reduce(function (results, module) {
      moduleSteps(module).forEach(function (step) {
        if (step.type === 'quiz') return;
        var text = searchableSectionText(module, step.section);
        if (!words.length || words.every(function (word) { return text.includes(word); })) {
          var recommendedIndex = profile ? (profile.recommendedModules || []).indexOf(module.id) : -1;
          var signalMatches = profile ? (profile.signals || []).filter(function (signal) { return text.includes(String(signal).toLowerCase()); }).length : 0;
          results.push({ module: module, step: step, recommended: recommendedIndex >= 0, personaScore: (recommendedIndex >= 0 ? 1000 - recommendedIndex : 0) + signalMatches });
        }
      });
      return results;
    }, []).sort(function (left, right) { return right.personaScore - left.personaScore || left.module.number - right.module.number || left.step.sectionIndex - right.step.sectionIndex; });
  }
  function resultMarkup(result, className, index) {
    var profile = selectedProfile();
    var lensLabel = profile && result.recommended ? ' · Recommended for ' + profile.name : '';
    return '<a class="' + className + (index === state.paletteIndex && className === 'palette-result' ? ' active' : '') + '" data-result-index="' + index + '" href="' +
      stepRoute(result.module, result.step) + '"' + (className === 'palette-result' ? ' role="listitem"' : '') + '><strong>' + escapeHtml(result.step.title) + '</strong><small>Module ' + result.module.number + ' · ' + escapeHtml(result.module.title + lensLabel) + '</small></a>';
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
  function openPalette() {
    state.returnFocus = document.activeElement;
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
    requestAnimationFrame(function () { $('#menuClose').focus(); });
  }
  function closeSidebar() {
    var wasOpen = $('#sidebar').classList.contains('is-open');
    $('#sidebar').classList.remove('is-open');
    $('#sidebar').removeAttribute('aria-modal');
    $('#sidebar').removeAttribute('role');
    $('#menuToggle').setAttribute('aria-expanded', 'false');
    $('#sidebarScrim').hidden = true;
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
    saveState();
    navigateFromHash();
    var status = $('#historyStatus');
    if (status) status.textContent = 'Course history cleared. Quizzes are ready for a new attempt.';
    return true;
  }
  function trapFocus(event, container) {
    if (event.key !== 'Tab') return false;
    var focusable = $$('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])', container).filter(function (element) { return !element.hidden; });
    if (!focusable.length) return false;
    var first = focusable[0], last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); return true; }
    if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); return true; }
    return false;
  }

  function bindEvents() {
    window.addEventListener('hashchange', navigateFromHash);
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
    $('#searchInput').addEventListener('input', function () { renderSearch(this.value, $('#searchResults'), false); });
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
    $('#paletteInput').addEventListener('input', function () { state.paletteIndex = 0; renderSearch(this.value, $('#paletteResults'), true); });
    $('#paletteClose').addEventListener('click', closePalette);
    $('#commandPalette').addEventListener('click', function (event) { if (event.target === this) closePalette(); });
    document.addEventListener('change', function (event) {
      if (event.target.matches('[data-control]')) updateLab(event.target.closest('.lab-card'));
      if (event.target.matches('.quiz-option input') && state.current) {
        var fieldset = event.target.closest('.quiz-question');
        gradeQuestion(fieldset, moduleById(state.current), Number(fieldset.dataset.question), Number(event.target.value), true);
      }
    });
    document.addEventListener('click', function (event) {
      var courseAction = event.target.closest('[data-course-action]');
      if (courseAction && courseAction.dataset.courseAction === 'clear-history') {
        clearCourseHistory();
        return;
      }
      var quizAction = event.target.closest('[data-quiz-action]');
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
      var diagramButton = event.target.closest('.diagram-play');
      if (diagramButton) toggleDiagram(diagramButton.closest('.diagram-card'));
      if (event.target.closest('.search-result')) { $('#searchResults').hidden = true; $('#searchInput').setAttribute('aria-expanded', 'false'); }
      if (!event.target.closest('.search-wrap')) { $('#searchResults').hidden = true; $('#searchInput').setAttribute('aria-expanded', 'false'); }
      if (event.target.closest('.palette-result')) closePalette();
    });
    document.addEventListener('keydown', function (event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); openPalette(); return; }
      if (event.key === 'Escape') { closePalette(); closeSidebar(); return; }
      if (!$('#commandPalette').hidden) {
        if (trapFocus(event, $('.palette-panel'))) return;
        if (!['ArrowDown', 'ArrowUp', 'Enter'].includes(event.key)) return;
        var results = $$('.palette-result');
        if (!results.length) return;
        event.preventDefault();
        if (event.key === 'Enter') { results[state.paletteIndex].click(); return; }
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
    applyTheme(storedTheme === 'light' ? 'light' : 'dark');
    applyPlatformShortcutLabels();
    renderPersonaControls();
    bindEvents();
    navigateFromHash();
  }
  window.LOCAL_AI_COURSE_INTERNALS = {
    calculateLabMetrics: calculateLabMetrics,
    formatBytes: formatBytes,
    renderDiagram: renderDiagram,
    renderEquation: renderEquation,
    courseDurationMinutes: courseDurationMinutes,
    formatCourseDuration: formatCourseDuration,
    moduleSteps: moduleSteps,
    stepRoute: stepRoute,
    parseCourseRoute: parseCourseRoute,
    adjacentCourseStep: adjacentCourseStep,
    lessonShortcutDirection: lessonShortcutDirection,
    platformShortcutLabels: platformShortcutLabels,
    quizResultFor: quizResultFor,
    quizRecordFor: quizRecordFor,
    normalizeQuizRecord: normalizeQuizRecord
  };
  if (typeof document === 'undefined') return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
}());
