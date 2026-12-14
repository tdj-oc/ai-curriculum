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
    body: '<p>The previous section compared four engines; real setups combine an engine with several other products, and this section sorts out what each one is for. <strong>Hosting</strong> means keeping a model-running process available so another program or person can send it requests. Several products can appear in one setup because they solve different problems. A <strong>runtime</strong> performs the model calculations. A <strong>server</strong> keeps that runtime running and exposes an <strong>application programming interface (API)</strong>: a defined way for one program to request work from another. <strong>JavaScript Object Notation (JSON)</strong> is structured text made from objects, lists, names, strings, numbers, true/false values, and null; local AI APIs commonly carry messages as JSON. A <strong>web user interface (web UI)</strong> gives a person a browser-based chat screen. A <strong>gateway</strong> sits in front of servers to apply identity, limits, and routing. A <strong>container</strong> packages a program and its libraries so it runs the same way on any machine, and Docker is the common program that starts and manages containers (module 22 runs one); a container does not run model mathematics by itself.</p><p><strong>Practical example:</strong> Priya types “Add invoice lines 19.50 and 4.25.” in Open WebUI. The browser sends a JSON request to Open WebUI. Open WebUI forwards a second request to Ollama. Ollama loads the selected model, turns the prompt into tokens, generates an answer, and sends response data back through the same layers. Docker may package both services, but Docker never predicts the next token. Keeping these roles separate makes “the UI is up but the model is not” an understandable failure instead of one mysterious outage.</p>',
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
  runtimes.objectives.push('Read the launch command, first log lines, and context setting of llama.cpp, Ollama, and vLLM, and pick an engine for a given machine and number of users');
  runtimes.takeaways.push('A hosting stack can contain several products because each owns a different boundary.');

  var serving = moduleById('serving');
  // The gateway labs below are spliced into serving only so they can anchor to its lessons; the gateway-labs module
  // created near the end of this file takes them out again. Serving keeps the concepts (gateway-controls) and nothing runnable.
  serving.duration = '117 min';
  serving.objectives.push('Distinguish response caching, prompt caching, semantic caching, the model’s key/value cache, session state, and a reasoning-effort setting');
  serving.objectives.push('Authenticate callers of a local endpoint with a bearer key, and explain what a single shared key cannot tell you');

  var routingIndex = serving.sections.findIndex(function (section) { return section.id === 'routing'; });
  serving.sections.splice(routingIndex + 1, 0, {
    id: 'gateway-controls', reviewedAt: '2026-11-15',
    title: 'Define cache, reasoning, and session controls before configuring them',
    body: '<p>The routing lesson decided where a request goes. A gateway also meets several kinds of reuse and state that share similar names. This lesson separates them in words and one worked example, before you meet them in a running gateway (the gateway labs, much later in the course, do that). A <strong>cache</strong> stores data so later work can reuse it. The word is overloaded in AI systems. An <strong>exact response cache</strong> returns a previously completed answer when the relevant request fields match. <strong>Prompt caching</strong> lets a provider reuse computation for a repeated prompt prefix while still generating a new continuation. A <strong>semantic cache</strong> may reuse an answer for a different prompt judged similar by an embedding; that can be useful for stable frequently asked questions, but it risks returning a stale or wrongly matched answer. The <strong>key/value (KV) cache</strong> taught in Module 7 is different again: it is runtime attention state used while generating or continuing a sequence, not a shared database of completed answers.</p><p>A <strong>reasoning-effort level</strong> is a request hint for a model that supports controllable reasoning. It asks the model/provider to allocate less or more work before returning the visible answer. It is not an intelligence score, a correctness guarantee, or a standard list shared by every model. A gateway must discover or record supported values for the selected model, translate only mappings it has tested, and reject unsupported settings rather than silently pretending they worked.</p><p>A <strong>session</strong> is an application-owned record that groups related turns. <strong>Session management</strong> means creating a hard-to-guess identifier, deciding what conversation state to retain, loading the relevant state for the next request, handling concurrent updates, setting an expiry, and supporting reset or deletion. A gateway or provider may also accept a session identifier for log grouping, provider stickiness, or cache affinity. That identifier does not, by itself, send earlier messages to a stateless model or create human-like memory.</p><p><strong>Practical example:</strong> request A uses tenant <code>demo-team</code>, alias <code>local-general</code>, prompt “Return the three invoice labels”, <code>temperature=0</code>, and reasoning level <code>low</code>. The first exact-cache lookup is a miss, so the model runs. Repeating every cache-relevant field can be a hit. Changing the tenant, prompt, model alias, reasoning level, tool list, or policy version must produce a different key or bypass the cache. Session <code>sess_demo_7f2a</code> can group both requests, but the application still has to resend or summarize the earlier messages if the model needs them.</p>' +
      '<p><strong>Provider prompt caching is a billed feature, not a free speed-up.</strong> The <strong>prefix</strong> of a request is its leading part, up to the first token that differs from an earlier request. A provider that supports prompt caching keeps the work done on a prefix for a <strong>time to live</strong> (TTL: how long the entry stays reusable), then charges a different price for writing it and for reading it back. Worked example with an illustrative base price of $2 per million input tokens and a 10,000-token prefix: normal input costs 10,000 × $2 ÷ 1,000,000 = $0.020. A first call that writes the prefix at 1.25 times the base price costs $0.025; a later call that reads it at 0.1 times costs $0.002. Two calls cost $0.027 against $0.040 uncached, so the cache pays off from the second use within the TTL and loses money if the prefix is never reused.</p>' +
      '<p><strong>The cache-prefix rule, with two requests.</strong> A prefix is reused only if it is identical from the very first token. Suppose an agent sends a 10,000-token prefix (1,500 tokens of instructions, 1,000 of tool definitions, 7,500 of reference text) followed by a new 200-token question each time, at the same illustrative $2 per million. <em>Stable content first:</em> request 1 writes the prefix (10,000 × 1.25 × $2 ÷ 1,000,000 = $0.025) and pays the normal price for its question (200 × $2 ÷ 1,000,000 = $0.0004), $0.0254 in all. Request 2, a minute later with a different question, finds the same first 10,000 tokens, reads them at 0.1 times ($0.002), and pays $0.0004 for its question, $0.0024. Together $0.0278. <em>Volatile content first:</em> now suppose the prompt starts with the line “Current time: 2026-11-15 10:42:07”. The two requests differ at the very first line, so the shared prefix is zero tokens and nothing is ever read from the cache: each request pays the full 10,200 × $2 ÷ 1,000,000 = $0.0204, or $0.0408 for both, and with an explicit cache marker you may even pay the write surcharge every time. The fix costs nothing: move the timestamp, the user’s name, or any other per-request value to the end, after the stable text. The same rule explains why reordering the tool list, switching the model, or changing some request settings between calls can silently stop hits. A prefix shorter than the provider’s minimum is not cached at all, so read the usage field on the second call.</p>' +
      '<p>The first table says how long each provider keeps a prefix, how large it must be, and how you can tell a hit happened.</p><table><thead><tr><th>Provider (as checked on 2026-11-15)</th><th>How long a prefix lives</th><th>Smallest cacheable prefix</th><th>How you verify a hit</th></tr></thead><tbody><tr><td>Anthropic Claude</td><td>5 minutes, refreshed each time it is used, or 1 hour, chosen per request</td><td>512 tokens on the newest models, up to 4,096 on some older ones</td><td><code>usage.cache_read_input_tokens</code> is above zero (<code>cache_creation_input_tokens</code> counts writes)</td></tr><tr><td>OpenAI</td><td>GPT-5.6 and later: <code>prompt_cache_options.ttl</code> of <code>30m</code> (default) or <code>12h</code> in the Responses API. Earlier models: <code>prompt_cache_retention</code> of <code>in_memory</code> or <code>24h</code>, and organizations without zero data retention default to 24 hours</td><td>1,024 tokens on GPT-5.6 and later</td><td>A cached-token count in the usage details (<code>usage.input_tokens_details.cached_tokens</code> in the Responses API)</td></tr><tr><td>Google Gemini</td><td>Implicit caching is automatic and on by default; explicit caching is not available on Gemini 4</td><td>4,096 tokens for implicit caching on Gemini 4 and 3.8 Flash</td><td>Cached-token count in the usage metadata</td></tr></tbody></table>' +
      '<p>The second table says what writing and reading a cached prefix costs, as a multiple of that provider&rsquo;s normal input price.</p><table><thead><tr><th>Provider (as checked on 2026-11-15)</th><th>Write price</th><th>Read price</th></tr></thead><tbody><tr><td>Anthropic Claude</td><td>1.25 times base input (5 minutes) or 2 times (1 hour)</td><td>0.1 times base input; 0.05 times on Opus 5.5 and Sonnet 5.5; 0.025 times on Fable 5.1 and Fable 5.2 (Fable 5.2, the newest flagship, reads at $0.20 per million against $8 input)</td></tr><tr><td>OpenAI</td><td>1.25 times the input price for the default 30-minute lifetime; 2.5 times for the 12-hour option</td><td>0.1 times the input price on most models; 0.05 times on GPT-6.2 Sol (cached input $0.10 against $2.00 input on the models page)</td></tr><tr><td>Google Gemini</td><td>No separate write price on Gemini 4 Argon; on Flash models cache storage is billed per token-hour</td><td>Cached input has cost $0.20 per million tokens on Gemini 4 Argon since 2026-12-01 ($0.10 through 2026-11-30), the same date its base input price doubled (read from Google’s price page on 2026-11-30, which announced the change for 2026-12-01; not re-read after that date)</td></tr></tbody></table>' +
      '<p>The durable pattern is the same everywhere: put stable content first (instructions, tool list, reference text) and volatile content last (the new question), read the usage field on every call, and never assume a hit. A gateway’s <em>response cache</em>, which the gateway labs later configure, returns a stored answer without calling a model; a provider’s <em>prompt cache</em> still generates a fresh answer and only discounts the repeated prefix. They are different systems with different keys, lifetimes, and data-retention consequences. The multipliers, lifetimes, and defaults above are version-sensitive vendor facts checked on 2026-11-15 against each provider’s pricing and caching documentation; re-check them before budgeting.</p>',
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
    id: 'litellm-openrouter-lab', reviewedAt: '2026-11-30',
    title: 'Gateway lab 1: route one safe local request and one explicitly hosted request',
    body: '<p><strong>LiteLLM</strong> can run as an AI gateway that exposes a common client-facing API and maps approved model aliases to backend deployments. <strong>OpenRouter</strong> is a hosted routing service that provides access to models run by multiple providers. In this lab, <code>local-general</code> is an alias for an Ollama model on this machine; <code>hosted-approved</code> is an alias for one OpenRouter model whose current identifier, price, context, reasoning support, provider policy, and license you have reviewed. An <strong>alias</strong> is a stable application-facing name; it lets an operator change the reviewed backend without teaching every client a provider-specific identifier.</p><p><strong>Already in place from earlier lessons:</strong> Docker and its Compose plugin (installed and checked in the tools-and-route lesson of the local-setup module; preflight: <code>docker --version &amp;&amp; docker compose version</code> must both print a version), and an Ollama on loopback port 11434 that answers to <code>lab-model</code>, the checked lab model imported in the hosting labs. On Linux and WSL2 that is the Ollama service of the Compose lab (Lab C), still running; on a Mac it is the native Ollama from Lab A. Check it now with <code>curl --silent http://127.0.0.1:11434/api/tags</code>: the reply must list <code>lab-model:latest</code>. On Windows, type everything in your WSL2 Ubuntu terminal; on a Mac, use the zsh lines where they differ. New for this lab: a random LiteLLM master key beginning with <code>sk-</code>, which the commands below generate for you. The hosted route is optional and requires an OpenRouter key plus permission to send the chosen synthetic data off the machine. Every request on the hosted route leaves the local machine and changes the data boundary, provider policy, latency, and cost even when the client-facing alias looks stable. If you are running local-only, remove the entire <code>hosted-approved</code> entry from the configuration and skip the hosted and reasoning-capability commands: open <code>exercises/litellm_config.yaml</code> in a text editor (for example <code>nano exercises/litellm_config.yaml</code>; Ctrl+O saves, Ctrl+X leaves) and delete the four lines from <code>- model_name: hosted-approved</code> down to <code>api_key: os.environ/OPENROUTER_API_KEY</code>, so that <code>local-general</code> is the only entry under <code>model_list</code>.</p><p><strong>The gateway image.</strong> The lab runs <code>ghcr.io/berriai/litellm:v1.100.5@sha256:4ccf5b803be3d8d3b932a21d41230b5e9713962e567a5562a66cc75af545801a</code>, the LiteLLM release the course chose on 2026-11-30 (about 0.4 GB to download, 1.7 GB on disk: sizes measured on the earlier v1.100.3 pin and not re-measured). The course ran its lab steps on v1.100.3 on 2026-11-21. On 2026-12-14 it started v1.100.5 as written below and checked the gateway alone (start-up, the readiness and liveness checks, the model list with and without the master key, and a chat request to the local alias that failed because no model server was behind it), so that part is measured; the hosted OpenRouter route, a real answer from Ollama, and the cache and reasoning labs were not re-run on v1.100.5, and output shown for them is representative until they are re-run. <strong>This proxy holds your provider keys</strong>, so before you pull it, open the publisher’s security advisories page for LiteLLM and check the version you are about to run. This pin was chosen on 2026-11-30 because version 1.100.4 fixed a critical advisory (a signed-in user could become a proxy administrator), and 1.100.5 is past that fix. As of 2026-12-14 the pin is outside that critical advisory (GHSA-7hp6-4w63-5g45, fixed in 1.100.4) but inside later ones fixed in 1.103.0 to 1.111.0, among them four rated High: GHSA-m8fp-3f3g-j5p7 (fixed 1.103.0), GHSA-2rwg-2wh4-7c4f (fixed 1.106.9), GHSA-mr5r-2ffj-28wp (fixed 1.108.25) and GHSA-w5h5-479w-p5hx (fixed 1.111.0). This lab runs the gateway on loopback with one master key, no database and no sign-in, so the learner who holds the key is the only caller, and the course’s reading is that most of those advisories need a database, sign-in or a second caller (not tested). Never expose this gateway to another machine or share its key. A newer patched release exists, and the course has not yet run it. LiteLLM’s own quick start names a second registry, <code>docker.litellm.ai/berriai/litellm</code>; the course has not pulled from it, so use the GitHub registry above. Before the first start, check the digest against the publisher’s page and, after the pull, with <code>docker image inspect</code>, exactly as Lab B in the hosting labs showed; if it differs, do not run it.</p><p>The serving module ended on the limits a gateway applies, and the previous lesson sent requests straight to your servers; this lab puts a gateway in front of the Ollama server. It reads one settings file written in <strong>YAML</strong> (a plain-text format where indentation shows what is nested inside what). Each entry under <code>model_list</code> pairs a <code>model_name</code>, the alias clients will send, with <code>litellm_params</code>, which says where that alias really goes. The course lab files include this file as <code>exercises/litellm_config.yaml</code>; run every command in this lab from the folder that holds <code>exercises/</code> so the paths below find it, and edit that file rather than typing a new one. Commands below use port 4000; if <code>node exercises/ports.mjs</code> moved the gateway to another port, replace 4000 in the <code>-p</code> line and in every URL with your <code>LITELLM_PORT</code> value.</p>' +
      codeBlock('litellm_config.yaml — replace the hosted placeholder, or delete that entry for a local-only run', [
        '# LiteLLM gateway: one local alias and one optional hosted alias. Remove hosted-approved for a local-only run.',
        'model_list:',
        '  - model_name: local-general',
        '    litellm_params:',
        '      model: ollama_chat/lab-model',
        '      api_base: os.environ/OLLAMA_API_BASE   # set by --env OLLAMA_API_BASE=... on the docker run line',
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
      '<p>The lab cache is process-local and disappears when the container stops. <code>mode: default_off</code> means callers must opt in; an ordinary request is not stored merely because caching support exists. This is useful for learning, not for several production replicas. A shared production response cache normally needs a protected Redis-compatible service (Redis is a fast in-memory key-value store that several gateway copies can share), tenant-aware policy, encryption and access controls, and eviction/retention decisions. It also needs tests for cache poisoning (an attacker getting a wrong answer stored so others receive it) and leakage (one user receiving another user\'s cached answer).</p>' +
      '<p><strong>Where the gateway finds Ollama.</strong> The gateway runs in a container, and a container cannot see your machine’s <code>127.0.0.1</code>: inside the container, that address is the container itself. LiteLLM reads an <code>os.environ/&lt;NAME&gt;</code> value in any <code>litellm_params</code> field from the container’s environment at start-up, so <code>api_base</code> takes the Ollama address from <code>OLLAMA_API_BASE</code>, which the <code>docker run</code> line below sets explicitly with <code>--env OLLAMA_API_BASE=...</code> (this reading of <code>os.environ/</code> is version-sensitive LiteLLM behaviour; the course ran it with v1.100.3 on 2026-11-21, and on 2026-12-14 confirmed on v1.100.5 that an <code>api_base</code> taken from <code>OLLAMA_API_BASE</code> is the address the gateway tries, though not against a live Ollama). There are two routes. <em>Linux and WSL2:</em> attach the gateway to the Compose lab’s network with <code>--network exercises_default</code> and use <code>http://ollama:11434</code>, the Ollama service’s name; this is the route the course ran on 2026-11-21, and it works whatever host port <code>ports.mjs</code> chose, because inside the network Ollama always listens on 11434. <em>macOS:</em> use <code>http://host.docker.internal:11434</code>, Docker Desktop’s name for the Mac itself, where the native Ollama listens (not run by the course; if you moved Ollama’s port, use that port here). Do not pass <code>--env-file exercises/.env</code> to this container: the <code>OLLAMA_API_BASE</code> line that <code>ports.mjs</code> writes points at <code>host.docker.internal</code>, which is the wrong route on Linux and WSL2.</p>' +
      '<p><strong>Reading the next block.</strong> The master key is generated, not typed: <code>openssl rand -hex 24</code> prints 24 random bytes as 48 hexadecimal characters, and <code>sk-</code> is put in front because LiteLLM expects that prefix, so no weak key such as <code>sk-1234</code> can slip in. <code>read -rsp</code> asks for your OpenRouter key without echoing it to the screen (this form works in Bash, which is what WSL2 Ubuntu uses; in zsh, the default shell on a Mac, <code>-p</code> means something else, so zsh puts the prompt inside the variable name after a <code>?</code>, as the commented line shows), <code>export</code> makes the variable visible to programs you start next, and <code>chmod 644</code> makes the config file readable by every account on the machine, which is safe here because this file holds only placeholders and <code>os.environ/</code> references, never a secret. A stricter <code>chmod 600</code> can make the file unreadable inside a container whose program runs as a different user number than yours.</p>' +
      codeBlock('Set secrets without writing their values into the command', [
        'export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 24)"',
        '# Bash (Linux and WSL2):',
        'read -rsp "OpenRouter key, or leave empty for local-only: " OPENROUTER_API_KEY',
        '# zsh instead (the macOS default shell); use this line in place of the one above:',
        '# read -rs "OPENROUTER_API_KEY?OpenRouter key, or leave empty for local-only: "',
        'export OPENROUTER_API_KEY',
        'printf "\\n"',
        'chmod 644 exercises/litellm_config.yaml',
        '',
        '# Success check: prints the word set, never the key itself.',
        '[ -n "$LITELLM_MASTER_KEY" ] && echo set',
        '# Failure mode: in zsh, "read: -p: no coprocess" means the Bash line was used; the variable stays empty, so the hosted route would start without the key you meant.',
        '# Failure mode: nothing prints after the check: the variable is empty; run the export line again in this terminal.'
      ].join('\n')) +
      '<p><strong>Reading the next block.</strong> In <code>docker run</code>, <code>--detach</code> runs the container in the background, <code>--rm</code> deletes it when it stops, <code>--network exercises_default</code> attaches it to the Compose lab’s private network (the project is named <code>exercises</code> after the folder that holds the file, and <code>docker network ls</code> lists the name), <code>-p 127.0.0.1:4000:4000</code> publishes the container’s port 4000 on your machine’s loopback address only, <code>-v file:path:ro</code> mounts your file inside the container read-only (<code>ro</code>), <code>--env NAME=value</code> sets a variable inside the container, and <code>--env NAME</code> passes a variable from your shell without writing its value into the command. The next four options harden the container, because it holds two keys: <code>--cap-drop ALL</code> removes every Linux <strong>capability</strong> (one of the special privileges that Linux splits the all-powerful root account into, such as changing file owners or binding low ports; this gateway needs none of them), <code>--security-opt no-new-privileges</code> stops any process in the container from gaining more privileges than it started with (<strong>privilege escalation</strong>, for example through a setuid program, one that runs with its owner’s rights), <code>--read-only</code> makes the container’s own file system unwritable, so a compromised process cannot plant or change files in it, with <code>--tmpfs /tmp</code> giving it one scratch folder that lives in memory and vanishes at stop, and <code>--user 65534:65534</code> runs the gateway as the unprivileged <code>nobody</code> account instead of root (user number 65534 is the conventional <code>nobody</code> on Linux; the image runs as root unless told otherwise). In the last line, <code>curl --fail --silent --show-error</code> makes curl exit with an error on a failing HTTP status, hide its progress meter, and still print real errors.</p>' +
      '<p><strong>What this container holds, and how it is hardened.</strong> It holds two keys (the master key and the OpenRouter key). On 2026-12-14 the course ran this exact image (the digest above) four times with a throwaway key and a dummy provider key: as written without the four hardening options, with <code>--cap-drop ALL --security-opt no-new-privileges</code>, with those plus <code>--read-only --tmpfs /tmp</code>, and with all four options. Each run reached ready in about 10 seconds, wrote the same 120 log lines with no permission error, refused the model list without the key (HTTP 401), listed both aliases with it, and failed the local chat request only because no model server was behind it. That covers the gateway start-up and those endpoints, not a live Ollama answer, the hosted route, or the cache and reasoning labs. Treat it as measured for this image on that date, not as a guarantee for other versions. It is still a short-lived lab container: stop it when you are done, and do not leave it running between sessions.</p>' +
      '<p><strong>Before the command, as of 2026-12-14:</strong> this pin is inside later LiteLLM advisories (the pin paragraph above names the High ones). Keep the <code>127.0.0.1</code> publish exactly as written, never add a database or extra keys, and never share the master key.</p>' +
      codeBlock('Start the pinned gateway on host loopback only (Linux and WSL2: the route the course ran; a Mac uses the next block)', [
        'docker run --detach --rm --name litellm-gateway-lab \\',
        '  --cap-drop ALL --security-opt no-new-privileges \\',
        '  --read-only --tmpfs /tmp --user 65534:65534 \\',
        '  --network exercises_default \\',
        '  -p 127.0.0.1:4000:4000 \\',
        '  -v "$PWD/exercises/litellm_config.yaml:/app/config.yaml:ro" \\',
        '  --env OLLAMA_API_BASE=http://ollama:11434 \\',
        '  --env LITELLM_MASTER_KEY \\',
        '  --env OPENROUTER_API_KEY \\',
        '  ghcr.io/berriai/litellm:v1.100.5@sha256:4ccf5b803be3d8d3b932a21d41230b5e9713962e567a5562a66cc75af545801a \\',
        '  --config /app/config.yaml',
        '',
        'curl --fail --silent --show-error http://127.0.0.1:4000/health/readiness'
      ].join('\n')) +
      '<p><strong>On a Mac, use this block instead of the one above, and do not use <code>ollama:11434</code> or <code>--network exercises_default</code>.</strong> It is the same command with the Mac’s route to the native Ollama. The course has not run this Mac form; <code>host.docker.internal</code> is the name Docker Desktop documents for the Mac itself, and if you moved Ollama’s port, use that port here.</p>' +
      codeBlock('Start the pinned gateway on host loopback only (macOS with native Ollama; not run by the course)', [
        'docker run --detach --rm --name litellm-gateway-lab \\',
        '  --cap-drop ALL --security-opt no-new-privileges \\',
        '  --read-only --tmpfs /tmp --user 65534:65534 \\',
        '  -p 127.0.0.1:4000:4000 \\',
        '  -v "$PWD/exercises/litellm_config.yaml:/app/config.yaml:ro" \\',
        '  --env OLLAMA_API_BASE=http://host.docker.internal:11434 \\',
        '  --env LITELLM_MASTER_KEY \\',
        '  --env OPENROUTER_API_KEY \\',
        '  ghcr.io/berriai/litellm:v1.100.5@sha256:4ccf5b803be3d8d3b932a21d41230b5e9713962e567a5562a66cc75af545801a \\',
        '  --config /app/config.yaml',
        '',
        'curl --fail --silent --show-error http://127.0.0.1:4000/health/readiness',
        '',
        '# Check the route (the gateway container answers, then reaches Ollama): curl --silent http://127.0.0.1:11434/api/tags on the Mac lists lab-model;',
        '# docker exec litellm-gateway-lab env prints OLLAMA_API_BASE=http://host.docker.internal:11434 among its lines (docker exec litellm-gateway-lab env | grep OLLAMA).',
        '# Failure mode: the first request returns HTTP 500 with a connection error naming host ollama or host.docker.internal: the gateway cannot reach Ollama.',
        '#   Check that Ollama is running (menu-bar app), that OLLAMA_API_BASE is the line above (not ollama:11434), and that you did not start Ollama on another port.'
      ].join('\n')) +
      '<p>Representative readiness reply (not captured from a real run; fields vary by LiteLLM version): a short JSON body that begins <code>{"status":"healthy"</code>. If the command prints nothing and exits with an error, the gateway has not started, or the port differs from the one above. A successful readiness response proves that the proxy process is accepting requests; it does not prove that both models, authentication rules, budgets, or privacy controls are correct. If startup fails, inspect <code>docker logs litellm-gateway-lab</code> for a bad YAML (the indentation-based settings format of the config file) indentation, missing environment variable, unsupported provider name, or inability to reach Ollama; another cause is <code>Permission denied</code> reading <code>/app/config.yaml</code>, which <code>chmod 644</code> above prevents. Because the command uses <code>--rm</code>, a container that exits at startup is deleted at once and <code>docker logs</code> then answers “No such container”; in that case run the same command again without <code>--detach</code> so the error prints in your terminal. On Linux and WSL2, a start error that says <code>network exercises_default not found</code> means the Compose lab is not running: start it as Lab C showed, then try again (a Mac does not use that network). <strong>The gateway cannot reach Ollama:</strong> the readiness check can still pass, because it does not call Ollama, and the first real request then fails with HTTP 500 and a message such as <code>Cannot connect to host ollama:11434</code>. Check it with <code>docker exec litellm-gateway-lab env | grep OLLAMA</code>: on Linux and WSL2 the line must read <code>OLLAMA_API_BASE=http://ollama:11434</code> and the Compose Ollama must be running (<code>docker compose -f exercises/compose.yaml ps</code>, in a shell where <code>WEBUI_SECRET_KEY</code>, <code>WEBUI_ADMIN_EMAIL</code>, <code>WEBUI_ADMIN_PASSWORD</code> and <code>MODELS_DIR</code> are exported); on a Mac it must read <code>OLLAMA_API_BASE=http://host.docker.internal:11434</code>, and a Mac must never use <code>ollama:11434</code>, because that name exists only inside the Compose network. (The readiness behaviour and these commands are written for this lesson, not run as typed by the course.)</p><p><strong>Why not a native Ollama on Linux and WSL2? The failure you would see.</strong> With Docker running in the same Linux, <code>host.docker.internal</code> (added with <code>--add-host host.docker.internal:host-gateway</code>) resolves to the Docker bridge address (often <code>172.17.0.1</code>), and an Ollama bound only to <code>127.0.0.1</code> cannot be reached from there. <strong>Captured on 2026-11-21</strong> (LiteLLM v1.100.3, the earlier pin; not re-run on v1.100.5, Ollama 0.34.4 published on host loopback only, Docker Engine under Windows Subsystem for Linux 2 on a machine with an RTX 5090; the failure is not limited to native Linux): the local request returned HTTP 500 from the gateway with this message, trimmed of its memory address: <code>litellm.APIConnectionError: Ollama_chatException - Cannot connect to host host.docker.internal:11434 ... [Connect call failed (\'172.17.0.1\', 11434)]</code>. The address in the brackets is the bridge address, which is how you recognise this failure. In the same run, the Compose-network route above succeeded, because no loopback-only port is involved; that is why it is the taught route. Do not solve this with <code>OLLAMA_HOST=0.0.0.0</code>, which exposes Ollama on every network interface. Binding a native Ollama to the bridge address instead (<code>OLLAMA_HOST=172.17.0.1:11434</code>) is narrower but has <strong>not been run by the course</strong>, and it has pitfalls of its own: a Linux system service restarts Ollama on <code>127.0.0.1</code> unless you change the service, a host firewall can silently drop container traffic (a timeout instead of the message above), every container on Docker’s default bridge can reach that address, and every local <code>curl http://127.0.0.1:11434</code> in these labs stops working. Stay with the Compose route.</p>' +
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
      '<p><strong>Keys on the command line.</strong> Each <code>curl</code> command in this lab puts a key in its argument list, which any other account on a shared computer can read in the process list (the list of running programs and their arguments, printed by <code>ps</code>) while the command runs. On a computer only you use, that brief exposure is accepted for a lab key; on a shared computer, do not run the lab. A safer way: write the header into a private file with <code>(umask 077; echo "Authorization: Bearer $LITELLM_MASTER_KEY" &gt; auth.hdr)</code> and pass it with <code>-H @auth.hdr</code> in place of the <code>-H "Authorization: ..."</code> argument (curl 7.55 or newer; delete the file when you finish: <code>rm -f auth.hdr</code>; this header-file recipe was not run by the course).</p>' +
      '<p><strong>Input → action → output → meaning:</strong> the input is synthetic arithmetic and the local alias. LiteLLM authenticates the request and resolves the alias; Ollama performs inference. A representative response contains <code>choices[0].message.content="23.75"</code> plus token usage. Likely failures: HTTP 401 means the bearer key does not match the <code>LITELLM_MASTER_KEY</code> the container was started with; a 500 whose message mentions a connection error means the gateway cannot reach Ollama (compare it with the captured failure above, and check <code>OLLAMA_API_BASE</code> on the <code>docker run</code> line); an error that says model <code>lab-model</code> was not found means the Ollama the gateway reaches has no <code>lab-model</code>, so import it there as the hosting labs showed. The visible alias proves which policy route the client requested, while gateway/backend logs and response metadata are needed to prove which deployment actually served it.</p>' +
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
    id: 'gateway-cache-lab', reviewedAt: '2026-11-22',
    title: 'Gateway lab 2: observe a cache miss, a hit, and a required bypass',
    body: '<p>Prerequisite: the gateway container from the previous lab (<code>litellm-gateway-lab</code>) must still be running with the same <code>LITELLM_MASTER_KEY</code> exported in this shell; if you closed the terminal, the generated key is gone with it, so run <code>docker stop litellm-gateway-lab</code>, then repeat that lab’s secret and <code>docker run</code> commands. The previous lab proved a request travels client → gateway → Ollama; this lab asks when the gateway may answer without calling Ollama at all. The gateway configuration enables an <strong>exact response cache</strong> but leaves it off by default. A <strong>cache key</strong> identifies reusable work; this lab’s gateway hashes request data, while <code>namespace</code> adds an operator-chosen separation label. A <strong>time to live (TTL)</strong> is the maximum time an entry should remain reusable. Do not place a secret or raw personal identifier in a namespace. For a multi-tenant service, the trusted gateway—not an untrusted client—must derive tenant and policy scope so one caller cannot choose another tenant’s namespace.</p>' +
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
      '<p><strong>Keys on the command line.</strong> Each <code>curl</code> command in this lab puts a key in its argument list, which any other account on a shared computer can read in the process list (the list of running programs and their arguments, printed by <code>ps</code>) while the command runs. On a computer only you use, that brief exposure is accepted for a lab key; on a shared computer, do not run the lab. A safer way: write the header into a private file with <code>(umask 077; echo "Authorization: Bearer $LITELLM_MASTER_KEY" &gt; auth.hdr)</code> and pass it with <code>-H @auth.hdr</code> in place of the <code>-H "Authorization: ..."</code> argument (curl 7.55 or newer; delete the file when you finish: <code>rm -f auth.hdr</code>; this header-file recipe was not run by the course).</p>' +
      '<p><strong>Representative result:</strong> run 1 is a miss and takes about <code>780 ms</code> on an illustrative machine. Run 2 returns the same response in about <code>4 ms</code> and includes an <code>x-litellm-cache-key</code> response header. Your timings will differ. Do not infer a hit from speed alone. LiteLLM’s cache-controls page (read on 2026-11-22) says that on cache hits the cache key is sent in that header; it does not say whether a miss ever carries it, and the course has not captured either run. So read both runs’ headers: a hit shows the header on run 2, and if run 1 carries it too in your version, the header alone cannot tell the two apart. A second, independent check is the backend: Ollama’s log (<code>docker logs --tail 20 exercises-ollama-1</code> for the Compose Ollama on Linux and WSL2; <code>tail -n 20 ~/.ollama/logs/server.log</code> for the native Ollama on a Mac) should show a chat request for run 1 and none for run 2. Changing the prompt, alias, messages, tools, temperature, reasoning setting, namespace, or other key material should miss. Test each field your policy depends on.</p>' +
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
      '<p><code>no-cache</code> asks the gateway not to reuse an existing response; <code>no-store</code> asks it not to save this response. Use both when a request must be fresh and must not create a cache entry. Treat them as one layer, not a legal or technical proof that every downstream provider retains nothing. Provider prompt caches and OpenRouter response caching are separate systems with their own settings and retention. OpenRouter’s response cache, for example, requires temporary response storage and is unavailable with account-level zero-data-retention enforcement (as checked on 2026-10-03 in OpenRouter&rsquo;s response-caching guide, which describes opt-in request headers and a default lifetime of 300 seconds). Settings change, so re-read the guide. Review the current ' + officialLink('https://docs.litellm.ai/docs/proxy/caching', 'LiteLLM caching guide') + ', ' + officialLink('https://openrouter.ai/docs/guides/features/response-caching', 'OpenRouter response-cache guide') + ', and ' + officialLink('https://openrouter.ai/docs/guides/best-practices/prompt-caching', 'OpenRouter prompt-cache guide') + '.</p>' +
      '<p><strong>Seeing a provider’s prompt cache through the gateway.</strong> The gateway cache above answers without calling a model; a provider’s <strong>prompt cache</strong> is a different system that still generates a fresh answer but reuses the work already done on the start of the prompt. That start is the <strong>prefix</strong>: the leading part of the request, up to the first token that differs from an earlier request. The provider keeps a cached prefix for a limited <strong>time to live</strong> (TTL, the time it stays reusable) and bills reads from it at a lower rate. The evidence is not a response header; it is the <code>usage</code> object in the response body. Field names are provider-specific, so read your provider’s documentation: Anthropic reports <code>cache_creation_input_tokens</code> and <code>cache_read_input_tokens</code>, while OpenAI-style responses report <code>prompt_tokens_details.cached_tokens</code>. A gateway or adapter may rename, nest, or drop the field, so confirm it survives the trip before you rely on it.</p>' +
      codeBlock('Representative usage objects (not captured from a real run; names vary by provider)', [
        '# OpenAI-style: 2,048 of 2,150 input tokens were served from the cache',
        '{"usage":{"prompt_tokens":2150,"completion_tokens":12,"prompt_tokens_details":{"cached_tokens":2048}}}',
        '',
        '# Anthropic-style: the same idea under different names (a first call writes, a later call reads)',
        '{"usage":{"input_tokens":102,"cache_creation_input_tokens":0,"cache_read_input_tokens":2048,"output_tokens":12}}',
        '',
        '# Input -> action -> output -> meaning: send the same long, unchanged prefix twice within the TTL, then read the second usage object.',
        '# A non-zero cached or read count means part of the prefix was billed at the cached rate.',
        '# A zero means only that no hit was recorded: the prefix may be too short, may have changed near its start, may have expired, may have gone to a different model or provider, or the field may have been dropped. It does not prove caching is off, and a missing field is not the same as zero.'
      ].join('\n')) +
      '<p>Put stable content first (instructions, tool list, reference material) and volatile content last (the user’s new question), because one changed token early in the prefix ends the match for everything after it. Never assume a hit: read the field. Provider-cached prefixes are stored at the provider for the TTL, so they belong in the same data-handling review as logs. Checked on 2026-11-01; field names and rules are version-sensitive.</p>',
    callout: {
      type: 'security',
      title: 'Do not use semantic caching for this agent/session lab',
      body: 'Meaning-similar is not permission-equivalent or state-equivalent. Multi-turn and tool-using requests differ by small but important deltas; a semantic cache can replay a stale tool call or answer. Start with exact matching, opt in only for synthetic stable data, and include tenant, policy version, model, parameters, tools, and relevant state in the trusted cache boundary.'
    }
  }, {
    id: 'reasoning-levels-lab', reviewedAt: '2026-11-15',
    title: 'Gateway lab 3: choose a reasoning level with evidence',
    body: '<p>Prerequisite: the gateway from the first gateway lab is still running; the requests below use the <code>hosted-approved</code> alias, so they also need the optional OpenRouter route from that lab. A local-only run can read this lab and skip its commands, because the local Ollama route is not guaranteed to expose a reasoning-effort control. The cache lab tested whether an answer is reused; this lab tests how much internal work the model does before it answers. Reasoning controls are model-specific. OpenRouter’s current model catalogue can report <code>supported_efforts</code>, a default, whether reasoning is mandatory, and whether a direct token budget is supported. OpenRouter’s native request shape places the level at <code>reasoning.effort</code>; the normalized Chat Completions request below uses <code>reasoning_effort</code> at the LiteLLM boundary. Vendor vocabularies differ (checked on 2026-11-15 against each vendor’s effort or reasoning guide, and they change by model and release): Claude uses <code>output_config.effort</code> with the levels low, medium, high, xhigh, and max (xhigh and max are not on every model; the default is high, except medium on Claude Opus 5.5 and Haiku 5.5); OpenAI uses <code>reasoning_effort</code> with a model-dependent set drawn from none, minimal, low, medium, high, xhigh, and max (a model can reject a value: GPT-6 Astra returns an error for none, and GPT-6.1 Sol rejects none and minimal); Gemini uses <code>thinking_level</code> (low, medium, high on most models; xhigh on gemini-4-hydrogen; minimal on some Flash models); Kimi K3 uses <code>reasoning_effort</code> with low, high, and max, defaulting to max. These names are why this lab discovers what the selected model accepts instead of assuming a list. LiteLLM can normalize common parameters, yet provider adapters and versions can differ. Therefore the safe sequence is capability discovery → validated request → translation verification → response/usage inspection → task evaluation. If the chosen model or pinned gateway cannot prove the setting was applied, mark the run unsupported rather than comparing imaginary levels.</p>' +
      codeBlock('Discover the hosted model capabilities before showing a selector', [
        '# The Node filter (Node is already installed for the port tool) keeps models that list "reasoning" among their',
        '# supported parameters and prints the first three ids.',
        'curl --fail --silent --show-error https://openrouter.ai/api/v1/models \\',
        '  -H "Authorization: Bearer $OPENROUTER_API_KEY" \\',
        '  | node -e "let s=\'\';process.stdin.on(\'data\',d=>s+=d).on(\'end\',()=>{JSON.parse(s).data.filter(m=>(m.supported_parameters||[]).includes(\'reasoning\')).slice(0,3).forEach(m=>console.log(m.id))})"',
        '',
        '# The same filter with jq, if you have it: ... | jq -r \'.data[] | select(.supported_parameters | index("reasoning")) | .id\' | head -3',
        '',
        '# Representative output (placeholders; the real list changes often):',
        '#   <provider-a>/<reasoning-model-1>',
        '#   <provider-a>/<reasoning-model-2>',
        '#   <provider-b>/<reasoning-model-3>',
        '',
        '# Then inspect your reviewed model\'s entry for its reasoning details',
        '# (field names such as supported_efforts, default_effort, mandatory, supports_max_tokens are version-sensitive: read the live JSON).'
      ].join('\n')) +
      '<p><strong>Keys on the command line.</strong> Both <code>curl</code> commands in this lab put a key in their argument list, which other accounts on a shared computer can read in the process list (printed by <code>ps</code>) while a command runs; on a shared computer, do not run them. The model listing in the first command is public on OpenRouter’s side, so check its documentation: you may be able to drop the header there and send your OpenRouter key nowhere. A header file avoids the argument-list exposure: <code>(umask 077; echo "Authorization: Bearer $LITELLM_MASTER_KEY" &gt; auth.hdr)</code>, then <code>-H @auth.hdr</code> in the second command (curl 7.55 or newer; delete the file when you finish: <code>rm -f auth.hdr</code>; this header-file recipe was not run by the course).</p><p><strong>Failure mode:</strong> <code>SyntaxError</code> from Node means the reply was not the model list (often an error page); run the curl line alone and read it. An <code>HTTP 401</code> means the key is missing or wrong. In each model’s entry, the reasoning details sit inside a <code>reasoning</code> object.</p>' +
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
        '    "max_tokens": 1500,',
        '    "cache": {"no-cache": true, "no-store": true}',
        '  }\'',
        '',
        '# Request 2: repeat with high only if high is supported.'
      ].join('\n')) +
      '<p><strong>Record actual data:</strong> for each level capture accepted/rejected status, selected model and provider, task pass/fail, total latency (these requests are not streamed, so time to first token needs <code>"stream": true</code> and is not measured here), input tokens, visible output tokens, reported reasoning tokens when available, and cost. A representative table might be <code>low: pass, 1.4 s, 120 reasoning tokens, $0.002</code> and <code>high: pass, 3.8 s, 610 reasoning tokens, $0.006</code>. These numbers are made up for illustration, in US dollars like every other price example in the course; they are not real prices or promises. If both pass the test, the lower level is the better default for this task (the high level costs 0.006 ÷ 0.002 = 3 times as much here).</p><p><strong>Why the cap is 1,500, not 120:</strong> on many providers <code>max_tokens</code> limits reasoning tokens plus visible answer tokens together (provider- and version-sensitive: check your provider&rsquo;s documentation). With a cap of 120, the <code>high</code> example above would spend all 120 on reasoning and return an empty or cut-off answer. Check the response: <code>"finish_reason": "length"</code> means the cap stopped generation; the visible text may be empty even though you were billed for the reasoning. Representative failure: <code>{"choices":[{"message":{"content":""},"finish_reason":"length"}],"usage":{"completion_tokens":120}}</code>. The fix is a larger cap sized from your measured reasoning tokens (610 here, plus room for the answer), not a lower effort level chosen by accident.</p><p> Increase effort only when a repeatable evaluation shows a worthwhile quality gain.</p><p><strong>Important distinction:</strong> reasoning effort controls requested internal work; output length or <strong>verbosity</strong> controls how much visible explanation is returned. A model can reason more and still provide a short answer. Do not log or require hidden chain-of-thought. Store the final answer, approved reasoning summary if provided, usage, and evaluation result needed for the product—not private internal traces. Compare the current ' + officialLink('https://openrouter.ai/docs/guides/best-practices/reasoning-tokens', 'OpenRouter reasoning controls') + ' with the selected model’s catalogue entry. For OpenAI models, re-check the current ' + officialLink('https://developers.openai.com/api/docs/guides/latest-model', 'official model guidance') + ' because supported effort values vary by model.</p>',
    callout: {
      type: 'decision',
      title: 'Higher effort is a measured trade-off, not a quality guarantee',
      body: 'A difficult architecture review may benefit from more reasoning; “2 + 2” usually does not. More effort can increase latency and token cost, and it does not repair missing facts, ambiguous requirements, unsafe tools, or a bad evaluation.'
    }
  }, {
    id: 'session-management-lab', reviewedAt: '2026-11-01',
    title: 'Gateway lab 4: prove where conversation state actually lives',
    body: '<p>Prerequisite: the gateway from the first gateway lab is running with <code>local-general</code> working (the Ollama server from the hosting labs is still up behind it). The earlier labs sent single requests; a real conversation sends several, so this lab asks where the earlier turns live. A chat-completions request is normally self-contained: the model sees the <code>messages</code> sent in that request. The application’s session store decides which earlier turns, summaries, tool results, and user-approved facts to include next time. A good session record contains an opaque random ID, tenant/user scope, creation and update times, expiry, and a monotonic version for concurrent updates (a number that only goes up, so a write based on an old version can be rejected). It also holds the selected model alias, approved reasoning setting, references to retained messages or summaries, cache policy, and deletion state. It must not contain provider API keys or unrestricted tool credentials.</p>' +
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
      '<p><strong>Keys on the command line.</strong> Each <code>curl</code> command in this lab puts a key in its argument list, which any other account on a shared computer can read in the process list (the list of running programs and their arguments, printed by <code>ps</code>) while the command runs. On a computer only you use, that brief exposure is accepted for a lab key; on a shared computer, do not run the lab. A safer way: write the header into a private file with <code>(umask 077; echo "Authorization: Bearer $LITELLM_MASTER_KEY" &gt; auth.hdr)</code> and pass it with <code>-H @auth.hdr</code> in place of the <code>-H "Authorization: ..."</code> argument (curl 7.55 or newer; delete the file when you finish: <code>rm -f auth.hdr</code>; this header-file recipe was not run by the course).</p>' +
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
      '<p><strong>Input → action → output → meaning:</strong> Turn 2b contains the earlier fact in the actual request, so a representative answer is <code>ORCHID-7</code>. That demonstrates context supplied by the application, not memory recovered from a session label. As a real conversation grows, keep the system policy and relevant recent turns. Summarize older content with provenance. Retrieve durable user-approved facts separately. Enforce the context-window budget that the context-memory module taught earlier.</p><p>Some gateways and providers accept a session identifier header for log grouping or routing stickiness. As checked on 2026-10-03, we could not confirm that <code>X-Session-ID</code> is a documented, honored header on the LiteLLM or OpenRouter paths used in this lab, so treat it here as a label your own gateway or tracing may read; check the current documentation of every layer before relying on it. Even where supported, it remains separate from your application’s conversation store. Use a random, privacy-preserving value rather than an email address. Define idle and absolute expiry, rotate the ID after authentication, reject cross-tenant reuse, apply optimistic version checks to concurrent turns, and provide reset/export/delete behavior. Deletion must cover application records, cache entries, logs, and backups according to policy; it cannot retroactively promise deletion at a provider unless that provider contract or API confirms it.</p>' +
      '<p><strong>When the provider keeps the conversation instead.</strong> Everything above assumes the client resends history on every call, which is how Chat Completions works. Some hosted APIs now store conversation state on the provider’s servers. OpenAI’s <strong>Responses API</strong> (a newer request style than Chat Completions) can be paired with its Conversations feature, and a later request names the earlier one with <code>previous_response_id</code> so that the provider supplies the earlier turns. Google’s <strong>Interactions API</strong> works the same way with <code>previous_interaction_id</code>; its documentation describes it as generally available and recommended for new projects, and it stores interactions by default (<code>store=true</code>), with <code>store=false</code> preventing the use of <code>previous_interaction_id</code>. The trade is real: you send fewer tokens, but the session record, the retention period, and the deletion step now live partly off your machine, so the last row of the table below must list provider-held state, and a local delete does not reach it. A stateful identifier is also different from this lab’s <code>X-Session-ID</code>: the provider honours it because it holds the matching record. Checked on 2026-11-01; parameter names and defaults are version-sensitive, so re-read the provider’s conversation-state documentation before relying on them.</p>',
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
    id: 'gateway-security-cleanup', reviewedAt: '2026-11-01',
    title: 'Close the gateway lab and write the production gap list',
    body: '<p>The lab proves one loopback gateway process, one local route, and an optional hosted route. It does not provide production identity, virtual keys, reliable budgets, a shared cache, and high availability. It also does not provide transport-layer security (TLS, encryption of traffic in transit), backups, or multi-tenant isolation (keeping different customers\' data and limits separate). LiteLLM’s database-free path uses the master key and does not enforce database-backed per-key budgets; do not mistake a configured number for a tested spending stop. A production gateway needs reviewed virtual-key or identity integration, model-level authorization, provider spending limits, and request and token limits. It also needs timeouts, audit policy, secret rotation, patched pinned images, protected Redis/database services where required, and fail-closed tests (checks that requests are refused, not allowed, when a safeguard breaks).</p><p>OpenRouter and its downstream provider are separate data-handling touchpoints. Check current account logging, training/data-collection settings, endpoint retention, zero-data-retention eligibility, regional requirements, and fallback provider policies. A local alias must never silently cross that boundary. Cache policy must cover poisoning, stale data, semantic collisions, exact-key fields, tenant separation, encryption, deletion, and the fact that caches intentionally retain data for a period. Session policy must cover fixation (an attacker plants a known session ID, then waits for the victim to use it), theft, cross-tenant access, concurrent writes, retention, user reset, deletion, and backup expiry. Reasoning policy must cap cost and time and must never treat hidden reasoning as an authorization decision.</p>' +
      '<p>Add these retention facts to the production gap list (checked on 2026-11-01; vendors change them, so re-read the provider’s data-retention documentation):</p><ul>' +
      '<li><strong>Some models cannot be used with zero data retention (ZDR, the contract term under which a provider stores no prompts or responses after serving a request).</strong> Anthropic’s documentation lists Fable 5.1, Mythos 5.1, Fable 5, and Mythos 5 as covered models that require 30-day retention and are excluded from ZDR. An organization whose settings conflict with that requirement receives <code>400 invalid_request_error</code>, so a ZDR-only alias fails closed, and you should test for that rather than assume the request is silently rerouted.</li>' +
      '<li><strong>A hosted agent sandbox is another place data lives.</strong> Anthropic’s Managed Agents run tools in a provider-hosted sandbox and are not eligible for ZDR; their sessions persist until you delete them. Moving a harness there moves its files, command output, and side effects off your machine.</li>' +
      '<li><strong>Free tiers can differ from paid tiers.</strong> Google’s Gemini free tier states that content may be used to improve its products, while the paid tier does not. Never send private or customer data through a free-tier key, and record which tier each alias uses.</li></ul>' +
      codeBlock('Collect minimal evidence, stop, and clear shell secrets', [
        'docker logs --tail 50 litellm-gateway-lab',
        "docker inspect --format '{{json .NetworkSettings.Ports}} {{json .Mounts}}' litellm-gateway-lab",
        'docker port litellm-gateway-lab',
        'docker stop litellm-gateway-lab',
        'unset LITELLM_MASTER_KEY OPENROUTER_API_KEY',
        'rm -f auth.hdr'
      ].join('\n')) +
      '<p><code>rm -f auth.hdr</code> deletes the header file holding the master key that the earlier gateway labs suggested you make (run it from the folder where you made it; <code>-f</code> means no complaint if the file does not exist).</p>' +
      '<p>A bare <code>docker inspect</code> would print the container’s environment block, including both secret keys, into the evidence you are about to share; the <code>--format</code> filter limits the record to published ports and mounts. <code>--rm</code> removes the stopped lab container. It does not remove Ollama models, the configuration file, shell history, provider-side metadata, or any separate cache/database. The shown config should contain placeholders and environment references rather than secrets; inspect it before retaining it. Revoke a lab provider key if it was exposed, and verify deletion or expiry at every layer that stored data. Production deployments should follow the current ' + officialLink('https://docs.litellm.ai/docs/proxy/prod', 'LiteLLM production checklist') + ', ' + officialLink('https://openrouter.ai/docs/guides/privacy/data-collection', 'OpenRouter data-collection documentation') + ', and ' + officialLink('https://openrouter.ai/docs/guides/features/zdr', 'OpenRouter zero-data-retention controls') + ' rather than copying this single-container topology.</p>' +
      '<p><strong>What carries forward.</strong> The gateway container is now stopped and your shell secrets are cleared, but nothing else from the hosting labs was undone: Ollama and, if you started it, llama-server are still running on loopback, and the model files are untouched. The next module builds on exactly that state. It returns to Open WebUI, which you first connected in the hosting labs, and adds a coding harness (the program that lets a model edit files and run commands), builds one small tested program with it, and then stops the whole stack cleanly. That is the same checklist you just used on the gateway (what is listening, which bytes are running, what was retained), applied to more pieces.</p>',
    callout: {
      type: 'warning',
      title: 'Lab success is not production readiness',
      body: 'A 200 response proves one request worked. Production readiness requires evidence for identity, authorization, budgets, data handling, cache and session isolation, failure behavior, overload, monitoring, recovery, updates, and deletion.'
    }
  });

  // Gateway labs: a separate module that sits after the hosting labs, because every command here needs the Docker
  // install and the running Ollama / llama-server endpoints those labs create. The lab sections were spliced into
  // serving above only to reuse their anchors; they are lifted out here, and course-data-hardware-practicals.js
  // moves this module to sit immediately after hosting-labs once the practical module has been split.
  var gatewayLabIds = ['litellm-openrouter-lab', 'gateway-cache-lab', 'reasoning-levels-lab', 'session-management-lab', 'gateway-security-cleanup'];
  var gatewayLabSections = gatewayLabIds.map(function (sectionId) {
    var index = serving.sections.findIndex(function (section) { return section.id === sectionId; });
    if (index < 0) throw new Error('Missing gateway lab section: ' + sectionId);
    return serving.sections.splice(index, 1)[0];
  });

  var structuredOutputLab = {
    id: 'structured-output-lab', reviewedAt: '2026-10-04',
    title: 'Direct-request lab: stream one answer, then constrain the next',
    body: '<p>The hosting labs left you with a running Ollama server on port 11434 and, if you did the llama.cpp lab, a llama-server on port 8080. Before a gateway sits in front of them, this lab sends two requests straight to those servers. The first repeats the streamed exchange that the serving module showed as a read-only example; the second applies the idea from the sampling module&rsquo;s structured-output lesson, where a schema or grammar removes tokens that would break a required format. Nothing is installed or started here, so the cleanup is short.</p>' +
      '<p><strong>Already in place:</strong> a running Ollama on <code>127.0.0.1:11434</code> that answers to <code>lab-model</code>, the checked lab model the hosting labs imported (on Linux and WSL2 the Compose service from Lab C, on a Mac the native Ollama from Lab A; <code>curl --silent http://127.0.0.1:11434/api/tags</code> must list <code>lab-model:latest</code>), <code>curl</code> (used in those labs), and Node.js (installed in the tools-and-route lesson of the local-setup module) for the one-line checks. <strong>Optional:</strong> llama-server from the llama.cpp lab, started without a key, for the grammar request. Replace 11434 or 8080 if the port tool in the local-setup module moved a server. On Windows, type everything in your WSL2 Ubuntu terminal, as in the hosting labs.</p>' +
      '<p><strong>Part 1: a streamed request.</strong> Ollama also answers the OpenAI-style path, so the request is the one the serving module explained: a JSON body with <code>model</code>, <code>messages</code>, and <code>"stream": true</code>. <code>-N</code> tells curl not to buffer its output, so you see each server-sent event (one <code>data:</code> line) as it arrives.</p>' +
      codeBlock('Stream one short answer from the loopback Ollama endpoint', [
        'curl -N http://127.0.0.1:11434/v1/chat/completions \\',
        '  -H "Content-Type: application/json" \\',
        '  -d \'{"model":"lab-model","messages":[{"role":"user","content":"What is 19 + 23? Reply with only the number."}],"max_tokens":16,"temperature":0,"stream":true}\''
      ].join('\n')) +
      codeBlock('Representative output (trimmed; not captured from a real run; ids and timing differ)', [
        'data: {"choices":[{"index":0,"delta":{"role":"assistant","content":"42"},"finish_reason":null}]}',
        '',
        'data: {"choices":[{"index":0,"delta":{"role":"assistant","content":""},"finish_reason":"stop"}]}',
        '',
        'data: [DONE]'
      ].join('\n')) +
      '<p><strong>Input → action → output → meaning:</strong> the input is a 16-token cap and a question with one right answer. The server keeps one HTTP response open and writes one event per generated piece. Joining the <code>content</code> values gives <code>42</code>. The <code>finish_reason</code> of <code>stop</code> means the model ended on its own; <code>length</code> would mean the 16-token cap cut it off. <strong>Success check:</strong> several separate <code>data:</code> lines appear and the last line is <code>data: [DONE]</code>. <strong>Likely failures:</strong> everything appears at once at the end (you left out <code>-N</code>, or a proxy buffered it); an error body such as <code>model &quot;lab-model&quot; not found</code> means this Ollama has no <code>lab-model</code> (check with <code>ollama ls</code>, or <code>docker exec exercises-ollama-1 ollama ls</code> for the Compose one, and import it as the hosting labs showed). A model that answers in a sentence instead of a bare number is behaving normally; the example tests transport, not answer quality. To repeat this against llama-server, change the port to 8080; it accepts any <code>model</code> string because it serves the one file you loaded.</p>' +
      '<p><strong>Part 2: a request constrained to a schema.</strong> The sampling module explained why a prompt that says &ldquo;reply only in JSON&rdquo; is only a request, while constrained decoding removes every token that would leave the format before the draw. Here you see both on one server. Ollama takes a <code>format</code> field on its native chat path: the string <code>"json"</code> asks for any valid JSON object, and a <strong>JSON Schema</strong> object (a JSON document that declares each field&rsquo;s type and which fields are required) restricts the shape further. In the schema below, <code>enum</code> lists the only values allowed for <code>status</code>. Run the request, then a control without <code>format</code>.</p>' +
      codeBlock('Constrained request: the schema allows only {"status":"ok"} or {"status":"error"}', [
        'curl --fail-with-body --silent --show-error http://127.0.0.1:11434/api/chat \\',
        '  -H "Content-Type: application/json" \\',
        '  -d \'{"model":"lab-model","stream":false,"options":{"temperature":0},',
        '       "messages":[{"role":"user","content":"Ticket 4471 was fixed yesterday. Extract the ticket status."}],',
        '       "format":{"type":"object","properties":{"status":{"type":"string","enum":["ok","error"]}},"required":["status"]}}\' \\',
        '  | node -e "let s=\'\';process.stdin.on(\'data\',d=>s+=d).on(\'end\',()=>{const c=JSON.parse(s).message.content;console.log(\'raw:\',c);console.log(\'status:\',JSON.parse(c).status)})"'
      ].join('\n')) +
      codeBlock('Representative output (not captured from a real run)', [
        'raw: {"status":"ok"}',
        'status: ok'
      ].join('\n')) +
      '<p><strong>What changed and how to read it.</strong> The Node one-liner parses the reply twice, because the answer text is itself a JSON string inside the reply envelope. <strong>Success check:</strong> <code>JSON.parse</code> does not throw and <code>status</code> is exactly <code>ok</code> or <code>error</code>. For the control, delete the <code>format</code> line and ask again: an unconstrained model may add a sentence such as &ldquo;Sure, the status is ok&rdquo; and the second <code>JSON.parse</code> throws <code>SyntaxError: Unexpected token</code>. <strong>Interpretation:</strong> the constrained run proves the <em>shape</em> (valid JSON, an allowed value). It does not prove the <em>content</em>: the ticket was fixed, but a model could still pick <code>error</code> and satisfy the schema. Check values with a separate test. <strong>Practical example:</strong> a ticket-filing script runs exactly this check on every reply, files the ticket when both parses succeed and the value is allowed, and sends anything else to a person for review instead of guessing. <strong>Likely failures:</strong> an <code>HTTP 400</code> naming an invalid or unknown <code>format</code> field means your Ollama version predates schema support (older releases accepted only <code>"json"</code>; update Ollama or fall back to <code>"json"</code> plus your own validation); an output cut off mid-object means the token cap ended generation before the closing brace, so allow more tokens.</p>' +
      '<p><strong>Part 3 (optional, llama-server): the same constraint as a grammar.</strong> llama.cpp&rsquo;s server accepts a <strong>GBNF grammar</strong>: a list of rules that says which text may follow which. GBNF is a Backus-Naur-form-like notation, and the reading key below explains each symbol. The file <code>status.gbnf</code> allows exactly the same two outputs as the schema above. The Node line builds the JSON request body for you, because a grammar contains quote marks and line breaks that are easy to mis-escape by hand.</p>' +
      codeBlock('status.gbnf (this block creates the file in your working directory with one paste; the same two outputs as the schema)', [
        'cat > status.gbnf <<\'EOF\'',
        'root   ::= "{" ws "\\"status\\"" ws ":" ws value ws "}"',
        'value  ::= "\\"ok\\"" | "\\"error\\""',
        'ws     ::= " "?',
        'EOF',
        '',
        '# Check: cat status.gbnf prints the same three lines, with the backslashes before the inner quote marks kept.'
      ].join('\n')) +
      codeBlock('Send the grammar to llama-server and read the reply', [
        'node -e "console.log(JSON.stringify({prompt:\'Ticket 4471 was fixed yesterday. Ticket status as JSON:\',grammar:require(\'fs\').readFileSync(\'status.gbnf\',\'utf8\'),n_predict:24,temperature:0}))" \\',
        '  | curl --fail-with-body --silent --show-error http://127.0.0.1:8080/completion \\',
        '      -H "Content-Type: application/json" -d @-'
      ].join('\n')) +
      codeBlock('Representative output (trimmed; not captured from a real run)', [
        '{"content":"{\\"status\\": \\"ok\\"}","stop":true,"tokens_predicted":6, ...}'
      ].join('\n')) +
      '<p>A walk-through of the grammar: <code>root</code> is the start rule. It must produce an opening brace, the literal text <code>"status"</code> in quotes, a colon, one <code>value</code>, and a closing brace, with optional spaces (<code>ws</code>) between pieces. <code>value</code> offers exactly two literals. After the opening brace and key, a token that begins spelling <code>pending</code> has no legal place in any rule, so its score is set to negative infinity before the draw and it can never be chosen; free text such as <code>Sure, here you go:</code> is rejected at its first character. <strong>Success check:</strong> <code>content</code> is one of the two allowed objects. <strong>Likely failures:</strong> a reply mentioning a grammar parse error means a rule has a typo or a missing quote (the server names the offending position); <code>connection refused</code> means llama-server is not running on that port (see the llama.cpp hosting lab); an object cut off before <code>}</code> means <code>n_predict</code> was too small. llama-server also takes a <code>json_schema</code> field that it converts into an equivalent grammar for you, so you rarely write GBNF by hand for plain JSON.</p>' +
      '<p><strong>Per-runtime fields, and why to re-check them.</strong> vLLM calls the idea <strong>guided decoding</strong> (constraining generation by compiling a schema, grammar, choice list, or regular expression into token-level rules), backed by a grammar compiler such as xgrammar. As checked on 2026-09-03, its documentation routes this through the OpenAI-style <code>response_format</code> field (<code>type: "json_schema"</code> with a nested <code>schema</code>) or an engine-specific <code>structured_outputs</code> option, and recent releases removed the older top-level <code>guided_json</code> and <code>guided_grammar</code> request fields. Field names are version-sensitive: read the documentation for the version you run, and treat an <em>unknown field</em> error as the signal to look, not to guess. Ollama&rsquo;s <code>format</code> and llama-server&rsquo;s <code>grammar</code> and <code>json_schema</code> are the equivalents you used above.</p>' +
      '<p><strong>Cleanup.</strong> Nothing was started, so there is nothing to stop. Delete <code>status.gbnf</code> if you do not want to keep it, and leave Ollama running: the next lab puts a gateway in front of it. If you stopped Ollama after the hosting labs, start it again the way that lab did and check it with <code>ollama ps</code> or the <code>/api/tags</code> request before moving on.</p>',
    table: {
      headers: ['GBNF symbol', 'Meaning', 'Example from status.gbnf'],
      rows: [
        ['name ::= …', 'Defines a rule: the name on the left may expand to whatever is on the right.', 'value ::= … defines what a value may be.'],
        ['"text"', 'Literal characters that must appear exactly.', '"{" requires an opening brace.'],
        ['a | b', 'Either a or b.', '"ok" | "error" allows exactly two words.'],
        ['x?', 'Optional: x may appear once or not at all.', 'ws ::= " "? allows one optional space.'],
        ['x* and x+', 'Zero or more / one or more repeats of x.', 'digit+ would allow 42 or 7 but not an empty string.'],
        ['[a-z]', 'Any one character in the range.', '[0-9] matches a single digit.'],
        ['root', 'The rule where every valid output starts.', 'root builds the whole {"status": …} object.']
      ]
    },
    callout: {
      type: 'warning',
      title: 'Valid shape is not true content',
      body: 'A schema or grammar guarantees that the reply parses and uses allowed values. It cannot make the value correct: a model can return a valid {"status":"error"} for a fixed ticket. Always validate meaning with a separate check.'
    }
  };

  var gatewayLabs = {
    id: 'gateway-labs', number: 0, eyebrow: 'Practical deployment',
    title: 'Gateway labs: one endpoint for routing, caching, reasoning levels, and sessions',
    summary: 'Use the servers you started to try a streamed request and a schema-constrained answer, then run one gateway to route, cache, set reasoning levels, and keep conversation sessions.',
    duration: '206 min', level: 'Applied',
    objectives: [
      'Send one streamed request and one schema-constrained request to a running local server, and check each reply',
      'Run one authenticated LiteLLM gateway across an approved local route and an explicitly hosted OpenRouter route',
      'Show a cache miss, a cache hit, and a required bypass, and tell the caches apart by evidence',
      'Choose and verify a supported reasoning-effort level instead of treating higher effort as guaranteed quality',
      'Show that the application, not a session label, supplies conversation history, then close the gateway and list the production gaps'
    ],
    takeaways: [
      'A constrained request returns a valid shape, not true content: parse the reply, then check the values with a separate test.',
      'A cache hit is proven by a response header or log field, not by speed alone; no-cache and no-store keep sensitive or changing data out of the cache.',
      'Reasoning effort must be discovered per model, then compared on your own task while recording latency, tokens, and cost.',
      'A session label does not carry history: the application sends the earlier turns it wants the model to see.',
      'Lab success is not production readiness; a hosted route changes the data boundary, so the gap list and the secret cleanup are part of the lab.'
    ],
    sections: [structuredOutputLab].concat(gatewayLabSections),
    quiz: []
  };
  course.modules.push(gatewayLabs);

  serving.takeaways.push('Exact responses, prompt computation, semantic matches, active KV state, and conversation sessions are different forms of reuse with different risks.');
  serving.takeaways.push('Reasoning effort is a model-specific, measurable quality-latency-cost control—not a universal intelligence setting.');
  serving.takeaways.push('Applications own conversation state; provider stickiness and session labels do not recreate omitted history.');
  serving.takeaways.push('If a request that must stay on your machine cannot be served locally, refuse it (fail closed) instead of sending it to a hosted service, because a hosted route changes who can see the data.');
  serving.takeaways.push('A bearer key proves only that the caller holds the key: a shared key gives no per-person identity and no scopes, so keep it out of prompts, source, and shell history, and rotate it.');
  serving.takeaways.push('A prompt can rest in logs, stored conversation state, caches, and retrieval indexes: list every one you create and how to delete it.');

  var firstRun = moduleById('first-local-model');
  firstRun.duration = '150 min';
  firstRun.objectives.push('Start and inspect Ollama, llama.cpp, Open WebUI, and vLLM examples');
  firstRun.objectives.push('Apply safe local defaults before considering shared or remote access');

  var prerequisitesIndex = firstRun.sections.findIndex(function (section) { return section.id === 'prerequisites'; });
  firstRun.sections.splice(prerequisitesIndex + 1, 0, {
    id: 'hosting-safety-contract',
    title: 'Read this safety and version contract before copying commands',
    body: '<p>These are <strong>learning deployments</strong>, not a claim of production readiness. The command shapes were checked against the official project documentation on <strong>30 August 2026</strong>, but images, flags, hardware support, model tags, and licensing can change. First inspect the installed version and its <code>--help</code> output. Replace every value inside angle brackets, such as <code>&lt;model-tag&gt;</code>, before running a command. Pin an exact version or image digest once you want a repeatable system.</p><p><strong>Local</strong> describes where a process runs; it does not automatically mean private, offline, trusted, or safe. A local application can still call cloud models, download code, use plugins, log prompts, expose a port, or store chats in an unencrypted volume. Treat model files, container images, extensions, tools, and “trust remote code” options as software supply-chain inputs (things made by other people that you bring into your system, and which could carry a hidden problem). Review their source, license, revision, digest or signature, permissions, and outbound connections.</p><p><strong>Practical example:</strong> Docker’s short form <code>-p 3000:8080</code> normally publishes the host port on every host address. The examples instead use <code>-p 127.0.0.1:3000:8080</code>, which asks Docker to make the service reachable only through IPv4 loopback. IPv4 is the older address format, four numbers separated by dots such as 127.0.0.1; its newer sibling, IPv6, looks like ::1 for your own machine. The Ollama local API does not require authentication, so loopback is a safety requirement for this lab, not cosmetic formatting. Loopback is not a login, though: other accounts on a shared computer can still reach it, so keep these labs off shared computers. Measured by the course with curl on 2026-12-14 (llama.cpp server build b10920): a server started without a key answered a request carrying <code>Origin: https://evil.example</code> with 200 and sent that origin back as allowed, including in the preflight (the check a browser makes before some requests). That suggests loopback may not stop a web page open in your own browser either, though this was not tested in a browser, and some recent browsers add their own gating for public pages that call local addresses (verify before relying on that). Loopback stops other machines, not necessarily pages in your browser or other programs on this computer; a key (shown in the hosting labs) closes that route.</p><p>If one of these canonical ports is already taken on your machine, the next lesson shows how to find out who owns it and which free port to use instead; the last lesson of this module saves that choice for the labs.</p>',
    callout: {
      type: 'danger',
      title: 'Do not expose these learning commands directly to a LAN (local area network, the other devices on your home or office network) or the internet',
      body: 'A shared deployment needs a maintained reverse proxy (a front-door program that receives requests and forwards them to the model service). It also needs encrypted transport, authentication, per-user authorization, firewall rules, request and rate limits, safe logs, patching, backups, monitoring, and tested recovery. Do not disable Open WebUI authentication. Never mount the Docker socket (the control channel that lets a program start and stop any container, which amounts to control of the host) into an AI UI or model container.'
    },
    table: {
      headers: ['Risk', 'Safe learning default', 'Before a shared deployment'],
      rows: [
        ['Network exposure', 'Publish only to 127.0.0.1', 'TLS (encryption in transit) reverse proxy, firewall allowlist, authenticated access'],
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
    id: 'ollama-hosting-lab', reviewedAt: '2026-11-22',
    title: 'Lab A: run Ollama, then inspect real request and response data',
    body: '<p><strong>Ollama</strong> combines a model manager, a runtime, a command-line interface, and a local HTTP API. Ollama keeps models in its own store under a <strong>model name</strong>, such as <code>lab-model</code> in this lab. Creating or pulling a model puts bytes in that store; running loads it into memory and starts an interactive conversation. The list and process commands let you distinguish “stored on disk” from “currently loaded in memory.”</p><p><strong>Where to type these commands.</strong> On Linux and macOS, use a terminal. On Windows, run every command in this module in your WSL2 Ubuntu terminal from the tools-and-route lesson of the local-setup module (lesson 2), with Ollama installed inside that Ubuntu by the Linux method, so that every program in these labs shares the same <code>127.0.0.1</code>. Run the commands from your course folder, <code>~/ai-course</code>, which holds <code>exercises/</code>: the course lab files you downloaded and checked in that same lesson. The model file goes in <code>models/</code> inside it. <strong>Preflight:</strong> <code>ollama --version</code> must print a version (Ollama 0.34.4 is the release these captures used); if it says “command not found”, return to the runtime-installation lesson of the local-setup module first.</p><p><strong>Before you download anything.</strong> The lab model is a 4.68 GB file, and Ollama copies it into its own store, so check that you have about 10 GB of free disk space. Run this lab only on a machine you own or have the owner’s permission to use: the download spends bandwidth and disk, and running the model uses a large share of memory.</p>' +
      '<p><strong>The lab model, pinned.</strong> Every hosting and gateway lab uses one file: <code>qwen2.5-coder-7b-instruct-q4_k_m.gguf</code> from the Hugging Face repository <code>Qwen/Qwen2.5-Coder-7B-Instruct-GGUF</code> at commit <code>13fb94bfda8c8cf22497dc57b78f391a9acb426a</code>, 4,683,073,536 bytes, SHA-256 <code>509287f78cb4d4cf6b3843734733b914b2c158e43e22a7f4bf5e963800894d3c</code>. A <strong>commit</strong> names one exact version of the repository, so the download cannot change under you; the SHA-256 is the fingerprint you check the bytes against. You already downloaded and checked this file in the “Install, choose, and verify” lesson of the local-setup module (module 20, lesson 6): if it is in <code>models/</code>, skip the <code>curl</code> line below and run only the check (a machine with less than 16 GB of RAM skipped that download, and should use the Small file from the CPU-only lane here instead). The download fetches a data file, not a program, and it needs no account or key. Hugging Face publishes the expected SHA-256 on the file’s page in the repository; the value above is the one the course recorded and recomputed on 2026-11-22.</p>' +
      codeBlock('Download the pinned lab model, then check it before first use', [
        'mkdir -p models',
        '# Route 1, plain curl (no extra tool): -L follows the redirect to the file store.',
        'curl -L --fail -o models/qwen2.5-coder-7b-instruct-q4_k_m.gguf \\',
        '  https://huggingface.co/Qwen/Qwen2.5-Coder-7B-Instruct-GGUF/resolve/13fb94bfda8c8cf22497dc57b78f391a9acb426a/qwen2.5-coder-7b-instruct-q4_k_m.gguf',
        '# Route 2, only if you already installed Hugging Face\'s hf tool (the Hugging Face acquisition lesson in module 16 installs it in .venv-hf; run . .venv-hf/bin/activate first):',
        '# hf download Qwen/Qwen2.5-Coder-7B-Instruct-GGUF qwen2.5-coder-7b-instruct-q4_k_m.gguf --revision 13fb94bfda8c8cf22497dc57b78f391a9acb426a --local-dir models',
        '',
        '# Check before first use. Linux and WSL2:',
        'echo "509287f78cb4d4cf6b3843734733b914b2c158e43e22a7f4bf5e963800894d3c  models/qwen2.5-coder-7b-instruct-q4_k_m.gguf" | sha256sum -c',
        '# macOS (the same check with the tool macOS ships):',
        '# echo "509287f78cb4d4cf6b3843734733b914b2c158e43e22a7f4bf5e963800894d3c  models/qwen2.5-coder-7b-instruct-q4_k_m.gguf" | shasum -a 256 -c',
        '',
        '# Expected: models/qwen2.5-coder-7b-instruct-q4_k_m.gguf: OK',
        '# Failure mode: "FAILED" means the bytes differ (an interrupted or substituted download). Delete the file and download again; never load it.',
        '# Failure mode: curl prints "The requested URL returned error: 404": a character of the commit or file name is wrong; copy them again.'
      ].join('\n')) +
      '<p><strong>Give the checked file a name inside Ollama.</strong> A <strong>Modelfile</strong> is a short recipe that tells Ollama how to build a model in its store. <code>FROM</code> names the file (a relative path is read from the folder that holds the Modelfile), and <code>PARAMETER num_ctx 8192</code> sets an 8,192-token window, which keeps memory predictable. <code>ollama create lab-model -f Modelfile</code> copies the file into Ollama’s store under the name <code>lab-model</code>; every later request in the hosting and gateway labs uses that one name. The course’s own captures imported this same checked file this way, with a Modelfile that held only the <code>FROM</code> line (so they used the model’s full window; see the <code>ollama ps</code> reading below).</p>' +
      '<p>An official desktop installation normally starts the Ollama server for you. If your installation does not manage a background service, run <code>ollama serve</code> in a dedicated terminal and leave that process running, then enter the commands below in a second terminal. Do not start a second server if port 11434 is already owned by the expected Ollama process. If 11434 is held by some other program (not your own Ollama), load <code>exercises/.env</code> as the env-file lesson in the local-setup module showed, and start with <code>OLLAMA_HOST=127.0.0.1:${OLLAMA_PORT:-11434} ollama serve</code> instead. The moved port then applies to every command in this lab, not only to the server: in each other terminal, run <code>set -a; . exercises/.env; set +a</code> and then <code>export OLLAMA_HOST=127.0.0.1:$OLLAMA_PORT</code>, because <code>ollama create</code>, <code>ollama run</code>, <code>ollama ls</code>, <code>ollama ps</code> and <code>ollama stop</code> find the server through that same variable; and in every <code>curl</code> address below, write <code>$OLLAMA_PORT</code> where it says <code>11434</code> (for example <code>http://127.0.0.1:$OLLAMA_PORT/api/chat</code>).</p>' +
      codeBlock('Native Ollama: import the checked file as lab-model, then run it', [
        'ollama --version',
        'printf \'FROM ./models/qwen2.5-coder-7b-instruct-q4_k_m.gguf\\nPARAMETER num_ctx 8192\\n\' > Modelfile',
        'ollama create lab-model -f Modelfile',
        'ollama ls',
        'ollama run lab-model',
        '# Type a short question, read the answer, then type /bye to leave the conversation.',
        'ollama ps',
        '',
        '# Success check: ollama ls lists lab-model:latest, and ollama ps (run within 5 minutes of /bye) shows it loaded.',
        '# Failure mode: an error naming the .gguf path means the Modelfile is not in the folder that holds models/; run printf again from there.'
      ].join('\n')) +
      '<p><strong>The shortcut, and what it skips.</strong> <code>ollama pull &lt;name&gt;</code> or <code>ollama run hf.co/&lt;repository&gt;:Q4_K_M</code> fetch a model in one step, but the bytes they fetch are not pinned by this course: the tag can move, and you have no commit or SHA-256 of your own to check. Use the import above for every lab.</p>' +
      '<p>The next request uses <strong>curl</strong>, a command-line HTTP client. <code>POST /api/chat</code> selects the chat operation. The request body is JavaScript Object Notation (JSON): <code>model</code> selects the model name, <code>messages</code> carries an ordered role/content conversation, <code>stream:false</code> asks for one complete JSON document, and <code>keep_alive:0</code> asks Ollama to unload the model after this response. The model may still return a wrong total; the example teaches transport and fields, not answer correctness.</p>' +
      '<p><strong>Only if you use the Windows Ollama app instead of WSL2.</strong> The course route on Windows is Ollama inside WSL2. If you run the Windows Ollama app instead, call it from PowerShell, not from WSL2: in WSL2’s default networking, a Linux shell cannot reach a server bound to Windows’ <code>127.0.0.1</code> (Microsoft documents a “mirrored” networking mode that changes this; the course has not tested it). In Windows PowerShell 5.1, <code>curl</code> is an alias for a different command (<code>Invoke-WebRequest</code>) that does not accept these flags and fails with an error such as “A parameter cannot be found that matches parameter name ‘fail-with-body’”. Type <code>curl.exe</code>, the real curl program that ships with current Windows. PowerShell also mangles the quote marks inside a one-line JSON body, so save the body to a file and send the file with <code>-d "@body.json"</code> (the <code>@</code> means “read the data from this file”).</p>' +
      codeBlock('Windows PowerShell form of the next request, for the Windows Ollama app only (the Bash form follows)', [
        '@\'',
        '{"model": "lab-model", "messages": [{"role": "user", "content": "Add 19.50 and 4.25. Reply with only the total."}], "stream": false, "keep_alive": 0}',
        '\'@ | Set-Content -Encoding ascii body.json',
        'curl.exe --fail-with-body --silent --show-error http://127.0.0.1:11434/api/chat -H "Content-Type: application/json" -d "@body.json"',
        'Remove-Item body.json'
      ].join('\n')) +
      codeBlock('Send bounded example data to the loopback Ollama API', [
        'curl --fail-with-body --silent --show-error http://127.0.0.1:11434/api/chat \\',
        '  -H "Content-Type: application/json" \\',
        '  -d \'{',
        '    "model": "lab-model",',
        '    "messages": [',
        '      {"role": "user", "content": "Add 19.50 and 4.25. Reply with only the total."}',
        '    ],',
        '    "stream": false,',
        '    "keep_alive": 0',
        '  }\''
      ].join('\n')) +
      '<p><strong>What happens to the data:</strong> an input such as <code>messages[0].content="Add 19.50 and 4.25…"</code> becomes token IDs, model calculations, and a response object. Read the answer at <code>message.content</code>. Use <code>prompt_eval_count</code> for processed input-token count, <code>eval_count</code> for generated-token count, and the duration fields for timing. These fields make a concrete check possible: if <code>eval_count=5</code> and <code>eval_duration=250000000</code> nanoseconds, approximate generation speed is <code>5 ÷ 0.25 = 20 tokens/second</code>.</p>' +
      '<p><strong>Ollama’s own defaults decide memory and behaviour.</strong> The table below was read on the Ollama FAQ (<code>docs.ollama.com/faq</code>) on 15 November 2026. That page shows no version number, so run <code>ollama --version</code> and re-read the FAQ for your release before relying on a value. Each setting is an <strong>environment variable</strong> (a named setting that a program reads when it starts), so you change it where the Ollama server starts, for example <code>OLLAMA_CONTEXT_LENGTH=8192 ollama serve</code>.</p>' +
      '<p><strong>Worked number.</strong> The FAQ states that the memory Ollama needs scales with <code>OLLAMA_NUM_PARALLEL</code> multiplied by <code>OLLAMA_CONTEXT_LENGTH</code>. The cache that holds earlier tokens (the KV cache from the KV module) costs 57,344 bytes per token for the 7B lab model. On a card under 24 GiB, the defaults are 1 request at a time and 4,096 tokens, so 1 × 4,096 = 4,096 token slots, and 4,096 × 57,344 = 234,881,024 bytes, about 0.23 GB. Raise it to 4 parallel requests with an 8,192-token context and the slots become 4 × 8,192 = 32,768, so 32,768 × 57,344 = 1,879,048,192 bytes, about 1.88 GB: eight times the cache from two settings, before the 4.68 GB model file is counted. That is why a lab that fitted comfortably can run out of memory after a settings change that looks harmless.</p>' +
      '<p><strong>Failure modes.</strong> (1) A long prompt is answered as if its beginning were missing: the window is full. <code>lab-model</code> has the 8,192-token window from its Modelfile; a model imported without <code>num_ctx</code> gets Ollama’s default (4,096 tokens on a card under 24 GiB in the table below). Raise it per session (<code>/set parameter num_ctx 16384</code> inside <code>ollama run</code>) or per request (<code>"options": {"num_ctx": 16384}</code> in the JSON body), then recompute the memory above. (2) The first request after a quiet period is slow: the model was unloaded after the keep-alive time and is being loaded again. (3) Memory stays used after you finish: the model remains loaded for the keep-alive time, so use <code>ollama stop lab-model</code> or <code>keep_alive:0</code> as shown above. (4) <code>model "lab-model" not found</code>: the import step above did not run on this Ollama; run <code>ollama ls</code> and create it.</p>' +
      codeBlock('Inspect downloaded and loaded model state', [
        'curl --fail --silent --show-error http://127.0.0.1:11434/api/tags',
        'curl --fail --silent --show-error http://127.0.0.1:11434/api/ps',
        'ollama stop lab-model',
        '',
        '# Expect an empty "models" list from /api/ps right after the keep_alive:0 request above: that request unloaded the model.',
        '# To see a loaded model, send the request again without the "keep_alive": 0 line (or use ollama run), then ask /api/ps.'
      ].join('\n')) +
      '<p><strong>Reading <code>ollama ps</code>, captured on 2026-11-21</strong> (Ollama 0.34.4 on a machine with an RTX 5090 and a second NVIDIA card, the checked 4.68 GB file imported as <code>lab-model</code> with a Modelfile that held only the <code>FROM</code> line, so no <code>num_ctx</code>; your output will differ). Right after a request without <code>keep_alive:0</code> the command printed one row under these column headings:</p>' +
      codeBlock('Captured output of ollama ps', [
        'NAME                ID              SIZE     PROCESSOR    CONTEXT    UNTIL',
        'lab-model:latest    <id>            12 GB    100% GPU     131072     4 minutes from now'
      ].join('\n')) +
      '<p>The columns are the model name, an identifier, how much memory the loaded model occupies (<code>SIZE</code>), how it is split between GPU and CPU (<code>PROCESSOR</code>), the window length in tokens (<code>CONTEXT</code>, a column this release has), and when the keep-alive timer will unload it (<code>UNTIL</code>). Notice that <code>SIZE</code> says 12 GB for a file of 4.68 GB. The <code>CONTEXT</code> column explains it: Ollama allocated the model’s whole 131,072-token window. With the 57,344 bytes of cache per token from the KV module, 131,072 × 57,344 = 7,516,192,768 bytes, about 7.5 GB, and 4.68 GB of weights plus 7.5 GB of cache is about 12.2 GB, which matches. Two cautions. The FAQ table below, read on 15 November 2026, gives a smaller default for a single card of this size; the capture machine had two cards, and Ollama counts their memory together (with 48 GiB or more in total the default is the model’s whole window, as the dual-card lane in the hardware-lanes module explains; on one card under 24 GiB expect 4,096), so defaults vary by machine, release and model; read <code>CONTEXT</code> on your own machine instead of trusting a table. And a window you do not need is memory you pay for: setting <code>OLLAMA_CONTEXT_LENGTH</code> or <code>num_ctx</code> to the length you will really use shrinks <code>SIZE</code> at once. That is why this lab’s Modelfile sets <code>num_ctx 8192</code>: expect <code>CONTEXT</code> to read 8192 and, by the same arithmetic, the cache to be 8,192 × 57,344 = 469,762,048 bytes (about 0.47 GB), so <code>SIZE</code> should land near 5 to 6 GB instead of 12 GB (an estimate; the course has not captured that row).</p>' +
      '<p>The official references are the ' + officialLink('https://docs.ollama.com/api/chat', 'Ollama chat API') + ', ' + officialLink('https://docs.ollama.com/api/tags', 'model-list API') + ', and ' + officialLink('https://docs.ollama.com/docker', 'Ollama Docker guide') + '. Use them to re-check fields and flags for the installed version.</p>',
    table: {
      headers: ['Setting', 'Default (FAQ, 15 Nov 2026)', 'What it changes'],
      rows: [
        ['OLLAMA_CONTEXT_LENGTH', '4096 tokens on a card under 24 GiB of video memory (32k from 24 GiB, 256k from 48 GiB)', 'The window of prompt plus answer; a longer conversation loses its oldest part.'],
        ['OLLAMA_NUM_PARALLEL', '1', 'How many requests one loaded model serves at the same time; each extra slot needs its own cache.'],
        ['OLLAMA_KEEP_ALIVE', '5 minutes', 'How long an idle model stays in memory before it is unloaded.'],
        ['OLLAMA_KV_CACHE_TYPE', 'f16', 'The number format of the cache; a smaller format shrinks it at some accuracy risk.'],
        ['OLLAMA_MAX_QUEUE', '512', 'How many waiting requests Ollama keeps before it refuses new ones.'],
        ['OLLAMA_HOST', '127.0.0.1:11434', 'The address and port the server listens on; keep it on loopback.']
      ]
    },
    callout: {
      type: 'warning',
      title: 'Ollama local API authentication boundary',
      body: 'Ollama documents that its localhost API requires no authentication. Keep port 11434 on loopback for this lab. If another user or machine needs access, place it behind a deliberately configured authenticated service rather than binding Ollama directly to every interface.'
    }
  });

  var ollamaIndex = firstRun.sections.findIndex(function (section) { return section.id === 'ollama-hosting-lab'; });
  firstRun.sections.splice(ollamaIndex + 1, 0, {
    id: 'llama-cpp-hosting-lab', reviewedAt: '2026-11-22',
    title: 'Lab B: serve one GGUF with llama.cpp natively or in Docker',
    body: '<p><strong>llama.cpp</strong> is a portable model runtime. <strong>GGUF</strong> is a model-file container commonly used in its ecosystem; the file still needs the correct architecture, tokenizer metadata, chat template, and a supported quantization. <code>llama-server</code> is the long-running HTTP server program. The <code>-m</code> flag selects a model path, <code>-c 4096</code> sets a 4,096-token context limit for this example, and binding to <code>127.0.0.1</code> keeps the native server local to the machine. The port number 8080 is passed explicitly so every lab uses the same one. The built-in default port differs by build: the build this course pins (b10920) listens on 8080 when you pass no <code>--port</code> (its <code>--help</code> text says so, and a real start without the flag confirmed it), while the current llama.cpp README documents 9931, which is exactly why the course always passes <code>--port</code>. Its default host is 127.0.0.1, and with no <code>-c</code> the context size is the one recorded in the model file (131,072 tokens for this lab model, on a build with 4 slots by default); the README and <code>--help</code> were checked on 2026-11-21. The model file is the one you downloaded and checked with <code>sha256sum -c</code> (macOS: <code>shasum -a 256 -c</code>) in Lab A; if you skipped Lab A, do that download and check first, and run the lab only on a machine you own or have permission to use. On Windows, type everything in your WSL2 Ubuntu terminal, as in Lab A. A smaller rung’s file from the model-size lesson works the same way: change only the file name.</p>' +
      codeBlock('Native llama.cpp server (the llama-server on your PATH from the install lesson; run it from your course folder)', [
        '# Port 8080 holds one server at a time: stop any other server on it first (Ctrl+C in its terminal, or docker stop llama-server for a container).',
        '# Cleanup: Ctrl+C in this terminal stops the server when you have finished with it, before you start the next block of this lesson.',
        'llama-server \\',
        '  -m ./models/qwen2.5-coder-7b-instruct-q4_k_m.gguf \\',
        '  -c 4096 \\',
        '  --host 127.0.0.1 \\',
        '  --port 8080'
      ].join('\n')) +
      '<p>If 8080 is already busy on this machine, replace <code>--port 8080</code> with <code>--port "${LLAMA_PORT:-8080}"</code> after loading <code>exercises/.env</code> as the env-file lesson in the local-setup module showed.</p>' +
      '<p><strong>Which hardware this native command uses.</strong> On a Mac, the prebuilt archive uses Metal. On Linux and WSL2 the prebuilt archive from the install lesson runs on the CPU, even on a machine with an NVIDIA card: it works for this lab, only more slowly. To put the model on an NVIDIA card, use the pinned CUDA container further down (“The same container on an NVIDIA GPU”), which is the course’s route for llama.cpp on NVIDIA cards; it answers on the same <code>127.0.0.1:8080</code>, so the health check and request below are the same.</p>' +
      '<p>Open a second terminal after the server reports that it is ready. A <strong>health endpoint</strong> answers whether the service can accept work. An HTTP <strong>status code</strong> is a three-digit result category: <code>200</code> means the request succeeded, while <code>503</code> means the service is temporarily unavailable. A <code>503</code> response while the model loads is different from a dead process. Captured on 2026-11-21 (RTX 5090, llama.cpp build b10920, Qwen2.5-Coder-7B Q4_K_M); your numbers will differ: while the file was loading, the first poll got status 503 with the body <code>{"error":{"message":"Loading model","type":"unavailable_error","code":503}}</code>, and about three seconds later a successful ready response contained <code>{"status":"ok"}</code>. The chat endpoint uses a widely supported OpenAI-compatible request shape. Compatibility means the field layout is similar—it does not promise that every optional feature behaves identically.</p>' +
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
      '<p><strong>Docker preflight.</strong> Docker, its Compose plugin, and (for an NVIDIA card) the NVIDIA Container Toolkit are installed and checked in the tools-and-route lesson of the local-setup module (lesson 2); no lab here installs them. Before the first <code>docker</code> command, run <code>docker --version &amp;&amp; docker compose version</code>: both must print a version. For the NVIDIA commands, also rerun the GPU smoke test from that lesson; if it fails, every GPU command below fails too. On a Mac, Docker cannot pass the GPU into a Linux container, so run the native server from your Mac lane instead of these containers.</p>' +
      '<p><strong>Check an image before and after you pull it.</strong> A container image is code from the internet that runs on your machine, so treat a pull like an install. A tag such as <code>server-cuda</code> or <code>0.34.4</code> is a label the publisher can move; an image <strong>digest</strong> (<code>sha256:</code> followed by 64 hexadecimal characters) is a fingerprint of one exact image. Every image this module runs is written as <code>name:tag@sha256:digest</code>: Docker then ignores where the tag points today and fetches exactly the pinned bytes, or fails. Four checks, done once here and used again in every later lab: (1) <em>Size before the pull.</em> Read the size in the table below and check your free disk. (2) <em>Publisher before the pull.</em> Open the publisher’s own registry page (linked under the table) and confirm the tag lists the same digest; <code>docker buildx imagetools inspect &lt;name:tag&gt;</code> prints it too, on its <code>Digest:</code> line, without downloading the image. (3) <em>Bytes after the pull.</em> Run <code>docker image inspect --format \'{{json .RepoDigests}}\' &lt;name:tag@sha256:digest&gt;</code>; it prints the repository with the digest Docker recorded, and that digest must equal the pinned one. (4) <em>If it differs, do not run the image.</em> These four digests each name a multi-platform list that holds a <code>linux/amd64</code> and a <code>linux/arm64</code> image (read from the registries on 2026-11-22), so the same pin works on an Intel/AMD PC and on Apple silicon, and Docker picks the right one; the course ran only the amd64 images. A different digest means you pulled something other than the pin (a typo, or a tag without its digest): delete it with <code>docker image rm</code> and pull the pinned reference again. <strong>Re-pinning later</strong> is a deliberate act: read the release notes of the newer release, read its digest from the publisher’s page, write the new <code>tag@digest</code> into your command or Compose file, and record what you changed and why; never pin <code>latest</code>.</p>' +
      '<table><thead><tr><th>Image the course ran (pin)</th><th>Download, linux/amd64</th><th>On disk after the pull</th></tr></thead><tbody>' +
      '<tr><td><code>ghcr.io/ggml-org/llama.cpp:server-cuda@sha256:6ac921528d613deb0fd142c654735e594a446a1c37a069eeab08d8fd974d4bec</code> (build b10920, CUDA 12.8.1)</td><td>about 2.6 GB</td><td>about 7.0 GB</td></tr>' +
      '<tr><td><code>ollama/ollama:0.34.4@sha256:8262851b2846b87c649eddf3e76beb270c52f4d1bc94559f47efde16b0841551</code></td><td>about 3.8 GB</td><td>about 9.3 GB</td></tr>' +
      '<tr><td><code>ghcr.io/open-webui/open-webui:v0.11.4@sha256:9591b13f13843c7721c2b8eaf7382846c81b3ffe126526d1888d1fed50c6a33f</code></td><td>about 1.7 GB</td><td>about 6.5 GB</td></tr>' +
      '<tr><td><code>ghcr.io/berriai/litellm:v1.100.5@sha256:4ccf5b803be3d8d3b932a21d41230b5e9713962e567a5562a66cc75af545801a</code> (sizes measured on v1.100.3, not re-measured on v1.100.5)</td><td>about 0.4 GB</td><td>about 1.7 GB</td></tr>' +
      '</tbody></table><p>The download column adds up the compressed layers listed in each image’s amd64 manifest on its registry (read on 2026-11-22); the on-disk column is what <code>docker image ls</code> reported on the course machine after unpacking. The arm64 images differ in size. Publisher pages: ' + officialLink('https://github.com/ggml-org/llama.cpp/pkgs/container/llama.cpp', 'llama.cpp images') + ', ' + officialLink('https://hub.docker.com/r/ollama/ollama/tags', 'Ollama images') + ', ' + officialLink('https://github.com/open-webui/open-webui/pkgs/container/open-webui', 'Open WebUI images') + ', ' + officialLink('https://github.com/BerriAI/litellm/pkgs/container/litellm', 'LiteLLM images') + '.</p>' +
      '<p>Choose the <strong>memory-sized model first</strong>: the model-size lesson in the hardware-lanes module gave the file name and memory for the Small, Medium, Medium-large, and Large rungs. A Small or Medium file works for this lab on any machine, and the CPU image below needs no GPU.</p>' +
      '<p><strong>The CPU image is not pinned by the course.</strong> The course ran only the CUDA image, so it has no digest of its own to give you for the CPU build (tag <code>server</code>). Choose and record one yourself before the first run: run <code>docker buildx imagetools inspect ghcr.io/ggml-org/llama.cpp:server</code>, copy the <code>sha256:</code> value from its <code>Digest:</code> line, confirm the same digest on the publisher’s page linked above, write it down with today’s date, and put it into the command as <code>ghcr.io/ggml-org/llama.cpp:server@sha256:&lt;the-digest-you-recorded&gt;</code>.</p>' +
      codeBlock('llama.cpp server container (CPU image): put in the digest you recorded', [
        '# Stop the previous server first (Ctrl+C in the terminal running a program or container, or docker stop llama-server from another terminal).',
        '# A learner with an NVIDIA card can skip this CPU block and use the CUDA block below.',
        '# Cleanup: Ctrl+C stops the container and --rm removes it; the model file on the host stays.',
        'docker run --rm --name llama-server \\',
        '  -p 127.0.0.1:8080:8080 \\',
        '  -v "$PWD/models:/models:ro" \\',
        '  ghcr.io/ggml-org/llama.cpp:server@sha256:<the-digest-you-recorded> \\',
        '  -m /models/qwen2.5-coder-7b-instruct-q4_k_m.gguf \\',
        '  -c 4096 \\',
        '  --host 0.0.0.0 \\',
        '  --port 8080'
      ].join('\n')) +
      '<p>If 8080 is already busy, replace <code>-p 127.0.0.1:8080:8080</code> with <code>-p 127.0.0.1:${LLAMA_PORT:-8080}:8080</code> after loading <code>exercises/.env</code>; the container still listens on 8080 internally, only the published host port changes.</p>' +
      '<p><strong>The command above runs on the CPU only.</strong> The project publishes the server in several image variants under the same repository name, distinguished by tag: <code>server</code> is the CPU build, and <code>server-cuda</code> is the NVIDIA CUDA build (other variants for Vulkan and other back ends exist; read the Docker image guide for the current list). To use an NVIDIA card, use the pinned CUDA image from the table, add <code>--gpus all</code> (or <code>--gpus device=0</code> to expose one card) before the image name, and add <code>--n-gpu-layers all</code> after it. Grant only the devices required; do not add <code>--privileged</code> as a troubleshooting shortcut.</p>' +
      codeBlock('The same container on an NVIDIA GPU, with the pinned CUDA image (the changed lines)', [
        '# Stop the previous server first (Ctrl+C in the terminal running a program or container, or docker stop llama-server from another terminal).',
        'docker run --rm --name llama-server \\',
        '  --gpus device=0 \\',
        '  --security-opt no-new-privileges --cap-drop ALL \\',
        '  -p 127.0.0.1:8080:8080 \\',
        '  -v "$PWD/models:/models:ro" \\',
        '  ghcr.io/ggml-org/llama.cpp:server-cuda@sha256:6ac921528d613deb0fd142c654735e594a446a1c37a069eeab08d8fd974d4bec \\',
        '  -m /models/qwen2.5-coder-7b-instruct-q4_k_m.gguf \\',
        '  -c 4096 --n-gpu-layers all \\',
        '  --host 0.0.0.0 --port 8080',
        '',
        '# Then, in a second terminal, check the bytes you pulled (the digest must equal the pin):',
        "# docker image inspect --format '{{json .RepoDigests}}' ghcr.io/ggml-org/llama.cpp:server-cuda@sha256:6ac921528d613deb0fd142c654735e594a446a1c37a069eeab08d8fd974d4bec",
        '# Output: ["ghcr.io/ggml-org/llama.cpp@sha256:6ac921528d613deb0fd142c654735e594a446a1c37a069eeab08d8fd974d4bec"]',
        '',
        '# --cap-drop ALL removes every special Linux privilege and --security-opt no-new-privileges stops a process from gaining more; the course ran this container with both flags on 2026-12-14 and it started and served.',
        '# Success check: the container log names a CUDA device and says how many layers were offloaded to the GPU,',
        '# and curl http://127.0.0.1:8080/health returns {"status":"ok"} (representative, not captured here).',
        '# Failure mode: docker: Error response from daemon: could not select device driver "" with capabilities: [[gpu]]',
        '#   means Docker has no GPU runtime: go back to the GPU smoke test in the tools-and-route lesson of the local-setup module.',
        '# Failure mode: the log says "no CUDA-capable device" or the model runs on the CPU: you used the CPU image tag, or --gpus is missing.',
        '# Cleanup: Ctrl+C stops the container, and --rm removes it; the model file on the host stays.'
      ].join('\n')) +
      '<p>Re-check the ' + officialLink('https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md', 'official llama.cpp server guide') + ' and ' + officialLink('https://github.com/ggml-org/llama.cpp/blob/master/docs/docker.md', 'Docker image guide') + ' because image tags and binary names evolve.</p>' +
      '<p><strong>Three llama-server behaviours that look like bugs.</strong> These were read on the llama.cpp server README on 15 November 2026 (the page shows no version; check <code>llama-server --help</code> for your build). (1) <code>-c</code> defaults to 0, which means “take the context size from the model”. A model can advertise a window far larger than your memory plan, so this lab always passes <code>-c</code>. On 2026-11-21 a pinned-build server started with no <code>-c</code> reported a context of 131,072 tokens (the model file&rsquo;s own value; the model’s <code>config.json</code> lists 32,768, as the KV module says, while the model file advertises the longer length) and 4 slots by default (a slot is one request the server can work on at once; with the slot count automatic, the README says the cache is shared by the slots; with an explicit <code>--parallel 4</code> the window is divided, so <code>--ctx-size 8192</code> gave each slot 2,048 tokens when measured on 2026-12-14, as the operations sizing lesson explains); a larger window than your memory plan is the realistic outcome, not a hypothetical one. At 57,344 bytes of cache per token, 4,096 tokens cost 57,344 × 4,096 = 234,881,024 bytes (0.23 GB) but 32,768 tokens cost 1,879,048,192 bytes (1.88 GB). (2) Context shift, a mode that throws away the oldest tokens so an endless generation can continue, is documented as disabled by default (confirmed on the pinned build: with <code>-c 512</code> a request for 900 tokens stopped at 494 with <code>truncated: true</code>, and with <code>--context-shift</code> it reached 900), so the server does not quietly slide its window. A prompt or answer that outgrows <code>-c</code> is therefore a visible problem: the response carries a <code>truncated</code> field that reports when the context size was exceeded during generation, and the oversized-prompt check in the first-program module shows what your build returns. (3) <code>--jinja</code>, the switch that uses the model file’s own chat template, is documented as enabled by default. Tool calls depend on that template, so if a model prints a tool call as ordinary text in <code>content</code>, suspect a model whose template has no tool support, not a broken server.</p>' +
      '<p><strong>Add a key before anyone else can reach the port.</strong> By default <code>--host</code> is <code>127.0.0.1</code>, so only programs on this machine can connect, and by default there is no key at all. <code>--api-key</code> (or the <code>LLAMA_API_KEY</code> environment variable, or <code>--api-key-file</code>, which reads keys from a file, one per line) makes the server require a key on its requests; the lab below uses the file form, so the key never appears in the server’s own command or in shell history (the curl lines that send it do show it briefly; the note after the block says how to avoid that). The README also says <code>/health</code> stays public, with no key check (on the pinned build <code>/v1/health</code> is open too, as the keys lesson in the serving module shows), and that by default the server reflects any <code>Origin</code> header back with credentials allowed; the <code>--cors-origins</code> flag restricts that list. Here is the smallest applied use: give a lab server a key and see the difference. A <strong>bearer token</strong> is a key sent in an <code>Authorization: Bearer</code> header.</p>' +
      codeBlock('Start llama-server with a key, then call it without and with the key', [
        '# Stop the previous server first (Ctrl+C in its terminal, or docker stop llama-server for a container); this block starts a native one on 8080 again.',
        '# Make a random lab-only key in a file that only you can read (umask 077 makes the file private from its first byte). The server command never holds the key. The curl line below expands it into curl’s own arguments: see the note after this block.',
        '(umask 077; openssl rand -hex 32 > llama.key)',
        'llama-server -m ./models/qwen2.5-coder-7b-instruct-q4_k_m.gguf -c 4096 --host 127.0.0.1 --port 8080 --api-key-file llama.key',
        '',
        '# In a second terminal, in the same folder:',
        'curl -s -o /dev/null -w "%{http_code}\\n" http://127.0.0.1:8080/v1/models',
        'curl -s -o /dev/null -w "%{http_code}\\n" http://127.0.0.1:8080/v1/models -H "Authorization: Bearer $(cat llama.key)"',
        '',
        '# Captured on 2026-11-21 (llama.cpp build b10920; keys from a key file and from --api-key both worked); your output will differ in detail:',
        '# 401     <- no key: the server refuses the request (body: {"error":{"message":"Invalid API Key","type":"authentication_error","code":401}})',
        '# 200     <- right key: the server answers',
        '# Success check: the two numbers differ. /health and /v1/health answer without a key by design, so do not use them to test the key.',
        '# Failure mode: 200 without a key means the server started without --api-key-file; stop it and start it again with the flag.',
        '# Cleanup: Ctrl+C stops the server; then rm llama.key (and auth.hdr if you made it). Start the server again without a key before the gateway labs, whose direct requests send none.'
      ].join('\n')) +
      '<p><strong>The key is visible while curl runs.</strong> The shell expands <code>$(cat llama.key)</code> before curl starts, so for as long as that curl command runs, the key is in curl’s argument list, which other accounts on a shared computer can read with a process-listing command such as <code>ps</code> (shell history keeps only the unexpanded text). On a computer only you use, that brief exposure is accepted for a lab key. On a shared computer, put the header line in a private file and let curl read it: <code>(umask 077; printf \'Authorization: Bearer %s\\n\' "$(cat llama.key)" > auth.hdr)</code>, then add <code>-H @auth.hdr</code> to curl in place of the <code>-H "Authorization: ..."</code> argument (curl 7.55 or newer; <code>printf</code> is built into the shell, so the key is not in any program’s arguments). Run on 2026-12-14 (llama.cpp build b10920, in the pinned CUDA container started with <code>--api-key-file</code>, the header file written under <code>umask 077</code> with <code>printf</code> and passed with <code>-H @file</code>): 401 without the key and 200 with it.</p>' +
      '<p><strong>Why tunnels are out of scope.</strong> A tunnel or port-forwarding service (a program that publishes a port on your machine at an address anyone on the internet can open) turns “only this computer can reach it” into “anyone with the address can try it”. The lab servers in this course have no login, so a tunnel would give strangers free use of your hardware and a view of your prompts. A key helps, but a single shared key, plain HTTP, and a public <code>/health</code> are not a safe public design; shared access needs the reverse proxy, encryption, and per-user rules from the safety contract. Keep every lab server on loopback.</p>' +
      '<p><strong>Pinned image and the course’s helper files.</strong> The course lab files <code>exercises/compose.llama-1gpu.yaml</code> and <code>exercises/compose.llama-2gpu.yaml</code> pin the same CUDA image by digest as the command above: <code>ghcr.io/ggml-org/llama.cpp:server-cuda@sha256:6ac921528d613deb0fd142c654735e594a446a1c37a069eeab08d8fd974d4bec</code>. The course owner pulled that image on 12 September 2026 (llama.cpp build b10920, CUDA 12.8.1) and recorded it in the course’s validation record. That is a record of what the course ran, not a recommendation to keep it forever: re-pin deliberately, as the image check above describes. Comparing a bare tag such as <code>server-cuda</code> with this digest tells you only how far the tag has moved since the pin, which is expected; the check that matters is that what you pulled <em>by digest</em> reports the pinned digest.</p>' +
      '<p><strong>The launch script.</strong> <code>exercises/serve.sh</code> wraps the native server command above and refuses any host other than <code>127.0.0.1</code>. It is a Bash script: on Windows, run it in your WSL2 Ubuntu terminal. It listens on <code>PORT</code> if you set it, otherwise on <code>LLAMA_PORT</code> from <code>exercises/.env</code>, otherwise on 8080. It passes <code>--parallel 1</code> (one conversation at a time, the same as every lane command; set <code>PARALLEL</code> to change it), so a measurement from the script is comparable with the lane commands. It starts one model with <code>--model</code>, using the same native <code>llama-server</code> as above (on Linux and WSL2 the CPU archive, so set <code>NGL=0</code> there; on a Mac, <code>NGL=all</code> uses Metal). The first-program module does not use it: its first lesson starts a router (no single model) directly, and its last lesson starts one model with a name of its own (<code>--alias</code>) directly. If you set <code>API_KEY_FILE</code> to a key file such as the <code>llama.key</code> above, it passes <code>--api-key-file</code>; without it the script starts with no key, and loopback is not a login (see the key step above). Set the variables it documents and run it from the folder that holds <code>exercises/</code> and <code>models/</code>:</p>' +
      codeBlock('exercises/serve.sh: a loopback-only native launch', [
        '# Stop the previous server first (Ctrl+C in its terminal, or docker stop llama-server for a container); the script also uses port 8080.',
        'MODEL=./models/qwen2.5-coder-7b-instruct-q4_k_m.gguf CTX=4096 NGL=0 ./exercises/serve.sh',
        '# On a Mac, put NGL=all there instead (Metal).',
        '',
        '# NGL is the number of layers on the GPU: all (a Mac, or the optional CUDA source build), or 0 for the CPU archive on Linux and WSL2.',
        '# DEVICES and SPLIT are for two-GPU runs with a native CUDA build.',
        '# Representative output: the llama-server startup log, ending with a line that says the server is listening on 127.0.0.1:8080.',
        '# Failure mode: "Model file not found: ./models/..." means the path is wrong; the script exits 2 before starting anything.',
        '# Failure mode: "Set MODEL to the reviewed GGUF path." means the MODEL variable is missing.',
        '# Failure mode: "Refusing to bind to ..." means HOST was set to something other than 127.0.0.1; unset it.',
        '# Failure mode: "exec: llama-server: not found" means the script found no ./llama-server in this folder and none on your PATH.',
        '#   Open a new terminal (the install lesson put llama-server on your PATH there), or name the program in full,',
        '#   for example LLAMA_SERVER="$HOME/tools/llama-b10920/llama-server" before MODEL=.',
        '# Failure mode: "Permission denied" means the file lost its executable mode in the download; run it as bash exercises/serve.sh.',
        '# Cleanup: Ctrl+C in this terminal stops the server; the model file stays on disk.'
      ].join('\n')),
    callout: {
      type: 'warning',
      title: 'Model files and generated JSON remain untrusted',
      body: 'Verify model provenance and license before loading it. Keep the model mount read-only. A prompt requesting JSON does not enforce JSON; validate type, allowed fields, size, and values in trusted client code.'
    }
  });

  var llamaIndex = firstRun.sections.findIndex(function (section) { return section.id === 'llama-cpp-hosting-lab'; });
  firstRun.sections.splice(llamaIndex + 1, 0, {
    id: 'open-webui-compose-lab', reviewedAt: '2026-11-22',
    title: 'Lab C: connect Open WebUI to Ollama with Docker Compose',
    body: '<p><strong>Open WebUI</strong> is the browser-facing chat and account application; it is not the model runtime. A <strong>Compose file</strong> describes several related containers (the primer defined images, containers, and volumes) and how they start together. Compose creates a private network where the service name <code>ollama</code> acts like a hostname, so Open WebUI can use <code>http://ollama:11434</code> without exposing Ollama to the internet.</p><p><strong>Preflight.</strong> Run <code>docker --version &amp;&amp; docker compose version</code> (both must print a version; the tools-and-route lesson of the local-setup module installed them), and on an NVIDIA machine rerun that lesson’s GPU smoke test. On Windows, type everything in your WSL2 Ubuntu terminal. The first <code>up</code> downloads both images, about 5.5 GB in all (table in Lab B), so check free disk first.</p><p><strong>Reading the file.</strong> Both images are pinned by tag plus digest to the releases the course ran; check them the way Lab B showed (<code>docker image inspect --format \'{{json .RepoDigests}}\' &lt;name:tag@sha256:digest&gt;</code> must print the pinned digest), before and after the pull. <strong>Dated 2026-12-14:</strong> the pinned Open WebUI v0.11.4 is inside two Medium-rated advisories fixed in 0.12.0 and 0.12.2 (the course’s reading: one needs you to click a crafted link while signed in, the other needs several users and the Channels feature; not tested). This lab is loopback with one user, so the course keeps the pin; newer releases exist and the course has not run them. The <code>WEBUI_SECRET_KEY</code>, <code>WEBUI_ADMIN_EMAIL</code> and <code>WEBUI_ADMIN_PASSWORD</code> expressions make Compose stop with an error unless each environment variable exists. Authentication remains enabled. <code>restart: unless-stopped</code> restarts a service after a crash or reboot unless you stopped it yourself, <code>depends_on</code> starts <code>ollama</code> before <code>open-webui</code>, and <code>volumes</code> attaches named storage at a path inside the container; the second Ollama volume line mounts your checked <code>models/</code> folder read-only (<code>:ro</code>) so you can import the lab model from it. A value written <code>${OLLAMA_PORT:-11434}</code> means “the <code>OLLAMA_PORT</code> variable if it is set, otherwise 11434”; with no variables set, Compose renders the two port lines as <code>127.0.0.1:11434:11434</code> and <code>127.0.0.1:3000:8080</code>, so the UI and the Ollama API are both published only on IPv4 loopback. This is the whole file <code>exercises/compose.yaml</code> from the course lab files:</p>' +
      codeBlock('compose.yaml: two services, two persistent volumes, loopback-only ports', [
        '# Open WebUI + Ollama for a single learner. Both ports publish on loopback only.',
        '# Both images are pinned by tag plus digest: the releases the course ran on 2026-11-21. Re-pin deliberately.',
        '# Set WEBUI_SECRET_KEY, WEBUI_ADMIN_EMAIL and WEBUI_ADMIN_PASSWORD in your shell, never here. Compose also stops unless MODELS_DIR names the folder that holds the model file.',
        'services:',
        '  ollama:',
        '    image: ollama/ollama:0.34.4@sha256:8262851b2846b87c649eddf3e76beb270c52f4d1bc94559f47efde16b0841551',
        '    restart: unless-stopped',
        '    # Stops a process inside the container from gaining extra privileges (for example through a setuid program).',
        '    security_opt:',
        '      - no-new-privileges:true',
        '    ports:',
        '      - "127.0.0.1:${OLLAMA_PORT:-11434}:11434"',
        '    volumes:',
        '      - ollama-models:/root/.ollama',
        '      # The checked model folder, read-only, so the lab can import the model file with a Modelfile.',
        '      - ${MODELS_DIR:?set MODELS_DIR to the full path of the folder that holds the model file, for example export MODELS_DIR=/path/to/models}:/models:ro',
        '    # Delete this deploy block on a machine without an NVIDIA GPU and the NVIDIA Container Toolkit.',
        '    # Apple silicon cannot pass its GPU into a Linux container: run Ollama natively and start only',
        '    # open-webui with --no-deps and OLLAMA_BASE_URL, as the Compose lab shows.',
        '    deploy:',
        '      resources:',
        '        reservations:',
        '          devices:',
        '            - driver: nvidia',
        '              count: all',
        '              capabilities: [gpu]',
        '',
        '  open-webui:',
        '    image: ghcr.io/open-webui/open-webui:v0.11.4@sha256:9591b13f13843c7721c2b8eaf7382846c81b3ffe126526d1888d1fed50c6a33f',
        '    restart: unless-stopped',
        '    security_opt:',
        '      - no-new-privileges:true',
        '    depends_on:',
        '      - ollama',
        '    ports:',
        '      - "127.0.0.1:${WEBUI_PORT:-3000}:8080"',
        '    environment:',
        '      OLLAMA_BASE_URL: ${OLLAMA_BASE_URL:-http://ollama:11434}',
        '      WEBUI_AUTH: "True"',
        '      WEBUI_SECRET_KEY: ${WEBUI_SECRET_KEY:?set WEBUI_SECRET_KEY}',
        '      # With both set, Open WebUI creates the administrator at its first start and switches new sign-ups off, so nobody',
        '      # can claim the first account. Measured on v0.11.4 (2026-12-14). Ignored once any account exists in the volume.',
        '      WEBUI_ADMIN_EMAIL: ${WEBUI_ADMIN_EMAIL:?set WEBUI_ADMIN_EMAIL, for example export WEBUI_ADMIN_EMAIL=lab@example.invalid}',
        '      WEBUI_ADMIN_PASSWORD: ${WEBUI_ADMIN_PASSWORD:?set WEBUI_ADMIN_PASSWORD in your shell, never in this file}',
        '    volumes:',
        '      - open-webui-data:/app/backend/data',
        '',
        'volumes:',
        '  ollama-models:',
        '  open-webui-data:'
      ].join('\n')) +
      '<p><strong>The lab comes back after a reboot.</strong> <code>restart: unless-stopped</code> tells Docker to start these services again whenever Docker starts, until you run <code>docker compose down</code>. Closing the terminal does not stop them, so run <code>down</code> when you finish a session, or the listeners and your saved chats stay on the machine across reboots.</p>' +
      '<p><strong>GPU access is opt-in.</strong> Without the <code>deploy.resources.reservations.devices</code> block, the containerized Ollama runs on the CPU only and the tokens-per-second figures from your hardware lane collapse. The block needs the NVIDIA Container Toolkit (helper software that lets Docker give a container access to an NVIDIA card), installed and smoke-tested in the tools-and-route lesson. On a Linux or WSL2 machine without an NVIDIA card, delete the seven lines from <code>deploy:</code> to <code>capabilities: [gpu]</code> in your copy of the file before the first <code>up</code>.</p>' +
      '<p><strong>Which Ollama does this lab use?</strong> It depends on where Docker can reach it. <em>Linux and WSL2 (Docker running in the same Linux):</em> use the Ollama service in this file. A container cannot reach a native Ollama that listens only on the host’s <code>127.0.0.1</code>, and that is exactly how Lab A set it up; the Compose network route is the one the course ran. So stop Lab A’s native Ollama first, because both want port 11434: press Ctrl+C in the terminal running <code>ollama serve</code> (the course’s Linux and WSL2 install runs it there; only if you once installed Ollama’s own system service instead, use <code>sudo systemctl stop ollama</code>). Check that the port is free with <code>ss -ltn | grep 11434</code>: no output means free. Otherwise <code>docker compose up</code> fails with <code>bind: address already in use</code>. Also check <code>exercises/.env</code>: Compose reads it by itself, so if it says <code>OLLAMA_PORT=11435</code> because your own Ollama was running when you made it, delete it or make it again with your Ollama stopped (the env-file lesson). (Keeping both Ollamas running is possible but is not the course route: <code>node exercises/ports.mjs --write-env</code>, run while Lab A’s Ollama still listens, writes a free port such as 11435 for the container Ollama into <code>exercises/.env</code>, Compose then publishes it there without any extra flag, and every command in this and later labs that names 11434 must use that port instead.) From now on this container Ollama is the one the gateway labs use, so it needs its own <code>lab-model</code>: the block below imports the same checked file into it. <em>macOS:</em> Docker cannot pass the Apple GPU into a Linux container, so keep the native Ollama from Lab A (it already has <code>lab-model</code> and uses the GPU) and start only Open WebUI, pointed at the host; the second block shows the command. Docker Desktop provides the name <code>host.docker.internal</code> for “the computer this container runs on”, and the Open WebUI quick start uses it for a native Ollama; the course has not run this route on a Mac.</p>' +
      '<p>Generate the secrets into the current shell, not into the Compose file or a shared file. In the first command below, <code>openssl rand -hex 32</code> prints 32 random bytes as 64 hexadecimal characters, and <code>export</code> hands that value to every program started from this shell. The second line does the same for the administrator’s password (<code>openssl rand -hex 16</code>, 32 hexadecimal characters) next to an email address that ends in <code>.invalid</code>, a name reserved so it can never be a real mailbox; the third line writes the password to a file that only you can read (<code>umask 077</code> removes access for everyone else, and <code>printf</code> is built into the shell, so the password never appears in another program’s command line or in a process list), because you need to paste it into the sign-in page once. A shell environment is adequate for this single-user lab, but it is not a production secret manager. First render the resolved configuration to catch missing values and accidental public port bindings. <code>docker compose config --quiet</code> prints nothing when the file is valid, so it only proves that the file parses. To <em>see</em> the port bindings, print the rendered file and keep only the lines about ports. <strong>Warning:</strong> the full rendered output contains the secret key, so filter it as shown and never paste the unfiltered output into a ticket; it now also contains the administrator password.</p>' +
      codeBlock('Linux and WSL2: validate, start, import lab-model, inspect', [
        'export WEBUI_SECRET_KEY="$(openssl rand -hex 32)" MODELS_DIR="$PWD/models"',
        'export WEBUI_ADMIN_EMAIL="lab@example.invalid" WEBUI_ADMIN_PASSWORD="$(openssl rand -hex 16)"',
        '(umask 077; printf "%s" "$WEBUI_ADMIN_PASSWORD" > webui-admin-password.txt)',
        '# Run every command here from the folder that holds exercises/ and models/, so Compose finds the file by the -f path.',
        '# (From inside the exercises/ folder you can drop the -f option, for example: docker compose up -d)',
        'docker compose -f exercises/compose.yaml config --quiet && echo "compose file is valid"',
        'docker compose -f exercises/compose.yaml config | grep -E "host_ip|published|target"',
        '# Output of this check on the course machine (2026-11-22; setting MODELS_DIR changes none of these lines): every published port shows host_ip 127.0.0.1;',
        '# the target lines without a published line are the volume mounts.',
        '#         host_ip: 127.0.0.1',
        '#         target: 11434',
        '#         published: "11434"',
        '#         target: /root/.ollama',
        '#         target: /models',
        '#         host_ip: 127.0.0.1',
        '#         target: 8080',
        '#         published: "3000"',
        '#         target: /app/backend/data',
        '# Stop and fix the file if any host_ip is 0.0.0.0 or missing: that port would be reachable from other machines.',
        '# Failure mode: "required variable WEBUI_SECRET_KEY is missing a value" (or WEBUI_ADMIN_EMAIL, or WEBUI_ADMIN_PASSWORD), or "required variable MODELS_DIR is missing a value: set',
        '#   MODELS_DIR to the full path of the folder that holds the model file, for example export MODELS_DIR=/path/to/models":',
        '#   the export above was not run in this shell, so Compose stopped before it started or mounted anything. Run the export line again.',
        '#   Typing sudo in front causes the same message: sudo drops exported variables. Without the docker group, use',
        '#   sudo --preserve-env=WEBUI_SECRET_KEY,WEBUI_ADMIN_EMAIL,WEBUI_ADMIN_PASSWORD,MODELS_DIR docker compose ... for every Compose command here (tools-and-route lesson).',
        'docker compose -f exercises/compose.yaml up -d',
        'docker compose -f exercises/compose.yaml ps',
        'docker compose -f exercises/compose.yaml logs --tail 100 ollama open-webui',
        '',
        '# The containerized Ollama starts with an empty store. Import the checked file as lab-model, as Lab A did natively:',
        'docker compose -f exercises/compose.yaml exec ollama sh -c \'printf "FROM /models/qwen2.5-coder-7b-instruct-q4_k_m.gguf\\nPARAMETER num_ctx 8192\\n" > /tmp/Modelfile && ollama create lab-model -f /tmp/Modelfile\'',
        'docker compose -f exercises/compose.yaml exec ollama ollama ls',
        '# Success check: the list shows lab-model:latest.',
        '# Failure mode: an error naming /models/qwen2.5-coder-7b-instruct-q4_k_m.gguf means the folder in MODELS_DIR does not hold that file',
        '#   (if MODELS_DIR was not exported at all, Compose itself stopped at up with the missing-value message above). Export the right folder,',
        '#   run the up command again (Compose recreates the container), then repeat the import.',
        '',
        '# Open http://127.0.0.1:3000 (or your WEBUI_PORT from exercises/.env, if the port check moved it) and sign in with lab@example.invalid',
        '#   and the password from webui-admin-password.txt (open the file in a text editor and copy it; do not print it in a shared terminal).',
        '#   There is no sign-up step: the administrator already exists. Pick lab-model in the model list. On Windows, open it in your Windows browser as http://localhost:3000:',
        '#   WSL2 forwards localhost from Windows to Ubuntu by default (Microsoft’s WSL networking page).',
        '# Failure mode: an empty model list means the import has not finished or failed; read its output, then refresh the page.',
        '# Failure mode: "The email or password provided is incorrect" means the data volume already held an account from an earlier run, so the',
        '#   two variables were ignored (they only apply while the volume has no accounts). Use the password from that earlier run, or, if the volume',
        '#   holds nothing you need, stop the lab and remove just the open-webui-data volume (docker volume ls shows its exact name).',
        '# When you have stored the password in a password manager, delete webui-admin-password.txt. Later Compose commands only need',
        '#   WEBUI_ADMIN_EMAIL and WEBUI_ADMIN_PASSWORD set to any non-empty value: they are ignored once the account exists.'
      ].join('\n')) +
      codeBlock('macOS only: Open WebUI in Docker, Ollama native from Lab A (written for the Mac; not run by the course)', [
        'export WEBUI_SECRET_KEY="$(openssl rand -hex 32)" MODELS_DIR="$PWD/models"',
        'export WEBUI_ADMIN_EMAIL="lab@example.invalid" WEBUI_ADMIN_PASSWORD="$(openssl rand -hex 16)"',
        '(umask 077; printf "%s" "$WEBUI_ADMIN_PASSWORD" > webui-admin-password.txt)',
        '# Compose reads the whole file even for --no-deps open-webui, so MODELS_DIR and the admin variables must be exported here too.',
        'OLLAMA_BASE_URL=http://host.docker.internal:11434 docker compose -f exercises/compose.yaml up -d --no-deps open-webui',
        'docker compose -f exercises/compose.yaml ps',
        '# --no-deps starts open-webui without the ollama service it depends on, so the NVIDIA block is never used;',
        '# OLLAMA_BASE_URL replaces the default http://ollama:11434 for this start only.',
        '# Success check: ps lists only open-webui, on 127.0.0.1:3000; in the browser the model list shows lab-model.',
        '# Failure mode: an empty model list: check that native Ollama still answers with curl http://127.0.0.1:11434/api/tags.'
      ].join('\n')) +
      '<p><strong>What happens to the data:</strong> a message entered at <code>http://127.0.0.1:3000</code> is stored and processed by Open WebUI, forwarded across the Compose network to <code>ollama:11434</code> (on a Mac, to the native Ollama), and returned to the browser. The <code>open-webui-data</code> volume can contain accounts, settings, chat history, and connection data. The <code>ollama-models</code> volume holds the imported model. Back up, restrict, encrypt, retain, and delete those stores according to the sensitivity of real prompts. Do not replace any of these addresses with a public host address just to make a connection error disappear. See the ' + officialLink('https://docs.openwebui.com/getting-started/quick-start/', 'Open WebUI Docker quick start') + ' and ' + officialLink('https://docs.openwebui.com/getting-started/quick-start/connect-a-provider/starting-with-ollama/', 'official Ollama connection guide') + '.</p>' +
      codeBlock('At the end of your session only (the gateway labs need this Ollama): stop without deleting volumes', [
        '# In a new terminal, export WEBUI_SECRET_KEY, WEBUI_ADMIN_EMAIL, WEBUI_ADMIN_PASSWORD (any non-empty value) and MODELS_DIR again first: Compose reads the whole file for every command, down and ps included.',
        'docker compose -f exercises/compose.yaml down',
        '',
        '# Shutdown check: nothing from this project should be listed, and the lab ports should answer nothing.',
        'docker compose -f exercises/compose.yaml ps',
        '# Linux and WSL2: ss -ltn | grep -E ":(3000|11434) "   (no output means nothing listens)',
        '# macOS: lsof -nP -iTCP:3000 -sTCP:LISTEN   (no output means nothing listens)'
      ].join('\n')) +
      '<p><strong>Two hardening settings in the file.</strong> <code>security_opt: no-new-privileges:true</code> tells Docker that no process inside the container may gain more privileges than it started with, for example through a setuid program (one that runs with its owner’s rights). It is a cheap least-privilege control. It has not yet been run against these exact images on the course machine, so if a service fails to start with it, note the error, remove the two lines for that service, and keep the other controls. The second setting closes the first-account race. Open WebUI makes the first account the administrator, and an administrator can add tools that run Python code inside the container, so an unclaimed first account is a real risk: any program or account on this machine that can reach port 3000 could claim it before you, and possibly a web page open in your browser (not tested by the course; it depends on the release’s cross-origin settings). This file therefore creates the administrator for you. <code>WEBUI_ADMIN_EMAIL</code> and <code>WEBUI_ADMIN_PASSWORD</code>, read from your shell and never written in the file, make Open WebUI create that account at its first start, and the Open WebUI reference says that setting them also turns <code>ENABLE_SIGNUP</code> (the new-account switch) off. <strong>What the course measured (v0.11.4, 2026-12-14, a throwaway account and volume, loopback only, Open WebUI alone):</strong> after the first start, signing in through the API with the email and password returned HTTP 200 with role admin, a wrong password returned 400, and a sign-up for a second account returned 403; the same held after <code>docker compose restart</code>. Starting again with a different password in the shell changed nothing, because the two variables apply only while the data volume has no accounts, so the password you sign in with is the one from the first start. The remaining weak spot is that the password sits in your shell environment and in <code>docker inspect</code> output for the container, like the secret key, so treat both as private. The browser, the Ollama connection and the model list were not part of that measurement. The <code>ENABLE_SIGNUP</code> variable has <code>True</code> as its default (Open WebUI environment-variable reference, re-read 2026-12-14) and is persistent configuration: after the first start the value saved in the data volume wins over the Compose file.</p>' +
      '<p><strong>Connect Open WebUI to llama.cpp instead of Ollama (the overlay path).</strong> An <strong>overlay</strong> is a second Compose file that changes or adds to the first when you pass both with <code>-f</code>. <code>exercises/compose.llama-1gpu.yaml</code> adds a <code>llama</code> service running the pinned CUDA llama.cpp image from Lab B (it repeats the <code>no-new-privileges</code> line of the base file and adds <code>cap_drop: [ALL]</code>, which removes every special Linux privilege; the course ran the pinned CUDA container with the same two settings as <code>docker run</code> flags on 2026-12-14 and it started and served, and the same day the one-GPU overlay’s llama service was started alone with Compose and answered its health check with both settings in place; the two-GPU overlay and the full stack were not started with them, so if a service fails to start, remove those lines and say so), and sets three variables on Open WebUI: <code>OPENAI_API_BASE_URLS=http://llama:8080/v1</code> (the OpenAI-compatible address of the llama.cpp server, using the service name as the host name), <code>OPENAI_API_KEYS</code>, a placeholder key because the local server does not check it, and <code>ENABLE_PERSISTENT_CONFIG=False</code>, which makes those settings take effect even if the data volume already stores older connection settings; the same reference says that with it off, environment variables take precedence and changes made in the admin screens are lost on restart. <strong>That reopens sign-ups unless the overlay closes them</strong>, so the course measured it (v0.11.4, 2026-12-14, throwaway volume, Open WebUI alone). With <code>ENABLE_PERSISTENT_CONFIG=False</code> and nothing else, the administrator created from the two variables still signed in (200), but after a container restart a sign-up for a second account was accepted (HTTP 200, role <code>pending</code>, an account an administrator has not approved). With <code>ENABLE_SIGNUP: "False"</code> also set, a sign-up stayed refused (403) after a restart and the administrator still signed in (200). Both overlay files therefore set <code>ENABLE_SIGNUP: "False"</code> themselves; expect other browser edits to connection settings not to persist either. The file refuses to start without two values: <code>GPU_A</code> (the GPU UUID or index this lab may use, from <code>nvidia-smi -L</code>) and <code>MODEL_FILE</code> (the exact GGUF file name inside <code>MODELS_DIR</code>). The base file also refuses to start without <code>MODELS_DIR</code> (the host folder that holds the model file, mounted read-only): there is no default, because a default <code>./models</code> would be read relative to the <code>exercises/</code> folder, not your current folder, and would mount an empty folder. Without it Compose stops with “required variable MODELS_DIR is missing a value”, so export it as the command below does. Ollama stays in the base file, idle, so you can compare. The image digest is the one recorded in Lab B (build b10920, pulled 12 September 2026). The overlay needs an NVIDIA GPU, and it is the course’s route for serving llama.cpp from an NVIDIA card on Linux and WSL2: nothing has to be compiled, and the overlay’s settings (every layer on the card, an 8,192-token context, one request at a time, <code>127.0.0.1:8080</code>) are the single-card lane’s. If you keep <code>sudo</code> instead of the docker group, every command in the block below needs <code>sudo --preserve-env=WEBUI_SECRET_KEY,WEBUI_ADMIN_EMAIL,WEBUI_ADMIN_PASSWORD,GPU_A,MODELS_DIR,MODEL_FILE docker compose …</code>. On a Mac, run <code>llama-server</code> natively as in your lane, then in Open WebUI add a connection to <code>http://host.docker.internal:8080/v1</code> by hand (not run by the course). On Linux or WSL2 without an NVIDIA card, a native llama-server on <code>127.0.0.1</code> is out of the container’s reach for the same reason as a native Ollama, so stay with the Ollama route there.</p>' +
      codeBlock('Start Open WebUI with a llama.cpp backend (NVIDIA overlay)', [
        'export WEBUI_SECRET_KEY="$(openssl rand -hex 32)"',
        'export WEBUI_ADMIN_EMAIL="lab@example.invalid" WEBUI_ADMIN_PASSWORD="$(openssl rand -hex 16)"   # applies only while the volume has no accounts',
        'export GPU_A="GPU-<uuid-from-nvidia-smi--L>" MODELS_DIR="$PWD/models" MODEL_FILE="qwen2.5-coder-7b-instruct-q4_k_m.gguf"',
        'docker compose -f exercises/compose.yaml -f exercises/compose.llama-1gpu.yaml up -d',
        'docker compose -f exercises/compose.yaml -f exercises/compose.llama-1gpu.yaml ps',
        '',
        '# Representative output (not captured from a real run):',
        '# NAME                    SERVICE      STATUS                    PORTS',
        '# exercises-llama-1       llama        Up 2 minutes (healthy)    127.0.0.1:8080->8080/tcp',
        '# exercises-open-webui-1  open-webui   Up 2 minutes (healthy)    127.0.0.1:3000->8080/tcp',
        '# exercises-ollama-1      ollama       Up 2 minutes              127.0.0.1:11434->11434/tcp',
        '',
        '# Success check: both new services say healthy, then curl http://127.0.0.1:8080/health returns {"status":"ok"},',
        '# and in Open WebUI the model list shows the GGUF file name. Every port shows 127.0.0.1.',
        '# Failure mode: "required variable GPU_A is missing a value" (or MODEL_FILE, or MODELS_DIR): export the variable, then rerun.',
        '# Failure mode: llama stays "starting" for minutes: a large model is still loading (the check allows a few minutes); read: docker compose logs llama',
        '# Failure mode: the model list is empty right after the start: llama is still loading the model and Open WebUI does not wait for it. Wait for llama to say (healthy), then refresh the page.',
        '# Failure mode: the list is still empty when llama is healthy: confirm OPENAI_API_BASE_URLS in the Open WebUI container and that ENABLE_PERSISTENT_CONFIG is False.',
        '# In a new terminal, export WEBUI_SECRET_KEY, WEBUI_ADMIN_EMAIL, WEBUI_ADMIN_PASSWORD (any non-empty value), GPU_A, MODEL_FILE and MODELS_DIR again first: Compose reads the whole file for every command, down included.',
        '# Cleanup: docker compose -f exercises/compose.yaml -f exercises/compose.llama-1gpu.yaml down   (no -v: volumes keep your data)'
      ].join('\n')) +
      '<p>The two-card overlay <code>exercises/compose.llama-2gpu.yaml</code> works the same way with <code>GPU_B</code> and an optional <code>TENSOR_SPLIT</code> ratio such as <code>1,1</code>; use it only with the dual-card lane. If the port check moved a port, Compose takes it from <code>exercises/.env</code> by itself (adding <code>--env-file exercises/.env</code> only makes that explicit): both overlays publish the llama.cpp server on <code>${LLAMA_PORT:-8080}</code> on the host and keep 8080 inside the container. The output above is representative, not captured for this lesson. What the course owner did capture on 2026-11-21 (Open WebUI v0.11.4, an RTX 5090 machine): both the Ollama and the llama.cpp backends started, and from inside the Open WebUI container a request to the backend answered, with <code>{"status":"ok"}</code> from llama-server&rsquo;s health route. Creating the first account and reading the model list in the browser are manual steps that were not run, so the browser-side success check above is unverified; the course’s validation record lists which steps the course owner ran on real hardware.</p>' +
      '<p><strong>Leave the endpoint running.</strong> You now have a working Ollama on <code>127.0.0.1:11434</code> (or the <code>OLLAMA_PORT</code> in <code>exercises/.env</code>, if another program held 11434) that answers to <code>lab-model</code> (on Linux and WSL2, the Compose service from this lab; on a Mac, the native Ollama from Lab A), optionally llama-server on port 8080 from Lab B, and the port tool. If you ran <code>down</code>, start the Compose lab again before the gateway labs: export <code>WEBUI_SECRET_KEY</code>, <code>WEBUI_ADMIN_EMAIL</code>, <code>WEBUI_ADMIN_PASSWORD</code> (any non-empty value now) and <code>MODELS_DIR</code> again first, because Compose reads the whole file even when it starts one service; the imported <code>lab-model</code> survives in the <code>ollama-models</code> volume. One more lesson (Lab D) remains in this module; after it, the gateway labs module sends direct requests to that Ollama and then puts a gateway in front of it.</p>',
    callout: {
      type: 'danger',
      title: 'Persistent-data deletion is intentionally absent',
      body: 'docker compose down preserves named volumes. Adding -v, running docker volume rm, or deleting the host data directory can permanently erase accounts, chat history, settings, and downloaded models. Back up and resolve exact volume names before any intentional deletion.'
    }
  });

  var webUiIndex = firstRun.sections.findIndex(function (section) { return section.id === 'open-webui-compose-lab'; });
  firstRun.sections.splice(webUiIndex + 1, 0, {
    id: 'vllm-other-hosting-paths', reviewedAt: '2026-11-15',
    title: 'Lab D: recognize when vLLM or another hosting path fits',
    body: '<p><strong>vLLM</strong> is aimed at throughput-oriented GPU serving. It exposes OpenAI-compatible HTTP endpoints. Its scheduler can use <strong>continuous batching</strong>: between generation steps, finished requests leave a batch and waiting requests can join, which helps keep a GPU busy when clients have different prompt and answer lengths. That makes it a different starting point from a CPU-first llama.cpp run or a convenience-first Ollama desktop workflow. The following Docker shape assumes a working NVIDIA driver and <strong>NVIDIA Container Toolkit</strong>, the helper software that lets Docker grant a container controlled access to an NVIDIA GPU. It uses a public model so no download token needs to be placed in the example.</p><p><strong>This lab is a read-through. The course has not run it.</strong> The course has not pulled a vLLM image (about 10 GB), has no version or digest of its own to give you, and shows no captured output here; every vLLM statement below is what the vLLM documentation says, labelled with the date it was read. Read the commands to recognise the shape. Run them only on a Linux or WSL2 machine with an NVIDIA card and the toolkit from the tools-and-route lesson, and only after you choose and record a pin yourself: read the vLLM release notes, run <code>docker buildx imagetools inspect vllm/vllm-openai:&lt;release-tag&gt;</code> and copy the <code>sha256:</code> value from its <code>Digest:</code> line, confirm it on the publisher’s Docker Hub page, write it down with the date, and use <code>vllm/vllm-openai:&lt;release-tag&gt;@sha256:&lt;the-digest-you-recorded&gt;</code>; then check the pulled bytes as Lab B showed. Check the model license, required memory, and supported architecture first. On a Mac or a machine without an NVIDIA card, read this lab and do not run it: vLLM’s GPU image needs CUDA, and macOS Docker cannot pass a GPU into a container.</p>' +
      codeBlock('vLLM GPU server (read-through; not run by the course): local port and placeholders you must pin yourself', [
        'docker run --rm --name vllm-server \\',
        '  --gpus all \\',
        '  --ipc=host \\',
        '  -p 127.0.0.1:8000:8000 \\',
        '  -v ~/.cache/huggingface:/root/.cache/huggingface \\',
        '  vllm/vllm-openai:<release-tag>@sha256:<the-digest-you-recorded> \\',
        '  --model <public-model-id>'
      ].join('\n')) +
      '<p><strong>Usage statistics.</strong> vLLM sends anonymous usage statistics by default (documented on vLLM’s own usage-statistics page, which the course reviewed on 2026-12-14; not run by the course here). Setting <code>VLLM_NO_USAGE_STATS=1</code> or <code>DO_NOT_TRACK=1</code> in the container’s environment turns them off, for example with <code>-e VLLM_NO_USAGE_STATS=1</code> added to the <code>docker run</code> command.</p>' +
      '<p>The cache mount keeps downloaded weights on the host, so <code>--rm</code> does not discard several gigabytes on every restart; without it each run downloads the model again. <code>--gpus all</code> grants access to all detected GPUs; narrow device access when the deployment does not need them all. <strong>Inter-process communication (IPC)</strong> is operating-system support for processes that exchange shared data. <code>--ipc=host</code> shares the host’s IPC namespace and weakens isolation, so understand why the current vLLM deployment guide uses it before copying this pattern into a multi-tenant host. As checked in the vLLM Docker guide on 3 October 2026, the CUDA image’s example passes the model with <code>--model</code>, and the image runs as root by default for backward compatibility while also supporting a built-in non-root user (numeric user ID 2000, group 0) selected with <code>--user</code>, with caches under <code>/home/vllm</code> instead of <code>/root</code>. The page showing these details (the “latest developer preview” docs, footer dated 11 August 2026) was re-read on 15 November 2026. Both details are version-sensitive: re-read the guide for your release, and prefer its current example if it differs. Move to that non-root path only after making cache mounts writable to the documented user; never solve permission errors with world-writable directories.</p>' +
      '<p>vLLM loads its own full-precision or supported-quantization model files from Hugging Face, so it follows the same memory arithmetic as the model-size lesson with the file size taken from that format; a model that does not fit in VRAM will not start.</p>' +
      '<p><strong>Worked memory example.</strong> The lab model family Qwen2.5-Coder-7B-Instruct has about 7.62 billion parameters. In BF16 (a 16-bit number format, 2 bytes per weight) the weights alone are 7.62 × 10⁹ × 2 = 15.24 GB, more than the 4.68 GB Q4_K_M file the other labs use. Add the cache for an 8,192-token window, 57,344 × 8,192 = 469,762,048 bytes (0.47 GB), and the course’s 0.75 GB overhead, and the total is about 16.5 GB. A 24 GB card holds that; a 12 GB or 16 GB card does not. On those cards use a 4-bit build that vLLM supports, or stay with llama.cpp.</p>' +
      '<p><strong>Three vLLM settings that differ from the other labs.</strong> These were read on the vLLM serve-argument and security pages on 15 November 2026 (development-preview docs; flag defaults change between releases, so run <code>vllm serve --help</code> on your version). (1) <code>--gpu-memory-utilization</code> sets the fraction of GPU memory the server may claim, and by default vLLM claims most of the card for itself when it starts, whether or not the model needs it. Stop Ollama or llama.cpp first (<code>ollama stop lab-model</code>, <code>docker compose -f exercises/compose.yaml down</code> in a shell where <code>WEBUI_SECRET_KEY</code>, <code>WEBUI_ADMIN_EMAIL</code>, <code>WEBUI_ADMIN_PASSWORD</code> and <code>MODELS_DIR</code> are exported; start them again before the gateway labs), or two servers fight over one card. The documentation says an explicit value is a hard cap on everything the instance uses and suggests leaving it unset unless you need to leave headroom. (2) <code>--max-model-len</code> is vLLM’s version of <code>--ctx-size</code>: the longest prompt plus answer in tokens, derived from the model’s configuration if you leave it out. Set it small (for example 8192) to shrink the cache you need. (3) <code>--api-key</code> makes the server require a key, but the security page says it applies only to paths starting with <code>/v1</code>, <code>/v2</code>, <code>/inference</code>, and <code>/cohere</code>, and lists other paths, such as <code>/metrics</code> and <code>/tokenize</code>, as needing no key. A key is not the whole fence: keep the published port on <code>127.0.0.1</code> as in the command above, and for shared use put a reverse proxy that allows only the paths you intend in front of it.</p>' +
      '<p><strong>Failure mode.</strong> The server exits while starting with an out-of-memory error: the model plus cache did not fit, or another process holds the card. Free the card, lower <code>--max-model-len</code>, or choose a smaller or 4-bit model; the documentation also says to remove an explicit memory fraction and let vLLM measure again if a start fails after the hardware or neighbours changed. The exact message wording varies by version, so read the last lines of the container log.</p>' +
      '<p>The request below shows the shape of a call to vLLM’s OpenAI-compatible endpoint; the course has no captured reply to show, so none is printed.</p>' +
      codeBlock('Call the compatible chat endpoint with visible test data (read-through; not run by the course)', [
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
      '<p><strong>Practical decision example:</strong> one developer testing a 4-bit GGUF on a CPU laptop should start with llama.cpp or an Ollama-supported model, not vLLM. A team serving a supported full-precision or quantized model from a suitably sized GPU to many internal clients should benchmark vLLM. An Apple-silicon experiment may fit MLX or an MLX-backed application. A desktop user wanting a graphical model catalogue and local server may evaluate LM Studio. A team requiring one policy endpoint across several servers may add LiteLLM. A multi-backend OpenAI-compatible local service may evaluate LocalAI. In every case, verify exact format, architecture, backend, API, license, privacy, and security behavior; these names are not drop-in synonyms.</p><p>Re-check the current ' + officialLink('https://docs.vllm.ai/en/latest/deployment/docker/', 'vLLM Docker deployment guide') + ' and ' + officialLink('https://docs.vllm.ai/en/latest/serving/openai_compatible_server.html', 'supported OpenAI-compatible endpoints') + ' before deployment.</p>' +
      '<p><strong>What you have now, and what comes next.</strong> You can start a model server natively or in a container, check what is listening, read real request and response fields, and connect a browser interface to it, all with loopback binds and pinned images; vLLM you have read about, not run. The next module, the gateway labs, keeps the Ollama that answers to <code>lab-model</code> running (on Linux and WSL2 the Compose service from Lab C, on a Mac the native one) and adds the pieces that sit in front of a server: first two direct requests (a streamed answer and a schema-constrained answer), then one gateway that routes, caches, sets reasoning levels, and keeps conversation sessions. Leave that Ollama running, and keep the Docker commands from these labs at hand, because the gateway itself runs in a container.</p>',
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
    id: 'hosting-operations-checklist', reviewedAt: '2026-11-22',
    title: 'Operate the lab: prove what is listening, limit it, and recover cleanly',
    body: '<p>A successful browser page proves only that one process answered. Operate each layer separately. Record the exact image or binary version, model revision and digest, command or Compose file, host hardware, port binding, and test request. Check health before generation, bound request bytes and output tokens, set timeouts, propagate cancellation, limit concurrency, and inspect memory. Logs should contain request IDs, timing, status, and model identity—not full sensitive prompts, authorization headers, secret environment values, or private reasoning traces.</p>' +
      codeBlock('Non-destructive inspection commands', [
        '# From the folder that holds the course lab files’ exercises folder (add --env-file exercises/.env if you moved ports).',
        '# On Windows, run these in your WSL2 Ubuntu terminal.',
        '# Run them in the shell where the Compose lab exported WEBUI_SECRET_KEY, WEBUI_ADMIN_EMAIL, WEBUI_ADMIN_PASSWORD and MODELS_DIR; without any of them, Compose stops with a missing-value error.',
        'docker compose -f exercises/compose.yaml ps',
        'docker compose -f exercises/compose.yaml logs --tail 100 ollama open-webui',
        'docker ps --format "table {{.Names}}\\t{{.Status}}\\t{{.Ports}}"',
        'curl --fail --silent --show-error http://127.0.0.1:11434/api/tags',
        'curl --fail --silent --show-error http://127.0.0.1:8080/health',
        '',
        '# Which addresses are listening? Linux and WSL2 first; macOS second:',
        'ss -ltnp',
        'lsof -nP -iTCP -sTCP:LISTEN',
        '',
        '# Representative lines (not captured; columns vary):',
        '#   LISTEN 0 4096 127.0.0.1:3000  0.0.0.0:*     <- loopback only: good',
        '#   LISTEN 0 4096   0.0.0.0:11434 0.0.0.0:*     <- every interface: another machine may reach it',
        '# Read the local address: 127.0.0.1:<port> is loopback only; 0.0.0.0:<port>, *:<port>, or [::]:<port> is every interface.',
        '# docker ps shows the same thing in its Ports column: 127.0.0.1:3000->8080/tcp is loopback; 0.0.0.0:3000->8080/tcp is not.',
        '',
        '# End of session only (the later lessons of this module start servers again): stop the Compose lab while preserving',
        '# named volumes (adding -v would delete the named volumes, including chat history and downloaded models):',
        'docker compose -f exercises/compose.yaml down'
      ].join('\n')) +
      '<p><strong>Practical failure example:</strong> the browser shows “model unavailable.” First, <code>docker compose ps</code> shows whether both containers run. Next, logs show whether Open WebUI tried <code>http://ollama:11434</code>. Then <code>/api/tags</code> shows whether Ollama responds and which tags exist. This checks process → network name → API → model inventory in order. Randomly reinstalling the UI would skip the measured boundary that failed.</p><p>Before serving other people, create a threat model. Include malicious prompts, prompt injection in retrieved documents, oversized inputs, and denial of service. Also include unauthorized model or tool access, extension compromise, model and image substitution, secret leakage, chat-history disclosure. Finally include unsafe generated commands, outbound data transfer, and backup theft. Containers reduce some accidental conflicts, but they share the host <strong>kernel</strong>, the core operating-system code that controls processes, memory, devices, and access. Rootless Docker or a non-root container can reduce impact; neither makes untrusted code harmless.</p>',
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
