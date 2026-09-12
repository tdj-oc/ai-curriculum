/* Beginner-first, security-conscious examples for hosting local models. */
(function () {
  'use strict';

  var course = window.LOCAL_AI_COURSE;
  if (!course || !Array.isArray(course.modules)) throw new Error('Load the core curriculum before course-data-hosting-labs.js');

  function moduleById(id) {
    var module = course.modules.find(function (candidate) { return candidate.id === id; });
    if (!module) throw new Error('Missing module for hosting lab: ' + id);
    return module;
  }

  function escapeHtml(value) {
    return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function codeBlock(title, code) {
    return '<figure class="command-example"><figcaption>' + escapeHtml(title) + '</figcaption><pre><code>' + escapeHtml(code) + '</code></pre></figure>';
  }

  function officialLink(url, label) {
    return '<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + label + '</a>';
  }

  var runtimes = moduleById('runtimes');
  var enginesIndex = runtimes.sections.findIndex(function (section) { return section.id === 'engines'; });
  runtimes.sections.splice(enginesIndex + 1, 0, {
    id: 'hosting-layers',
    title: 'Map the hosting layers before choosing commands',
    body: '<p><strong>Hosting</strong> means keeping a model-running process available so another program or person can send it requests. Several products can appear in one setup because they solve different problems. A <strong>runtime</strong> performs the model calculations. A <strong>server</strong> keeps that runtime running and exposes an <strong>application programming interface (API)</strong>: a defined way for one program to request work from another. <strong>JavaScript Object Notation (JSON)</strong> is structured text made from objects, lists, names, strings, numbers, true/false values, and null; local AI APIs commonly carry messages as JSON. A <strong>web user interface (web UI)</strong> gives a person a browser-based chat screen. A <strong>gateway</strong> sits in front of servers to apply identity, limits, and routing. A <strong>container</strong> packages a program and its libraries; it does not run model mathematics by itself.</p><p><strong>Practical example:</strong> Priya types “Return the invoice total as JSON” in Open WebUI. The browser sends a JSON request to Open WebUI. Open WebUI forwards a second request to Ollama. Ollama loads the selected model, turns the prompt into tokens, generates an answer, and sends response data back through the same layers. Docker may package both services, but Docker never predicts the next token. Keeping these roles separate makes “the UI is up but the model is not” an understandable failure instead of one mysterious outage.</p>',
    callout: {
      type: 'warning',
      title: 'A local product name is not a security boundary',
      body: 'Open WebUI is not an inference engine, Docker is not a virtual machine or model sandbox, and an OpenAI-compatible API is not automatically authenticated. Decide which process owns data, network access, credentials, model execution, and user identity.'
    },
    table: {
      headers: ['Layer or product', 'What it does', 'Example use', 'What it does not guarantee'],
      rows: [
        ['llama.cpp', 'Portable model runtime plus command-line and HTTP-server tools', 'Serve one verified GGUF on a laptop', 'Authentication, tenant policy, or every model format'],
        ['Ollama', 'Local model manager, runtime, command line, and Ollama API', 'Pull a supported model and call /api/chat', 'A secure remotely exposed API by default'],
        ['vLLM', 'GPU-focused, high-throughput model server', 'Batch requests from several internal clients', 'A lightweight CPU-first desktop path'],
        ['MLX / LM Studio / LocalAI', 'Other local paths: Apple-focused framework / desktop app / multi-backend server', 'Choose for the hardware and client experience required', 'Identical formats, APIs, or security controls'],
        ['Open WebUI', 'Browser chat, account, history, and provider connection layer', 'Let a person chat with an Ollama or compatible server', 'Model execution by itself'],
        ['LiteLLM', 'Client or gateway that normalizes and routes model requests', 'Apply budgets and route by approved capability', 'Equivalent behavior across every backend'],
        ['Docker image / container', 'Packaged filesystem plus an isolated process', 'Run a known Open WebUI release reproducibly', 'A model, a full virtual machine, or perfect isolation'],
        ['Docker Compose', 'A file describing several related containers, networks, volumes, and settings', 'Start Ollama and Open WebUI together', 'Production hardening, backups, or authorization by itself']
      ]
    },
    diagram: {
      type: 'flow',
      title: 'One chat request through a local hosting stack',
      description: 'Follow concrete request and response data across components with different responsibilities.',
      steps: [
        { label: 'Browser', detail: 'Person enters a message', tone: 'blue' },
        { label: 'Open WebUI', detail: 'Account + conversation layer', tone: 'purple' },
        { label: 'Model API', detail: 'Validated JSON request', tone: 'orange' },
        { label: 'Runtime', detail: 'Tokens + model calculations', tone: 'pink' },
        { label: 'Reply', detail: 'Measured response returned', tone: 'green' }
      ],
      edges: [[0, 1], [1, 2], [2, 3], [3, 4]]
    }
  });
  runtimes.objectives.push('Separate a runtime, model server, web UI, gateway, container, and Compose file');
  runtimes.takeaways.push('A hosting stack can contain several products because each owns a different boundary.');

  var serving = moduleById('serving');
  serving.duration = '180 min';
  serving.objectives.push('Run one authenticated LiteLLM gateway across an approved local route and an explicitly hosted OpenRouter route');
  serving.objectives.push('Distinguish response caching, prompt caching, semantic caching, model KV cache, and session state');
  serving.objectives.push('Choose and verify a supported reasoning-effort level instead of treating higher effort as guaranteed quality');

  var routingIndex = serving.sections.findIndex(function (section) { return section.id === 'routing'; });
  serving.sections.splice(routingIndex + 1, 0, {
    id: 'gateway-controls',
    title: 'Define cache, reasoning, and session controls before configuring them',
    body: '<p>A <strong>cache</strong> stores data so later work can reuse it. The word is overloaded in AI systems. An <strong>exact response cache</strong> returns a previously completed answer when the relevant request fields match. <strong>Prompt caching</strong> lets a provider reuse computation for a repeated prompt prefix while still generating a new continuation. A <strong>semantic cache</strong> may reuse an answer for a different prompt judged similar by an embedding; that can be useful for stable frequently asked questions, but it risks returning a stale or wrongly matched answer. The <strong>key/value (KV) cache</strong> taught in Module 7 is different again: it is runtime attention state used while generating or continuing a sequence, not a shared database of completed answers.</p><p>A <strong>reasoning-effort level</strong> is a request hint for a model that supports controllable reasoning. It asks the model/provider to allocate less or more work before returning the visible answer. It is not an intelligence score, a correctness guarantee, or a standard list shared by every model. A gateway must discover or record supported values for the selected model, translate only mappings it has tested, and reject unsupported settings rather than silently pretending they worked.</p><p>A <strong>session</strong> is an application-owned record that groups related turns. <strong>Session management</strong> means creating a hard-to-guess identifier, deciding what conversation state to retain, loading the relevant state for the next request, handling concurrent updates, setting an expiry, and supporting reset or deletion. A gateway or provider may also accept a session identifier for log grouping, provider stickiness, or cache affinity. That identifier does not, by itself, send earlier messages to a stateless model or create human-like memory.</p><p><strong>Practical example:</strong> request A uses tenant <code>demo-team</code>, alias <code>local-general</code>, prompt “Return the three invoice labels”, <code>temperature=0</code>, and reasoning level <code>low</code>. The first exact-cache lookup is a miss, so the model runs. Repeating every cache-relevant field can be a hit. Changing the tenant, prompt, model alias, reasoning level, tool list, or policy version must produce a different key or bypass the cache. Session <code>sess_demo_7f2a</code> can group both requests, but the application still has to resend or summarize the earlier messages if the model needs them.</p>',
    table: {
      headers: ['Control', 'What is reused or changed', 'Concrete signal', 'Do not assume'],
      rows: [
        ['Exact response cache', 'A completed response for an identical, permitted request', 'Second call returns the same answer with a cache-hit header', 'Fresh generation, safety for changing data, or cross-tenant sharing'],
        ['Provider prompt cache', 'Computation for a repeated prompt prefix', 'Usage reports cached input tokens', 'The same final answer or support on every model/provider'],
        ['Semantic cache', 'An answer to a meaning-similar request', 'Similarity clears a configured threshold', 'That similar wording has the same facts, permissions, or desired action'],
        ['KV cache', 'Attention keys and values for active token positions', 'Lower repeated-prefix computation inside a runtime/session', 'A durable answer store or user profile'],
        ['Reasoning effort', 'Requested amount of supported internal model work', 'A validated level plus measured reasoning tokens, latency, cost, and task result', 'Higher always means better or every backend accepts the same levels'],
        ['Application session', 'Selected conversation state and lifecycle metadata', 'Session ID, version, updated time, expiry, reset/delete result', 'The model remembers omitted history'],
        ['Sticky provider session', 'A routing preference for a provider/model endpoint', 'Repeated session ID is routed consistently while stickiness remains valid', 'Durable conversation state, exclusive capacity, or guaranteed availability']
      ]
    }
  });

  var limitsIndex = serving.sections.findIndex(function (section) { return section.id === 'limits'; });
  serving.sections.splice(limitsIndex + 1, 0, {
    id: 'litellm-openrouter-lab', reviewedAt: '2026-08-31',
    title: 'Lab A: route one safe local request and one explicitly hosted request',
    body: '<p><strong>LiteLLM</strong> can run as an AI gateway that exposes a common client-facing API and maps approved model aliases to backend deployments. <strong>OpenRouter</strong> is a hosted routing service that provides access to models run by multiple providers. In this lab, <code>local-general</code> is an alias for an Ollama model on this machine; <code>hosted-approved</code> is an alias for one OpenRouter model whose current identifier, price, context, reasoning support, provider policy, and license you have reviewed. An <strong>alias</strong> is a stable application-facing name; it lets an operator change the reviewed backend without teaching every client a provider-specific identifier.</p><p>Prerequisites are Docker, an already running loopback Ollama service from the hosting-labs module (Module 20), one reviewed Ollama tag, and a long random LiteLLM master key beginning with <code>sk-</code>. The hosted route is optional and requires an OpenRouter key plus permission to send the chosen synthetic data off the machine. Every request on the hosted route leaves the local machine and changes the data boundary, provider policy, latency, and cost even when the client-facing alias looks stable. If you are running local-only, remove the entire <code>hosted-approved</code> entry from the configuration and skip the hosted and reasoning-capability commands. Use Bash, zsh, or Windows Subsystem for Linux for these commands. In PowerShell or another shell, use its environment-variable syntax and a secret prompt rather than placing secrets in command history. The example uses a placeholder image tag or digest on purpose: inspect the current release notes and image provenance, then pin the exact reviewed value.</p>' +
      codeBlock('litellm_config.yaml — replace both model placeholders before starting', [
        'model_list:',
        '  - model_name: local-general',
        '    litellm_params:',
        '      model: ollama_chat/<reviewed-ollama-model-tag>',
        '      api_base: http://host.docker.internal:11434',
        '  - model_name: hosted-approved',
        '    litellm_params:',
        '      model: openrouter/<reviewed-provider-and-model-id>',
        '      api_key: os.environ/OPENROUTER_API_KEY',
        '',
        'litellm_settings:',
        '  cache: true',
        '  cache_params:',
        '    type: local',
        '    mode: default_off',
        '    ttl: 300'
      ].join('\n')) +
      '<p>The lab cache is process-local and disappears when the container stops. <code>mode: default_off</code> means callers must opt in; an ordinary request is not stored merely because caching support exists. This is useful for learning, not for several production replicas. A shared production response cache normally needs a protected Redis-compatible service, tenant-aware policy, encryption and access controls, eviction/retention decisions, and tests for cache poisoning and leakage.</p>' +
      '<p><strong>If Ollama moved to a non-canonical port</strong> (see the port-check lesson), do not hand-edit the <code>api_base</code> above for every run. LiteLLM resolves an <code>os.environ/&lt;NAME&gt;</code> value in any <code>litellm_params</code> field at start-up, so an alias’s <code>api_base</code> can read the port from the environment instead of a fixed address; this is a version-sensitive provider behavior, so re-check it against the current LiteLLM release before relying on it in anything beyond this lab.</p>' +
      codeBlock('Optional override: read the Ollama port from exercises/.env instead of hard-coding it', [
        'model_list:',
        '  - model_name: local-general',
        '    litellm_params:',
        '      model: ollama_chat/<reviewed-ollama-model-tag>',
        '      api_base: os.environ/OLLAMA_API_BASE'
      ].join('\n')) +
      '<p>Load the matching value first with <code>set -a; . exercises/.env; set +a</code>, or start the gateway container with <code>--env-file exercises/.env</code> added to the <code>docker run</code> command below so <code>OLLAMA_API_BASE</code> is set inside the container too. On native Linux this still needs the bridge-address substitution the next note explains, because <code>host.docker.internal</code> and a moved port are two separate concerns.</p>' +
      codeBlock('Set secrets without writing their values into the command', [
        'read -rsp "LiteLLM lab master key (must start sk-): " LITELLM_MASTER_KEY',
        'export LITELLM_MASTER_KEY',
        'printf "\\n"',
        'read -rsp "OpenRouter key, or leave empty for local-only: " OPENROUTER_API_KEY',
        'export OPENROUTER_API_KEY',
        'printf "\\n"',
        'chmod 600 litellm_config.yaml'
      ].join('\n')) +
      codeBlock('Start the pinned gateway on host loopback only', [
        'docker run --detach --rm --name litellm-gateway-lab \\',
        '  --add-host host.docker.internal:host-gateway \\',
        '  -p 127.0.0.1:4000:4000 \\',
        '  -v "$PWD/litellm_config.yaml:/app/config.yaml:ro" \\',
        '  --env LITELLM_MASTER_KEY \\',
        '  --env OPENROUTER_API_KEY \\',
        '  docker.litellm.ai/berriai/litellm:<reviewed-release-tag-or-digest> \\',
        '  --config /app/config.yaml',
        '',
        'curl --fail --silent --show-error http://127.0.0.1:4000/health/readiness'
      ].join('\n')) +
      '<p>A successful readiness response proves that the proxy process is accepting requests; it does not prove that both models, authentication rules, budgets, or privacy controls are correct. If startup fails, inspect <code>docker logs litellm-gateway-lab</code> for a bad YAML indentation, missing environment variable, unsupported provider name, or inability to reach Ollama. On Linux, <code>--add-host</code> creates the container-to-host name used above; Docker Desktop normally provides it too. <strong>Linux bind check:</strong> on native Linux, <code>host-gateway</code> resolves to the Docker bridge address (often <code>172.17.0.1</code>), and an Ollama service bound only to <code>127.0.0.1</code> is unreachable from there, so the local route fails with a connection error. Do not solve this with <code>OLLAMA_HOST=0.0.0.0</code>, which exposes Ollama on every network interface. Bind Ollama to the bridge address for this lab instead, point local clients at the same address, and confirm the listeners afterwards; that bind is narrower than <code>0.0.0.0</code> but is not private, because every container attached to Docker\'s default bridge network can reach <code>172.17.0.1</code>, so treat only containers you trust as being on that bridge (least privilege), not the bind itself as isolation from the network.</p>' +
      codeBlock('Linux only: make Ollama reachable from the container, not the public network', [
        "docker network inspect bridge --format '{{(index .IPAM.Config 0).Gateway}}'   # prints the bridge address, for example 172.17.0.1",
        'OLLAMA_HOST=172.17.0.1:11434 ollama serve   # use the address printed above; stop any loopback-only instance first',
        'ss -ltnp | grep 11434',
        '# Expected: one listener on 172.17.0.1:11434 and none on 0.0.0.0 or a public interface.',
        '# Local clients now need the same address, for example: OLLAMA_HOST=172.17.0.1:11434 ollama list',
        '# Failure mode: "connection refused" from the gateway means Ollama is still bound to 127.0.0.1 only.'
      ].join('\n')) +
      '<p>The short curl examples expand an authorization header for the process they start. On a shared host, use a reviewed secret-aware client or protected curl configuration and restrict process inspection; never paste a key into a command, screenshot, ticket, or chat.</p>' +
      codeBlock('Send synthetic arithmetic to the local alias', [
        'curl --fail-with-body --silent --show-error \\',
        '  http://127.0.0.1:4000/v1/chat/completions \\',
        '  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \\',
        '  -H "Content-Type: application/json" \\',
        '  -d \'{',
        '    "model": "local-general",',
        '    "messages": [{"role":"user","content":"Add 19.50 and 4.25. Reply with only the total."}],',
        '    "temperature": 0,',
        '    "max_tokens": 16',
        '  }\''
      ].join('\n')) +
      '<p><strong>Input → action → output → meaning:</strong> the input is synthetic arithmetic and the local alias. LiteLLM authenticates the request and resolves the alias; Ollama performs inference. A representative response contains <code>choices[0].message.content="23.75"</code> plus token usage. The visible alias proves which policy route the client requested, while gateway/backend logs and response metadata are needed to prove which deployment actually served it.</p>' +
      codeBlock('Optional: send only approved synthetic data to the hosted alias', [
        'curl --fail-with-body --silent --show-error \\',
        '  http://127.0.0.1:4000/v1/chat/completions \\',
        '  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \\',
        '  -H "Content-Type: application/json" \\',
        '  -d \'{',
        '    "model": "hosted-approved",',
        '    "messages": [{"role":"user","content":"Return JSON with sum=23.75 and currency=GBP."}],',
        '    "temperature": 0,',
        '    "max_tokens": 48',
        '  }\''
      ].join('\n')) +
      '<p><strong>What changes:</strong> the gateway now sends the message and request metadata to OpenRouter, which selects or forwards to the configured hosted provider. The data is no longer local. Validate the returned JSON in trusted code; a request for JSON is not a schema guarantee. Keep local-to-hosted fallback disabled for sensitive aliases unless policy explicitly authorizes that boundary change. Review the current ' + officialLink('https://docs.litellm.ai/docs/proxy/docker_quick_start', 'LiteLLM proxy quickstart') + ', ' + officialLink('https://docs.litellm.ai/docs/providers/openrouter', 'LiteLLM OpenRouter provider guide') + ', and ' + officialLink('https://openrouter.ai/docs/guides/routing/provider-selection', 'OpenRouter provider-routing controls') + ' before reusing the example.</p>',
    callout: {
      type: 'warning',
      title: 'Hosted routing is an explicit data-boundary change',
      body: 'Never hide a hosted fallback behind an alias classified as local-only. Check both OpenRouter and the selected provider endpoint policies, disable unapproved data collection or fallbacks, set provider spend limits, and use synthetic data until retention and logging behavior has been reviewed.'
    }
  }, {
    id: 'gateway-cache-lab', reviewedAt: '2026-08-31',
    title: 'Lab B: observe a cache miss, a hit, and a required bypass',
    body: '<p>The gateway configuration enables an <strong>exact response cache</strong> but leaves it off by default. A <strong>cache key</strong> identifies reusable work; this lab’s gateway hashes request data, while <code>namespace</code> adds an operator-chosen separation label. A <strong>time to live (TTL)</strong> is the maximum time an entry should remain reusable. Do not place a secret or raw personal identifier in a namespace. For a multi-tenant service, the trusted gateway—not an untrusted client—must derive tenant and policy scope so one caller cannot choose another tenant’s namespace.</p>' +
      codeBlock('Run this same synthetic request twice and retain response headers', [
        'for RUN in 1 2; do',
        '  curl --include --silent --show-error \\',
        '    http://127.0.0.1:4000/v1/chat/completions \\',
        '    -H "Authorization: Bearer $LITELLM_MASTER_KEY" \\',
        '    -H "Content-Type: application/json" \\',
        '    -d \'{',
        '      "model": "local-general",',
        '      "messages": [{"role":"user","content":"Return exactly: cache-demo-17"}],',
        '      "temperature": 0,',
        '      "max_tokens": 16,',
        '      "cache": {"use-cache": true, "ttl": 60, "namespace": "synthetic-demo-v1"}',
        '    }\'',
        'done'
      ].join('\n')) +
      '<p><strong>Representative result:</strong> run 1 is a miss and takes about <code>780 ms</code> on an illustrative machine. Run 2 returns the same response in about <code>4 ms</code> and includes an <code>x-litellm-cache-key</code> response header on the cache hit. Your timings will differ. The decisive evidence is that the second response is served from the configured cache; do not infer a hit from speed alone. Changing the prompt, alias, messages, tools, temperature, reasoning setting, namespace, or other key material should miss. Test each field your policy depends on.</p>' +
      codeBlock('Require fresh handling and forbid storage for sensitive or changing data', [
        'curl --fail-with-body --silent --show-error \\',
        '  http://127.0.0.1:4000/v1/chat/completions \\',
        '  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \\',
        '  -H "Content-Type: application/json" \\',
        '  -d \'{',
        '    "model": "local-general",',
        '    "messages": [{"role":"user","content":"Synthetic account balance changed to 42.00. State the current value."}],',
        '    "max_tokens": 24,',
        '    "cache": {"no-cache": true, "no-store": true}',
        '  }\''
      ].join('\n')) +
      '<p><code>no-cache</code> asks the gateway not to reuse an existing response; <code>no-store</code> asks it not to save this response. Use both when a request must be fresh and must not create a cache entry. Treat them as one layer, not a legal or technical proof that every downstream provider retains nothing. Provider prompt caches and OpenRouter response caching are separate systems with their own settings and retention. OpenRouter’s response cache, for example, requires temporary response storage and is unavailable with account-level zero-data-retention enforcement. Review the current ' + officialLink('https://docs.litellm.ai/docs/proxy/caching', 'LiteLLM caching guide') + ', ' + officialLink('https://openrouter.ai/docs/guides/features/response-caching', 'OpenRouter response-cache guide') + ', and ' + officialLink('https://openrouter.ai/docs/guides/best-practices/prompt-caching', 'OpenRouter prompt-cache guide') + '.</p>',
    callout: {
      type: 'security',
      title: 'Do not use semantic caching for this agent/session lab',
      body: 'Meaning-similar is not permission-equivalent or state-equivalent. Multi-turn and tool-using requests differ by small but important deltas; a semantic cache can replay a stale tool call or answer. Start with exact matching, opt in only for synthetic stable data, and include tenant, policy version, model, parameters, tools, and relevant state in the trusted cache boundary.'
    }
  }, {
    id: 'reasoning-levels-lab', reviewedAt: '2026-08-31',
    title: 'Lab C: choose a reasoning level with evidence',
    body: '<p>Reasoning controls are model-specific. OpenRouter’s current model catalogue can report <code>supported_efforts</code>, a default, whether reasoning is mandatory, and whether a direct token budget is supported. OpenRouter’s native request shape places the level at <code>reasoning.effort</code>; the normalized Chat Completions request below uses <code>reasoning_effort</code> at the LiteLLM boundary. OpenAI’s Responses API also uses <code>reasoning.effort</code>, but accepted values vary by model family and release. LiteLLM can normalize common parameters, yet provider adapters and versions can differ. Therefore the safe sequence is capability discovery → validated request → translation verification → response/usage inspection → task evaluation. If the chosen model or pinned gateway cannot prove the setting was applied, mark the run unsupported rather than comparing imaginary levels.</p>' +
      codeBlock('Discover the hosted model capabilities before showing a selector', [
        'curl --fail --silent --show-error https://openrouter.ai/api/v1/models \\',
        '  -H "Authorization: Bearer $OPENROUTER_API_KEY"',
        '',
        '# Find the reviewed model id, then inspect its reasoning object:',
        '# supported_efforts, default_effort, mandatory, supports_max_tokens'
      ].join('\n')) +
      '<p>Do not build a universal dropdown containing every level you have ever seen. If the reviewed model reports only <code>low</code> and <code>high</code>, those are the only selectable values. If it exposes no reasoning information, omit the control or use a separately tested model-specific configuration.</p>' +
      codeBlock('Compare two supported levels through the gateway', [
        '# Request 1: replace low if the reviewed model does not support it',
        'curl --fail-with-body --silent --show-error \\',
        '  http://127.0.0.1:4000/v1/chat/completions \\',
        '  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \\',
        '  -H "Content-Type: application/json" \\',
        '  -d \'{',
        '    "model": "hosted-approved",',
        '    "messages": [{"role":"user","content":"Choose the safer of two deployment plans. A sends customer invoices to a hosted fallback. B fails closed and keeps invoices local. Return the letter and one reason."}],',
        '    "reasoning_effort": "low",',
        '    "max_tokens": 120,',
        '    "cache": {"no-cache": true, "no-store": true}',
        '  }\'',
        '',
        '# Request 2: repeat with high only if high is supported.'
      ].join('\n')) +
      '<p><strong>Record actual data:</strong> for each level capture accepted/rejected status, selected model and provider, task pass/fail, time to first token, total latency, input tokens, visible output tokens, reported reasoning tokens when available, and cost. A representative table might be <code>low: pass, 1.4 s, 120 reasoning tokens, £0.002</code> and <code>high: pass, 3.8 s, 610 reasoning tokens, £0.006</code>. These numbers are illustrative, not promises. If both pass the test, the lower level is the better default for this task. Increase effort only when a repeatable evaluation shows a worthwhile quality gain.</p><p><strong>Important distinction:</strong> reasoning effort controls requested internal work; output length or <strong>verbosity</strong> controls how much visible explanation is returned. A model can reason more and still provide a short answer. Do not log or require hidden chain-of-thought. Store the final answer, approved reasoning summary if provided, usage, and evaluation result needed for the product—not private internal traces. Compare the current ' + officialLink('https://openrouter.ai/docs/guides/best-practices/reasoning-tokens', 'OpenRouter reasoning controls') + ' with the selected model’s catalogue entry. For OpenAI models, re-check the current ' + officialLink('https://developers.openai.com/api/docs/guides/latest-model', 'official model guidance') + ' because supported effort values vary by model.</p>',
    callout: {
      type: 'decision',
      title: 'Higher effort is a measured trade-off, not a quality guarantee',
      body: 'A difficult architecture review may benefit from more reasoning; “2 + 2” usually does not. More effort can increase latency and token cost, and it does not repair missing facts, ambiguous requirements, unsafe tools, or a bad evaluation.'
    }
  }, {
    id: 'session-management-lab', reviewedAt: '2026-08-31',
    title: 'Lab D: prove where conversation state actually lives',
    body: '<p>A chat-completions request is normally self-contained: the model sees the <code>messages</code> sent in that request. The application’s session store decides which earlier turns, summaries, tool results, and user-approved facts to include next time. A good session record contains an opaque random ID, tenant/user scope, creation and update times, expiry, a monotonic version for concurrent updates, selected model alias, approved reasoning setting, references to retained messages or summaries, cache policy, and deletion state. It must not contain provider API keys or unrestricted tool credentials.</p>' +
      codeBlock('Turn 1: establish a synthetic fact', [
        'curl --fail-with-body --silent --show-error \\',
        '  http://127.0.0.1:4000/v1/chat/completions \\',
        '  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \\',
        '  -H "Content-Type: application/json" \\',
        '  -d \'{',
        '    "model": "local-general",',
        '    "messages": [{"role":"user","content":"For this demo, the project code is ORCHID-7. Reply acknowledged."}],',
        '    "cache": {"no-cache": true, "no-store": true}',
        '  }\''
      ].join('\n')) +
      codeBlock('Turn 2a: omit history and observe that an identifier cannot supply it', [
        'curl --fail-with-body --silent --show-error \\',
        '  http://127.0.0.1:4000/v1/chat/completions \\',
        '  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \\',
        '  -H "Content-Type: application/json" \\',
        '  -H "X-Session-ID: sess_demo_7f2a" \\',
        '  -d \'{',
        '    "model": "local-general",',
        '    "messages": [{"role":"user","content":"What is the project code?"}],',
        '    "cache": {"no-cache": true, "no-store": true}',
        '  }\''
      ].join('\n')) +
      '<p>The correct behavior is that the model cannot reliably know <code>ORCHID-7</code>. The header can be useful to your gateway, tracing system, or a provider with documented sticky-session behavior, but it does not add the omitted turn to <code>messages</code>. If the model guesses correctly, change the random code and repeat; a lucky guess is not state.</p>' +
      codeBlock('Turn 2b: the application sends the relevant state', [
        'curl --fail-with-body --silent --show-error \\',
        '  http://127.0.0.1:4000/v1/chat/completions \\',
        '  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \\',
        '  -H "Content-Type: application/json" \\',
        '  -H "X-Session-ID: sess_demo_7f2a" \\',
        '  -d \'{',
        '    "model": "local-general",',
        '    "messages": [',
        '      {"role":"user","content":"For this demo, the project code is ORCHID-7. Reply acknowledged."},',
        '      {"role":"assistant","content":"Acknowledged."},',
        '      {"role":"user","content":"What is the project code?"}',
        '    ],',
        '    "cache": {"no-cache": true, "no-store": true}',
        '  }\''
      ].join('\n')) +
      '<p><strong>Input → action → output → meaning:</strong> Turn 2b contains the earlier fact in the actual request, so a representative answer is <code>ORCHID-7</code>. That demonstrates context supplied by the application, not memory recovered from a session label. As a real conversation grows, keep the system policy and relevant recent turns, summarize older content with provenance, retrieve durable user-approved facts separately, and enforce the context-window budget taught in Module 16.</p><p>OpenRouter documents <code>session_id</code> or <code>x-session-id</code> for provider/model stickiness and log grouping. That can improve prompt-cache affinity, but it remains separate from your application’s conversation store. Use a random, privacy-preserving value rather than an email address. Define idle and absolute expiry, rotate the ID after authentication, reject cross-tenant reuse, apply optimistic version checks to concurrent turns, and provide reset/export/delete behavior. Deletion must cover application records, cache entries, logs, and backups according to policy; it cannot retroactively promise deletion at a provider unless that provider contract or API confirms it.</p>',
    table: {
      headers: ['Session field', 'Example', 'Why it exists', 'Security rule'],
      rows: [
        ['Opaque ID', 'sess_demo_7f2a', 'Join turns without exposing identity', 'Random, scoped, rotated; never an email or API key'],
        ['Owner scope', 'tenant_demo / user_42', 'Enforce authorization before loading history', 'Derive from authenticated identity, not request text'],
        ['Version', '7', 'Detect two writes based on the same old state', 'Reject or merge conflicts explicitly'],
        ['State references', 'message ids 31–36 + summary 4', 'Select what enters the next context window', 'Encrypt, minimize, authorize, and retain with consent'],
        ['Expiry', 'idle 30 min; absolute 24 h', 'Bound exposure and stale state', 'Enforce server-side and test expiration'],
        ['Cache policy', 'no-store for invoices', 'Keep response reuse consistent with data class', 'Trusted policy overrides client attempts'],
        ['Delete state', 'requested → purged → backup-expiry pending', 'Make lifecycle and residual retention visible', 'Audit completion without logging deleted content']
      ]
    }
  }, {
    id: 'gateway-security-cleanup', reviewedAt: '2026-08-31',
    title: 'Close the gateway lab and write the production gap list',
    body: '<p>The lab proves one loopback gateway process, one local route, and an optional hosted route. It does not provide production identity, virtual keys, reliable budgets, a shared cache, high availability, transport-layer security, backups, or multi-tenant isolation. LiteLLM’s database-free path uses the master key and does not enforce database-backed per-key budgets; do not mistake a configured number for a tested spending stop. A production gateway needs reviewed virtual-key or identity integration, model-level authorization, provider spending limits, request and token limits, timeouts, audit policy, secret rotation, patched pinned images, protected Redis/database services where required, and fail-closed tests.</p><p>OpenRouter and its downstream provider are separate data-handling touchpoints. Check current account logging, training/data-collection settings, endpoint retention, zero-data-retention eligibility, regional requirements, and fallback provider policies. A local alias must never silently cross that boundary. Cache policy must cover poisoning, stale data, semantic collisions, exact-key fields, tenant separation, encryption, deletion, and the fact that caches intentionally retain data for a period. Session policy must cover fixation, theft, cross-tenant access, concurrent writes, retention, user reset, deletion, and backup expiry. Reasoning policy must cap cost and time and must never treat hidden reasoning as an authorization decision.</p>' +
      codeBlock('Collect minimal evidence, stop, and clear shell secrets', [
        'docker logs --tail 50 litellm-gateway-lab',
        "docker inspect --format '{{json .NetworkSettings.Ports}} {{json .Mounts}}' litellm-gateway-lab",
        'docker port litellm-gateway-lab',
        'docker stop litellm-gateway-lab',
        'unset LITELLM_MASTER_KEY OPENROUTER_API_KEY'
      ].join('\n')) +
      '<p>A bare <code>docker inspect</code> would print the container’s environment block, including both secret keys, into the evidence you are about to share; the <code>--format</code> filter limits the record to published ports and mounts. <code>--rm</code> removes the stopped lab container. It does not remove Ollama models, the configuration file, shell history, provider-side metadata, or any separate cache/database. The shown config should contain placeholders and environment references rather than secrets; inspect it before retaining it. Revoke a lab provider key if it was exposed, and verify deletion or expiry at every layer that stored data. Production deployments should follow the current ' + officialLink('https://docs.litellm.ai/docs/proxy/prod', 'LiteLLM production checklist') + ', ' + officialLink('https://openrouter.ai/docs/guides/privacy/data-collection', 'OpenRouter data-collection documentation') + ', and ' + officialLink('https://openrouter.ai/docs/guides/features/zdr', 'OpenRouter zero-data-retention controls') + ' rather than copying this single-container topology.</p>',
    callout: {
      type: 'warning',
      title: 'Lab success is not production readiness',
      body: 'A 200 response proves one request worked. Production readiness requires evidence for identity, authorization, budgets, data handling, cache and session isolation, failure behavior, overload, monitoring, recovery, updates, and deletion.'
    }
  });

  serving.sectionGroups = [
    {
      id: 'contracts-and-policy',
      title: 'Part 1 — Contracts, routes, and protective limits',
      summary: 'Define the request contract, decide which backend may receive each data class, and reject work the service cannot handle safely.',
      sections: ['api', 'routing', 'gateway-controls', 'limits']
    },
    {
      id: 'gateway-practical',
      title: 'Part 2 — Run and measure one gateway',
      summary: 'Start LiteLLM on loopback, call local and approved hosted aliases, then measure exact caching and supported reasoning controls.',
      sections: ['litellm-openrouter-lab', 'gateway-cache-lab', 'reasoning-levels-lab']
    },
    {
      id: 'state-and-security',
      title: 'Part 3 — Own session state and close safely',
      summary: 'Prove that applications own conversation history, then document retention, deletion, secrets, provider boundaries, and production gaps.',
      sections: ['session-management-lab', 'gateway-security-cleanup']
    }
  ];

  serving.takeaways.push('Exact responses, prompt computation, semantic matches, active KV state, and conversation sessions are different forms of reuse with different risks.');
  serving.takeaways.push('Reasoning effort is a model-specific, measurable quality-latency-cost control—not a universal intelligence setting.');
  serving.takeaways.push('Applications own conversation state; provider stickiness and session labels do not recreate omitted history.');
  serving.takeaways.push('A hosted fallback changes the data boundary and must be authorized, observable, bounded, and fail closed for local-only data.');

  var firstRun = moduleById('first-local-model');
  firstRun.duration = '150 min';
  firstRun.objectives.push('Start and inspect Ollama, llama.cpp, Open WebUI, and vLLM examples');
  firstRun.objectives.push('Apply safe local defaults before considering shared or remote access');

  var prerequisitesIndex = firstRun.sections.findIndex(function (section) { return section.id === 'prerequisites'; });
  firstRun.sections.splice(prerequisitesIndex + 1, 0, {
    id: 'hosting-safety-contract',
    title: 'Read this safety and version contract before copying commands',
    body: '<p>These are <strong>learning deployments</strong>, not a claim of production readiness. The command shapes were checked against the official project documentation on <strong>30 August 2026</strong>, but images, flags, hardware support, model tags, and licensing can change. First inspect the installed version and its <code>--help</code> output. Replace every value inside angle brackets, such as <code>&lt;model-tag&gt;</code>, before running a command. Pin an exact version or image digest once you want a repeatable system.</p><p><strong>Local</strong> describes where a process runs; it does not automatically mean private, offline, trusted, or safe. A local application can still call cloud models, download code, use plugins, log prompts, expose a port, or store chats in an unencrypted volume. Treat model files, container images, extensions, tools, and “trust remote code” options as software supply-chain inputs. Review their source, license, revision, digest or signature, permissions, and outbound connections.</p><p><strong>Practical example:</strong> Docker’s short form <code>-p 3000:8080</code> normally publishes the host port on every host address. The examples instead use <code>-p 127.0.0.1:3000:8080</code>, which asks Docker to make the service reachable only through IPv4 loopback. The Ollama local API does not require authentication, so loopback is a safety requirement for this lab, not cosmetic formatting.</p><p>If one of these canonical ports is already taken on your machine, the next lesson shows how to find out who owns it and move the lab to a free one instead.</p>',
    callout: {
      type: 'danger',
      title: 'Do not expose these learning commands directly to a LAN or the internet',
      body: 'A shared deployment needs a maintained reverse proxy, encrypted transport, authentication, per-user authorization, firewall rules, request and rate limits, safe logs, patching, backups, monitoring, and tested recovery. Do not disable Open WebUI authentication. Never mount the Docker socket into an AI UI or model container.'
    },
    table: {
      headers: ['Risk', 'Safe learning default', 'Before a shared deployment'],
      rows: [
        ['Network exposure', 'Publish only to 127.0.0.1', 'TLS reverse proxy, firewall allowlist, authenticated access'],
        ['Secrets', 'Use no cloud key where a public model works', 'Secret manager or protected secret file; rotate and audit access'],
        ['Images and models', 'Trusted source plus recorded version and license', 'Immutable digest, scanning, provenance review, update policy'],
        ['Stored chats and models', 'Named volumes on a trusted single-user machine', 'Encryption, access controls, backups, retention and deletion policy'],
        ['Container authority', 'No privileged mode and no Docker socket', 'Rootless/non-root where supported; drop and test unneeded privileges'],
        ['Model output', 'Treat every answer as untrusted text', 'Schema validation, human review for high-impact use, tool allowlists']
      ]
    }
  });

  var requestLifecycleIndex = firstRun.sections.findIndex(function (section) { return section.id === 'conversation'; });
  firstRun.sections.splice(requestLifecycleIndex + 1, 0, {
    id: 'ollama-hosting-lab', reviewedAt: '2026-08-31',
    title: 'Lab A: run Ollama, then inspect real request and response data',
    body: '<p><strong>Ollama</strong> combines a model manager, a runtime, a command-line interface, and a local HTTP API. A <strong>model tag</strong> names a model build in Ollama’s library. Pulling downloads bytes; running loads a supported model and starts an interactive conversation. The list and process commands let you distinguish “downloaded on disk” from “currently loaded in memory.” Use a small instruct model whose license and memory needs you have reviewed.</p><p>An official desktop installation normally starts the Ollama server for you. If your installation does not manage a background service, run <code>ollama serve</code> in a dedicated terminal and leave that process running, then enter the commands below in a second terminal. Do not start a second server if port 11434 is already owned by the expected Ollama process.</p><p>If 11434 is already busy, load <code>exercises/.env</code> from the port-check lesson and start with <code>OLLAMA_HOST=127.0.0.1:${OLLAMA_PORT:-11434} ollama serve</code> instead of the plain form below.</p>' +
      codeBlock('Native Ollama: replace <model-tag> before running', [
        'ollama --version',
        'ollama pull <model-tag>',
        'ollama ls',
        'ollama run <model-tag>',
        'ollama ps'
      ].join('\n')) +
      '<p>The next request uses <strong>curl</strong>, a command-line HTTP client. <code>POST /api/chat</code> selects the chat operation. The request body is JavaScript Object Notation (JSON): <code>model</code> selects the tag, <code>messages</code> carries an ordered role/content conversation, <code>stream:false</code> asks for one complete JSON document, and <code>keep_alive:0</code> asks Ollama to unload the model after this response. The model may still return a wrong total; the example teaches transport and fields, not answer correctness.</p>' +
      codeBlock('Send bounded example data to the loopback Ollama API', [
        'curl --fail-with-body --silent --show-error http://127.0.0.1:11434/api/chat \\',
        '  -H "Content-Type: application/json" \\',
        '  -d \'{',
        '    "model": "<model-tag>",',
        '    "messages": [',
        '      {"role": "user", "content": "Add 19.50 and 4.25. Reply with only the total."}',
        '    ],',
        '    "stream": false,',
        '    "keep_alive": 0',
        '  }\''
      ].join('\n')) +
      '<p><strong>What happens to the data:</strong> an input such as <code>messages[0].content="Add 19.50 and 4.25…"</code> becomes token IDs, model calculations, and a response object. Read the answer at <code>message.content</code>. Use <code>prompt_eval_count</code> for processed input-token count, <code>eval_count</code> for generated-token count, and the duration fields for timing. These fields make a concrete check possible: if <code>eval_count=5</code> and <code>eval_duration=250000000</code> nanoseconds, approximate generation speed is <code>5 ÷ 0.25 = 20 tokens/second</code>.</p>' +
      codeBlock('Inspect downloaded and loaded model state', [
        'curl --fail --silent --show-error http://127.0.0.1:11434/api/tags',
        'curl --fail --silent --show-error http://127.0.0.1:11434/api/ps',
        'ollama stop <model-tag>'
      ].join('\n')) +
      '<p>The official references are the ' + officialLink('https://docs.ollama.com/api/chat', 'Ollama chat API') + ', ' + officialLink('https://docs.ollama.com/api/tags', 'model-list API') + ', and ' + officialLink('https://docs.ollama.com/docker', 'Ollama Docker guide') + '. Use them to re-check fields and flags for the installed version.</p>',
    callout: {
      type: 'warning',
      title: 'Ollama local API authentication boundary',
      body: 'Ollama documents that its localhost API requires no authentication. Keep port 11434 on loopback for this lab. If another user or machine needs access, place it behind a deliberately configured authenticated service rather than binding Ollama directly to every interface.'
    }
  });

  var ollamaIndex = firstRun.sections.findIndex(function (section) { return section.id === 'ollama-hosting-lab'; });
  firstRun.sections.splice(ollamaIndex + 1, 0, {
    id: 'llama-cpp-hosting-lab', reviewedAt: '2026-08-31',
    title: 'Lab B: serve one GGUF with llama.cpp natively or in Docker',
    body: '<p><strong>llama.cpp</strong> is a portable model runtime. <strong>GGUF</strong> is a model-file container commonly used in its ecosystem; the file still needs the correct architecture, tokenizer metadata, chat template, and a supported quantization. <code>llama-server</code> is the long-running HTTP server program. The <code>-m</code> flag selects a model path, <code>-c 4096</code> sets a 4,096-token context limit for this example, and binding to <code>127.0.0.1</code> keeps the native server local to the machine.</p>' +
      codeBlock('Native llama.cpp server: replace the model filename', [
        './llama-server \\',
        '  -m ./models/<model-file>.gguf \\',
        '  -c 4096 \\',
        '  --host 127.0.0.1 \\',
        '  --port 8080'
      ].join('\n')) +
      '<p>If 8080 is already busy on this machine, replace <code>--port 8080</code> with <code>--port "${LLAMA_PORT:-8080}"</code> after loading <code>exercises/.env</code> from the port-check lesson.</p>' +
      '<p>Open a second terminal after the server reports that it is ready. A <strong>health endpoint</strong> answers whether the service can accept work. An HTTP <strong>status code</strong> is a three-digit result category: <code>200</code> means the request succeeded, while <code>503</code> means the service is temporarily unavailable. A <code>503</code> response while the model loads is different from a dead process; a successful ready response contains <code>{"status":"ok"}</code>. The chat endpoint uses a widely supported OpenAI-compatible request shape. Compatibility means the field layout is similar—it does not promise that every optional feature behaves identically.</p>' +
      codeBlock('Health check, then one short OpenAI-compatible request', [
        'curl --fail-with-body --silent --show-error http://127.0.0.1:8080/health',
        '',
        'curl --fail-with-body --silent --show-error http://127.0.0.1:8080/v1/chat/completions \\',
        '  -H "Content-Type: application/json" \\',
        '  -d \'{',
        '    "messages": [',
        '      {"role": "user", "content": "Name two colours. Use a JSON array."}',
        '    ],',
        '    "max_tokens": 32,',
        '    "temperature": 0',
        '  }\''
      ].join('\n')) +
      '<p><strong>What happens to the data:</strong> the server applies the artifact’s chat template to the message, limits generation to at most 32 tokens, and returns candidates under <code>choices</code>. Inspect <code>choices[0].message.content</code> and <code>usage</code>. “Use a JSON array” is only an instruction unless a supported <strong>schema</strong> or grammar is configured; a schema is a machine-readable description of allowed fields and value types. Always parse and validate output before software trusts it.</p>' +
      '<p>Docker needs the server inside the container to listen on <code>0.0.0.0</code> so Docker’s port-forwarding path can reach it. That internal bind is paired with <code>127.0.0.1:8080:8080</code> on the host, so the published host port remains loopback-only. A <strong>bind mount</strong> makes the host’s model directory visible as <code>/models</code> inside the container. It is mounted <strong>read-only</strong> with <code>:ro</code>. <code>--rm</code> removes the stopped container, not the host model file.</p>' +
      codeBlock('llama.cpp server container: replace both placeholders', [
        'docker run --rm --name llama-server \\',
        '  -p 127.0.0.1:8080:8080 \\',
        '  -v "$PWD/models:/models:ro" \\',
        '  ghcr.io/ggml-org/llama.cpp:<pinned-server-tag-or-digest> \\',
        '  -m /models/<model-file>.gguf \\',
        '  -c 4096 \\',
        '  --host 0.0.0.0 \\',
        '  --port 8080'
      ].join('\n')) +
      '<p>If 8080 is already busy, replace <code>-p 127.0.0.1:8080:8080</code> with <code>-p 127.0.0.1:${LLAMA_PORT:-8080}:8080</code> after loading <code>exercises/.env</code>; the container still listens on 8080 internally, only the published host port changes.</p>' +
      '<p>For an NVIDIA build, select the project’s matching CUDA server image and add GPU access only after the NVIDIA container runtime is installed and verified. Grant only the devices required; do not add <code>--privileged</code> as a troubleshooting shortcut. Re-check the ' + officialLink('https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md', 'official llama.cpp server guide') + ' and ' + officialLink('https://github.com/ggml-org/llama.cpp/blob/master/docs/docker.md', 'Docker image guide') + ' because image tags and binary names evolve.</p>',
    callout: {
      type: 'warning',
      title: 'Model files and generated JSON remain untrusted',
      body: 'Verify model provenance and license before loading it. Keep the model mount read-only. A prompt requesting JSON does not enforce JSON; validate type, allowed fields, size, and values in trusted client code.'
    }
  });

  var llamaIndex = firstRun.sections.findIndex(function (section) { return section.id === 'llama-cpp-hosting-lab'; });
  firstRun.sections.splice(llamaIndex + 1, 0, {
    id: 'open-webui-compose-lab', reviewedAt: '2026-08-31',
    title: 'Lab C: connect Open WebUI to Ollama with Docker Compose',
    body: '<p><strong>Open WebUI</strong> is the browser-facing chat and account application; it is not the model runtime. A <strong>Docker image</strong> is a versioned package. A running instance is a <strong>container</strong>. A <strong>named volume</strong> keeps data after a container is replaced. A <strong>Compose file</strong> describes related services. Compose creates a private network where the service name <code>ollama</code> acts like a hostname, so Open WebUI can use <code>http://ollama:11434</code> without exposing Ollama to the internet.</p><p>This file deliberately contains two placeholders. Replace each image placeholder with a release tag or immutable digest from the official registry. The <code>WEBUI_SECRET_KEY</code> expression makes Compose stop with an error unless the environment variable exists. Authentication remains enabled. The UI and Ollama API are both published only on IPv4 loopback for local inspection.</p>' +
      codeBlock('compose.yaml: two services, two persistent volumes, loopback-only ports', [
        'services:',
        '  ollama:',
        '    image: ollama/ollama:<pinned-version-or-digest>',
        '    restart: unless-stopped',
        '    ports:',
        '      - "127.0.0.1:11434:11434"',
        '    volumes:',
        '      - ollama-models:/root/.ollama',
        '    # Delete this deploy block on a machine without an NVIDIA GPU and the NVIDIA Container Toolkit.',
        '    deploy:',
        '      resources:',
        '        reservations:',
        '          devices:',
        '            - driver: nvidia',
        '              count: all',
        '              capabilities: [gpu]',
        '',
        '  open-webui:',
        '    image: ghcr.io/open-webui/open-webui:<pinned-version-or-digest>',
        '    restart: unless-stopped',
        '    depends_on:',
        '      - ollama',
        '    ports:',
        '      - "127.0.0.1:3000:8080"',
        '    environment:',
        '      OLLAMA_BASE_URL: http://ollama:11434',
        '      WEBUI_AUTH: "True"',
        '      WEBUI_SECRET_KEY: ${WEBUI_SECRET_KEY:?set WEBUI_SECRET_KEY}',
        '    volumes:',
        '      - open-webui-data:/app/backend/data',
        '',
        'volumes:',
        '  ollama-models:',
        '  open-webui-data:'
      ].join('\n')) +
      '<p><strong>GPU access is opt-in.</strong> Without the <code>deploy.resources.reservations.devices</code> block, the containerized Ollama runs on the CPU only and the tokens-per-second figures from your hardware lane collapse; the block needs the NVIDIA Container Toolkit described in Lab D. On Apple silicon, Docker cannot pass the GPU into a Linux container at all: keep the native Ollama from the Mac mini lane running on the host and connect Open WebUI to it instead of the containerized service. <strong>Port check:</strong> if a native Ollama from an earlier lab still listens on <code>127.0.0.1:11434</code>, <code>docker compose up</code> fails with <code>bind: address already in use</code>. Stop it first (<code>sudo systemctl stop ollama</code> where the Linux service is installed, or quit the desktop app), or delete the <code>ollama</code> service from this file and point <code>OLLAMA_BASE_URL</code> at the host as Lab A explains. A simpler alternative to stopping anything: run <code>node exercises/ports.mjs --write-env</code> as the port-check lesson showed, then start this lab with <code>docker compose --env-file exercises/.env -f exercises/compose.yaml up -d</code> so Compose fills in a free host port for you.</p>' +
      '<p><strong>Environment variable</strong> means a named value supplied to a process. Generate the secret into the current shell, not into the Compose file or Git. A shell environment is adequate for this single-user lab, but it is not a production secret manager. First render the resolved configuration to catch missing values and accidental public port bindings; do not paste the rendered output into a ticket because it may contain the secret.</p>' +
      codeBlock('Validate, start, inspect, and stop without deleting volumes', [
        'export WEBUI_SECRET_KEY="$(openssl rand -hex 32)"',
        'docker compose config --quiet',
        'docker compose up -d',
        'docker compose ps',
        'docker compose logs --tail 100 ollama open-webui',
        '',
        '# Open http://127.0.0.1:3000 and create the first local account.',
        '# When finished, stop containers but preserve named-volume data:',
        'docker compose down'
      ].join('\n')) +
      '<p><strong>What happens to the data:</strong> a message entered at <code>http://127.0.0.1:3000</code> is stored and processed by Open WebUI, forwarded across the Compose network to <code>ollama:11434</code>, and returned to the browser. The <code>open-webui-data</code> volume can contain accounts, settings, chat history, and connection data. The <code>ollama-models</code> volume holds downloaded model data. Back up, restrict, encrypt, retain, and delete those stores according to the sensitivity of real prompts.</p><p>If Ollama already runs natively on the host, run only Open WebUI and configure its Ollama URL as <code>http://host.docker.internal:11434</code>. On Linux, Docker may also need <code>--add-host=host.docker.internal:host-gateway</code>. Do not replace this with a public host address just to make a connection error disappear. See the ' + officialLink('https://docs.openwebui.com/getting-started/quick-start/', 'Open WebUI Docker quick start') + ' and ' + officialLink('https://docs.openwebui.com/getting-started/quick-start/connect-a-provider/starting-with-ollama/', 'official Ollama connection guide') + '.</p>',
    callout: {
      type: 'danger',
      title: 'Persistent-data deletion is intentionally absent',
      body: 'docker compose down preserves named volumes. Adding -v, running docker volume rm, or deleting the host data directory can permanently erase accounts, chat history, settings, and downloaded models. Back up and resolve exact volume names before any intentional deletion.'
    }
  });

  var webUiIndex = firstRun.sections.findIndex(function (section) { return section.id === 'open-webui-compose-lab'; });
  firstRun.sections.splice(webUiIndex + 1, 0, {
    id: 'vllm-other-hosting-paths', reviewedAt: '2026-08-31',
    title: 'Lab D: recognize when vLLM or another hosting path fits',
    body: '<p><strong>vLLM</strong> is aimed at throughput-oriented GPU serving. It exposes OpenAI-compatible HTTP endpoints. Its scheduler can use <strong>continuous batching</strong>: between generation steps, finished requests leave a batch and waiting requests can join, which helps keep a GPU busy when clients have different prompt and answer lengths. That makes it a different starting point from a CPU-first llama.cpp run or a convenience-first Ollama desktop workflow. The following Docker shape assumes a working NVIDIA driver and <strong>NVIDIA Container Toolkit</strong>, the helper software that lets Docker grant a container controlled access to an NVIDIA GPU. It uses a public model so no download token needs to be placed in the example. Replace both placeholders after checking the model license, required memory, supported architecture, and a current vLLM release.</p>' +
      codeBlock('vLLM GPU server: local port and deliberately pinned placeholders', [
        'docker run --rm --name vllm-server \\',
        '  --gpus all \\',
        '  --ipc=host \\',
        '  -p 127.0.0.1:8000:8000 \\',
        '  -v ~/.cache/huggingface:/root/.cache/huggingface \\',
        '  vllm/vllm-openai:<pinned-version-or-digest> \\',
        '  --model <public-model-id>'
      ].join('\n')) +
      '<p>The cache mount keeps downloaded weights on the host, so <code>--rm</code> does not discard several gigabytes on every restart; without it each run downloads the model again. <code>--gpus all</code> grants access to all detected GPUs; narrow device access when the deployment does not need them all. <strong>Inter-process communication (IPC)</strong> is operating-system support for processes that exchange shared data. <code>--ipc=host</code> shares the host’s IPC namespace and weakens isolation, so understand why the current vLLM deployment guide uses it before copying this pattern into a multi-tenant host. Current vLLM images run as root by default for compatibility but document a built-in user with numeric user ID 2000. Move to that non-root path only after making cache mounts writable to the documented user; never solve permission errors with world-writable directories.</p>' +
      codeBlock('Call the compatible chat endpoint with visible test data', [
        'curl --fail-with-body --silent --show-error http://127.0.0.1:8000/v1/chat/completions \\',
        '  -H "Content-Type: application/json" \\',
        '  -d \'{',
        '    "model": "<public-model-id>",',
        '    "messages": [',
        '      {"role": "user", "content": "Return the square of 12 as one integer."}',
        '    ],',
        '    "max_tokens": 8,',
        '    "temperature": 0',
        '  }\''
      ].join('\n')) +
      '<p><strong>Practical decision example:</strong> one developer testing a 4-bit GGUF on a CPU laptop should start with llama.cpp or an Ollama-supported model, not vLLM. A team serving a supported full-precision or quantized model from a suitably sized GPU to many internal clients should benchmark vLLM. An Apple-silicon experiment may fit MLX or an MLX-backed application. A desktop user wanting a graphical model catalogue and local server may evaluate LM Studio. A team requiring one policy endpoint across several servers may add LiteLLM. A multi-backend OpenAI-compatible local service may evaluate LocalAI. In every case, verify exact format, architecture, backend, API, license, privacy, and security behavior; these names are not drop-in synonyms.</p><p>Re-check the current ' + officialLink('https://docs.vllm.ai/en/latest/deployment/docker/', 'vLLM Docker deployment guide') + ' and ' + officialLink('https://docs.vllm.ai/en/latest/serving/openai_compatible_server.html', 'supported OpenAI-compatible endpoints') + ' before deployment.</p>',
    table: {
      headers: ['Need', 'Reasonable first candidate', 'Test before committing'],
      rows: [
        ['Portable CPU or mixed CPU/GPU GGUF', 'llama.cpp', 'Architecture, quantization, template, backend speed'],
        ['Simple local model management and API', 'Ollama', 'Supported tag, memory, local/cloud behavior, API exposure'],
        ['High-throughput supported GPU serving', 'vLLM', 'GPU memory, driver, batching, queueing, API semantics'],
        ['Browser chat over an existing server', 'Open WebUI', 'Authentication, stored data, provider URL, plugins/tools'],
        ['Apple-silicon development', 'MLX ecosystem', 'Model conversion, unified memory, operator support'],
        ['Desktop catalogue plus local server', 'LM Studio', 'License, server bind/auth, format and telemetry settings'],
        ['Multi-backend local compatible server', 'LocalAI', 'Backend image, model config, endpoint parity, isolation'],
        ['Routing and policy across endpoints', 'LiteLLM gateway', 'Credentials, route policy, retries, budgets, logs']
      ]
    },
    callout: {
      type: 'warning',
      title: 'OpenAI-compatible does not mean identical or secure',
      body: 'Check chat templates, model identifiers, streaming events, tool calls, structured output, usage counts, errors, cancellation, and authentication for the exact server version. Run contract tests before changing clients or backends.'
    }
  });

  var operationsAnchorIndex = firstRun.sections.findIndex(function (section) { return section.id === 'vllm-other-hosting-paths'; });
  firstRun.sections.splice(operationsAnchorIndex + 1, 0, {
    id: 'hosting-operations-checklist', reviewedAt: '2026-08-31',
    title: 'Operate the lab: prove what is listening, limit it, and recover cleanly',
    body: '<p>A successful browser page proves only that one process answered. Operate each layer separately. Record the exact image or binary version, model revision and digest, command or Compose file, host hardware, port binding, and test request. Check health before generation, bound request bytes and output tokens, set timeouts, propagate cancellation, limit concurrency, and inspect memory. Logs should contain request IDs, timing, status, and model identity—not full sensitive prompts, authorization headers, secret environment values, or private reasoning traces.</p>' +
      codeBlock('Non-destructive inspection commands', [
        'docker compose ps',
        'docker compose logs --tail 100 ollama open-webui',
        'docker ps --format "table {{.Names}}\\t{{.Status}}\\t{{.Ports}}"',
        'curl --fail --silent --show-error http://127.0.0.1:11434/api/tags',
        'curl --fail --silent --show-error http://127.0.0.1:8080/health',
        '',
        '# Stop the Compose lab while preserving named volumes:',
        'docker compose down'
      ].join('\n')) +
      '<p><strong>Practical failure example:</strong> the browser shows “model unavailable.” First, <code>docker compose ps</code> shows whether both containers run. Next, logs show whether Open WebUI tried <code>http://ollama:11434</code>. Then <code>/api/tags</code> shows whether Ollama responds and which tags exist. This checks process → network name → API → model inventory in order. Randomly reinstalling the UI would skip the measured boundary that failed.</p><p>Before serving other people, create a threat model. Include malicious prompts, prompt injection in retrieved documents, oversized inputs, denial of service, unauthorized model or tool access, extension compromise, model and image substitution, secret leakage, chat-history disclosure, unsafe generated commands, outbound data transfer, and backup theft. Containers reduce some accidental conflicts, but they share the host <strong>kernel</strong>, the core operating-system code that controls processes, memory, devices, and access. Rootless Docker or a non-root container can reduce impact; neither makes untrusted code harmless.</p>',
    callout: {
      type: 'danger',
      title: 'High-impact use needs independent controls',
      body: 'Do not rely on model output alone for medical, legal, financial, safety, access-control, or destructive operational decisions. Use authoritative data, deterministic validation, least-privilege tools, human review where impact warrants it, audit records, and a tested rollback path.'
    },
    table: {
      headers: ['Question', 'Evidence to collect', 'Fail-closed response'],
      rows: [
        ['Which address is listening?', 'Port listing plus a test from allowed and denied hosts', 'Return to 127.0.0.1 and review firewall/proxy'],
        ['Which bytes are running?', 'Image digest, binary version, model revision and SHA-256', 'Stop unknown or floating artifacts'],
        ['Who can send requests?', 'Authentication and authorization tests for each route/model/tool', 'Reject anonymous or over-scoped access'],
        ['What data is retained?', 'Volume paths, log fields, backup and deletion test', 'Use synthetic data until policy is known'],
        ['Can overload exhaust the host?', 'Input/output limits, queue, concurrency, memory and timeout tests', 'Reject or queue before unsafe allocation'],
        ['Can we undo an update?', 'Pinned prior image/model plus restored-volume rehearsal', 'Do not update shared service without recovery evidence']
      ]
    }
  });

  firstRun.takeaways.push('Docker packages processes; Ollama, llama.cpp, or vLLM perform model serving; Open WebUI supplies the human-facing interface.');
  firstRun.takeaways.push('Loopback, authentication, least privilege, pinned artifacts, bounded requests, protected storage, and tested recovery are separate security controls.');
}());
