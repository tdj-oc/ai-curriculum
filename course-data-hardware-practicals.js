/* Hardware-specific local-model practice lanes with shared UI and harness work. */
(function () {
  'use strict';

  var course = window.LOCAL_AI_COURSE;
  if (!course || !Array.isArray(course.modules)) throw new Error('Load the hosting labs before course-data-hardware-practicals.js');

  function moduleById(id) {
    var module = course.modules.find(function (candidate) { return candidate.id === id; });
    if (!module) throw new Error('Missing module for hardware practical: ' + id);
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

  var firstRun = moduleById('first-local-model');
  firstRun.duration = '330 min';
  firstRun.objectives.push('Choose a model size for one NVIDIA GPU, two 24 GB NVIDIA GPUs, or an Apple-silicon Mac mini');
  firstRun.objectives.push('Connect one verified local model to Open WebUI and a coding harness without exposing an unauthenticated endpoint');
  firstRun.objectives.push('Build and test a small program with local inference, then record enough evidence to reproduce the run');

  var installAnchor = firstRun.sections.findIndex(function (section) { return section.id === 'hosting-safety-contract'; });
  firstRun.sections.splice(installAnchor + 1, 0, {
    id: 'runtime-installation-check', reviewedAt: '2026-08-30',
    title: 'Install Ollama and llama.cpp from reviewed sources',
    body: '<p><strong>Installation</strong> places a program and its libraries on the machine. A <strong>signed installer</strong> is a package carrying a publisher identity that the operating system can verify. A <strong>source build</strong> compiles human-readable source code into a binary for the current machine. <strong>CMake</strong> is the build-configuration tool used by llama.cpp; it checks compilers and libraries, then generates the platform’s build files. Installation is a supply-chain boundary, so record the download URL, version or full source commit, publisher, signature or digest where supplied, and the date reviewed.</p><p>For Ollama, use the ' + officialLink('https://docs.ollama.com/quickstart', 'official quickstart') + ' to reach the current Windows, macOS, or Linux package. On Windows and macOS, inspect the operating system’s publisher/signature prompt before allowing installation. On Linux, do not pipe a changing network script directly into a privileged shell for this course. Download and read the current official installation method first, understand the paths and service account it changes, and follow the organization’s package policy. After any platform install, run the same non-destructive checks below.</p>' +
      codeBlock('Verify the Ollama process and its local API', [
        'ollama --version',
        'ollama ps',
        'curl --fail --silent --show-error http://127.0.0.1:11434/api/tags',
        '',
        '# Representative meaning:',
        '# a version is printed; no unexpected model is loaded; and /api/tags returns JSON.',
        '# Connection refused means the expected server is not running on loopback.'
      ].join('\n')) +
      '<p>For llama.cpp, either select a reviewed prebuilt archive from the project’s official GitHub Releases page and verify its published digest, or build a pinned source commit. A compiler translates C/C++ source into machine code. NVIDIA builds also need a compatible NVIDIA driver and CUDA toolkit. On macOS, Metal is enabled by default in the current build system. Windows source builds need the documented Visual Studio C++ and CMake tools and should run from a Developer PowerShell.</p>' +
      codeBlock('Pin the source before compiling', [
        'git clone https://github.com/ggml-org/llama.cpp',
        'cd llama.cpp',
        'git checkout --detach <reviewed-full-commit>',
        'git rev-parse HEAD',
        '',
        '# The printed full commit must exactly match the reviewed commit.'
      ].join('\n')) +
      codeBlock('Configure and build for an NVIDIA card', [
        'cmake -B build -DGGML_CUDA=ON -DCMAKE_BUILD_TYPE=Release',
        'cmake --build build --config Release -j <safe-job-count>',
        './build/bin/llama-server --version',
        '',
        '# On Windows, the binary is commonly .\\build\\bin\\Release\\llama-server.exe.'
      ].join('\n')) +
      codeBlock('Configure and build on Apple silicon', [
        'cmake -B build -DCMAKE_BUILD_TYPE=Release',
        'cmake --build build --config Release -j <safe-job-count>',
        './build/bin/llama-server --version',
        './build/bin/llama-server --list-devices',
        '',
        '# The device list should include the Metal backend on a supported native build.'
      ].join('\n')) +
      '<p><code>&lt;safe-job-count&gt;</code> is the number of compilation tasks allowed at once; choose a modest value such as half the available CPU threads when memory or thermals are constrained. If CMake reports that it cannot find a compiler, CUDA toolkit, or Metal-capable target, fix that named prerequisite rather than disabling checks. Do not download a random binary from a forum, run an unreviewed install script as administrator, or grant broad antivirus exclusions to make a build succeed.</p>',
    callout: {
      type: 'warning',
      title: 'The commands were reviewed on 30 August 2026',
      body: 'Re-read the current official installation and llama.cpp build guides before running them. Pin a release or full commit and keep the old working binary until the new one passes version, device, health, model, and shutdown checks.'
    },
    table: {
      headers: ['Platform', 'Ollama path', 'llama.cpp path', 'First failure boundary'],
      rows: [
        ['Windows', 'Official signed application; check publisher', 'Reviewed archive or Visual Studio Developer PowerShell build', 'PATH, service state, driver, CUDA toolkit, compiler'],
        ['Linux + NVIDIA', 'Reviewed official/package-policy install', 'CMake with GGML_CUDA=ON', 'Service account, device permission, driver/toolkit, compiler'],
        ['macOS + Apple silicon', 'Official signed application', 'Native CMake build; Metal currently enabled by default', 'Architecture, signature, command path, Metal device list']
      ]
    }
  });

  var laneAnchor = firstRun.sections.findIndex(function (section) { return section.id === 'runtime-artifact'; });
  firstRun.sections.splice(laneAnchor + 1, 0,
    {
      id: 'hardware-track-map', reviewedAt: '2026-09-02',
      title: 'Choose one hardware lane; do not complete all three',
      body: '<p>A <strong>hardware lane</strong> is one route through the next three lessons. Choose the row matching the machine you can actually use, complete both the Ollama and llama.cpp checks in that lane, and then skip to the shared Open WebUI and Pi lessons. The model family is <strong>Qwen2.5-Coder-Instruct</strong>, a public instruction-following code-model family published by Qwen on Hugging Face. <strong>Hugging Face</strong> is a model and dataset hosting platform; a repository page supplies files, version history, metadata, and a license, but the learner must still verify the exact revision and downloaded bytes. Start with the ' + officialLink('https://huggingface.co/Qwen/Qwen2.5-Coder-32B-Instruct-GGUF', 'Qwen publisher’s GGUF repository') + ' and select the matching 7B, 14B, or 32B repository from the same publisher.</p><p>The labels <strong>7B</strong>, <strong>14B</strong>, and <strong>32B</strong> are approximate parameter counts in billions. <strong>Q4_K_M</strong> and <strong>Q8_0</strong> name GGUF quantization recipes. In this practical, Q4_K_M is the smaller four-bit choice and Q8_0 is the larger eight-bit choice. File size is only a starting point: the runtime also needs memory for context, key/value cache, temporary workspaces, display use, other processes, and sometimes a copy in system memory.</p><p>The command blocks use a trailing backslash to continue one command in Bash on Linux or zsh on macOS. In Windows PowerShell, put the flags on one line or replace each trailing backslash with PowerShell’s backtick continuation character. PowerShell sets a process environment variable with <code>$env:NAME=&quot;value&quot;</code>, whereas Bash and zsh use <code>NAME=value command</code>.</p><p><strong>Practical example:</strong> capacity planning. the publisher lists the 32B Q4_K_M GGUF at about 19.9 GB. A 32 GB graphics card therefore has roughly 12 GB left before runtime allocations, but it does <em>not</em> have a guaranteed 12 GB context budget. Start with one request and an 8,192-token context, observe peak memory, and increase only from evidence. All model-to-hardware matches below are conservative starting estimates—not benchmark promises or proof of quality.</p>' +
      '<p><strong>Download and verify the GGUF once, before any lane:</strong> the llama.cpp commands in every lane expect a file in <code>./models/</code>. Use the publisher repository and the full commit revision you recorded, download only the quantization your lane needs, verify it against that pinned revision, and record the local hash beside the revision. Compare the hash with the value shown on the publisher’s file page when one is listed; a hash you computed yourself only proves that the file did not change after download.</p>' +
      codeBlock('Pinned GGUF download and verification (replace every placeholder)', [
        'hf download <publisher>/<gguf-repository> \\',
        '  --revision <full-commit-sha> \\',
        '  --include "*<quantization>*.gguf" \\',
        '  --local-dir ./models',
        'hf cache verify <publisher>/<gguf-repository> \\',
        '  --revision <full-commit-sha> --local-dir ./models',
        'sha256sum ./models/*.gguf   # macOS: shasum -a 256 ./models/*.gguf',
        '# Expected: verify reports the selected file as matching; files excluded by --include are listed as missing, which is expected.',
        '# Failure mode: a hash mismatch or a partial download means stop, delete the file, and download it again.'
      ].join('\n')),
      table: {
        headers: ['Available machine', 'Start with', 'Why this is a useful first fit', 'Then continue at'],
        rows: [
          ['RTX 5070 (12 GB)', 'Qwen2.5-Coder 7B Instruct, Q4_K_M (about 4.68 GB)', 'Leaves room for an 8k context and desktop use while teaching the complete stack', 'Single NVIDIA card'],
          ['RTX 5070 Ti (16 GB)', 'Qwen2.5-Coder 14B Instruct, Q4_K_M (about 8.99 GB)', 'Uses the larger card without beginning near its absolute limit', 'Single NVIDIA card'],
          ['RTX 5090 (32 GB)', 'Qwen2.5-Coder 32B Instruct, Q4_K_M (about 19.9 GB)', 'Fits the published artifact with meaningful runtime headroom', 'Single NVIDIA card'],
          ['2× RTX 3090 or 3090 Ti (24 GB each)', 'Qwen2.5-Coder 32B Instruct, Q8_0 (about 34.8 GB)', 'The artifact cannot fit on either card alone, so the split is observable', 'Two NVIDIA cards'],
          ['Mac mini with 24 or 32 GB unified memory', 'Qwen2.5-Coder 14B Instruct, Q4_K_M (about 8.99 GB)', 'Leaves memory for macOS, applications, context, and runtime work', 'Mac mini'],
          ['Mac mini with 48 or 64 GB unified memory', 'Qwen2.5-Coder 32B Instruct, Q4_K_M (about 19.9 GB)', 'Uses the larger shared pool without treating all memory as model capacity', 'Mac mini']
        ]
      },
      callout: {
        type: 'warning',
        title: 'Review the model card, license, revision, and files before download',
        body: 'A well-known repository is not a blanket trust decision. Use the Qwen publisher repository, record its full commit revision, inspect the file list and license, avoid executable remote code for this GGUF path, and calculate a local SHA-256 after download. Re-check sizes and commands because repositories and runtimes can change.'
      }
    },
    {
      id: 'single-nvidia-track', reviewedAt: '2026-08-30',
      title: 'Hardware lane A: one RTX 5090, 5070 Ti, or 5070',
      body: '<p><strong>Video random-access memory (VRAM)</strong> is the memory physically attached to a discrete graphics processing unit (GPU). NVIDIA lists 32 GB for the RTX 5090, 16 GB for the RTX 5070 Ti, and 12 GB for the RTX 5070. Check the current ' + officialLink('https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5090/', 'RTX 5090 specifications') + ' and ' + officialLink('https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5070-family/', 'RTX 5070 family specifications') + ' for the exact shipping card. A model that fits as a file can still run out of VRAM after the context and temporary buffers are allocated. This lane uses one model, one request at a time, and an 8,192-token context so the first measurement has a clear cause.</p>' +
        codeBlock('Inventory the NVIDIA card before choosing a model', [
          'nvidia-smi --query-gpu=name,uuid,memory.total,memory.free,driver_version --format=csv',
          './llama-server --list-devices',
          '',
          '# Representative shape; your values will differ:',
          '# name, uuid, memory.total [MiB], memory.free [MiB], driver_version',
          '# NVIDIA GeForce RTX 5070 Ti, GPU-..., 16303 MiB, 15420 MiB, ...'
        ].join('\n')) +
        '<p>Use the model choice from the preceding table. The <code>hf.co/owner/repository:quantization</code> form tells Ollama to obtain a GGUF from its Hugging Face repository. Replace <code>&lt;7B-or-14B-or-32B&gt;</code> with exactly one size. The repository page remains the source for the revision, license, file size, and hash record.</p>' +
        codeBlock('Ollama on one NVIDIA GPU', [
          'ollama --version',
          'ollama run hf.co/Qwen/Qwen2.5-Coder-<7B-or-14B-or-32B>-Instruct-GGUF:Q4_K_M \\',
          '  "Return one JSON object with keys runtime and gpu."',
          'ollama ps',
          '',
          '# Representative check, not guaranteed wording:',
          '# NAME ... PROCESSOR ... UNTIL',
          '# ... 100% GPU ...'
        ].join('\n')) +
        '<p><strong>Interpretation:</strong> <code>ollama ps</code> should show GPU processing rather than an unexpected CPU-only fallback. The generated JSON may be invalid or factually wrong; validate it separately. If the model fails to load, stop other GPU programs, verify the selected size, and lower context before choosing a more aggressive quantization.</p>' +
        codeBlock('llama.cpp on the same card and equivalent GGUF', [
          './llama-server \\',
          '  -m ./models/<reviewed-model-file>.gguf \\',
          '  --device CUDA0 \\',
          '  --n-gpu-layers all \\',
          '  --ctx-size 8192 \\',
          '  --parallel 1 \\',
          '  --host 127.0.0.1 \\',
          '  --port 8080',
          '',
          '# A healthy startup names CUDA0, loads layers to it, and listens on 127.0.0.1:8080.'
        ].join('\n')) +
        '<p>Open a second terminal and reuse the health and chat requests from Lab B. Record prompt tokens, generated tokens, time to first token, tokens per second, and peak VRAM. Do not compare two cards until model revision, quantization, context, prompt, runtime revision, and power state are the same.</p>',
      callout: {
        type: 'warning',
        title: 'Power, cooling, drivers, and add-in-board specifications vary',
        body: 'Confirm the actual card vendor’s power supply, connector, clearance, and cooling requirements. Do not change power limits or drivers during a baseline run. Stop if connectors overheat, the system becomes unstable, or the GPU repeatedly disappears.'
      }
    },
    {
      id: 'dual-nvidia-track', reviewedAt: '2026-08-30',
      title: 'Hardware lane B: two RTX 3090 or 3090 Ti cards',
      body: '<p>Each RTX 3090 or 3090 Ti has 24 GB of VRAM according to the ' + officialLink('https://www.nvidia.com/en-us/geforce/graphics-cards/30-series/rtx-3090-3090ti/', 'NVIDIA family specifications') + '. Two cards provide two separate 24 GB memory devices, not one automatic 48 GB memory pool. A runtime must deliberately place different model layers or tensor pieces on both cards, and data may cross the PCI Express connection between them. <strong>Layer split</strong> assigns whole neural-network layers to different GPUs. <strong>Tensor split</strong> divides work inside tensors across GPUs; the current ' + officialLink('https://github.com/ggml-org/llama.cpp/blob/master/docs/multi-gpu.md', 'llama.cpp multi-GPU guide') + ' marks its tensor mode experimental. Start with the simpler layer split.</p>' +
        codeBlock('Identify both physical cards and their stable UUIDs', [
          'nvidia-smi -L',
          'nvidia-smi topo -m',
          'nvidia-smi --query-gpu=index,uuid,name,memory.total,memory.free,temperature.gpu,power.draw --format=csv',
          '',
          '# Expect two distinct GPU UUIDs and about 24 GB reported for each card.',
          '# topo -m describes the connection; it does not prove memory is pooled.'
        ].join('\n')) +
        '<p>The publisher lists the Qwen2.5-Coder 32B Q8_0 GGUF at about 34.8 GB, so it cannot fit on one 24 GB device. Ollama normally uses one GPU if the model fits there and spreads a model when it does not. For this controlled lab, <code>CUDA_VISIBLE_DEVICES</code> narrows Ollama to the two recorded GPU UUIDs and <code>OLLAMA_SCHED_SPREAD=1</code> asks its scheduler to spread models across all visible GPUs. These variables must be set on the <em>server process</em>, not only on a client command.</p>' +
        codeBlock('Ollama dual-card server in one terminal', [
          '# Stop any Ollama already listening on 11434 first: sudo systemctl stop ollama (Linux service) or quit the desktop app.',
          '# Otherwise ollama serve fails with: listen tcp 127.0.0.1:11434: bind: address already in use',
          'CUDA_VISIBLE_DEVICES=GPU-<first-uuid>,GPU-<second-uuid> \\',
          'OLLAMA_SCHED_SPREAD=1 \\',
          'OLLAMA_HOST=127.0.0.1:11434 \\',
          'ollama serve'
        ].join('\n')) +
        codeBlock('Equivalent PowerShell server environment on Windows', [
          '$env:CUDA_VISIBLE_DEVICES="GPU-<first-uuid>,GPU-<second-uuid>"',
          '$env:OLLAMA_SCHED_SPREAD="1"',
          '$env:OLLAMA_HOST="127.0.0.1:11434"',
          'ollama serve'
        ].join('\n')) +
        codeBlock('Load and inspect from a second terminal', [
          'ollama run hf.co/Qwen/Qwen2.5-Coder-32B-Instruct-GGUF:Q8_0 \\',
          '  "Return the exact string dual-gpu-ready."',
          'ollama ps',
          'nvidia-smi --query-compute-apps=gpu_uuid,used_memory,process_name --format=csv',
          '',
          '# Passing evidence: the Ollama process owns memory on both recorded UUIDs.'
        ].join('\n')) +
        '<p>If only one card is used, first confirm that the running server inherited both variables, that both UUIDs are correct, and that no earlier server still owns port 11434. Do not assume higher utilization on both cards means lower latency; measure. Stop the server with <code>Ctrl+C</code> after the Ollama part of the lane.</p>' +
        codeBlock('llama.cpp dual-card layer split', [
          './llama-server --list-devices',
          './llama-server \\',
          '  -m ./models/qwen2.5-coder-32b-instruct-q8_0.gguf \\',
          '  --device CUDA0,CUDA1 \\',
          '  --n-gpu-layers all \\',
          '  --split-mode layer \\',
          '  --tensor-split 1,1 \\',
          '  --ctx-size 8192 \\',
          '  --parallel 1 \\',
          '  --host 127.0.0.1 \\',
          '  --port 8080'
        ].join('\n')) +
        '<p>The ratio <code>1,1</code> requests equal proportions because both cards have the same nominal capacity. Current llama.cpp can auto-fit unset values, but an explicit split makes this lesson observable. If one card is busy with a display or another process, measure free memory and try a documented unequal proportion rather than copying a random ratio. Use tensor mode only as a separately labelled experiment after reading the current multi-GPU limitations, confirming architecture support, and re-running quality tests.</p>',
      callout: {
        type: 'danger',
        title: 'Multi-GPU is also a physical and operational risk',
        body: 'Two high-power cards need an appropriately engineered power supply, separate correctly rated cables, airflow, slots, and motherboard lanes. Consumer-card links do not turn VRAM into protected shared storage. Keep the service on loopback, monitor both devices, and stop on thermal, power, or stability faults.'
      }
    },
    {
      id: 'mac-mini-track', reviewedAt: '2026-08-30',
      title: 'Hardware lane C: a Mac mini with substantial unified memory',
      body: '<p><strong>Unified memory</strong> is one physical memory pool addressable by the Apple-silicon central processing unit (CPU) and graphics processing unit (GPU). It avoids copying all data between separate system RAM and VRAM pools, but macOS, applications, model weights, key/value cache, and temporary buffers still compete for the same finite capacity. <strong>Metal</strong> is Apple’s graphics and compute programming interface; Ollama and llama.cpp use it to accelerate supported operations.</p><p>Apple’s current ' + officialLink('https://www.apple.com/mac-mini/specs/', 'Mac mini specifications') + ' include configurations with 24, 32, 48, or 64 GB of unified memory. The table in the lane chooser intentionally keeps large headroom. It is a planning heuristic across Apple-silicon generations, not a claim that every Mac mini has the same memory bandwidth or speed.</p>' +
        codeBlock('Record the Mac and observe shared-memory pressure', [
          'uname -m',
          'system_profiler SPHardwareDataType SPDisplaysDataType',
          'sysctl hw.memsize',
          'memory_pressure',
          '',
          '# arm64 plus an Apple chip confirms the platform shape.',
          '# Green memory pressure is healthier than relying only on a free-memory number.'
        ].join('\n')) +
        '<p>Install and run Ollama natively so it can use Metal. Choose 14B Q4_K_M for a 24/32 GB machine or 32B Q4_K_M for a 48/64 GB machine. Docker Desktop’s Linux containers on macOS do not receive Apple Metal GPU acceleration, so keep the model runtime native; Open WebUI may still run in a container and connect back to the host.</p>' +
        codeBlock('Native Ollama on Apple silicon', [
          'ollama --version',
          'ollama run hf.co/Qwen/Qwen2.5-Coder-<14B-or-32B>-Instruct-GGUF:Q4_K_M \\',
          '  "Return one JSON object with keys platform and memory_type."',
          'ollama ps',
          '',
          '# Check that the processor column reports GPU use; validate the generated JSON separately.'
        ].join('\n')) +
        codeBlock('Native llama.cpp with Metal', [
          './llama-server --list-devices',
          './llama-server \\',
          '  -m ./models/<reviewed-model-file>.gguf \\',
          '  --n-gpu-layers all \\',
          '  --ctx-size 8192 \\',
          '  --parallel 1 \\',
          '  --host 127.0.0.1 \\',
          '  --port 8080',
          '',
          '# The startup log should name the Metal backend and show GPU-offloaded layers.'
        ].join('\n')) +
        '<p>While sending the Lab B request, keep Activity Monitor’s Memory and GPU views open or repeat <code>memory_pressure</code>. If pressure becomes yellow/red, swapping grows, or the machine becomes unresponsive, stop the server, close other large applications, lower context, or choose the smaller model. “Unified” means shared access, not unlimited or equally fast memory.</p>',
      callout: {
        type: 'warning',
        title: 'Keep the model runtime native on macOS for this lane',
        body: 'A Linux container on Docker Desktop for Mac is useful for Open WebUI, but it is not the Metal-accelerated model-runtime path taught here. Native Ollama or a Metal-enabled native llama.cpp build owns inference; the browser UI connects to that loopback service.'
      }
    }
  );

  var sharedAnchor = firstRun.sections.findIndex(function (section) { return section.id === 'vllm-other-hosting-paths'; });
  firstRun.sections.splice(sharedAnchor + 1, 0,
    {
      id: 'hardware-ui-harness-bridge', reviewedAt: '2026-08-30',
      title: 'Shared practical: connect Open WebUI and Pi to the chosen lane',
      body: '<p>All three lanes now converge. Keep only one model server active on each port. Use the earlier Open WebUI lab for the browser interface: when Ollama runs in the same Compose project, the provider URL is <code>http://ollama:11434</code>; when Ollama runs natively and Open WebUI runs in Docker Desktop, use <code>http://host.docker.internal:11434</code>. On Linux, the documented host-gateway mapping may also be required. Leave authentication enabled and keep the published browser port on <code>127.0.0.1</code>.</p>' +
        codeBlock('Open WebUI connection smoke test with concrete data', [
          '# In Open WebUI, select the same Qwen model used in the hardware lane.',
          '# Enter:',
          'Return only: {"sessions":3,"totalMinutes":75}',
          '',
          '# Check:',
          '# 1. the response came from the intended local model;',
          '# 2. the JSON parses and contains exactly two numeric fields;',
          '# 3. Ollama logs show the request; and',
          '# 4. no provider or browser port is exposed beyond loopback.'
        ].join('\n')) +
        '<p>A <strong>coding harness</strong> is the control program around a model that supplies instructions, tools, conversation state, approval rules, and an edit/test loop. This practical uses the Pi coding agent. Pi can read, edit, write, and run shell commands with the permissions of its operating-system user; its own security documentation says it is intentionally not a sandbox. A <strong>sandbox</strong> is an enforced boundary that restricts files, processes, network access, or credentials even when the agent asks for more.</p>' +
        codeBlock('Install one reviewed Pi release, then verify it', [
          'pnpm view @earendil-works/pi-coding-agent version dist.integrity',
          'pnpm view @earendil-works/pi-coding-agent time --json',
          'pnpm add --global @earendil-works/pi-coding-agent@<reviewed-version>',
          'pi --version'
        ].join('\n')) +
        '<p>Select an exact release whose publisher, integrity metadata, changelog, package contents, lifecycle scripts, and publication date you have reviewed. For this course, do not select a release less than seven days old; the delay reduces exposure to a newly published compromise but does not replace inspection. A global install is outside this repository’s workspace policy, so the learner must apply that check explicitly.</p>' +
        '<p>Use Pi’s ' + officialLink('https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/llama-cpp.md', 'documented llama.cpp router') + ' so a local GGUF can be selected explicitly. Router mode means starting <code>llama-server</code> without <code>-m</code>, <code>--model</code>, or <code>-hf</code>. <code>--no-models-autoload</code> prevents an unrequested model from loading, and <code>--jinja</code> enables compatible chat templates and tool calling. Use the device and split flags from your selected hardware lane in the same server command.</p>' +
        codeBlock('Start the local llama.cpp router', [
          './llama-server \\',
          '  --models-dir ./models \\',
          '  --no-models-autoload \\',
          '  --jinja \\',
          '  --n-gpu-layers all \\',
          '  --ctx-size 8192 \\',
          '  --host 127.0.0.1 \\',
          '  --port 8080',
          '',
          '# Dual-card lane: also add --device CUDA0,CUDA1 --split-mode layer --tensor-split 1,1'
        ].join('\n')) +
        codeBlock('Connect Pi interactively', [
          'mkdir -p local-study-log-lab',
          'cd local-study-log-lab',
          'git init',
          'pi',
          '',
          '# Inside Pi:',
          '/login llama.cpp',
          '# URL: http://127.0.0.1:8080',
          '/llama',
          '# Load the already reviewed GGUF from ./models.',
          '/model',
          '# Select the loaded model.'
        ].join('\n')) +
        '<p><strong>Security boundary:</strong> use a new directory containing only synthetic exercise data. Do not start Pi in a home directory, employer repository, password store, or directory containing secrets. Review repository instructions, skills, extensions, package scripts, and model output as untrusted input; any can contain prompt injection. Keep network access disabled or filtered when the task does not need it, do not pass cloud keys into this local exercise, approve narrow actions, inspect every diff, and run tests independently.</p>',
      callout: {
        type: 'danger',
        title: 'A local model does not make an agent safe',
        body: 'The model can still propose destructive commands or follow malicious instructions hidden in files. Pi runs with the current user’s authority and has no built-in sandbox. A container with a writable bind mount can still change the mounted host files. Use an OS account, virtual machine, or policy sandbox when the consequence requires stronger containment.'
      },
      table: {
        headers: ['Component', 'Endpoint or directory', 'Data that crosses the boundary', 'Safe first check'],
        rows: [
          ['Open WebUI', 'http://127.0.0.1:3000', 'Account details, chat text, settings', 'Authentication on; stored-data location known'],
          ['Ollama API', 'http://127.0.0.1:11434', 'Model name, messages, generation settings', 'Loopback only; intended model shown in logs'],
          ['llama.cpp router', 'http://127.0.0.1:8080', 'Model selection, prompt, tool-capable chat', 'No autoload; exact model explicitly selected'],
          ['Pi workspace', './local-study-log-lab', 'Instructions, file contents, command output, edits', 'Synthetic data; no secrets; clean diff before/after']
        ]
      }
    },
    {
      id: 'local-harness-capstone', reviewedAt: '2026-08-30',
      title: 'Shared practical: build a tested study-log summary with the local harness',
      body: '<p><strong>Practical example:</strong> the coding task is deliberately small enough to review without trusting the model. A <strong>session</strong> is one object with a topic and a non-negative whole-number duration in minutes. The function must count sessions, add all minutes, and total minutes by topic. It must reject an empty topic or an invalid duration. There are no packages, network calls, databases, hidden files, or production data.</p>' +
        codeBlock('Starter file: src/summarize.js', [
          'export function summarize(sessions) {',
          '  throw new Error("Not implemented");',
          '}'
        ].join('\n')) +
        codeBlock('Test file: test/summarize.test.js', [
          'import test from "node:test";',
          'import assert from "node:assert/strict";',
          'import { summarize } from "../src/summarize.js";',
          '',
          'test("summarizes study sessions", () => {',
          '  const input = [',
          '    { topic: "tokens", minutes: 25 },',
          '    { topic: "serving", minutes: 35 },',
          '    { topic: "tokens", minutes: 15 }',
          '  ];',
          '  assert.deepEqual(summarize(input), {',
          '    sessions: 3,',
          '    totalMinutes: 75,',
          '    byTopic: { tokens: 40, serving: 35 }',
          '  });',
          '});',
          '',
          'test("rejects invalid sessions", () => {',
          '  assert.throws(() => summarize([{ topic: "", minutes: 5 }]));',
          '  assert.throws(() => summarize([{ topic: "tokens", minutes: -1 }]));',
          '  assert.throws(() => summarize([{ topic: "tokens", minutes: 1.5 }]));',
          '});'
        ].join('\n')) +
        '<p>Create the directories with <code>mkdir -p src test</code> in Bash/zsh or <code>New-Item -ItemType Directory -Force src,test</code> in PowerShell, then create those two files manually before asking the harness to edit anything. Give Pi the bounded instruction below. It contains the acceptance criteria in the prompt, but the tests—not the model’s explanation—decide whether the behavior is correct.</p>' +
        codeBlock('Prompt for Pi', [
          'Implement summarize in src/summarize.js.',
          'Requirements:',
          '- accept only an array of { topic, minutes } objects;',
          '- topic must be a non-empty string after trimming;',
          '- minutes must be a non-negative integer;',
          '- return { sessions, totalMinutes, byTopic };',
          '- do not mutate the input;',
          '- add no dependencies and make no network requests;',
          '- edit only src/summarize.js;',
          '- run node --test and report the result.',
          'Do not access parent directories, credentials, or unrelated files.'
        ].join('\n')) +
        codeBlock('Independently verify the result after Pi stops', [
          'node --test',
          'git status --short',
          'git diff -- src/summarize.js',
          '',
          '# Representative passing output:',
          '# tests 2',
          '# pass 2',
          '# fail 0',
          '# git status should name only the starter/test files and src/summarize.js.'
        ].join('\n')) +
        '<p><strong>Input → action → output → meaning:</strong> the three input sessions contain 25 + 15 minutes on tokens and 35 minutes on serving. The function groups and adds them. The expected output has three sessions, 75 total minutes, and <code>{tokens:40, serving:35}</code>. Passing tests show that the implementation meets these visible examples and rejection rules; they do not prove the code is secure for every possible JavaScript value. Inspect the diff and add cases before reuse.</p>',
      callout: {
        type: 'warning',
        title: 'Do not paste an agent’s commands into a privileged shell',
        body: 'Run as an unprivileged user in the exercise directory. Reject requests to install dependencies, read credentials, modify shell startup files, access parent directories, disable tests, or broaden network access. Stop the agent if the observed action differs from the approved plan.'
      }
    },
    {
      id: 'hardware-track-evidence', reviewedAt: '2026-08-30',
      title: 'Shared practical: capture evidence, compare honestly, and stop cleanly',
      body: '<p>A practical is complete when another learner can tell what ran, what data went in, what came out, and what failed—not when a chat window merely produced text. A <strong>manifest</strong> is the small record that identifies a run. Save the hardware, operating system, driver, runtime version or commit, model repository and full revision, GGUF filename and SHA-256, quantization, context, concurrency, bind addresses, command, prompt, output, latency, generated-token count, peak memory, and test result.</p>' +
        codeBlock('Non-destructive evidence and shutdown checks', [
          'sha256sum ./models/<reviewed-model-file>.gguf  # Linux',
          'shasum -a 256 ./models/<reviewed-model-file>.gguf  # macOS',
          'ollama ps',
          'curl --fail --silent --show-error http://127.0.0.1:8080/health',
          'git diff --check',
          'node --test',
          '',
          '# Stop foreground servers with Ctrl+C.',
          'ollama stop <model-tag>',
          'docker compose down  # preserves named volumes; do not add -v casually'
        ].join('\n')) +
        '<p>On Windows PowerShell, use <code>Get-FileHash -Algorithm SHA256 .\\models\\&lt;reviewed-model-file&gt;.gguf</code>. After shutdown, repeat <code>ollama ps</code>, inspect container state, and confirm that the expected ports no longer listen. Do not delete named volumes or model files as part of routine stopping; deletion is a separate, explicitly reviewed action with backups and exact targets.</p>',
      table: {
        headers: ['Claim', 'Evidence needed', 'Example interpretation'],
        rows: [
          ['The intended model ran', 'Publisher repo + revision + local SHA-256 + runtime log', 'A filename alone is insufficient'],
          ['GPU acceleration worked', 'Runtime backend log plus device memory/process observation', 'Low utilization alone does not prove CPU fallback'],
          ['Two GPUs participated', 'Process memory on both recorded UUIDs', 'Two visible GPUs are not proof of a split'],
          ['The coding task worked', 'Independent node --test result and reviewed diff', 'A persuasive agent summary is not a test'],
          ['One setup is faster', 'Same prompt/config with warmup and repeated timings', 'One anecdotal response is not a benchmark'],
          ['The lab is stopped', 'No model process/container and no unexpected listening port', 'Closing the browser does not stop the server']
        ]
      },
      callout: {
        type: 'warning',
        title: 'Do not generalize these teaching results into purchasing advice',
        body: 'Card variants, thermals, power limits, host memory, CPU, PCIe topology, software revisions, prompts, quantization, and context all change the result. Publish measured values with the complete manifest and label model-size recommendations as estimates.'
      }
    }
  );

  firstRun.sectionGroups = [
    {
      id: 'prepare',
      title: 'Prepare a bounded local setup',
      summary: 'Check the machine, understand the safety limits, and verify the model source before starting a service.',
      sections: ['prerequisites', 'hosting-safety-contract', 'runtime-installation-check', 'runtime-artifact']
    },
    {
      id: 'choose-lane',
      title: 'Choose and complete one hardware lane',
      summary: 'Match a conservative model to one NVIDIA card, two 24 GB NVIDIA cards, or a Mac mini, then measure the actual fit.',
      sections: ['hardware-track-map', 'single-nvidia-track', 'dual-nvidia-track', 'mac-mini-track']
    },
    {
      id: 'run-components',
      title: 'Run and connect the model components',
      summary: 'Trace one request, start Ollama and llama.cpp safely, and add a browser interface only after the server works.',
      sections: ['conversation', 'ollama-hosting-lab', 'llama-cpp-hosting-lab', 'open-webui-compose-lab', 'vllm-other-hosting-paths']
    },
    {
      id: 'build-with-harness',
      title: 'Build one small program with the local model',
      summary: 'Connect Pi through the local llama.cpp router and implement a dependency-free program with visible test data.',
      sections: ['hardware-ui-harness-bridge', 'local-harness-capstone']
    },
    {
      id: 'verify-operate',
      title: 'Verify, record, and stop cleanly',
      summary: 'Capture reproducible evidence, check each boundary, preserve needed data, and release resources deliberately.',
      sections: ['hardware-track-evidence', 'hosting-operations-checklist', 'first-lab']
    }
  ];

  firstRun.takeaways.push('One shared UI, harness, capstone, and evidence workflow applies across all three hardware lanes; only model sizing and device flags change.');
  firstRun.takeaways.push('A model file fitting in advertised memory is an estimate, not proof that the configured context, cache, concurrency, and other processes will fit.');
  firstRun.takeaways.push('A local coding harness has the current user’s authority unless a separate operating-system, virtual-machine, container, or policy boundary limits it.');

  firstRun.quiz.push(
    {
      id: 'two-24-gb-graphics-cards', question: 'What does two 24 GB graphics cards mean for a 34.8 GB model?',
      options: ['A runtime must explicitly split work across two separate memory devices', 'The operating system automatically creates one 48 GB VRAM device', 'The model always runs twice as fast', 'The cards need no host connection'],
      answer: 0,
      explanation: 'Multi-GPU runtimes place layers or tensor pieces deliberately; separate VRAM devices do not become one automatic pool.'
    },
    {
      id: 'run-ollama-llama-cpp-natively', question: 'Why run Ollama or llama.cpp natively in the Mac mini lane?',
      options: ['Native builds can use Apple Metal acceleration', 'A Linux container doubles unified memory', 'Open WebUI performs all model calculations', 'Native software removes the need to verify a model'],
      answer: 0,
      explanation: 'The practical keeps the model runtime on the Metal-capable native path while a container may still host the browser UI.'
    },
    {
      id: 'security-boundary-pi-provide-itself', question: 'What security boundary does Pi provide by itself?',
      options: ['No built-in sandbox; it runs with the current user’s permissions', 'A virtual machine around every command', 'Read-only access to every repository', 'Automatic immunity to prompt injection'],
      answer: 0,
      explanation: 'Pi’s tools operate with the user’s authority unless a separate containment boundary restricts the process.'
    },
    {
      id: 'proves-local-coding-task-meets', question: 'What proves the local coding task meets the stated examples?',
      options: ['Independent tests plus a reviewed diff', 'The model says it is finished', 'The GPU has high utilization', 'The browser page loads'],
      answer: 0,
      explanation: 'Run the tests outside the agent interaction and inspect the exact changed code; an agent summary is not verification.'
    }
  );

  // Split the assembled practical into four modules so each part has its own primer, quiz, duration, and completion state.
  var allModules = window.LOCAL_AI_COURSE.modules;
  var lanePlan = [
    {
      id: 'local-setup', eyebrow: 'Practical deployment', title: 'Set up a bounded local machine', level: 'Applied', duration: '60 min',
      summary: 'Record what the machine can do, agree the safety limits, install one runtime, and verify the model file before anything serves requests.',
      sections: ['prerequisites', 'hosting-safety-contract', 'runtime-installation-check', 'runtime-artifact'],
      objectives: ['Choose a runtime and artifact deliberately', 'Verify a downloaded model file against its publisher revision and digest', 'Apply safe local defaults before considering shared or remote access'],
      takeaways: ['A CPU baseline makes hardware and quality regressions visible.', 'Format, template, revision, checksum, and license are part of model identity.', 'Version commands and bind local services narrowly until security is configured.'],
      quizIds: ['verify-checksum', 'chat-template-provide', 'safe-initial-bind-address'],
      quiz: []
    },
    {
      id: 'hardware-lanes', eyebrow: 'Practical deployment', title: 'Choose and complete one hardware lane', level: 'Applied', duration: '90 min',
      summary: 'Pick the lane that matches the machine in front of you: one NVIDIA card, two 24 GB NVIDIA cards, or an Apple-silicon Mac mini, then size and run one model on it.',
      sections: ['hardware-track-map', 'single-nvidia-track', 'dual-nvidia-track', 'mac-mini-track'],
      objectives: ['Choose a model size for one NVIDIA GPU, two 24 GB NVIDIA GPUs, or an Apple-silicon Mac mini', 'Read device memory and throughput evidence instead of trusting advertised capacity', 'Run one verified model on the selected lane with narrow device and network settings'],
      takeaways: ['A model file fitting in advertised memory is an estimate, not proof that the configured context, cache, concurrency, and other processes will fit.', 'Two discrete cards are two separate memory devices; spreading a model across them is a runtime decision with its own flags and limits.', 'Unified memory on Apple silicon is shared with the operating system, so memory pressure, not file size, decides whether a configuration is healthy.'],
      quizIds: ['two-24-gb-graphics-cards', 'run-ollama-llama-cpp-natively'],
      quiz: [
        {
          id: 'lane-file-size-is-an-estimate', question: 'The publisher lists a quantized model at 19.9 GB and your card has 32 GB of VRAM. What does that comparison prove?',
          options: ['That an 8,192-token context will fit with room to spare', 'That the file can be loaded, but not that the configured context, cache, and other processes will fit', 'That the card will run the model at full speed', 'Nothing, because file size and memory use are unrelated'],
          answer: 1, level: 'core', bloom: 'understand',
          explanation: 'File size estimates the weights alone. Context, KV cache, work buffers, and other GPU users are added at run time, so the lane asks you to start with one request and observe peak memory.',
          misconception: 'A model file that fits on paper still needs run-time memory for context and buffers.'
        }
      ]
    },
    {
      id: 'hosting-labs', eyebrow: 'Practical deployment', title: 'Run and connect the model components', level: 'Applied', duration: '100 min',
      summary: 'Trace one request end to end, then start Ollama, llama.cpp, Open WebUI, and vLLM one at a time with loopback binds, pinned images, and a clear role for each component.',
      sections: ['conversation', 'ollama-hosting-lab', 'llama-cpp-hosting-lab', 'open-webui-compose-lab', 'vllm-other-hosting-paths'],
      objectives: ['Trace one chat request from prompt through template, prefill, decode, and streamed response', 'Start and inspect Ollama, llama.cpp, Open WebUI, and vLLM examples', 'Use streaming, stopping, unloading, and a local HTTP API safely'],
      takeaways: ['Streaming and cancellation need explicit output and time limits.', 'Docker packages processes; Ollama, llama.cpp, or vLLM perform model serving; Open WebUI supplies the human-facing interface.', 'Loopback, authentication, least privilege, pinned artifacts, bounded requests, protected storage, and tested recovery are separate security controls.'],
      quizIds: [],
      quiz: [
        {
          id: 'compose-service-name-private-network', question: 'In the Compose lab, Open WebUI reaches Ollama at http://ollama:11434 even though Ollama is published only on 127.0.0.1. Why does that work?',
          options: ['Open WebUI embeds its own copy of Ollama', 'Port 11434 is always reachable inside Docker', 'Compose creates a private network where the service name acts as a hostname', 'The browser proxies the request through the host firewall'],
          answer: 2, level: 'core', bloom: 'understand',
          explanation: 'Compose attaches both services to a private network and resolves service names to container addresses, so the UI reaches Ollama without the host publishing Ollama to other machines.',
          misconception: 'A published loopback port is for the host; containers on the same Compose network talk to each other by service name.'
        },
        {
          id: 'component-roles-docker-ollama-webui', question: 'Which statement assigns the right role to each component in the hosting labs?',
          options: ['Docker performs the token predictions and Open WebUI stores the weights', 'Ollama, llama.cpp, or vLLM perform model serving; Docker packages processes; Open WebUI supplies the interface', 'Open WebUI is the inference engine and vLLM is its browser front end', 'vLLM packages processes and Docker performs inference'],
          answer: 1, level: 'core', bloom: 'remember',
          explanation: 'Docker never predicts a token; it packages and isolates processes. The runtime serves the model, and Open WebUI is the human-facing application that calls the runtime API.',
          misconception: 'Docker and Open WebUI are wrappers around a runtime, not runtimes themselves.'
        },
        {
          id: 'compose-down-v-deletes-volumes', question: 'You stop the Open WebUI stack with docker compose down -v. What happens to the chat history stored in the named volume?',
          options: ['It is kept, because down never touches volumes', 'It is exported to your home directory first', 'It is kept only if authentication was enabled', 'It is deleted, because -v removes the named volumes'],
          answer: 3, level: 'core', bloom: 'apply',
          explanation: 'docker compose down preserves named volumes; adding -v removes them along with everything stored inside, which is why the lab warns against it unless you intend a full reset.',
          misconception: 'Named volumes outlive containers, but the -v flag deletes them deliberately.'
        }
      ]
    },
    {
      id: 'first-local-program', eyebrow: 'Practical deployment', title: 'Build, verify, and stop your first local program', level: 'Applied', duration: '80 min',
      summary: 'Connect the running model to Open WebUI and a coding harness, build one small tested program with it, record reproducible evidence, and release the resources cleanly.',
      sections: ['hardware-ui-harness-bridge', 'local-harness-capstone', 'hardware-track-evidence', 'hosting-operations-checklist', 'first-lab'],
      objectives: ['Connect one verified local model to Open WebUI and a coding harness without exposing an unauthenticated endpoint', 'Build and test a small program with local inference, then record enough evidence to reproduce the run', 'Inspect, stop, and clean up a running stack without losing data you meant to keep'],
      takeaways: ['One shared UI, harness, capstone, and evidence workflow applies across all three hardware lanes; only model sizing and device flags change.', 'A local coding harness has the current user’s authority unless a separate operating-system, virtual-machine, container, or policy boundary limits it.', 'Independent tests and a reviewed diff verify an agent’s work; its own summary does not.'],
      quizIds: ['security-boundary-pi-provide-itself', 'proves-local-coding-task-meets'],
      quiz: [
        {
          id: 'harness-command-authority', question: 'A local coding harness runs a shell command the model proposed. Whose authority does that command carry?',
          options: ['None, because local models cannot execute commands', 'Read-only authority by default', 'The current user’s authority, unless an operating-system, virtual-machine, container, or policy boundary limits it', 'Only the model publisher’s authority'],
          answer: 2, level: 'core', bloom: 'understand',
          explanation: 'The harness process runs as you. Prompts asking the model to stay in a folder are not a boundary; only an enforced sandbox, container, virtual machine, or policy restricts what the command can touch.',
          misconception: 'A harness is not a sandbox; it inherits the user’s permissions.'
        },
        {
          id: 'reproducible-evidence-manifest', question: 'Which record lets another learner reproduce your run?',
          options: ['The chat transcript on its own', 'A manifest with hardware, operating system, driver, runtime version, model revision and hash, flags, and measured results', 'A screenshot of GPU utilization', 'The harness’s final summary message'],
          answer: 1, level: 'core', bloom: 'apply',
          explanation: 'A practical is complete when someone else can tell what ran, with which exact artifact and settings, and what came out. Transcripts and summaries omit the identity of the run.',
          misconception: 'Output text is not evidence of the configuration that produced it.'
        }
      ]
    }
  ];
  var position = allModules.indexOf(firstRun);
  var consumed = {};
  var replacements = lanePlan.map(function (plan) {
    var sections = plan.sections.map(function (sectionId) {
      var section = firstRun.sections.find(function (candidate) { return candidate.id === sectionId; });
      if (!section) throw new Error('Missing practical section for split: ' + sectionId);
      consumed[sectionId] = true;
      return section;
    });
    var quiz = plan.quizIds.map(function (questionId) {
      var question = firstRun.quiz.find(function (candidate) { return candidate.id === questionId; });
      if (!question) throw new Error('Missing practical question for split: ' + questionId);
      return question;
    }).concat(plan.quiz);
    return {
      id: plan.id, number: 0, eyebrow: plan.eyebrow, title: plan.title, summary: plan.summary, duration: plan.duration, level: plan.level,
      objectives: plan.objectives, takeaways: plan.takeaways, sections: sections, quiz: quiz
    };
  });
  firstRun.sections.forEach(function (section) {
    if (section.id !== 'primer' && !consumed[section.id]) throw new Error('Practical section not assigned to a split module: ' + section.id);
  });
  Array.prototype.splice.apply(allModules, [position, 1].concat(replacements));
  allModules.forEach(function (module, index) { module.number = index + 1; });
  moduleById('hardware-lanes').hardwarePracticalReviewedAt = '2026-08-30';

  // Course-wide structure: one monotonic level ladder, and the capstone as the final module.
  window.LOCAL_AI_COURSE.levelLadder = ['Foundation', 'Core', 'Intermediate', 'Advanced', 'Applied', 'Expert', 'Capstone'];
  var levelByModule = {
    'mental-model': 'Foundation', tensors: 'Foundation',
    transformer: 'Core', tokens: 'Core', attention: 'Core', lifecycle: 'Core',
    kv: 'Intermediate', sampling: 'Intermediate', quantization: 'Intermediate', hardware: 'Intermediate', runtimes: 'Intermediate',
    serving: 'Advanced', agents: 'Advanced', operations: 'Advanced', harnesses: 'Advanced', 'context-memory': 'Advanced', 'reasoning-custom': 'Advanced',
    'local-setup': 'Applied', 'hardware-lanes': 'Applied', 'hosting-labs': 'Applied', 'first-local-program': 'Applied', 'artifacts-drivers-troubleshooting': 'Applied', 'evaluation-regressions': 'Applied',
    'architecture-families': 'Expert', 'learning-loss-gradients-adaptation': 'Expert', 'rag-ingestion-grounded-answer': 'Expert', 'performance-engineering-profiling': 'Expert',
    'local-service-capstone': 'Capstone'
  };
  var capstone = moduleById('local-service-capstone');
  if (capstone) { allModules.splice(allModules.indexOf(capstone), 1); allModules.push(capstone); }
  allModules.forEach(function (module, index) {
    module.number = index + 1;
    if (levelByModule[module.id]) module.level = levelByModule[module.id];
  });
}());
