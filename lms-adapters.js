/* Optional learning-management-system adapters. Both are inert unless an organization deploys the course inside its own
   system: the SCORM adapter activates only when an LMS exposes the SCORM API object to this window, and the xAPI adapter
   only when a self-hosted index.html defines window.LOCAL_AI_COURSE_CONFIG.xapi. The public site configures neither, so
   no learning data leaves the browser. Statements carry module ids, aggregate scores, attempt numbers, and timestamps only. */
(function () {
  var events = window.LOCAL_AI_COURSE_EVENTS;
  if (!events || typeof events.subscribe !== 'function') return;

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
    return {
      name: 'scorm-' + found.version,
      handle: function (event) {
        if (event.type === 'quiz-result' && event.total > 0) {
          var scaled = event.correct / event.total;
          if (is2004) { set('cmi.score.raw', event.correct); set('cmi.score.max', event.total); set('cmi.score.min', 0); set('cmi.score.scaled', scaled.toFixed(4)); set('cmi.success_status', scaled >= 0.8 ? 'passed' : 'failed'); }
          else { set('cmi.core.score.raw', Math.round(scaled * 100)); set('cmi.core.score.max', 100); set('cmi.core.score.min', 0); }
          commit();
        }
        if (event.type === 'module-complete') {
          if (is2004) { set('cmi.completion_status', event.allComplete ? 'completed' : 'incomplete'); set('cmi.progress_measure', (event.completed / event.total).toFixed(4)); }
          else set('cmi.core.lesson_status', event.allComplete ? 'completed' : 'incomplete');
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
          send({ actor: config.actor, verb: { id: 'http://adlnet.gov/expapi/verbs/answered', display: { 'en': 'answered' } }, object: object,
            result: { score: { raw: event.correct, max: event.total, min: 0, scaled: Number((event.correct / event.total).toFixed(4)) }, completion: event.answered === event.total, success: event.correct / event.total >= 0.8, extensions: { 'https://ai-curriculum/attempt': event.attempt } }, timestamp: event.updatedAt || new Date().toISOString() });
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
