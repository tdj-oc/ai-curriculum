/* Optional learning-management-system adapters. Both are inert unless an organization deploys the course inside its own
   system: the SCORM adapter activates only when an LMS exposes the SCORM API object to this window, and the xAPI adapter
   only when a self-hosted index.html defines window.LOCAL_AI_COURSE_CONFIG.xapi. The public site configures neither, so
   no learning data leaves the browser. Statements carry module ids, aggregate scores, per-question ids/types/responses/
   correctness/objective indices, attempt numbers, levels, and timestamps only — never question or option text.

   Learning-event shapes the adapters consume (emitted by app.js):
   - quiz-result: moduleId, attempt, answered, correct, total, complete (every presented question answered),
     passed (the single 80% rule, decided in app.js), updatedAt, levels. A pass already reported is never downgraded.
   - quiz-interactions: moduleId, attempt, levels, and an interactions array holding only the question just
     answered, not the whole attempt, so each answer is reported once.
   - module-complete: moduleId, completed, total.
   A per-module SCO (one launched for a single module) reports that module's own completion and ignores
   events for other modules; see inScope() below. */
(function () {
  var events = window.LOCAL_AI_COURSE_EVENTS;
  if (!events || typeof events.subscribe !== 'function') return;

  // Shared mapping from this course's six internal question types to the interaction-type vocabulary
  // that SCORM 1.2, SCORM 2004, and xAPI all happen to share (choice, numeric, sequencing, matching,
  // performance). 'scenario' (a two-part answer-plus-reason question) has no dedicated slot in any of
  // the three vocabularies, so it is reported as 'performance', the type meant for multi-part responses.
  var interactionTypeMap = {
    'multiple-choice': 'choice',
    'multi-select': 'choice',
    'numeric': 'numeric',
    'ordering': 'sequencing',
    'matching': 'matching',
    'scenario': 'performance'
  };
  function interactionType(questionType) { return interactionTypeMap[questionType] || 'choice'; }

  // xAPI extension keys must be IRIs, and a record store may hold statements from many sources, so an
  // unowned namespace risks colliding with another vendor's key. These hang off the project's own
  // published site (see docs/PUBLISHING.md) so they are unambiguous. They are identifiers, not web pages: they need not resolve (nothing is published at that address).
  var XAPI_EXT = 'https://tdj-oc.github.io/ai-curriculum/xapi/';

  // A single, type-aware string encoding of a stored response value (never the option or question
  // text itself — the value is always numbers/indices; see app.js's isValidQuizValue), used for both
  // SCORM's student_response/learner_response and xAPI's result.response.
  function formatInteractionResponse(questionType, response) {
    if (response === null || response === undefined) return '';
    switch (questionType) {
      case 'multi-select':
        return Array.isArray(response) ? response.slice().sort(function (l, r) { return l - r; }).join(',') : '';
      case 'numeric':
        return response && typeof response === 'object' && isFinite(response.value) ? String(response.value) : '';
      case 'ordering':
        return Array.isArray(response) ? response.join(',') : '';
      case 'matching':
        return Array.isArray(response) ? response.map(function (target, index) { return index + '.' + target; }).join(',') : '';
      case 'scenario':
        return response && typeof response === 'object' ? response.answer + '.' + response.reason : '';
      default:
        return String(response);
    }
  }

  // SCORM has no data-model field dedicated to "which lens levels were in effect for this attempt", so
  // that value is folded into the one generic identifier slot every interaction already exposes in both
  // SCORM versions (cmi.interactions.n.objectives.0.id), alongside the objective index. The id is opaque
  // to the LMS either way; a consuming system that wants both values back can parse this string.
  function interactionObjectiveId(moduleId, item, levels) {
    var objective = item.objective === null || item.objective === undefined ? 'none' : String(item.objective);
    return moduleId + '#objective-' + objective + '#levels:' + (levels || '');
  }

  function findScormApi() {
    var candidates = [];
    var scope = window;
    for (var depth = 0; depth < 10 && scope; depth += 1) {
      candidates.push(scope);
      if (scope.opener && scope.opener !== scope) candidates.push(scope.opener);
      if (scope.parent === scope) break;
      scope = scope.parent;
    }
    for (var index = 0; index < candidates.length; index += 1) {
      try {
        if (candidates[index].API_1484_11) return { version: '2004', api: candidates[index].API_1484_11 };
        if (candidates[index].API) return { version: '1.2', api: candidates[index].API };
      } catch (error) { /* Cross-origin frames cannot be inspected; keep looking. */ }
    }
    return null;
  }

  // Which module this SCO was launched for. In a multi-SCO package every module has its own launcher
  // and its own data model, but the course is a single-page application: a learner can navigate from
  // the launched module into the next one without leaving this frame. Without this scope check the
  // next module's score would be written over the launched module's, which is exactly what the
  // per-module packaging is meant to prevent. When no module can be read from the address (a
  // single-SCO package, or a launch at the course root) this returns '' and nothing is filtered, so
  // existing single-unit deployments behave exactly as before.
  function launchedModuleId() {
    try {
      var match = /#\/module\/([^/]+)/.exec(window.location.hash || '');
      return match ? decodeURIComponent(match[1]) : '';
    } catch (error) {
      return '';
    }
  }

  function scormAdapter() {
    var found = findScormApi();
    if (!found) return null;
    var api = found.api;
    var is2004 = found.version === '2004';
    function call(name, args) { try { return api[name].apply(api, args || []); } catch (error) { return null; } }
    var initialized = is2004 ? call('Initialize', ['']) : call('LMSInitialize', ['']);
    if (initialized === 'false') return null;
    function set(key, value) { return is2004 ? call('SetValue', [key, String(value)]) : call('LMSSetValue', [key, String(value)]); }
    function commit() { return is2004 ? call('Commit', ['']) : call('LMSCommit', ['']); }
    window.addEventListener('pagehide', function () { is2004 ? call('Terminate', ['']) : call('LMSFinish', ['']); });
    var interactionCount = 0;
    var reportedPass = false;
    var scopeModuleId = launchedModuleId();
    // A course-level event (no module id) always applies to this SCO; a module-level event applies
    // only when it is the module this SCO was launched for.
    function inScope(event) { return !scopeModuleId || !event || !event.moduleId || event.moduleId === scopeModuleId; }
    return {
      name: 'scorm-' + found.version,
      handle: function (event) {
        if (!inScope(event)) return;
        if (event.type === 'quiz-result' && event.total > 0) {
          var scaled = event.correct / event.total;
          // app.js decides complete/passed (one 80% rule); the fallbacks serve an older event shape.
          var complete = typeof event.complete === 'boolean' ? event.complete : event.answered === event.total;
          var passed = typeof event.passed === 'boolean' ? event.passed : complete && scaled >= 0.8;
          // A pass already reported is never downgraded by a later retake, and the score stays with it.
          if (!(reportedPass && !passed)) {
            if (is2004) {
              set('cmi.score.raw', event.correct); set('cmi.score.max', event.total); set('cmi.score.min', 0); set('cmi.score.scaled', scaled.toFixed(4));
              // Pass or fail only once every presented question is answered; a partial result says nothing yet.
              if (complete) set('cmi.success_status', passed ? 'passed' : 'failed');
            } else { set('cmi.core.score.raw', Math.round(scaled * 100)); set('cmi.core.score.max', 100); set('cmi.core.score.min', 0); }
            if (passed) reportedPass = true;
            commit();
          }
        }
        if (event.type === 'quiz-interactions' && Array.isArray(event.interactions)) {
          event.interactions.forEach(function (item) {
            var n = interactionCount;
            interactionCount += 1;
            var prefix = 'cmi.interactions.' + n + '.';
            set(prefix + 'id', item.id);
            set(prefix + 'type', interactionType(item.type));
            var response = formatInteractionResponse(item.type, item.response);
            if (is2004) {
              set(prefix + 'learner_response', response);
              set(prefix + 'result', item.answered ? (item.correct ? 'correct' : 'incorrect') : 'neutral');
            } else {
              set(prefix + 'student_response', response);
              set(prefix + 'result', item.answered ? (item.correct ? 'correct' : 'wrong') : 'neutral');
            }
            set(prefix + 'objectives.0.id', interactionObjectiveId(event.moduleId, item, event.levels));
          });
          commit();
        }
        if (event.type === 'module-complete') {
          // A per-module SCO is complete when its own module is: inScope already confined this event to
          // that module, so whole-course progress does not apply. A single-SCO package reports the course.
          var unitComplete = scopeModuleId ? true : Boolean(event.allComplete);
          var unitProgress = scopeModuleId ? 1 : event.completed / event.total;
          if (is2004) { set('cmi.completion_status', unitComplete ? 'completed' : 'incomplete'); set('cmi.progress_measure', unitProgress.toFixed(4)); }
          else set('cmi.core.lesson_status', unitComplete ? 'completed' : 'incomplete');
          commit();
        }
      }
    };
  }

  function xapiAdapter() {
    var config = window.LOCAL_AI_COURSE_CONFIG && window.LOCAL_AI_COURSE_CONFIG.xapi;
    if (!config || typeof config.endpoint !== 'string' || config.endpoint.indexOf('https://') !== 0 || !config.actor) return null;
    var activityBase = String(config.activityBase || location.origin + location.pathname);
    function send(statement) {
      try {
        var headers = { 'Content-Type': 'application/json', 'X-Experience-API-Version': '1.0.3' };
        if (config.auth) headers.Authorization = String(config.auth);
        fetch(config.endpoint.replace(/\/$/, '') + '/statements', { method: 'POST', headers: headers, body: JSON.stringify(statement), keepalive: true, credentials: 'omit' }).catch(function () { /* The course keeps working when the record store is unreachable. */ });
      } catch (error) { /* Never let reporting break the lesson. */ }
    }
    return {
      name: 'xapi',
      handle: function (event) {
        var object = { id: activityBase + '#/module/' + encodeURIComponent(event.moduleId || 'course'), definition: { type: 'http://adlnet.gov/expapi/activities/module', name: { 'en': event.moduleTitle || 'AI Curriculum' } } };
        if (event.type === 'quiz-result' && event.total > 0) {
          var extensions = {};
          extensions[XAPI_EXT + 'attempt'] = event.attempt;
          if (event.levels) extensions[XAPI_EXT + 'levels'] = event.levels;
          var xapiComplete = typeof event.complete === 'boolean' ? event.complete : event.answered === event.total;
          var xapiResult = { score: { raw: event.correct, max: event.total, min: 0, scaled: Number((event.correct / event.total).toFixed(4)) }, completion: xapiComplete, extensions: extensions };
          // success is stated only for a finished attempt; a partial result is neither passed nor failed.
          if (xapiComplete) xapiResult.success = typeof event.passed === 'boolean' ? event.passed : event.correct / event.total >= 0.8;
          send({ actor: config.actor, verb: { id: 'http://adlnet.gov/expapi/verbs/answered', display: { 'en': 'answered' } }, object: object,
            result: xapiResult, timestamp: event.updatedAt || new Date().toISOString() });
        }
        if (event.type === 'quiz-interactions' && Array.isArray(event.interactions)) {
          event.interactions.forEach(function (item) {
            var interactionObject = {
              id: activityBase + '#/module/' + encodeURIComponent(event.moduleId || 'course') + '/interaction/' + encodeURIComponent(item.id),
              definition: { type: 'http://adlnet.gov/expapi/activities/cmi.interaction', interactionType: interactionType(item.type) }
            };
            var itemExtensions = {};
            itemExtensions[XAPI_EXT + 'attempt'] = event.attempt;
            if (item.objective !== null && item.objective !== undefined) itemExtensions[XAPI_EXT + 'objective'] = item.objective;
            if (event.levels) itemExtensions[XAPI_EXT + 'levels'] = event.levels;
            var result = { extensions: itemExtensions };
            if (item.answered) {
              result.response = formatInteractionResponse(item.type, item.response);
              result.success = item.correct;
              result.completion = true;
            } else {
              result.completion = false;
            }
            send({ actor: config.actor, verb: { id: 'http://adlnet.gov/expapi/verbs/answered', display: { 'en': 'answered' } }, object: interactionObject, result: result, timestamp: event.updatedAt || new Date().toISOString() });
          });
        }
        if (event.type === 'module-complete') {
          send({ actor: config.actor, verb: { id: 'http://adlnet.gov/expapi/verbs/completed', display: { 'en': 'completed' } }, object: object, result: { completion: true }, timestamp: new Date().toISOString() });
        }
      }
    };
  }

  var adapters = [scormAdapter(), xapiAdapter()].filter(Boolean);
  if (!adapters.length) return;
  events.subscribe(function (event) { adapters.forEach(function (adapter) { adapter.handle(event); }); });
  window.LOCAL_AI_COURSE_LMS = { active: adapters.map(function (adapter) { return adapter.name; }) };
}());
