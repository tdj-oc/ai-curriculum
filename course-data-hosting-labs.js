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

  var firstRun = moduleById('first-local-model');
  firstRun.duration = '150 min';
  firstRun.objectives.push('Start and inspect Ollama, llama.cpp, Open WebUI, and vLLM examples');
  firstRun.objectives.push('Apply safe local defaults before considering shared or remote access');

  var prerequisitesIndex = firstRun.sections.findIndex(function (section) { return section.id === 'prerequisites'; });
  firstRun.sections.splice(prerequisitesIndex + 1, 0, {
    id: 'hosting-safety-contract',
    title: 'Read this safety and version contract before copying commands',
    body: '<p>These are <strong>learning deployments</strong>, not a claim of production readiness. The command shapes were checked against the official project documentation on <strong>30 August 2026</strong>, but images, flags, hardware support, model tags, and licensing can change. First inspect the installed version and its <code>--help</code> output. Replace every value inside angle brackets, such as <code>&lt;model-tag&gt;</code>, before running a command. Pin an exact version or image digest once you want a repeatable system.</p><p><strong>Local</strong> describes where a process runs; it does not automatically mean private, offline, trusted, or safe. A local application can still call cloud models, download code, use plugins, log prompts, expose a port, or store chats in an unencrypted volume. Treat model files, container images, extensions, tools, and “trust remote code” options as software supply-chain inputs. Review their source, license, revision, digest or signature, permissions, and outbound connections.</p><p><strong>Practical example:</strong> Docker’s short form <code>-p 3000:8080</code> normally publishes the host port on every host address. The examples instead use <code>-p 127.0.0.1:3000:8080</code>, which asks Docker to make the service reachable only through IPv4 loopback. The Ollama local API does not require authentication, so loopback is a safety requirement for this lab, not cosmetic formatting.</p>',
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
    id: 'ollama-hosting-lab',
    title: 'Lab A: run Ollama, then inspect real request and response data',
    body: '<p><strong>Ollama</strong> combines a model manager, a runtime, a command-line interface, and a local HTTP API. A <strong>model tag</strong> names a model build in Ollama’s library. Pulling downloads bytes; running loads a supported model and starts an interactive conversation. The list and process commands let you distinguish “downloaded on disk” from “currently loaded in memory.” Use a small instruct model whose license and memory needs you have reviewed.</p><p>An official desktop installation normally starts the Ollama server for you. If your installation does not manage a background service, run <code>ollama serve</code> in a dedicated terminal and leave that process running, then enter the commands below in a second terminal. Do not start a second server if port 11434 is already owned by the expected Ollama process.</p>' +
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
    id: 'llama-cpp-hosting-lab',
    title: 'Lab B: serve one GGUF with llama.cpp natively or in Docker',
    body: '<p><strong>llama.cpp</strong> is a portable model runtime. <strong>GGUF</strong> is a model-file container commonly used in its ecosystem; the file still needs the correct architecture, tokenizer metadata, chat template, and a supported quantization. <code>llama-server</code> is the long-running HTTP server program. The <code>-m</code> flag selects a model path, <code>-c 4096</code> sets a 4,096-token context limit for this example, and binding to <code>127.0.0.1</code> keeps the native server local to the machine.</p>' +
      codeBlock('Native llama.cpp server: replace the model filename', [
        './llama-server \\',
        '  -m ./models/<model-file>.gguf \\',
        '  -c 4096 \\',
        '  --host 127.0.0.1 \\',
        '  --port 8080'
      ].join('\n')) +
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
      '<p>For an NVIDIA build, select the project’s matching CUDA server image and add GPU access only after the NVIDIA container runtime is installed and verified. Grant only the devices required; do not add <code>--privileged</code> as a troubleshooting shortcut. Re-check the ' + officialLink('https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md', 'official llama.cpp server guide') + ' and ' + officialLink('https://github.com/ggml-org/llama.cpp/blob/master/docs/docker.md', 'Docker image guide') + ' because image tags and binary names evolve.</p>',
    callout: {
      type: 'warning',
      title: 'Model files and generated JSON remain untrusted',
      body: 'Verify model provenance and license before loading it. Keep the model mount read-only. A prompt requesting JSON does not enforce JSON; validate type, allowed fields, size, and values in trusted client code.'
    }
  });

  var llamaIndex = firstRun.sections.findIndex(function (section) { return section.id === 'llama-cpp-hosting-lab'; });
  firstRun.sections.splice(llamaIndex + 1, 0, {
    id: 'open-webui-compose-lab',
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
    id: 'vllm-other-hosting-paths',
    title: 'Lab D: recognize when vLLM or another hosting path fits',
    body: '<p><strong>vLLM</strong> is aimed at throughput-oriented GPU serving. It exposes OpenAI-compatible HTTP endpoints. Its scheduler can use <strong>continuous batching</strong>: between generation steps, finished requests leave a batch and waiting requests can join, which helps keep a GPU busy when clients have different prompt and answer lengths. That makes it a different starting point from a CPU-first llama.cpp run or a convenience-first Ollama desktop workflow. The following Docker shape assumes a working NVIDIA driver and <strong>NVIDIA Container Toolkit</strong>, the helper software that lets Docker grant a container controlled access to an NVIDIA GPU. It uses a public model so no download token needs to be placed in the example. Replace both placeholders after checking the model license, required memory, supported architecture, and a current vLLM release.</p>' +
      codeBlock('vLLM GPU server: local port and deliberately pinned placeholders', [
        'docker run --rm --name vllm-server \\',
        '  --gpus all \\',
        '  --ipc=host \\',
        '  -p 127.0.0.1:8000:8000 \\',
        '  vllm/vllm-openai:<pinned-version-or-digest> \\',
        '  --model <public-model-id>'
      ].join('\n')) +
      '<p><code>--gpus all</code> grants access to all detected GPUs; narrow device access when the deployment does not need them all. <strong>Inter-process communication (IPC)</strong> is operating-system support for processes that exchange shared data. <code>--ipc=host</code> shares the host’s IPC namespace and weakens isolation, so understand why the current vLLM deployment guide uses it before copying this pattern into a multi-tenant host. Current vLLM images run as root by default for compatibility but document a built-in user with numeric user ID 2000. Move to that non-root path only after making cache mounts writable to the documented user; never solve permission errors with world-writable directories.</p>' +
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
    id: 'hosting-operations-checklist',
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
