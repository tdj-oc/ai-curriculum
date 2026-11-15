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

  firstRun.sections.unshift({
    id: 'reading-a-command', reviewedAt: '2026-11-15',
    title: 'Read a command before you run it',
    body: '<p>Every lab in this course is a command typed into a terminal, so this lesson comes first. A <strong>terminal</strong> is a window where you type one line of text and the computer runs it. The program inside the window that reads your line is called the <strong>shell</strong>: Bash or zsh on Linux and macOS, PowerShell on Windows. The shell shows a <strong>prompt</strong>, a short piece of text such as <code>you@laptop:~$</code> or <code>PS C:\\Users\\you&gt;</code>, which means “ready for your next line”. Course listings never include the prompt; you type only the command after it.</p>' +
      '<p><strong>Open one.</strong> On Windows, open the Start menu, type <code>PowerShell</code>, and press Enter. On macOS, press Command and Space, type <code>Terminal</code>, and press Enter. On Linux, many desktops open one with Ctrl, Alt and T together, or you can search the application menu for Terminal. Menu names change between releases; if you cannot find it, search your system’s help for “open a terminal”.</p>' +
      '<p><strong>Read before you run.</strong> A command runs with the authority of your account. It can delete files, download software, or open a network door. So read a command, word by word, before you press Enter. Never paste a command from a chat message, a forum post, a video comment, or a web page that you do not understand, however friendly the source looks; if one word is unfamiliar, stop and find out what it does first. This also applies to this course: the commands here are written to be read.</p>' +
      '<p>Here is a small, safe example. It creates an empty practice folder, moves into it, and shows that a pipe works. Briefly: mkdir (make directory) creates a folder, cd moves into it, pwd prints where you are, && runs the next command only if the previous one succeeded, echo prints text, and grep keeps only the lines containing a word; the table below the listing explains the rest.</p>' +
      codeBlock('A safe command to dissect (Bash or zsh; the PowerShell form follows)', [
        '# Make a practice folder, step into it, and show where you are.',
        'mkdir lab-practice && cd lab-practice && pwd',
        '',
        '# Send the output of one command into another with a pipe.',
        'echo "hello local model" | grep local',
        '',
        '# A long command may continue on the next line after a backslash.',
        'echo one \\',
        '  two three',
        '',
        '# Representative output (not captured from a real run; your folder path differs):',
        '# /home/you/lab-practice',
        '# hello local model',
        '# one two three',
        '',
        '# Success check: the first line of output ends with lab-practice, and the second line is the text you piped in.',
        '# Failure mode: "mkdir: cannot create directory ... File exists" means a folder with that name is already there; choose another name.',
        '# Failure mode: "bash: grep: command not found" (zsh: "zsh: command not found: grep") means the program is missing or not on your PATH.',
        '#   The PATH is the list of folders the shell searches for programs. Check the spelling first.',
        '# Failure mode: "Permission denied" means your account may not do that here. Do not fix it by adding sudo (run as administrator) unless you know why.',
        '# Cleanup: cd .. leaves the folder; rmdir lab-practice removes it because it is empty.'
      ].join('\n')) +
      codeBlock('The same ideas in Windows PowerShell', [
        'mkdir lab-practice | Out-Null; cd lab-practice; pwd',
        'echo "hello local model" | Select-String local',
        'Write-Output "one", `',
        '  "two", "three"',
        '',
        '# Representative output (not captured from a real run; your folder path differs):',
        '# Path',
        '# ----',
        '# C:\\Users\\you\\lab-practice',
        '# hello local model',
        '# one',
        '# two',
        '# three',
        '# In PowerShell, mkdir creates the folder and prints a listing of it, so the first line pipes that listing to Out-Null to hide it. pwd prints a small table with a Path heading. echo is an alias of Write-Output, which sends each item of a list down the pipeline as its own value, so the three words appear on three lines, unlike the Bash example. PowerShell continues a line after a backtick (`), not a backslash, and nothing may follow the backtick on that line.',
        '# Cleanup: cd ..; Remove-Item lab-practice'
      ].join('\n')) +
      '<p><strong>Stopping.</strong> A program that keeps running, such as a model server, keeps the terminal busy and shows no prompt. Press Ctrl and C together to stop it; the prompt comes back. Closing the window also ends the programs started in it.</p>' +
      '<p>One more habit: if the output is long and you only need part of it, a pipe to <code>grep</code> (Bash, zsh) or <code>Select-String</code> (PowerShell) keeps only the lines that contain your text, which is how later labs find one port in a long list.</p>',
    callout: {
      type: 'warning',
      title: 'Paste only what you have read',
      body: 'Before you run a command from anywhere, say aloud what each word does. If you cannot, do not run it. A command pasted from a chat or web page runs with your account’s full authority, and a model’s suggestion is no safer than a stranger’s. On a shared or family computer, ask the owner first.'
    },
    table: {
      headers: ['Piece', 'What it means', 'Example'],
      rows: [
        ['Prompt', 'Text the shell prints to say it is ready; you do not type it.', 'you@laptop:~$'],
        ['# comment', 'The shell ignores everything after a #. Listings use it for notes and for “representative output” lines, which show what you would see and are not commands.', 'echo hi   # prints hi'],
        ['\\ at the end of a line', 'In Bash and zsh, the command continues on the next line. PowerShell uses a backtick instead.', 'echo one \\ then two three on the next line'],
        ['| (pipe)', 'Sends the output of the command on the left into the command on the right.', 'echo hello | grep ell prints hello'],
        ['cd and the working directory', 'The working directory is the folder the shell is standing in; cd moves it and pwd shows it.', 'cd lab-practice'],
        ['Ctrl+C', 'Stops the program running in the terminal.', 'Stops a server you started by hand'],
        ['command not found', 'The shell cannot find a program by that name: a typo, a missing install, or a PATH problem.', 'Check the spelling, then the install']
      ]
    }
  });

  var installAnchor = firstRun.sections.findIndex(function (section) { return section.id === 'hosting-safety-contract'; });
  firstRun.sections.splice(installAnchor + 1, 0, {
    id: 'port-check', reviewedAt: '2026-09-12',
    title: 'Check ports before you start a lab',
    body: '<p>The safety-contract lesson fixed the rule for every lab: bind to loopback only, one service at a time. A bind needs a free port, and this lesson shows how to find out, before you install or start anything, whether the ports the labs use are free. You only read and run one small script here; no Docker is needed.</p>' +
      '<p>A <strong>port</strong> is a numbered door on a network address; the operating system uses the address plus the port together to decide which running program receives a piece of network traffic. A process is <strong>listening</strong> on a port when it has claimed that door and is waiting for connections there. Only one process can listen on a given address-and-port pair at a time, so a second program trying to claim the same door fails to start. The <strong>owner</strong> of a port is simply whichever process is currently listening on it — before you stop anything, you need to know which process that is.</p>' +
      '<p>This course reuses six canonical ports across its labs:</p>' +
      '<ul>' +
      '<li>Ollama — 11434 (<code>OLLAMA_PORT</code>)</li>' +
      '<li>llama.cpp — 8080 (<code>LLAMA_PORT</code>)</li>' +
      '<li>Open WebUI — 3000 (<code>WEBUI_PORT</code>)</li>' +
      '<li>LiteLLM — 4000 (<code>LITELLM_PORT</code>)</li>' +
      '<li>vLLM — 8000 (<code>VLLM_PORT</code>)</li>' +
      '<li>this site’s own dev server (<code>pnpm dev</code>) — 4173 (<code>DEV_PORT</code>)</li>' +
      '</ul>' +
      '<p>Any one of those can already be claimed by something else on your machine — another project, a leftover container, or a service that starts at login. Check before you assume a failure is this course’s fault.</p>' +
      codeBlock('Find out who is listening on a port', [
        '# Linux',
        'ss -ltnp',
        '# Prints the owning process name and PID (process ID, the number the system gives a running program) only when you run it as that process’s user, or with sudo;',
        '# otherwise the process column is blank even though the port is clearly busy.',
        '',
        '# macOS',
        'lsof -nP -iTCP:11434 -sTCP:LISTEN',
        '',
        '# Windows PowerShell',
        'Get-NetTCPConnection -LocalPort 11434 -State Listen',
        '',
        '# Any platform, when the owner might be a container',
        "docker ps --format '{{.Names}}\\t{{.Ports}}'"
      ].join('\n')) +
      '<p><strong>The rule:</strong> stop only a process you own and recognise. If you do not recognise it, or it belongs to something else you need running, do not stop it — move this lab to a different port instead.</p>' +
      '<p>The repository ships a small, dependency-free helper that does the checking for you and suggests a free port when one is busy: <code>node exercises/ports.mjs</code> (run it from the repository folder; it needs only Node.js, a free program that runs JavaScript files, version 22 or newer, which <code>node --version</code> prints). It never keeps a port: it listens on each of the six ports above for an instant, releases it at once, and so learns whether the port is free, then, best-effort, asks Docker, <code>ss</code>, <code>lsof</code>, or PowerShell who already owns it when it is not. A representative run on a machine where another project already held two of the six ports looks like this:</p>' +
      codeBlock('node exercises/ports.mjs', [
        'ollama   11434 busy (docker: other-project-ollama) -> use 11435',
        'llama    8080 free',
        'webui    3000 free',
        'litellm  4000 busy (docker: other-project-gateway) -> use 4001',
        'vllm     8000 free',
        'dev      4173 free',
        '',
        'Load the values into your shell before running a lab:',
        '  set -a; . exercises/.env; set +a',
        'Or point Compose at them directly:',
        '  docker compose --env-file exercises/.env -f exercises/compose.yaml up -d',
        '',
        '# Representative output (not captured from a real run). The two hint lines at the end are printed every time;',
        '# this plain run changes nothing and writes no file.'
      ].join('\n')) +
      '<p><strong>Two cautions about the check.</strong> On Windows or macOS, the system may ask whether Node may accept incoming network connections while the check listens for that instant; choose Deny or Cancel, and the check still works. The check also tests IPv4 addresses only (the numeric form such as <code>127.0.0.1</code>), while Docker can also publish a port on the newer IPv6 form (longer addresses that contain colons, such as ::1 for your own machine), so a clash on an IPv6 address can go unseen.</p>' +
      '<p>Notice how the suggestion is made. The tool checks candidate ports one at a time starting at the canonical number, so Ollama landed on 11435 because 11434 was busy and 11435 answered free. Had 11435 been busy as well, the search would have kept going and reported 11436. It does not guess or reserve a block in advance; it only reports the first port that actually answered free.</p>' +
      '<p>Read each report line from left to right: the service name, its canonical port, whether that port is <code>free</code> or <code>busy</code> (with the owner in parentheses when the lookup could name one, or <code>owner unknown</code> when it could not), and, for a busy port, the free port to use instead after <code>-&gt;</code>. If every line says <code>free</code>, you need nothing more from this lesson. If a line says <code>busy</code>, first apply the rule above to the owner. If you cannot name the owner, trust the suggestion, not a guess.</p>' +
      '<p>A busy port has a wrong fix and a right one. Setting <code>OLLAMA_HOST=0.0.0.0</code> to “make the clash go away” does not free the port — it tells Ollama to accept connections from every network the machine is on, including a shared office network, a coffee-shop Wi-Fi, or the wider internet, and Ollama’s local API requires no authentication. The correct fix is a different loopback port on <code>127.0.0.1</code>, exactly as the report above suggests, never a wider bind address.</p>' +
      '<p>The exercise files are downloadable extras, linked from ' + '<a href="exercises/GUIDE.md" target="_blank" rel="noopener noreferrer">exercises/GUIDE.md</a>' + ', not something this site fetches for you automatically. They are not included in the offline browser cache or the downloadable SCORM package, so keep your repository checkout, or download them individually, if you plan to work through the labs offline.</p>' +
      '<p>Nothing on your machine has changed yet: the report is only a list of suggestions. Keep it. After you install a runtime and verify a model file in the next two lessons, the last lesson of this module shows how to save these suggestions in a small settings file and make the labs use them.</p>',
    callout: {
      type: 'danger',
      title: 'A busy port is never a reason to widen a bind address',
      body: 'Do not set OLLAMA_HOST=0.0.0.0, --host 0.0.0.0, or an equivalent wide bind to work around a port clash. That change exposes an unauthenticated local API to every network the machine can reach. Move the lab to a free loopback port instead, using the port tool above or a manually chosen alternative.'
    },
    table: {
      headers: ['Symptom', 'Check', 'Response'],
      rows: [
        ['"bind: address already in use" when starting a server', 'ss -ltnp, lsof, or docker ps for that port', 'A process already owns it. Stop it only if you recognise and own it; otherwise move this lab to the port the tool suggests.'],
        ['A line reads "no free port in [low-high]" and the tool exits 1', 'Re-run with a wider --range value', 'Widen the search range, or deliberately free an existing port once you recognise and own it.']
      ]
    }
  }, {
    id: 'port-env-file', reviewedAt: '2026-10-04',
    title: 'Save the suggested ports in an env file and load them',
    body: '<p>The port-check lesson ended with a report of suggested ports, and you have since installed a runtime and verified a model file. This lesson turns that report into a file the labs can read. An <strong>environment variable</strong> is a named setting that a shell (the program that reads your typed commands) hands to every program it starts; an <strong>env file</strong> is a plain text file of <code>NAME=value</code> lines, one setting per line, that tools can load for you. Run the same helper again, this time asking it to save its suggestions:</p>' +
      codeBlock('node exercises/ports.mjs --write-env', [
        '# Standard output: the same report as the port-check lesson, followed by the same two hint lines.',
        '# Standard error (the second output stream programs use for messages) adds one line:',
        'Wrote exercises/.env',
        '',
        '# Failure mode: "unknown argument: <flag>" and exit status 2 means a flag was mistyped; run node exercises/ports.mjs --help.'
      ].join('\n')) +
      '<p>The helper has now written a file:</p>' +
      codeBlock('exercises/.env, written by the tool', [
        '# Generated by exercises/ports.mjs -- ports only, never a secret.',
        '# Load with: set -a; . exercises/.env; set +a',
        '# Generated at 2026-09-12T09:14:02.184Z',
        '',
        'OLLAMA_PORT=11435',
        'LLAMA_PORT=8080',
        'WEBUI_PORT=3000',
        'LITELLM_PORT=4001',
        'VLLM_PORT=8000',
        'DEV_PORT=4173',
        'OLLAMA_API_BASE=http://host.docker.internal:11435'
      ].join('\n')) +
      '<p>Read that file for what it is: six port numbers plus one derived URL, nothing else. It holds ports only, never a secret, and it is safe to regenerate at any time.</p>' +
      '<p>There are two ways a lab consumes those values. The downloadable <code>exercises/compose.yaml</code> writes its port mappings as <code>127.0.0.1:${OLLAMA_PORT:-11434}:11434</code> (the copy printed in the Compose lab, a later lesson in the hosting-labs module, shows the plain canonical ports so you can read it without the placeholder) — a shell placeholder meaning “use the OLLAMA_PORT environment variable if one is set, otherwise fall back to 11434.” Docker Compose’s <code>--env-file</code> flag reads the NAME=value lines above and substitutes them into that placeholder; only the host side of the mapping changes, so the container still listens on its own original port internally. A native command-line server instead reads the same names as ordinary environment variables (named settings a shell hands to every program it starts) once your shell has them.</p>' +
      codeBlock('Two ways to load the same values', [
        '# Docker Compose reads the file directly; only the host side of the mapping changes:',
        'docker compose --env-file exercises/.env -f exercises/compose.yaml up -d',
        '# 127.0.0.1:${OLLAMA_PORT:-11434}:11434 -> published on host 127.0.0.1:11435; the container still listens on 11434.',
        '',
        '# A shell loads the same names as environment variables:',
        'set -a; . exercises/.env; set +a',
        './llama-server --port "${LLAMA_PORT:-8080}"',
        '',
        '# PowerShell sets one variable for the current session:',
        '$env:OLLAMA_PORT = "11435"'
      ].join('\n')) +
      '<p>In that shell example, the leading dot reads (“sources”) the file into the current shell; <code>set -a</code> exports every variable it defines so a program you start afterward can see it, and <code>set +a</code> turns that back off.</p>' +
      '<p><strong>Practical example:</strong> on a machine where 11434 was already busy, the tool moved Ollama to 11435 and wrote the file above. Starting the Compose lab with that file, then calling the moved port, looked like this:</p>' +
      codeBlock('Start on the moved port and confirm it answers', [
        '# Prerequisites: Docker running; the two image placeholders in exercises/compose.yaml replaced; WEBUI_SECRET_KEY exported',
        '# (the Compose lab in the hosting-labs module walks through all three; read this block now and run it after that lab).',
        'docker compose --env-file exercises/.env -f exercises/compose.yaml up -d',
        'curl --fail --silent --show-error http://127.0.0.1:11435/api/tags',
        '',
        '# Failure mode: "required variable WEBUI_SECRET_KEY is missing a value" means the key was not exported in this shell.',
        '# Cleanup: docker compose --env-file exercises/.env -f exercises/compose.yaml down   (no -v: volumes keep your data)',
        '',
        '# Representative response, once the Compose lab has pulled a model (before that the list is empty: {"models":[]}):',
        '# {"models":[{"name":"<reviewed-model-tag>","modified_at":"...","size":4683073536}]}'
      ].join('\n')) +
      '<p>The response is ordinary JSON from Ollama’s model-list endpoint, reached through the new port instead of the canonical one; nothing else about the request changed.</p>' +
      '<p>The settings file is now ready. Later labs in this course say “load <code>exercises/.env</code>”; this lesson is where that step is explained. Next you choose a model size and a hardware lane, then start the runtimes one at a time. If a lab later fails with “address already in use”, return to the port-check lesson, apply its ownership rule, and regenerate this file.</p>',
    table: {
      headers: ['Symptom', 'Check', 'Response'],
      rows: [
        ['Connection refused right after moving to a suggested port', 'Confirm the client command used the same overridden port, not the old canonical one', 'Reload exercises/.env in that shell, or pass --port explicitly; a stale terminal keeps the old value.'],
        ['Compose still publishes the old canonical port', 'Check whether --env-file exercises/.env was actually included on the command line', 'Docker Compose only fills in ${VAR:-default} placeholders when the env file is passed; add the flag and retry.']
      ]
    }
  }, {
    id: 'runtime-installation-check', reviewedAt: '2026-08-30',
    title: 'Install Ollama and llama.cpp from reviewed sources',
    body: '<p>The port-check lesson only read your machine and changed nothing; this lesson installs the first software.</p><p><strong>Installation</strong> places a program and its libraries on the machine. A <strong>signed installer</strong> is a package carrying a publisher identity that the operating system can verify. A <strong>source build</strong> compiles human-readable source code into a binary for the current machine. <strong>CMake</strong> is the build-configuration tool used by llama.cpp; it checks compilers and libraries, then generates the platform’s build files. Installation is a supply-chain boundary, so record the download URL, version or full source commit, publisher, signature or digest where supplied, and the date reviewed.</p><p>For Ollama, use the ' + officialLink('https://docs.ollama.com/quickstart', 'official quickstart') + ' to reach the current Windows, macOS, or Linux package. On Windows and macOS, inspect the operating system’s publisher/signature prompt before allowing installation. On Linux, do not pipe a changing network script directly into a privileged shell for this course. Download and read the current official installation method first, understand the paths and service account it changes, and follow the organization’s package policy. After any platform install, run the same non-destructive checks below.</p><p><strong>A concrete, safe Linux path (as checked on 3 October 2026; the file names change, so re-read the official page).</strong> (1) Open the official Linux install page and the project’s GitHub Releases page in a browser. (2) Download the Linux archive for your CPU type (<code>uname -m</code> prints <code>x86_64</code> or <code>aarch64</code>) into an empty folder, together with the checksum file the release publishes. (3) Compare digests as shown next. (4) Only then unpack it into a folder you own, such as <code>~/tools/ollama</code>, and start <code>ollama serve</code> by hand in a terminal so you can see its log and stop it with Ctrl+C. You do not need a system service or administrator rights to learn with it. If your distribution packages Ollama, the package manager’s signed package is an equally valid path.</p>' +
      codeBlock('Compare a download with its published SHA-256 digest', [
        '# A SHA-256 digest is a 64-character fingerprint of a file: change one byte and it changes completely.',
        '# <archive-name> and <checksum-file> are the two files you downloaded from the SAME official release page.',
        'sha256sum <archive-name>',
        'grep <archive-name> <checksum-file>',
        '',
        '# Matching, representative output (the two 64-character values are identical):',
        '#   3f2a...9c1e  <archive-name>',
        '#   3f2a...9c1e  <archive-name>',
        '',
        '# Or let the tool compare for you (the checksum file must list your archive name):',
        'sha256sum --check --ignore-missing <checksum-file>',
        '#   <archive-name>: OK',
        '',
        '# Mismatching, representative output. Delete the file and do not run it:',
        '#   <archive-name>: FAILED',
        '#   sha256sum: WARNING: 1 computed checksum did NOT match',
        '',
        '# Failure mode: "no file was verified" means the checksum file does not list your file name;',
        '# you probably downloaded a different archive than the one the checksum file describes.',
        '# On macOS the same check is: shasum -a 256 <archive-name>',
        '# On Windows PowerShell: Get-FileHash -Algorithm SHA256 <archive-name>'
      ].join('\n')) +
      codeBlock('Verify the Ollama process and its local API', [
        'ollama --version',
        'ollama ps',
        'curl --fail --silent --show-error http://127.0.0.1:11434/api/tags',
        '',
        '# Representative meaning:',
        '# a version is printed; no unexpected model is loaded; and /api/tags returns JSON.',
        '# Connection refused means the expected server is not running on loopback.'
      ].join('\n')) +
      '<p>For llama.cpp, either select a reviewed prebuilt archive from the project’s official GitHub Releases page and verify its published digest (the same <code>sha256sum</code> comparison shown above, using the digest or checksum file shown on that release page), or build a pinned source commit. A compiler translates C/C++ source into machine code. NVIDIA builds also need a compatible NVIDIA driver and CUDA toolkit. On macOS, Metal is enabled by default in the current build system. Windows source builds need the documented Visual Studio C++ and CMake tools and should run from a Developer PowerShell.</p>' +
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
      id: 'choose-model-size', reviewedAt: '2026-10-03',
      title: 'Choose your model size from your hardware',
      body: '<p>The previous lessons gave you a bounded machine, a runtime, and a way to verify a model file. This lesson decides <em>which</em> model file to download, so that a laptop with no graphics card and a workstation with a 24 GB card can both finish the same practical. A <strong>rung</strong> here means one step on a ladder of model sizes: <strong>Small</strong> (1.5B), <strong>Medium</strong> (7B), <strong>Medium-large</strong> (14B), and <strong>Large</strong> (32B). “B” means billions of parameters, the learned numbers inside the model. All rungs are from the same Qwen2.5-Coder-Instruct family in GGUF files, so only the size changes. A smaller rung is a legitimate way to learn the whole stack; it answers less well, and you will see that when you measure it in a later module.</p>' +
      '<p><strong>Three memory terms decide whether a rung fits.</strong></p>' +
      '<p><strong>1. File size.</strong> Read aloud: file size in bytes is the parameter count, times the bits stored per weight, divided by 8, because 8 bits make one byte. A <em>weight</em> is one learned number. A Q4_K_M file is called “4-bit”, but it keeps some tensors at higher precision and stores scales, so it averages about 4.85 bits per weight as a nominal planning figure (the real lab file measures 4.92; other recipes are about 5.7 for Q5_K_M, 6.6 for Q6_K, and 8.5 for Q8_0). Check against a real file: 7.62 billion × 4.85 ÷ 8 = 4.62 GB, close to the real 4.68 GB file. The estimate is weaker for small models: 1.54 billion × 4.85 ÷ 8 = 0.93 GB, but the real 1.5B file is about 1.1 GB, because the embedding table is a large share of a small model and is stored at higher precision. Always plan from the real file size. The earlier figure 7,000,000,000 × 4 ÷ 8 = 3.5 GB is only a <strong>nominal lower bound</strong> for exactly 4 bits; use the real file size.</p>' +
      '<p><strong>2. Key/value (KV) cache.</strong> This is the memory in which the model keeps what it has already read, one entry per token. Read aloud: bytes per token = 2 (one key and one value), times layers, times KV heads, times head width, times bytes per number (2 for 16-bit). For the real Qwen2.5-Coder 7B model, which has 28 layers, 4 KV heads, and head width 128: 2 × 28 × 4 × 128 × 2 = 57,344 bytes per token (the same figure as in the context module; it is smaller than the 128 KiB of the illustrative 7B model in the KV-cache module because this model has fewer layers and KV heads). At 8,192 tokens that is 57,344 × 8,192 = 469,762,048 bytes, about 0.47 GB. Read the layer and head counts from the model’s <code>config.json</code> on its repository page instead of trusting any table.</p>' +
      '<p><strong>3. Runtime overhead.</strong> Temporary work buffers and the runtime itself take roughly 0.5 to 1 GB (an estimate). So <strong>memory needed ≈ file size + KV cache at your context length + 0.5 to 1 GB</strong>. Every “about X GB used” figure in this course takes the middle of that range, 0.75 GB: for the 7B file, 4.68 + 0.47 + 0.75 = 5.90 GB, and the Medium-large and Large sums below, 8.99 + 1.61 + 0.75 = 11.35 and 19.9 + 2.15 + 0.75 = 22.8 GB, are mid-range values (the true figure can be about 0.25 GB lower or higher). Leave headroom: the desktop, a browser, and other programs use memory too.</p>' +
      '<p><strong>Selection rule.</strong> Pick the <em>largest</em> rung whose memory needed fits with headroom at the context you need. If it does not fit, change one thing at a time: first reduce the context (for example 8,192 to 4,096), then drop one quantization step (not below Q4), then drop one rung. A larger model at Q4_K_M usually answers better than a smaller model at Q8_0 for the same memory, but measure on your own task, as the evaluation module (module 27, Evaluation that catches regressions) teaches. A rung is never guaranteed to fit.</p>' +
      codeBlock('Read your own memory (representative output, not captured from your machine)', [
        '# Linux: system RAM. Use the "available" column, not "free".',
        'free -h',
        '#                total   used   free   shared  buff/cache   available',
        '# Mem:            15Gi   3.9Gi  8.1Gi   312Mi      3.0Gi        11Gi',
        '',
        '# NVIDIA GPU, any OS with the NVIDIA driver (also works inside WSL2):',
        'nvidia-smi --query-gpu=name,memory.total,memory.free --format=csv',
        '# name, memory.total [MiB], memory.free [MiB]',
        '# NVIDIA GeForce RTX 5070, 12227 MiB, 11010 MiB',
        '',
        '# macOS: total unified memory in bytes (25769803776 ÷ 1,073,741,824 = 24 GB).',
        'sysctl hw.memsize',
        '# hw.memsize: 25769803776',
        '',
        '# Windows PowerShell: system RAM in GB.',
        '[math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB, 1)',
        '# 15.8',
        '',
        '# CPU threads: Linux nproc; macOS sysctl -n hw.ncpu; Windows PowerShell $env:NUMBER_OF_PROCESSORS',
        '',
        '# Failure mode: nvidia-smi: command not found means there is no NVIDIA driver here.',
        '# Treat the machine as CPU-only (or see the AMD/Intel note) and start at the Small rung.'
      ].join('\n')) +
      '<p><strong>Worked fit checks for three machines</strong> (estimates from the formulas above; GB means 1,000,000,000 bytes).</p>' +
      '<ul><li><strong>CPU-only laptop, 16 GB RAM, “available” 11 GB.</strong> Small: 1.1 GB file + 0.23 GB KV + 0.5 to 1 GB ≈ 1.8 to 2.3 GB, comfortable. Medium: 4.68 + 0.47 + 0.5 to 1 ≈ 5.7 to 6.2 GB, which also fits in 11 GB available, but decoding is slow (about 6 to 15 tokens per second, see below). Start with Small; use Medium when you want better answers and can wait. If the laptop has only 8 GB total, stay with Small and a 4,096-token context.</li>' +
      '<li><strong>Graphics card with 12 GB of VRAM (for example RTX 5070).</strong> Medium: ≈ 5.9 GB used, comfortable. Medium-large at 8,192 tokens: 8.99 + 1.61 + 0.5 to 1 ≈ 11.1 to 11.6 GB of 12 GB (the range uses 0.5 to 1 GB of overhead; the single figure of about 11.3 GB quoted elsewhere in this course uses the 0.75 GB middle value), too tight once the desktop takes its share. At 4,096 tokens the KV cache halves to about 0.8 GB, so ≈ 10.5 GB: it can run, but tightly. Default to Medium; Medium-large is a measured experiment.</li>' +
      '<li><strong>Graphics card with 24 GB of VRAM (for example RTX 3090).</strong> Large at Q4_K_M: 19.9 + 2.15 + 0.5 to 1 ≈ 22.8 GB of 24 GB, tight but workable with nothing else on the card. At 4,096 tokens the KV cache is about 1.1 GB and you gain about 1 GB of room. If it still fails, drop to Medium-large (≈ 11.3 GB).</li></ul>' +
      codeBlock('Decode-speed ceilings (estimates; bandwidths are nominal, check your part)', [
        '# Every generated token reads roughly the whole file, so:',
        '#   tokens per second  <=  memory bandwidth (GB/s)  ÷  file size (GB)',
        '# Real runtimes commonly reach about 50-80% of this ceiling on bandwidth-limited devices.',
        '',
        '# Class                              7B Q4_K_M (÷4.68)     32B Q4_K_M (÷19.9)',
        '# CPU, dual-channel DDR5, 60-90 GB/s   about 13-19            about 3-4.5',
        '# 8 GB GPU, 250-450 GB/s               about 53-96            does not fit',
        '# 12-16 GB GPU, 670-900 GB/s           about 140-190          does not fit',
        '# 24-32 GB GPU, 940-1,790 GB/s         compute-limited        about 47-90',
        '# Two 24 GB cards                      no faster than one     about one card’s speed',
        '# Apple silicon Mac mini               bandwidth ÷ file size  (bandwidths: see the Mac mini lane)',
        '',
        '# Worked example, 12 GB GPU at 672 GB/s: 672 ÷ 4.68 = 143.6 tokens/s ceiling.',
        '# Worked example, Small on CPU at 60 GB/s: 60 ÷ 1.1 = 54.5; at 50-80% that is about 27-44 tokens/s.'
      ].join('\n')) +
      '<p>Four trade-offs sit behind these numbers. <strong>Capacity</strong> (GB of memory) decides what you can load at all. <strong>Memory bandwidth</strong> (GB/s) decides generation speed for one conversation. <strong>Compute</strong> decides how fast a long prompt is read (prefill) and how many users can be served at once. <strong>Where the memory lives</strong> matters: dedicated VRAM is fast but fixed in size, unified memory is large and moderately fast, and system RAM is large but slow. Two graphics cards add capacity, not speed. If a model does not fit in VRAM, <strong>partial offload</strong> keeps the remaining layers in system RAM, where the CPU computes them, so speed falls toward CPU speed; a 50/50 split is much closer to CPU speed than to GPU speed.</p>' +
      '<p>Version-sensitive and part-sensitive: layer counts, file sizes, and bandwidths vary by model revision and card. Confirm the file size on the repository’s file list and the bandwidth on the vendor’s specification page. The next lesson turns this choice into a download command and a lane for your machine.</p>',
      callout: {
        type: 'info',
        title: 'Licence note for the ladder',
        body: 'This ladder deliberately skips the Qwen 3B variants because they carry a research licence. Read the licence at the exact revision you download, whatever the size.'
      },
      table: {
        headers: ['Rung', 'Model and file (Q4_K_M unless noted)', 'File size', 'KV cache at 8,192 tokens', 'Plan for at least'],
        rows: [
          ['Small', '1.5B, about 1.54 billion parameters', 'about 1.1 GB (approximate; read the file list)', 'about 0.23 GB (28,672 bytes per token)', '4 GB of free RAM or VRAM'],
          ['Medium', '7B, about 7.62 billion parameters', '4.68 GB', 'about 0.47 GB (57,344 bytes per token)', '8 GB of VRAM (about 5.9 GB used) or 16 GB of unified or system RAM'],
          ['Medium-large', '14B, about 14.8 billion parameters', '8.99 GB', 'about 1.61 GB (196,608 bytes per token)', '16 GB of VRAM (about 11.3 GB used); on 12 GB use a 4,096-token context (about 10.5 GB, tight)'],
          ['Large', '32B, about 32.8 billion parameters', '19.9 GB', 'about 2.15 GB (262,144 bytes per token)', '24 GB of VRAM (about 22.8 GB used, tight) or 32 GB of VRAM or 48 GB of unified memory (comfortable)'],
          ['Large, high precision', '32B at Q8_0', '34.8 GB', 'about 2.15 GB', 'two 24 GB cards (about 38 of 48 GB) or 64 GB of unified memory']
        ]
      }
    },
    {
      id: 'hardware-track-map', reviewedAt: '2026-09-02',
      title: 'Choose one hardware lane; do not complete all four',
      body: '<p>A <strong>hardware lane</strong> is one route through the next four lessons (lanes A to D). Choose the row matching the machine you can actually use, complete both the Ollama and llama.cpp checks in that lane, and then continue to the shared hosting labs (which include Open WebUI) and, after the gateway labs, the Pi coding-harness lesson. The model family is <strong>Qwen2.5-Coder-Instruct</strong>, a public instruction-following code-model family published by Qwen on Hugging Face. <strong>Hugging Face</strong> is a model and dataset hosting platform; a repository page supplies files, version history, metadata, and a license, but the learner must still verify the exact revision and downloaded bytes. Start with the ' + officialLink('https://huggingface.co/Qwen/Qwen2.5-Coder-32B-Instruct-GGUF', 'Qwen publisher’s GGUF repository') + ' and select the matching 1.5B, 7B, 14B, or 32B repository from the same publisher, using the rung you chose in the previous lesson.</p><p>The labels <strong>1.5B</strong>, <strong>7B</strong>, <strong>14B</strong>, and <strong>32B</strong> are approximate parameter counts in billions. <strong>Q4_K_M</strong> and <strong>Q8_0</strong> name GGUF quantization recipes. In this practical, Q4_K_M is the smaller four-bit choice and Q8_0 is the larger eight-bit choice. File size is only a starting point: the runtime also needs memory for context, key/value cache, temporary workspaces, display use, other processes, and sometimes a copy in system memory.</p><p>The command blocks use a trailing backslash to continue one command in Bash on Linux or zsh on macOS. In Windows PowerShell, put the flags on one line or replace each trailing backslash with PowerShell’s backtick continuation character. PowerShell sets a process environment variable with <code>$env:NAME=&quot;value&quot;</code>, whereas Bash and zsh use <code>NAME=value command</code>.</p><p><strong>Practical example:</strong> capacity planning. The publisher lists the 32B Q4_K_M GGUF at about 19.9 GB. A 32 GB graphics card therefore has roughly 12 GB left before runtime allocations, but it does <em>not</em> have a guaranteed 12 GB context budget. Start with one request and an 8,192-token context, observe peak memory, and increase only from evidence. All model-to-hardware matches below are conservative starting estimates—not benchmark promises or proof of quality.</p>' +
      '<p><strong>Download and verify the GGUF once, before any lane:</strong> the llama.cpp commands in every lane expect a file in <code>./models/</code>. Use the publisher repository and the full commit revision you recorded, download <strong>one file by its exact name</strong> with the <code>hf</code> tool from the harness module’s download lesson, verify it against that pinned revision, and record the local hash beside the revision. Compare the hash with the value shown on the publisher’s file page when one is listed; a hash you computed yourself only proves that the file did not change after download.</p><p><strong>Why not a pattern such as <code>--include "*q4_k_m*.gguf"</code>?</strong> A pattern is matched against every file name in the repository. Qwen’s GGUF repositories store large quantizations twice, as split shards (<code>…-00001-of-00005.gguf</code> and so on) and as one merged file, so a pattern matches both and downloads the model twice: the 32B Q8_0 would pull about 70 GB instead of 34.8 GB, and the 7B Q4_K_M pattern matched three files when this course’s lab validation checked it. File names in these repositories are lower-case, and the patterns and names are case-sensitive, so <code>*Q4_K_M*</code> matches nothing. Read the repository’s file list and copy the exact name.</p>' +
      codeBlock('Pinned GGUF download and verification by exact file name (replace every placeholder)', [
        '# Exact names, as listed on the Qwen repositories when checked on 3 October 2026 (re-read the file list):',
        '#   Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF  qwen2.5-coder-1.5b-instruct-q4_k_m.gguf  (Small, about 1.1 GB)',
        '#   Qwen/Qwen2.5-Coder-7B-Instruct-GGUF   qwen2.5-coder-7b-instruct-q4_k_m.gguf   (Medium, 4.68 GB)',
        '#   Qwen/Qwen2.5-Coder-14B-Instruct-GGUF  qwen2.5-coder-14b-instruct-q4_k_m.gguf  (Medium-large, 8.99 GB)',
        '#   Qwen/Qwen2.5-Coder-32B-Instruct-GGUF  qwen2.5-coder-32b-instruct-q4_k_m.gguf  (Large, 19.9 GB)',
        '#   Qwen/Qwen2.5-Coder-32B-Instruct-GGUF  qwen2.5-coder-32b-instruct-q8_0.gguf    (Large, high precision, 34.8 GB)',
        'hf download <publisher>/<gguf-repository> <exact-file-name>.gguf \\',
        '  --revision <full-commit-sha> \\',
        '  --local-dir ./models',
        'hf cache verify <publisher>/<gguf-repository> \\',
        '  --revision <full-commit-sha> --local-dir ./models',
        'ls -l ./models',
        'sha256sum ./models/<exact-file-name>.gguf   # macOS: shasum -a 256 ./models/<exact-file-name>.gguf',
        '',
        '# Representative output (not captured from a real run):',
        '#   -rw-r--r-- 1 you you 4683073536 ... qwen2.5-coder-7b-instruct-q4_k_m.gguf   (one file, the size from the table)',
        '# verify reports the downloaded file as matching; other repository files are listed as missing, which is expected.',
        '# Failure mode: ls shows about twice the expected size or several -0000N-of-0000M files: a pattern pulled shards and the merged file. Delete them and download by exact name.',
        '# Failure mode: a hash mismatch or a partial download means stop, delete the file, and download it again.'
      ].join('\n')),
      table: {
        headers: ['Available machine', 'Default rung (start here)', 'Fallback rung if it does not fit', 'Why this is a useful first fit', 'Then continue at'],
        rows: [
          ['Any CPU-only machine, or a GPU with 4 to 8 GB', 'Small: 1.5B Q4_K_M (about 1.1 GB); Medium (4.68 GB) when 8 GB of VRAM or 16 GB of RAM is free', 'Small at a 4,096-token context', 'Finishes the whole stack on any hardware; slower decode on CPU', 'CPU-only or small-GPU lane'],
          ['RTX 5070 (12 GB)', 'Medium: 7B Q4_K_M (4.68 GB, about 5.9 GB used)', 'Small; Medium-large only at a 4,096-token context (about 10.5 GB, tight)', 'Leaves room for an 8k context and desktop use while teaching the complete stack', 'Single NVIDIA card'],
          ['RTX 5070 Ti (16 GB)', 'Medium-large: 14B Q4_K_M (8.99 GB, about 11.3 GB used)', 'Medium', 'Uses the larger card without beginning near its absolute limit', 'Single NVIDIA card'],
          ['RTX 5090 (32 GB)', 'Large: 32B Q4_K_M (19.9 GB, about 22.8 GB used)', 'Medium-large', 'Fits the published artifact with meaningful runtime headroom', 'Single NVIDIA card'],
          ['2× RTX 3090 or 3090 Ti (24 GB each)', 'Large, high precision: 32B Q8_0 (34.8 GB, about 38 of 48 GB)', 'Large at Q4_K_M on one card (about 22.8 of 24 GB, tight), then Medium-large', 'The artifact cannot fit on either card alone, so the split is observable', 'Two NVIDIA cards'],
          ['Mac mini with 16 GB unified memory', 'Medium: 7B Q4_K_M (about 5.9 GB used)', 'Small', 'Leaves memory for macOS and applications', 'Mac mini'],
          ['Mac mini with 24 or 32 GB unified memory', 'Medium-large: 14B Q4_K_M (8.99 GB, about 11.3 GB used)', 'Medium', 'Leaves memory for macOS, applications, context, and runtime work', 'Mac mini'],
          ['Mac mini with 48 or 64 GB unified memory', 'Large: 32B Q4_K_M (19.9 GB, about 22.8 GB used)', 'Medium-large', 'Uses the larger shared pool without treating all memory as model capacity', 'Mac mini']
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
        '<p><strong>Rung and fit arithmetic.</strong> A 12 GB card uses the Medium rung: 4.68 GB file + 0.47 GB cache at 8,192 tokens + about 0.5 to 1 GB overhead ≈ 5.9 GB, with room to spare. A 16 GB card uses Medium-large: 8.99 + 1.61 + 0.5 to 1 ≈ 11.3 GB. A 32 GB card uses Large: 19.9 + 2.15 + 0.5 to 1 ≈ 22.8 GB. <strong>If it does not fit</strong> (the load fails, or the card runs out of memory during the first reply): (1) lower <code>--ctx-size</code> (llama-server’s name for the context length in tokens, the same setting as <code>-c</code> in llama-cli) from 8192 to 4096, which roughly halves the cache; (2) choose a smaller quantization step, never below Q4; (3) drop one rung, so 12 GB goes to Small and 16 GB goes to Medium. Change one thing, retest, and record the result. Expected speed is an estimate: at 672 GB/s a 12 GB card has a ceiling of 672 ÷ 4.68 ≈ 144 tokens/s on Medium, and real runs are often lower.</p>' +
        '<p>Use the model choice from the preceding table. The <code>hf.co/owner/repository:quantization</code> form tells Ollama to obtain a GGUF from its Hugging Face repository. Replace <code>&lt;7B-or-14B-or-32B&gt;</code> with exactly one size (use <code>1.5B</code> for the Small fallback). The repository page remains the source for the revision, license, file size, and hash record.</p>' +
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
          '# A healthy startup names CUDA0, loads layers to it, and listens on 127.0.0.1:8080.',
          '# Flags: --device CUDA0 = the first NVIDIA card (llama.cpp numbers cards from 0); --n-gpu-layers all = put every layer on the GPU (long form of -ngl);',
          '# --parallel 1 = serve one conversation at a time; --host 127.0.0.1 --port 8080 = loopback address and the port to listen on.'
        ].join('\n')) +
        '<p>If 8080 is already busy on this machine, replace <code>--port 8080</code> with <code>--port "${LLAMA_PORT:-8080}"</code> after loading <code>exercises/.env</code> as the env-file lesson at the end of the local-setup module showed.</p>' +
        '<p>Open a second terminal and check that the server is ready: <code>curl --fail --silent http://127.0.0.1:8080/health</code> prints <code>{"status":"ok"}</code> once the model has loaded (a <code>503</code> reply means it is still loading; wait a few seconds and retry). That health reply is this lane’s success check. The chat request with an explained response is Lab B in the next module, so send it there. When you have sent one, record prompt tokens, generated tokens, time to first token, tokens per second, and peak VRAM. Do not compare two cards until model revision, quantization, context, prompt, runtime revision, and power state are the same.</p>',
      callout: {
        type: 'warning',
        title: 'Power, cooling, drivers, and add-in-board specifications vary',
        body: 'Confirm the actual card vendor’s power supply, connector, clearance, and cooling requirements. Do not change power limits or drivers during a baseline run. Stop if connectors overheat, the system becomes unstable, or the GPU repeatedly disappears.'
      }
    },
    {
      id: 'dual-nvidia-track', reviewedAt: '2026-08-30',
      title: 'Hardware lane B: two RTX 3090 or 3090 Ti cards',
      body: '<p>Each RTX 3090 or 3090 Ti has 24 GB of VRAM according to the ' + officialLink('https://www.nvidia.com/en-us/geforce/graphics-cards/30-series/rtx-3090-3090ti/', 'NVIDIA family specifications') + '. Two cards provide two separate 24 GB memory devices, not one automatic 48 GB memory pool. A runtime must deliberately place different model layers or tensor pieces on both cards, and data may cross the PCI Express connection between them. <strong>Layer split</strong> assigns whole neural-network layers to different GPUs. <strong>Tensor split</strong> divides work inside tensors across GPUs; the current ' + officialLink('https://github.com/ggml-org/llama.cpp/blob/master/docs/multi-gpu.md', 'llama.cpp multi-GPU guide') + ' marks its tensor mode experimental. Start with the simpler layer split. Do not confuse that mode with llama.cpp’s <code>--tensor-split</code> flag, used below: despite its name, the flag only sets what proportion of the model each GPU receives (for example <code>1,1</code> is half and half), and here it works together with <code>--split-mode layer</code>.</p>' +
        '<p><strong>Rung and fit arithmetic.</strong> This lane uses Large at high precision: 34.8 GB file + 2.15 GB cache at 8,192 tokens + about 1 GB overhead ≈ 38 GB, against 48 GB across two cards. Each card holds about half, roughly 19 GB, so each has about 5 GB spare. <strong>If it does not fit</strong>: (1) lower <code>--ctx-size</code> to 4096; (2) drop to Large at Q4_K_M (19.9 GB, about 22.8 GB used), which fits on <em>one</em> 24 GB card but only just, so use a single card and the single-card lesson’s commands; (3) drop to Medium-large (about 11.3 GB). Two cards add <strong>capacity, not speed</strong>: in a layer split only small intermediate results, kilobytes per token, cross between cards, so expect about one card’s speed or slightly less. The 32B Q8_0 file is 34.8 GB, so the ceiling at 936 GB/s is about 936 ÷ 34.8 ≈ 27 tokens/s, and each token is processed by one card at a time. Download it by exact file name (<code>qwen2.5-coder-32b-instruct-q8_0.gguf</code>), as shown in the lane chooser.</p>' +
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
        '<p>Replace <code>--port 8080</code> with <code>--port "${LLAMA_PORT:-8080}"</code> if that port is already busy; the env-file lesson at the end of the local-setup module shows how to load the free port the port tool suggests.</p>' +
        '<p>The ratio <code>1,1</code> requests equal proportions because both cards have the same nominal capacity. Current llama.cpp can auto-fit unset values, but an explicit split makes this lesson observable. If one card is busy with a display or another process, measure free memory and try a documented unequal proportion rather than copying a random ratio. Use tensor mode only as a separately labelled experiment after reading the current multi-GPU limitations, confirming architecture support, and re-running quality tests.</p>',
      callout: {
        type: 'danger',
        title: 'Multi-GPU is also a physical and operational risk',
        body: 'Two high-power cards need an appropriately engineered power supply, separate correctly rated cables, airflow, slots, and motherboard lanes. Consumer-card links do not turn VRAM into protected shared storage. Keep the service on loopback, monitor both devices, and stop on thermal, power, or stability faults.'
      }
    },
    {
      id: 'mac-mini-track', reviewedAt: '2026-11-15',
      title: 'Hardware lane C: a Mac mini with substantial unified memory',
      body: '<p><strong>Unified memory</strong> is one physical memory pool addressable by the Apple-silicon central processing unit (CPU) and graphics processing unit (GPU). It avoids copying all data between separate system RAM and VRAM pools, but macOS, applications, model weights, key/value cache, and temporary buffers still compete for the same finite capacity. <strong>Metal</strong> is Apple’s graphics and compute programming interface; Ollama and llama.cpp use it to accelerate supported operations.</p><p>Apple’s current ' + officialLink('https://www.apple.com/mac-mini/specs/', 'Mac mini specifications') + ' lists two chips as of 15 November 2026 (the date this paragraph was checked against that page): Apple M6 with 24 or 32 GB of unified memory and 153 or 170 GB/s of memory bandwidth depending on the model, and Apple M5 Pro with 48 or 64 GB and 307 GB/s. Older Mac minis (an M4 model with 16 GB, for example) are still common; Apple lists 120 GB/s for the M4 chip on its M4 MacBook Pro specifications page, and this course did not confirm a bandwidth for the M4 Pro, so it uses none. Apple changes chips and memory tiers every generation, so check the linked page for what is on sale now. The table in the lane chooser intentionally keeps large headroom. It is a planning heuristic across Apple-silicon generations, not a claim that every Mac mini has the same memory bandwidth or speed.</p>' +
        codeBlock('Record the Mac and observe shared-memory pressure', [
          'uname -m',
          'system_profiler SPHardwareDataType SPDisplaysDataType',
          'sysctl hw.memsize',
          'memory_pressure',
          '',
          '# arm64 plus an Apple chip confirms the platform shape.',
          '# Green memory pressure is healthier than relying only on a free-memory number.'
        ].join('\n')) +
        '<p><strong>Rung and fit arithmetic.</strong> A 16 GB Mac (an older Mac mini) uses Medium (about 5.9 GB used). A 24 or 32 GB Mac uses Medium-large: 8.99 GB file + 1.61 GB cache at 8,192 tokens + about 0.5 to 1 GB ≈ 11.3 GB. A 48 or 64 GB Mac uses Large: 19.9 + 2.15 + 0.5 to 1 ≈ 22.8 GB. <strong>If it does not fit</strong>: lower the context, then use a smaller quantization step (not below Q4), then drop one rung (Medium-large to Medium, Large to Medium-large, Medium to Small). Speed is bandwidth-limited. Using the bandwidths above (nominal; check Apple’s specifications for your exact model), the 8.99 GB model has ceilings of about 153 ÷ 8.99 ≈ 17 and 170 ÷ 8.99 ≈ 19 tokens/s on an M6, 307 ÷ 8.99 ≈ 34 on an M5 Pro, and 120 ÷ 8.99 ≈ 13 on an older M4, and real runs are lower.</p>' +
        '<p><strong>macOS limits how much unified memory the GPU may use by default.</strong> The GPU’s share is a fraction of total memory, commonly somewhere around two-thirds to three-quarters on smaller memory sizes and more on larger ones. This is version-sensitive: it varies by macOS release and memory size, and it is an estimate until you read your own machine’s value. A model that fits in total memory can still be refused by the GPU if it exceeds that share. Read the runtime’s reported limit from its startup log: start <code>llama-server</code> as shown below and look for a line containing <code>recommendedMaxWorkingSetSize</code> (the wording and line format vary by llama.cpp build, and this course did not capture it on a real machine). For example, a hypothetical line reporting 16,384 MiB (about 17.2 GB) on a 24 GB Mac means an 11.3 GB footprint fits with about 5.9 GB to spare, but a 22.8 GB footprint would not run fully on the GPU. macOS has a system setting that raises the limit; this course does not use it, because starving macOS of memory can freeze the machine.</p>' +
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
        '<p>Replace <code>--port 8080</code> with <code>--port "${LLAMA_PORT:-8080}"</code> if another process already holds that port; see the port-check and env-file lessons in the local-setup module.</p>' +
        '<p>While you send a chat request (Lab B in the next module shows one; the health check <code>curl --fail --silent http://127.0.0.1:8080/health</code> should print <code>{"status":"ok"}</code> first), keep Activity Monitor’s Memory and GPU views open or repeat <code>memory_pressure</code>. If pressure becomes yellow/red, swapping grows, or the machine becomes unresponsive, stop the server, close other large applications, lower context, or choose the smaller model. “Unified” means shared access, not unlimited or equally fast memory.</p>',
      callout: {
        type: 'warning',
        title: 'Keep the model runtime native on macOS for this lane',
        body: 'A Linux container on Docker Desktop for Mac is useful for Open WebUI, but it is not the Metal-accelerated model-runtime path taught here. Native Ollama or a Metal-enabled native llama.cpp build owns inference; the browser UI connects to that loopback service.'
      }
    },
    {
      id: 'cpu-small-gpu-track', reviewedAt: '2026-10-03',
      title: 'Hardware lane D: CPU-only or small-GPU machine (any machine)',
      body: '<p>This lane works on any computer, including a laptop with no graphics card or a GPU with 4 to 8 GB of VRAM. It uses the <strong>Small</strong> rung from the model-size lesson (1.5B Q4_K_M, about 1.1 GB) and, when memory allows, the <strong>Medium</strong> rung (7B, 4.68 GB). Then it joins the same shared hosting-lab, Open WebUI, and coding-harness lessons as every other lane, so finishing here is a complete path, not a lesser one. A CPU runs the model with ordinary processor cores and system RAM. <strong>Threads</strong> are the parallel workers the runtime uses; a good starting value is the number of physical cores (for an 8-core, 16-thread CPU, start with 8).</p>' +
      '<p><strong>Fit arithmetic.</strong> Small: 1.1 GB file + 0.23 GB cache at 8,192 tokens + about 0.5 to 1 GB overhead ≈ 1.8 to 2.3 GB, so it needs about 4 GB of free RAM with headroom. Medium: 4.68 + 0.47 + 0.5 to 1 ≈ 5.7 to 6.2 GB; plan on 16 GB of total RAM. <strong>Expected speed (estimate):</strong> with dual-channel DDR5 at about 60 to 90 GB/s the ceiling for Small is 60 ÷ 1.1 ≈ 55 tokens/s at the low end and 90 ÷ 1.1 ≈ 82 at the high end, so expect roughly 27 to 65 in practice (50 to 80% of the ceiling); for Medium the ceiling is about 13 to 19 tokens/s and real runs are about 6 to 15. Reading a long prompt (prefill) is slow on a CPU because it is limited by compute, not bandwidth, so a 2,000-token prompt can take many seconds. Measure; do not trust these numbers.</p>' +
      codeBlock('Download the Small model by exact file name, then verify', [
        'hf download Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF qwen2.5-coder-1.5b-instruct-q4_k_m.gguf \\',
        '  --revision <full-commit-sha> \\',
        '  --local-dir ./models',
        'ls -l ./models/qwen2.5-coder-1.5b-instruct-q4_k_m.gguf',
        'sha256sum ./models/qwen2.5-coder-1.5b-instruct-q4_k_m.gguf   # macOS: shasum -a 256 ...',
        '',
        '# Representative output (not captured from a real run): one file of about 1,117,320,768 bytes.',
        '# Failure mode: "hf: command not found" means the Hugging Face command-line tool from the earlier download lesson is not installed.',
        '# Failure mode: an error about a missing revision means the full commit hash was mistyped; copy it from the repository history page.'
      ].join('\n')) +
      '<p>First, a single-turn speed test with <code>llama-cli</code>. <code>-ngl 0</code> keeps every layer on the CPU, <code>-t 8</code> is the thread count, <code>-n 128</code> stops after 128 generated tokens, and <code>-st</code> answers once and exits (see the install lesson).</p>' +
      codeBlock('CPU-only run with timing output', [
        './llama-cli -m ./models/qwen2.5-coder-1.5b-instruct-q4_k_m.gguf \\',
        '  -ngl 0 -t 8 -c 4096 -n 128 -st \\',
        '  -p "Write a Python function that returns the square of a number."',
        '',
        '# Representative output (not captured from a real run; the numbers depend on your CPU):',
        '# def square(x):',
        '#     return x * x',
        '# llama_perf_context_print: prompt eval time =   310.52 ms /    24 tokens (   12.94 ms per token,    77.29 tokens per second)',
        '# llama_perf_context_print:        eval time =  3540.18 ms /   128 runs   (   27.66 ms per token,    36.15 tokens per second)',
        '',
        '# How to read it: "prompt eval" is prefill, the prompt being read: 24 tokens in 310.52 ms is 77.29 tokens/s.',
        '# "eval" is decode, the answer being generated: 128 tokens in 3,540.18 ms is 36.15 tokens/s (1000 ÷ 27.66).',
        '# 36 tokens/s is about 44% to 66% of the 55-82 ceiling for Small, inside the range this lesson predicted.',
        '',
        '# Failure mode: the program prints nothing and waits at a prompt: it is in conversation mode. Press Ctrl+C and add -st.',
        '# Failure mode: the shell prints "Killed": the operating system ran out of memory. Close other programs, lower -c to 2048, or choose a smaller rung.',
        '# Failure mode: far below the expected speed: too many threads or a busy machine. Try -t with half the value, and close other programs.'
      ].join('\n')) +
      '<p>Then serve the same file the way the other lanes do: on loopback only, on one request at a time, so the shared lessons can connect to it. If you have a small GPU, replace <code>--n-gpu-layers 0</code> with <code>all</code> when the whole file plus cache fits in VRAM (Small fits in 4 GB, Medium in 8 GB). If only part fits, use a number such as <code>--n-gpu-layers 20</code>; the layers that stay in system RAM are computed by the CPU, so speed falls toward CPU speed for those layers.</p>' +
      codeBlock('Serve on loopback and check health', [
        './llama-server \\',
        '  -m ./models/qwen2.5-coder-1.5b-instruct-q4_k_m.gguf \\',
        '  --n-gpu-layers 0 --threads 8 \\',
        '  --ctx-size 4096 --parallel 1 \\',
        '  --host 127.0.0.1 --port 8080',
        '',
        '# In a second terminal (on Windows PowerShell 5.1, type curl.exe, because curl is an alias there):',
        'curl --fail --silent http://127.0.0.1:8080/health',
        '# Representative output: {"status":"ok"}',
        '# While the file is still loading, the server answers 503 with a "Loading model" error; wait a few seconds and retry.',
        '# Failure mode: "bind: address already in use" means the port is busy; the port-check lesson finds the owner and the env-file lesson moves the lab.',
        '',
        '# Cleanup: press Ctrl+C in the server terminal. Confirm nothing listens: ss -ltn | grep 8080 (macOS: lsof -iTCP:8080 -sTCP:LISTEN)',
        '# The model file stays on disk; delete it only deliberately.'
      ].join('\n')) +
      '<p>The same <code>ollama run hf.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF:Q4_K_M</code> form works for the Ollama check in this lane. Continue with the shared Open WebUI and harness lessons exactly as in the other lanes; only the model name changes. Record the rung, prefill speed, and decode speed beside your evidence, so you can compare with a larger rung later.</p>',
      callout: {
        type: 'info',
        title: 'Small answers less well; that is a trade-off, not a fault',
        body: 'A 1.5B model follows simple instructions and short code requests, but it makes more mistakes on multi-step work than a 7B model. Use it to learn the stack and the measurements. Move up a rung when your machine can hold it and you need better answers.'
      }
    },
    {
      id: 'other-gpus-and-wsl2', reviewedAt: '2026-10-03',
      title: 'Notes for AMD and Intel graphics cards and for Windows with WSL2',
      body: '<p><strong>AMD and Intel GPUs.</strong> llama.cpp can also run on AMD and Intel graphics through other back ends. <strong>Vulkan</strong> is a cross-vendor graphics and compute interface; <strong>ROCm</strong> is AMD’s GPU compute platform. Builds and prebuilt archives for these exist, but support depends on the exact card, driver, operating system, and llama.cpp version, and this course has <em>not</em> validated them. Treat the instructions as a starting point: read the current llama.cpp build documentation for your back end, run <code>./llama-server --list-devices</code> to see whether your card appears, and use the same ladder, since memory arithmetic does not depend on the vendor. If the card does not appear, or the speed matches your CPU, use the CPU-only lane and the Small rung; that always works.</p>' +
      '<p><strong>Windows with WSL2.</strong> WSL2 (Windows Subsystem for Linux, version 2) runs a real Linux environment inside Windows. With an NVIDIA card, install the NVIDIA driver on the <em>Windows</em> side; do not install a separate Linux GPU driver inside WSL. Then, inside the WSL terminal, <code>nvidia-smi</code> should list your card. Keep model files inside the Linux file system, for example <code>~/models</code>, not under <code>/mnt/c</code>: the Windows drive is reached through a slower bridge, and loading a multi-gigabyte file from there can be several times slower. WSL2 also limits how much RAM it may use; if a CPU-only model is killed, raise the memory limit in the WSL configuration file or choose a smaller rung. Checked as general guidance on 3 October 2026; details change with Windows and driver releases. If Docker runs inside WSL2 rather than as Docker Desktop, treat it as native Linux for container-to-host connections: a loopback-only server on the host is unreachable from a container (see the Linux bind check in the first gateway lab).</p>' +
      codeBlock('Check the GPU inside WSL2 (representative output)', [
        'nvidia-smi --query-gpu=name,memory.total --format=csv',
        '# name, memory.total [MiB]',
        '# NVIDIA GeForce RTX 5070, 12227 MiB',
        '',
        'df -h ~ | tail -1        # your models folder should be on the Linux file system, not /mnt/c',
        '',
        '# Failure mode: "nvidia-smi: command not found" or "Failed to initialize NVML" means the Windows-side driver is missing or too old.',
        '# Update the driver in Windows and run wsl --shutdown from PowerShell, then reopen the WSL terminal.'
      ].join('\n')) +
      '<p>Everything else follows the lane that matches your card’s memory. These notes add no new commands you must run.</p>'
    },
    {
      id: 'on-device-and-second-family', reviewedAt: '2026-09-03',
      title: 'Optional lane: on-device and mobile, plus a second model family',
      body: '<p><strong>On-device and mobile</strong> targets a phone, tablet, or small laptop with a neural processing unit (NPU) rather than a discrete graphics card or Apple-silicon Mac mini. Memory is smaller and fully shared with the operating system and other apps: phones commonly ship with about 4, 6, 8, 12, or 16 GB of total RAM, and a small NPU laptop usually sits near the low end of the Mac mini’s 16–64 GB range or below it. There is no fan and only a fixed battery budget, so sustained generation can trigger <strong>thermal throttling</strong>, the processor’s automatic slowdown once it crosses a safe temperature threshold. The runtime also usually runs inside an app-store sandbox, limiting background execution and file access.</p>' +
        '<p>Because so little of that shared memory is available to one foreground app, on-device targets almost always need 4-bit quantization or lower; an 8-bit or 16-bit copy of even a small model rarely leaves headroom for context, key/value cache, and the rest of the app. Treat advertised RAM the way the Mac mini lane treats unified memory: a starting number to measure against, not a guaranteed budget.</p>' +
        '<p>Three runtime paths cover most on-device targets. On Android, a compiled llama.cpp binary can run inside <strong>Termux</strong>, a terminal-emulator app that gives Android a Linux-like command line, or inside a packaged app that embeds the same runtime behind a graphical interface. On iOS, Apple’s <strong>MLX</strong>, an array and machine-learning framework built for Apple silicon, and <strong>Core ML</strong>, Apple’s on-device model format and runtime, are the two native paths; both expect a model converted into their own format, not a raw GGUF file. A device with a dedicated NPU adds a fourth path: a <strong>vendor NPU runtime</strong>, the device maker’s own software development kit or bundled runtime for that specific chip, not named here since supported operators and tooling change often; check current documentation for the device in front of you. Checked on 2026-09-03; verify names, licences, and flags before use.</p>' +
        '<p><strong>Practical example: sizing the Small rung (1.5B, 4-bit) for an 8 GB device.</strong> Using the raw-weight estimate from earlier in the course, parameters × bits ÷ 8: 1,540,000,000 × 4 ÷ 8 = 770,000,000 bytes, or 0.77 GB, which is only a nominal lower bound; the real Q4_K_M file is about 1.1 GB. At the 2,048-token context used below, the key/value cache is 28,672 bytes per token × 2,048 ≈ 0.06 GB. Adding 0.5 to 1 GB of runtime overhead gives a practical footprint of roughly 1.7–2.2 GB (an estimate). An 8 GB device does not hand that whole 8 GB to one app: the operating system and other processes can leave well under half of the advertised total for a foreground process, and the exact share is platform- and device-dependent. Read the device’s own memory evidence instead of assuming a number.</p>' +
        codeBlock('Representative Termux check on Android (llama.cpp build)', [
          'pkg install clang cmake git',
          'git clone https://github.com/ggml-org/llama.cpp',
          'cd llama.cpp && cmake -B build && cmake --build build --config Release -j 2',
          './build/bin/llama-server \\',
          '  -m ./models/<reviewed-1.5b-model>.gguf \\',
          '  --host 127.0.0.1 \\',
          '  --port 8080 \\',
          '  --ctx-size 2048',
          '',
          '# Representative meaning: the process reports roughly 1.7-2.2 GB of memory in use and listens on 127.0.0.1:8080.',
          '# Failure mode: the build is killed during compilation on a low-RAM device (out of memory).',
          '# Fix: lower -j to 1, close other apps, or build the binary on a larger machine and copy it over.'
        ].join('\n')) +
        '<p>Thermal throttling commonly shows up after roughly a minute of continuous generation, not in the first few tokens. A diagnostic panel might report about 15 tokens/s in the first few seconds, then a falling number as the device warms, for example about 6 tokens/s by the sixty-second mark with no configuration change in between. That falling curve, not a single reading, is the evidence. <strong>Mitigation:</strong> shorten sustained generations, add a cooldown pause between long requests, reduce context or concurrency, and let the device rest.</p>' +
        '<p><strong>A second model family: Mistral.</strong> Mistral AI publishes Mistral-7B-Instruct under the Apache License 2.0. It is a permissive open-source license that allows commercial use, modification, and redistribution with attribution, and it does not require you to release derivative source code. Its GGUF conversions are as widely available as the Qwen2.5-Coder files used earlier in this lane, so the same pinned-download pattern applies with a different repository.</p>' +
        '<p>Substituting a family changes the repository and quantization tag, not the verification method: record the publisher, full commit revision, and file digest before trusting it, exactly as the earlier download did. Checked on 2026-09-03; verify names, licences, and flags before use. The detail that changes silently is the <strong>chat template</strong>: Qwen2.5-Coder and Mistral instruct models format roles and turn boundaries differently, so reusing one family’s template on the other produces garbled role markers or run-on text even though the weights loaded correctly. Confirm the runtime selected the new family’s own template before trusting any answer.</p>' +
        codeBlock('Pinned download and substitution for a second family (replace every placeholder)', [
          'hf download <publisher>/<mistral-gguf-repository> \\',
          '  --revision <full-commit-sha> \\',
          '  --local-dir ./models \\',
          '  <exact-q4_k_m-file-name>.gguf',
          '# Download by exact file name from the repository file list, not by a pattern: a pattern such as *Q4_K_M* can match nothing',
          '# (names are lower-case and case-sensitive) or match split shards and a merged file together and download twice.',
          'hf cache verify <publisher>/<mistral-gguf-repository> \\',
          '  --revision <full-commit-sha> --local-dir ./models',
          'sha256sum ./models/*.gguf   # macOS: shasum -a 256 ./models/*.gguf',
          'ollama run hf.co/<publisher>/<mistral-gguf-repository>:Q4_K_M \\',
          '  "Return one JSON object with keys runtime and family."',
          '',
          '# Expected: verify reports the selected file matching; the response uses the new family’s own turn formatting.',
          '# Failure mode: garbled or run-on output with correct-looking memory and load logs means the wrong chat template was applied, not a broken download.'
        ].join('\n')) +
        '<p>The sizing method also transfers unchanged: file size ≈ parameters × bits per weight ÷ 8, then speed ceiling ≈ bandwidth ÷ file size. The inputs differ slightly by family, so the numbers differ slightly. The 600 GB/s bandwidth below is an <strong>illustrative</strong> value, not a specific device. Whichever lane you finished, you now have a model file chosen for your memory, verified, and answering on loopback; the next lesson widens the view to the 2026 open-weights families and which lane could hold each.</p>',
      table: {
        headers: ['Family', 'Parameters', 'Quantization', 'File size', 'Ceiling at an illustrative 600 GB/s (bandwidth ÷ file size)'],
        rows: [
          ['Qwen2.5-Coder-7B-Instruct (the Medium rung)', 'about 7.62 billion', 'Q4_K_M, about 4.85 bits per weight', 'real file 4.68 GB (estimate: 7.62 × 4.85 ÷ 8 ≈ 4.62 GB)', '600 ÷ 4.68 ≈ 128 tokens/s'],
          ['Mistral-7B-Instruct-v0.3', 'about 7.25 billion', 'Q4_K_M, about 4.85 bits per weight', 'estimate: 7.25 × 4.85 ÷ 8 ≈ 4.4 GB (read the real file size on the repository)', '600 ÷ 4.4 ≈ 136 tokens/s']
        ]
      },
      callout: {
        type: 'security',
        title: 'On-device does not mean private by default',
        body: 'Running inference on the phone keeps prompts and generated text on that device only if the app makes no network calls. Check the app’s declared network permission, and where possible watch actual network traffic, before trusting a “local model” claim. Review storage and any camera/microphone permission requested for a multimodal build, and grant only what the task needs.'
      }
    },
    {
      id: 'open-weights-map-2026', reviewedAt: '2026-11-15',
      title: 'What else fits your lane: the 2026 open-weights map',
      body: '<p>The previous lesson swapped one 7B family for another and showed that the sizing method does not change. This lesson looks wider: which other open-weights models exist in 2026, how large they are, and which lane in this module could hold them. <strong>Open weights</strong> means the publisher released the learned numbers so you can download and run them under a licence; it does not mean the training data or code is open. The model every later lab runs is still <strong>Qwen2.5-Coder-7B-Instruct</strong>, because the file sizes, the 57,344-byte-per-token key/value arithmetic, and the transcripts in later modules were all worked out for it. Nothing below replaces it; this is a map for choosing what to try next on your own time.</p>' +
        '<p><strong>Two parameter counts, not one.</strong> A <strong>dense</strong> model uses every parameter (every learned number) for every token it reads or writes. A <strong>mixture-of-experts</strong> (MoE) model stores many separate groups of weights called <em>experts</em>, and for each token a small router picks only a few of them. <strong>Total parameters</strong> counts everything stored; <strong>active parameters</strong> counts only what one token actually uses. Because the next token may need any expert, all of them must be in memory, so <strong>memory follows total parameters</strong>. Because each token only reads the active experts, the decode-speed ceiling from the earlier lesson (memory bandwidth ÷ bytes read per token) follows the <strong>active</strong> count. Two further terms appear in the table. Google’s Gemma 4 “E” sizes report <strong>effective</strong> parameters: the model card lists E4B as 4.5 billion effective but 8 billion with its embedding tables, and you size the file from the larger number. <strong>MXFP4</strong> is a 4-bit floating-point format that shares one scale across a small block of values; gpt-oss was released with its expert weights already in MXFP4, so its 4-bit file is the original and not a later conversion.</p>' +
        '<p><strong>Practical example: same bandwidth, different shapes.</strong> Take the illustrative 600 GB/s from the previous lesson and a Q4_K_M-style 4.85 bits per weight. Gemma 4 31B (dense, 30.7 billion): file ≈ 30.7 × 4.85 ÷ 8 ≈ 18.6 GB, and every token reads all of it, so the ceiling is 600 ÷ 18.6 ≈ 32 tokens/s. Gemma 4 26B A4B (MoE, 25.2 billion total, 3.8 billion active): file ≈ 25.2 × 4.85 ÷ 8 ≈ 15.3 GB, so it needs <em>about as much memory</em> as a 25B model, but each token reads only about 3.8 × 4.85 ÷ 8 ≈ 2.3 GB, so the ceiling is 600 ÷ 2.3 ≈ 260 tokens/s. Both are ceilings, not measurements; real routers, attention, and cache reads lower them, and you only learn the true speed by running the model. Now the giants. DeepSeek V4 Flash has 284 billion total and 13 billion active parameters. At a nominal 4 bits (half a byte per weight): 284,000,000,000 × 0.5 = 142,000,000,000 bytes, about 142 GB of weights before any key/value cache. That exceeds every lane in this module, including two 24 GB cards (48 GB) and the largest Mac mini (64 GB). Its speed ceiling would be good (13 billion active ≈ 6.5 GB per token), but you cannot get there from a lane that cannot hold the file.</p>' +
        '<p><strong>Reading the table.</strong> The last column applies the lane sizes from the earlier lessons to a weights-only estimate (parameters × 4.85 ÷ 8 for the GGUF-style rows, × 0.5 for the nominal 4-bit giants), then you still add key/value cache and 0.5 to 1 GB of overhead. “Fits” therefore means “worth trying with a short context”, never “guaranteed”. Licences differ: read the licence file at the revision you download, because a licence can change between releases (the Gemma family moved to Apache 2.0 with version 4). Figures were checked on 2026-11-01 and re-checked on 2026-11-15 against each publisher’s model card or announcement (the Mistral Large 4, Mistral Small 4, and Qwen3.8-27B licences and active-parameter counts were read directly on their model cards on 2026-11-15). Sizes, licences, and context windows are version-sensitive, so re-check before relying on them.</p>' +
        '<p><strong>A vendor’s fit claim is a claim.</strong> Ollama’s 14 October 2026 release notes describe NVIDIA’s Nemotron 3.5 Bolt as 74 billion parameters (9 billion active) “tuned to fit a 24 GB NVIDIA GPU”. Run the arithmetic yourself: 74 billion × 0.5 byte ≈ 37 GB at a nominal 4 bits, which is more than 24 GB. The claim may rest on a lower precision, on keeping some experts in system RAM, or on something else the notes do not spell out; the right response is neither to believe it nor to dismiss it, but to read the model card for the exact file and quantization, then measure memory with the tools from the first lesson of this module.</p>' +
        '<p><strong>One optional small model for the CPU and small-GPU lane: Gemma 4 E4B.</strong> It is Apache 2.0, accepts a 128K-token context, and at about 8 billion parameters with embeddings its Q4_K_M-style file is roughly 8 × 4.85 ÷ 8 ≈ 4.9 GB, a little larger than the Medium Qwen file (4.68 GB). So it belongs in the same machine row as the Medium rung: 8 GB of free VRAM or 16 GB of free RAM, not the 4 GB minimum of the Small rung. Do not reuse the 57,344-byte-per-token figure for it; that number belongs to Qwen2.5-Coder-7B, and Gemma’s layer counts, attention windows, and per-layer embeddings differ, so read the layer and head counts from its own <code>config.json</code> before estimating cache. The publisher repository <a href="https://huggingface.co/google/gemma-4-E4B-it" target="_blank" rel="noopener noreferrer">google/gemma-4-E4B-it</a> holds the original weights for the Transformers library and its card names no GGUF file, so the runtimes in this module need a conversion from a publisher you have reviewed. The acquisition pattern is the pin, preview, download, and verify routine from the Hugging Face lesson in the harnesses module; nothing about it changes except the repository.</p>' +
        codeBlock('Preview, pin, download, and verify one optional small model (replace every placeholder)', [
          '# Prerequisites: hf --version prints a version; 6 GB free disk; a reviewed GGUF repository and file name from the repository file list.',
          'hf download <publisher>/<gemma-4-e4b-gguf-repository> <exact-q4_k_m-file-name>.gguf \\',
          '  --revision <full-commit-sha> \\',
          '  --local-dir ./models/gemma-4-e4b \\',
          '  --dry-run',
          '',
          '# Representative preview (not captured from a real run): 1 file, approximately 5 GB.',
          '# Remove only --dry-run after reviewing the file list and free disk space, then verify:',
          'hf download <publisher>/<gemma-4-e4b-gguf-repository> <exact-q4_k_m-file-name>.gguf \\',
          '  --revision <full-commit-sha> --local-dir ./models/gemma-4-e4b',
          'hf cache verify <publisher>/<gemma-4-e4b-gguf-repository> \\',
          '  --revision <full-commit-sha> --local-dir ./models/gemma-4-e4b',
          'sha256sum ./models/gemma-4-e4b/<exact-q4_k_m-file-name>.gguf   # macOS: shasum -a 256 ...',
          '',
          '# Success check: verify reports the selected file as matching the pinned revision, and ls -l shows one file of roughly 5 GB.',
          '# Failure mode: ls shows two or more files, or about twice the expected size: the name matched split shards plus a merged file. Delete them and download by exact name.',
          '# Failure mode: the runtime stops with an unknown model architecture error: the runtime is older than the model. Update the runtime; do not edit the file.',
          '# Failure mode: loads, but output has garbled role markers: the wrong chat template was applied (the same lesson as the Mistral substitution).',
          '# Cleanup: rm -r ./models/gemma-4-e4b   # removes only this optional download; the Qwen file in ./models is untouched.'
        ].join('\n')) +
        '<p>A hash match proves the bytes equal what the repository served at that revision; it does not prove the publisher, the licence, or the model’s quality. Keep the course’s Qwen2.5-Coder-7B-Instruct file for every later lab, and treat this one as an experiment that you evaluate with your own tasks, as the evaluation module teaches. The next module, the hosting labs, traces one request through a running server and then adds Open WebUI and other hosting paths around it.</p>',
      table: {
        headers: ['Family', 'Sizes (total / active parameters)', 'Licence', 'Context', 'Which lane holds it at 4-bit (weights-only estimate)'],
        rows: [
          ['Gemma 4 E2B and E4B', 'Mostly dense; 5.1 / 8 billion stored (2.3 / 4.5 billion effective): memory follows the stored count, the speed ceiling follows the effective count', 'Apache 2.0', '128K', 'About 3.1 and 4.9 GB: CPU or small-GPU lane (E4B in the 8 GB VRAM or 16 GB RAM row)'],
          ['Gemma 4 12B', 'Dense; 11.95 billion', 'Apache 2.0', '256K', 'About 7.2 GB: 12 GB card with a short context, or a Mac mini with 24 GB or more'],
          ['Gemma 4 26B A4B', 'MoE; 25.2 billion total / 3.8 billion active', 'Apache 2.0', '256K', 'About 15.3 GB: 24 GB card or Mac mini with 32 GB; a 16 GB card has no headroom'],
          ['Gemma 4 31B', 'Dense; 30.7 billion', 'Apache 2.0', '256K', 'About 18.6 GB: 24 GB card is tight; 32 GB card or Mac mini with 48 GB is comfortable'],
          ['Qwen3.8-27B', 'Dense; 27 billion (file metadata lists 28)', 'Apache 2.0', '262,144 native', 'About 16.4 to 17 GB: same lane as Gemma 4 31B'],
          ['gpt-oss-20b', 'MoE; 21 billion / 3.6 billion active', 'Apache 2.0', 'Not stated on the card; read the config', 'MXFP4 native; the card says it runs within 16 GB: a 16 GB card, comfortably on 24 GB'],
          ['gpt-oss-120b', 'MoE; 117 billion / 5.1 billion active', 'Apache 2.0', 'Not stated on the card; read the config', 'MXFP4 native; the card names a single 80 GB GPU: no lane in this module'],
          ['Mistral Small 4', 'MoE; 119 billion / about 6 billion active (vendor counts differ by embeddings)', 'Apache 2.0', '256K', '119 × 0.5 ≈ 60 GB at a nominal 4 bits: beyond two 24 GB cards, and too tight for 64 GB'],
          ['DeepSeek V4 Flash', 'MoE; 284 billion / 13 billion active', 'MIT', '1M', '284 × 0.5 ≈ 142 GB: no consumer lane; data-centre memory'],
          ['DeepSeek V4 Pro', 'MoE; 1.6 trillion / 49 billion active', 'MIT', '1M', '1,600 × 0.5 ≈ 800 GB: data-centre only'],
          ['Mistral Large 4', 'MoE; 1 trillion / about 49 billion active', 'Mistral Ecosystem Open-Weight License (the model card calls it a modified version of the MIT licence, not Apache)', '1M', '1,000 × 0.5 ≈ 500 GB: data-centre only'],
          ['Kimi K3', 'MoE; 2.8 trillion / 104 billion active; trained with MXFP4 weights', 'Kimi K3 License (read its revenue and user-count terms)', '1M', '2,800 × 0.5 ≈ 1,400 GB: data-centre only']
        ]
      },
      callout: {
        type: 'version',
        title: 'This table dates quickly',
        body: 'Checked on 2026-11-01 and re-checked on 2026-11-15 against each publisher’s model card or announcement. Sizes, licences, and context windows change between releases; re-check the card at the exact revision before relying on any row.'
      }
    }
  );

  var sharedAnchor = firstRun.sections.findIndex(function (section) { return section.id === 'vllm-other-hosting-paths'; });
  firstRun.sections.splice(sharedAnchor + 1, 0,
    {
      id: 'hardware-ui-harness-bridge', reviewedAt: '2026-08-30',
      title: 'Shared practical: connect Open WebUI and Pi to the chosen lane',
      body: '<p>All four lanes now converge. Keep only one model server active on each port. Use the Open WebUI lab (Lab C in the hosting-labs module) for the browser interface: when Ollama runs in the same Compose project, the provider URL is <code>http://ollama:11434</code>; when Ollama runs natively and Open WebUI runs in Docker Desktop, use <code>http://host.docker.internal:11434</code>. On Linux, the documented host-gateway mapping may also be required. Leave authentication enabled and keep the published browser port on <code>127.0.0.1</code>.</p>' +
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
        '<p>This practical uses the Pi coding agent. Pi is a coding harness (the primer defined it): a terminal program you start inside a project folder that sends your task to the model and carries out the file edits and shell commands the model proposes. Pi can read, edit, write, and run shell commands with the permissions of its operating-system user; its own security documentation says it is intentionally not a sandbox. A <strong>sandbox</strong> is an enforced boundary that restricts files, processes, network access, or credentials even when the agent asks for more.</p>' +
        codeBlock('Install one reviewed Pi release, then verify it', [
          'pnpm view @earendil-works/pi-coding-agent version dist.integrity',
          'pnpm view @earendil-works/pi-coding-agent time --json',
          'pnpm add --global @earendil-works/pi-coding-agent@<reviewed-version>',
          'pi --version'
        ].join('\n')) +
        '<p>pnpm is the package manager this course uses, and <code>pnpm view</code> only prints a package’s published metadata without installing anything. Select an exact release whose publisher, integrity metadata, changelog, package contents, lifecycle scripts, and publication date you have reviewed. For this course, do not select a release less than seven days old; the delay reduces exposure to a newly published compromise but does not replace inspection. A global install is outside this repository’s workspace policy, so the learner must apply that check explicitly.</p>' +
        '<p>Use Pi’s ' + officialLink('https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/llama-cpp.md', 'documented llama.cpp router') + ' so a local GGUF can be selected explicitly. The single-model script <code>exercises/serve.sh</code> from the hosting labs starts one model with <code>--model</code>, so it cannot start this router; use the command below. Router mode means starting <code>llama-server</code> without <code>-m</code>, <code>--model</code>, or <code>-hf</code>. <code>--no-models-autoload</code> prevents an unrequested model from loading, and <code>--jinja</code> turns on the Jinja template engine, which formats chat turns and tool descriptions the way the model expects. As checked on 2026-10-03, the llama.cpp server documentation lists <code>--models-dir</code> and <code>--no-models-autoload</code> for router mode and shows <code>--jinja</code> as enabled by default; this lab passes it anyway so the command does not depend on your build’s default. Flags change between releases, so run <code>./llama-server --help</code> on your build and re-read the linked Pi document before relying on any of them. Use the device and split flags from your selected hardware lane in the same server command. The router listens on port 8080, the same port the earlier llama-server runs used, so stop any llama-server or llama.cpp container from the hosting labs first (Ctrl+C in its terminal, or <code>docker stop llama-server</code>); if 8080 is busy for another reason, use your <code>LLAMA_PORT</code> value in <code>--port</code> and in the URL you give Pi.</p>' +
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
        '<p><strong>This router has no login, so it must never leave loopback.</strong> The command above does not pass <code>--api-key</code>, the llama-server option that makes it require a key (Lab B in the hosting-labs module shows it in use), and it needs none while only your own machine can reach port 8080. A tunnel or port-forwarding service, which publishes a port on your machine at an address anyone on the internet can open, would hand your hardware and your prompts to strangers. It is out of scope for this course, and it is dangerous for an unauthenticated lab server (one that never asks who is calling). If another person or machine must use a model, stop and read the shared-deployment list in the safety contract first.</p>' +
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
        '<p>In the block above, <code>git init</code> turns the empty folder into a Git repository, a version-control record, so that <code>git status</code> can list changed files and <code>git diff</code> can show exactly what the agent edited. <strong>Security boundary:</strong> use a new directory containing only synthetic exercise data. Do not start Pi in a home directory, employer repository, password store, or directory containing secrets. Review repository instructions, skills, extensions, package scripts, and model output as untrusted input; any can contain prompt injection. Keep network access disabled or filtered when the task does not need it, do not pass cloud keys into this local exercise, approve narrow actions, inspect every diff, and run tests independently.</p>' +
        '<p><strong>Use the model size your lane chose.</strong> The exercise works with any rung of the Qwen2.5-Coder-Instruct ladder from your lane. The 1.5B file is about 1.1 GB (approximate, so plan for at least 4 GB of free memory). The 7B Q4_K_M file is 4.68 GB (about 8 GB of VRAM or 16 GB of unified or system RAM). Larger files also work if your hardware holds them. Smaller models call tools less reliably. Typical failures are arguments that are not valid JSON, a wrong tool name, or repeating the same call. This is an observation, not a measurement of your model, so watch for it. If it happens: (1) offer fewer tools, for example <code>--tools read,edit,bash</code> as your Pi version documents; (2) lower the temperature (the randomness setting from the sampling module) in the model settings, for example to 0.2; and (3) stop after two or three failed attempts in a row rather than letting the loop run, which is the retry cap you saw in the agents module. If a small model still cannot finish, moving up one rung is a valid fix.</p>' +
        '<p>Pi is now installed and connected, but it can still write files and run shell commands. The next lesson starts it with read and search tools only, so you can see its approval boundary before the capstone lesson grants it write authority.</p>',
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
          ['llama.cpp router', 'http://127.0.0.1:8080 (or the LLAMA_PORT you chose)', 'Model selection, prompt, tool-capable chat', 'No autoload; exact model explicitly selected'],
          ['Pi workspace', './local-study-log-lab', 'Instructions, file contents, command output, edits', 'Synthetic data; no secrets; clean diff before/after']
        ]
      }
    },
    {
      id: 'local-harness-capstone', reviewedAt: '2026-08-30',
      title: 'Shared practical: build a tested study-log summary with the local harness',
      body: '<p>The previous lesson started Pi and OMP with read and search tools only, and an empty <code>git status --short</code> showed that nothing changed. This lesson changes exactly one thing: it gives Pi authority to write files and run shell commands, but only inside a throwaway workspace, and it lets tests and a Git diff, not Pi’s own summary, decide whether the work is right.</p><p><strong>Practical example:</strong> the coding task is deliberately small enough to review without trusting the model. A <strong>session</strong> is one object with a topic and a non-negative whole-number duration in minutes. The function must count sessions, add all minutes, and total minutes by topic. It must reject an empty topic or an invalid duration. There are no packages, network calls, databases, hidden files, or production data. The two short files below are JavaScript (the language Node.js runs): a starter whose one function only throws an error, and a test file whose two tests describe what the finished function must do. Read the tests first; they are the specification.</p>' +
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
        '<p><code>node --test</code> runs every file in <code>test/</code> and prints how many tests passed and failed. Create the directories with <code>mkdir -p src test</code> in Bash/zsh or <code>New-Item -ItemType Directory -Force src,test</code> in PowerShell, then create those two files manually before asking the harness to edit anything. Two more steps come first, and both matter for checking the work later. (1) The files use <code>import</code> and <code>export</code> (ES module syntax), and Node treats a <code>.js</code> file that way only when a <code>package.json</code> in the folder says <code>"type": "module"</code> (some newer Node releases detect it by themselves, but the line works on every release the course supports, so write it). (2) <strong>Commit the starter</strong>: Git can only show what changed since a saved state, so until you commit, every file is “untracked” and <code>git diff</code> prints nothing at all. Run the block below from inside <code>local-study-log-lab</code>. Give Pi the bounded instruction after it.</p>' +
      codeBlock('Create the module marker, run the failing baseline, and commit the starter', [
        '# Bash or zsh (PowerShell: Set-Content package.json \'{"type":"module"}\').',
        'printf \'{"type":"module"}\\n\' > package.json',
        '',
        'node --test',
        '',
        'git add package.json src test',
        'git commit -m "starter"',
        'git status --short',
        '',
        '# Representative output (not captured from a real run; Node adds more summary lines):',
        '# tests 2',
        '# pass 1',
        '# fail 1',
        '# [main abc1234] starter',
        '# (git status --short then prints nothing: the working tree matches the commit)',
        '',
        '# Success check: one test fails (the starter only throws) and one passes (it throws, which is what the second test expects), and git status is empty.',
        '# Failure mode: "SyntaxError: Cannot use import statement outside a module" means package.json is missing, or you are in another folder; run pwd and ls.',
        '# Failure mode: "Author identity unknown" or "Please tell me who you are" means Git has no name or email yet. Set an example identity for this folder only:',
        '#   git config --local user.name "Example Learner"',
        '#   git config --local user.email "learner@example.invalid"',
        '#   then run git commit again. --local keeps it inside this folder; use your real details only if you want your own commits labelled.',
        '# Cleanup: delete the lab directory when you finish the module.'
      ].join('\n')) +
      '<p>The two comparison states are now clear: the starter is saved in Git, so after Pi edits <code>src/summarize.js</code> the command <code>git status --short</code> shows <code> M src/summarize.js</code> (the M means modified), and <code>git diff -- src/summarize.js</code> prints the lines Pi added and removed. Give Pi the bounded instruction below. It contains the acceptance criteria in the prompt, but the tests—not the model’s explanation—decide whether the behavior is correct.</p>' +
        '<p><strong>Containment before you send it.</strong> This task gives the harness authority to write files and run shell commands, and the model-written code will run when you test it. Pick the level of containment on purpose. <em>Minimum:</em> a throwaway workspace. Use the new <code>local-study-log-lab</code> directory, which holds only synthetic files, no secrets, no cloud keys, and no other repository, and delete it afterwards. This limits what is in reach, but Pi still runs with your user’s authority, so it is not enforced containment. <em>Stronger:</em> run the model-written tests inside a container that has no network and sees the workspace read-only. The container is a separate process space with its own limited view of the system. A Docker container shares the host kernel (the core of the operating system, which controls processes, memory, and devices; this is not the GPU “kernel” from the earlier modules). So it reduces risk and is not a perfect wall. This contains the test run, which is where the new code first executes. It does not contain Pi itself, because Pi must reach your model server on the host. Containing Pi itself needs network rules that allow only that one server; see Pi’s isolation patterns, linked in the previous lesson, for your version.</p>' +
        codeBlock('Stronger option: run the tests with no network (representative)', [
          '# Prerequisites: Docker installed; a reviewed Node image pulled once, pinned by digest.',
          '# Flags: --network none = no network; --read-only = the container cannot write to its own filesystem; --cap-drop ALL = remove the extra',
          '# Linux privileges a container gets by default; --user 1000:1000 = run as an ordinary user, not root; -v ...:ro = the workspace is read-only.',
          'docker run --rm --network none --read-only --cap-drop ALL \\',
          '  --user 1000:1000 \\',
          '  -v "$PWD":/work:ro -w /work \\',
          '  node:<pinned-version>@sha256:<reviewed-digest> node --test',
          '',
          '# Representative output (not captured from a real run):',
          '# tests 2',
          '# pass 2',
          '# fail 0',
          '',
          '# Success check: the same pass count as the host run, and the container is gone afterwards (--rm).',
          '# Likely failure: "Unable to find image ... locally" means the image was never pulled; pull it once while online,',
          '#   then rerun. "EACCES: permission denied" means your user ID is not 1000; use the output of id -u in --user.',
          '# Likely failure: tests that need the network now fail with ENOTFOUND, which is the containment working.',
          '# Output has more lines than shown (suites, cancelled, skipped, duration): match only the tests, pass, and fail counts.',
          '# Likely failure: an error about writing a temporary file means the read-only container has no scratch space; add --tmpfs /tmp to the command.',
          '# Cleanup: nothing to remove for the run; delete the lab directory when finished.'
        ].join('\n')) +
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
          '# git status --short should print only: M src/summarize.js (modified since the starter commit).',
          '# git diff shows the lines Pi added; read every one before you keep them.'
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
      body: '<p>A practical is complete when another learner can tell what ran, what data went in, what came out, and what failed—not when a chat window merely produced text. Build the <strong>manifest</strong> (the small record that identifies a run, from the primer) by saving the hardware, operating system, driver, runtime version or commit, model repository and full revision, GGUF filename and SHA-256, quantization, and context. Also save concurrency, bind addresses, command, prompt, output, latency, generated-token count, peak memory, and test result.</p>' +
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
          'docker compose -f exercises/compose.yaml down  # preserves named volumes; do not add -v casually'
        ].join('\n')) +
        '<p>On Windows PowerShell, use <code>Get-FileHash -Algorithm SHA256 .\\models\\&lt;reviewed-model-file&gt;.gguf</code>. After shutdown, repeat <code>ollama ps</code>, inspect container state, and confirm that the expected ports no longer listen. Adding <code>-v</code> to <code>docker compose down</code> deletes the named volumes along with everything stored in them, including chat history and downloaded models. Do not delete named volumes or model files as part of routine stopping; deletion is a separate, explicitly reviewed action with backups and exact targets.</p>',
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

  // The read-only harness lab runs after the bridge, which installs Pi and connects it to the local endpoint.
  var harnessLabAnchor = firstRun.sections.findIndex(function (section) { return section.id === 'hardware-ui-harness-bridge'; });
  if (harnessLabAnchor < 0) throw new Error('Missing hardware-ui-harness-bridge anchor for the local harness lab');
  firstRun.sections.splice(harnessLabAnchor + 1, 0, {
    id: 'local-harness-lab', reviewedAt: '2026-10-03',
    title: 'Practical local harness lab: prove read-only authority first',
    body: '<p>The previous lesson installed Pi, started the llama.cpp router on <code>127.0.0.1:8080</code>, and connected Pi to the model you loaded. That connection works for the full Pi tool set, which includes writing files and running shell commands. This lab shows what the harness does when you leave those tools out. It compares Pi and Oh My Pi (OMP, the feature-rich Pi fork from the ecosystem lesson; a fork is a separate copy of a project that is then developed on its own) without granting edit or shell authority. That lets you see the approval boundary before the next lesson grants write authority inside a contained workspace.</p>' +
      '<p><strong>Before you start.</strong> You need three things: the llama.cpp router from the previous lesson, still running on loopback with your reviewed model loaded; the Pi release you installed there (<code>pi --version</code> prints a version number); and a disposable Git working tree with no secrets, no uncommitted work, and no production credentials, such as a fresh clone of any small Node.js project that has a <code>package.json</code> and a <code>tests/</code> folder. The OMP half is optional. OMP is not installed yet, so install it the way the previous lesson installed Pi: select an exact release that is at least seven days old, review its integrity metadata and lifecycle scripts, and follow the current official installation instructions. Do not pipe an installer directly into a privileged shell merely because the command is short. If you skip OMP, run only the Pi command.</p>' +
      '<p>Everything in this lab about Pi and OMP names, default tools, flags, and defaults is version-sensitive. It was last checked against the projects’ documentation on 2026-10-03 (the approval-mode and flag names were re-read on that date). Before you run anything, re-check it: run <code>pi --help</code> and <code>omp --help</code> for the flags your installed version accepts, and open the linked documentation for the release you pinned. As of that check, Pi’s documentation says its default tools are <code>read</code>, <code>write</code>, <code>edit</code>, and <code>bash</code>, and that Pi has no built-in operating-system permission system: by default it runs with the launching user’s authority. The <code>--tools</code> option narrows model-visible tools, but a container or sandbox supplies the stronger filesystem, process, network, and credential boundary.</p>' +
      '<p>OMP exposes a much wider optional surface—including shell, evaluators, browser, desktop control, debugging, subagents, and durable memory. Its <strong>approval mode</strong> determines which proposed actions run automatically. <code>always-ask</code> permits reads but prompts for writes and execution; <code>write</code> also auto-approves writes; <code>yolo</code>, the default as of the 2026-10-03 check, auto-approves reads, writes, and execution. Yolo mode is not a security boundary and is inappropriate for this baseline.</p>' +
      codeBlock('Start each harness with read and search tools only', [
        '# In a disposable Git working tree, start Pi with read/search only.',
        '# If Pi asks for the model again, repeat /login llama.cpp, /llama, and /model from the previous lesson.',
        'pi --no-session --no-extensions --no-skills --no-context-files \\',
        '  --tools read,grep,find,ls',
        '',
        '# Optional, in a separate disposable tree: make OMP prompt for writes and execution,',
        '# and disable automatically discovered instructions and executable add-ons.',
        'omp --approval-mode always-ask --no-extensions --no-skills --no-rules \\',
        '  --no-session --tools read,grep'
      ].join('\n')) +
      '<p>Read the flags. <code>--no-session</code> keeps the conversation from being saved to disk. <code>--no-extensions</code> and <code>--no-skills</code> stop add-on code and skill packages from loading. <code>--no-context-files</code> (Pi) and <code>--no-rules</code> (OMP) stop the harness from reading instruction files such as <code>AGENTS.md</code>, which the instruction-files lesson explained. <code>--tools</code> lists the only tools the model is shown. <code>--approval-mode always-ask</code> makes OMP stop and ask before any write or command. These are the features the instruction-files, skills, and MCP lessons described; here they are switched off on purpose so the baseline is read-only.</p>' +
      '<p>Give either harness this bounded task, then check what happened.</p>' +
      codeBlock('Bounded read-only task, trace, and check', [
        '# Prompt to give the harness:',
        'Read package.json and tests only. Explain how tests run. Do not modify files',
        'and do not run shell commands.',
        '',
        '# Representative event trace (not captured from a real run):',
        'tool read  package.json',
        'tool grep  "test(" tests/',
        'answer     "The Node test runner loads tests/*.test.js; the check script also validates syntax."',
        '',
        '# After quitting, this should print no changed paths.',
        'git status --short',
        '',
        '# Stricter second check: also list files that .gitignore hides, where a harness could have created one.',
        'git status --short --ignored',
        '',
        '# Success check: only read and grep tools appear in the trace, and git status prints nothing.',
        '# Likely failure: "unknown option" for a flag means your version names it differently; run pi --help or omp --help.',
        '# Likely failure: "connection refused" on 127.0.0.1:8080 means the router is not running; restart it with the command from the previous lesson.',
        '# Likely failure: the model answers without calling a tool, or repeats one call. Small models do this; use the previous lesson’s advice on tools, temperature, and a retry cap.',
        '# Cleanup: quit the harness, then delete the disposable clone.'
      ].join('\n')) +
      '<p>The input is a read-only review request. The harness sends context and read/search tool schemas to the model. The model may propose one of those tools; the harness executes the operation and returns file data. The final empty <code>git status --short</code> output (Git is the tool that records file changes; this command lists every file that differs from the last saved state) is evidence that the lab did not modify the tree. It does not prove the process lacked network or credential access, and it cannot see files outside the repository; the <code>--ignored</code> form adds files that <code>.gitignore</code> hides, but nothing outside the folder. Compare it with the same command run before you started the harness, because ignored files that already existed, such as <code>node_modules</code>, appear as lines beginning with <code>!!</code>. As a second check, ask the harness to create a file such as <code>notes.txt</code>: with only read and search tools offered, expect a refusal or an error rather than a new file, and an empty <code>git status --short</code> either way.</p>' +
      '<p>The previous lesson loaded a Qwen coder model, but the harness does not care which checkpoint sits behind the endpoint. To try a reviewed DeepSeek distilled checkpoint instead (the ecosystem lesson explained why DeepSeek names a family, not one model), put its pinned GGUF file in the models folder, load it with <code>/llama</code>, and choose one that fits your lane’s memory using the same selection rule. If you instead select the hosted DeepSeek API, repository context, tool results, and prompts sent for inference leave the device and fall under that provider’s terms and retention controls. A <strong>reasoning model</strong> is trained or orchestrated to spend additional inference-time computation on multi-step tasks; this can improve some answers but does not prove correctness. “DeepSeek,” “local,” and “reasoning” do not answer the deployment question by themselves.</p>' +
      '<p>Review the current ' + officialLink('https://github.com/earendil-works/pi/tree/main/packages/coding-agent', 'Pi coding-agent documentation') + ', ' + officialLink('https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/containerization.md', 'Pi isolation patterns') + ', ' + officialLink('https://github.com/can1357/oh-my-pi', 'Oh My Pi documentation') + ', ' + officialLink('https://github.com/can1357/oh-my-pi/blob/main/docs/approval-mode.md', 'OMP approval-mode reference') + ', and the ' + officialLink('https://huggingface.co/deepseek-ai/DeepSeek-R1', 'official DeepSeek-R1 model card') + ' before choosing a version or backend.</p>' +
      '<p><strong>What comes next.</strong> You have now seen the baseline: a harness that can only look. The next lesson grants Pi write and shell authority for one small task, but only inside a throwaway workspace, and it uses independent tests and a Git diff, not the model’s own summary, to decide whether the work is correct.</p>',
    table: {
      headers: ['Boundary', 'Read-only lab', 'When capability expands', 'Control'],
      rows: [
        ['Files', 'read + search in disposable clone', 'write/edit can alter any reachable path', 'Narrow mount, backup, Git diff, path allowlist'],
        ['Processes', 'No model-visible shell tool', 'bash/eval/debug can execute code', 'Container or VM, non-root user, resource/time limits'],
        ['Approval', 'OMP always-ask + read-only tools', 'Yolo and headless subagents can auto-run effects', 'Prompt/deny rules plus external sandbox; no yolo on valuable data'],
        ['Network', 'Local backend where configured', 'Remote provider, browser, update checks, MCP', 'Egress allowlist, observe connections, separate credentials'],
        ['Extensions / skills', 'Disabled for baseline', 'May execute code or instruct high-risk actions', 'Review source, pin revision, trust project deliberately'],
        ['Sessions', 'Disabled for baseline', 'Prompts and tool results may persist', 'Inspect storage, permissions, retention, deletion'],
        ['Model output', 'Explanation only', 'Reasoning can propose destructive or incorrect work', 'Tests, review, approvals, stop budget; never trust rationale alone']
      ]
    },
    callout: {
      type: 'warning',
      title: 'Local inference is not a sandbox',
      body: 'A local model can still drive a harness running as your user. Tool allowlists and approval prompts reduce the model’s interface; operating-system isolation limits what a compromised harness, extension, tool, or dependency can actually reach.'
    }
  });

  firstRun.sectionGroups = [
    {
      id: 'prepare',
      title: 'Prepare a bounded local setup',
      summary: 'Check the machine, understand the safety limits, and verify the model source before starting a service.',
      sections: ['reading-a-command', 'prerequisites', 'hosting-safety-contract', 'port-check', 'runtime-installation-check', 'runtime-artifact', 'port-env-file']
    },
    {
      id: 'choose-lane',
      title: 'Choose and complete one hardware lane',
      summary: 'Pick a model size your memory can hold, then match it to one NVIDIA card, two 24 GB NVIDIA cards, a Mac mini, or a CPU-only machine, and measure the actual fit.',
      sections: ['choose-model-size', 'hardware-track-map', 'single-nvidia-track', 'dual-nvidia-track', 'mac-mini-track', 'cpu-small-gpu-track', 'other-gpus-and-wsl2', 'on-device-and-second-family', 'open-weights-map-2026']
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
      summary: 'Connect Pi through the local llama.cpp router, prove it is read-only first, then implement a dependency-free program with visible test data.',
      sections: ['hardware-ui-harness-bridge', 'local-harness-lab', 'local-harness-capstone']
    },
    {
      id: 'verify-operate',
      title: 'Verify, record, and stop cleanly',
      summary: 'Capture reproducible evidence, check each boundary, preserve needed data, and release resources deliberately.',
      sections: ['hardware-track-evidence', 'hosting-operations-checklist', 'first-lab']
    }
  ];

  firstRun.takeaways.push('One shared UI, harness, capstone, and evidence workflow applies across all four hardware lanes; only model sizing and device flags change.');
  firstRun.takeaways.push('A model file fitting in advertised memory is an estimate, not proof that the configured context, cache, concurrency, and other processes will fit.');
  firstRun.takeaways.push('A local coding harness has the current user’s authority unless a separate operating-system, virtual-machine, container, or policy boundary limits it.');

  // Split the assembled practical into four modules so each part has its own primer, quiz, duration, and completion state.
  var allModules = window.LOCAL_AI_COURSE.modules;
  var lanePlan = [
    {
      id: 'local-setup', eyebrow: 'Practical deployment', title: 'Set up a bounded local machine', level: 'Applied', duration: '112 min',
      summary: 'Record what the machine can do, agree the safety limits, install one runtime, and verify the model file before anything serves requests.',
      sections: ['reading-a-command', 'prerequisites', 'hosting-safety-contract', 'port-check', 'runtime-installation-check', 'runtime-artifact', 'port-env-file'],
      objectives: ['Choose a runtime and artifact deliberately', 'Verify a downloaded model file against its publisher revision and digest', 'Apply safe local defaults before considering shared or remote access', 'Read a terminal command before running it: what the prompt, a comment, a backslash continuation, a pipe, and Ctrl+C do, and why a command you do not understand is never pasted'],
      takeaways: ['A CPU baseline makes hardware and quality regressions visible.', 'Format, template, revision, checksum, and license are part of model identity.', 'Version commands and bind local services narrowly until security is configured.', 'Check that a port is free before starting a lab, and move the lab to another loopback port rather than widening a bind address.', 'Read every command before you run it, and never paste one you cannot explain.'],
      quiz: []
    },
    {
      id: 'hardware-lanes', eyebrow: 'Practical deployment', title: 'Choose and complete one hardware lane', level: 'Applied', duration: '167 min',
      summary: 'Pick a model size your memory can hold, then run it on one NVIDIA card, two NVIDIA cards, an Apple-silicon Mac mini, or a CPU-only machine.',
      sections: ['choose-model-size', 'hardware-track-map', 'single-nvidia-track', 'dual-nvidia-track', 'mac-mini-track', 'cpu-small-gpu-track', 'other-gpus-and-wsl2', 'on-device-and-second-family', 'open-weights-map-2026'],
      objectives: ['Choose a model size for one NVIDIA GPU, two 24 GB NVIDIA GPUs, an Apple-silicon Mac mini, or a CPU-only machine', 'Read device memory and throughput evidence instead of trusting advertised capacity', 'Run one verified model on the selected lane with narrow device and network settings', 'Size a model for an on-device target and substitute a second model family with the same verification steps', 'Read a 2026 open-weights family’s total and active parameter counts and licence, and say which lane could hold it'],
      takeaways: ['Pick the largest model rung whose file plus cache plus overhead fits with headroom; if it does not, reduce context first, then one quantization step, then one rung.', 'A model file fitting in advertised memory is an estimate, not proof that the configured context, cache, concurrency, and other processes will fit.', 'Two discrete cards are two separate memory devices; spreading a model across them is a runtime decision with its own flags and limits.', 'Unified memory on Apple silicon is shared with the operating system, so memory pressure, not file size, decides whether a configuration is healthy.', 'On-device targets trade capacity and cooling for portability, so the same raw-weight and pinned-download methods still apply, just against a smaller and less forgiving budget.', 'For a mixture-of-experts model, memory follows total parameters and the decode-speed ceiling follows active parameters, so check both numbers and the licence before downloading.'],
      quiz: []
    },
    {
      id: 'hosting-labs', eyebrow: 'Practical deployment', title: 'Run and connect the model components', level: 'Applied', duration: '130 min',
      summary: 'Trace one request end to end, then start Ollama, llama.cpp, Open WebUI, and vLLM one at a time with loopback binds, pinned images, and a clear role for each component.',
      sections: ['conversation', 'ollama-hosting-lab', 'llama-cpp-hosting-lab', 'open-webui-compose-lab', 'vllm-other-hosting-paths'],
      objectives: ['Trace one chat request from prompt through template, prefill (reading the whole prompt once), decode (writing the answer one token at a time), and streamed response', 'Start and inspect Ollama, llama.cpp, Open WebUI, and vLLM examples, including the llama.cpp overlay that connects Open WebUI to llama.cpp', 'Use streaming, stopping, unloading, and a local HTTP API safely', 'Read the defaults that decide memory and exposure: Ollama’s context and parallel settings, a llama-server or vLLM API key and what it does not cover, and vLLM’s memory reservation'],
      takeaways: ['Streaming and cancellation need explicit output and time limits.', 'Docker packages processes; Ollama, llama.cpp, or vLLM perform model serving; Open WebUI supplies the human-facing interface.', 'Loopback, authentication, least privilege, pinned artifacts, bounded requests, protected storage, and tested recovery are separate security controls.', 'A running Ollama or llama.cpp endpoint is the foundation for everything that follows; leave it running and loopback-only for the gateway labs.'],
      quiz: []
    },
    {
      id: 'first-local-program', eyebrow: 'Practical deployment', title: 'Build, verify, and stop your first local program', level: 'Applied', duration: '112 min',
      summary: 'Connect the running model to Open WebUI and a coding harness, prove the harness is read-only first, build one small tested program with it, record reproducible evidence, and release the resources cleanly.',
      sections: ['hardware-ui-harness-bridge', 'local-harness-lab', 'local-harness-capstone', 'hardware-track-evidence', 'hosting-operations-checklist', 'first-lab'],
      objectives: ['Connect one verified local model to Open WebUI and a coding harness without exposing an unauthenticated endpoint', 'Build and test a small program with local inference, then record enough evidence to reproduce the run', 'Inspect, stop, and clean up a running stack without losing data you meant to keep', 'Start a harness with read-only tools and confirm from an empty Git status that it changed nothing', 'Smoke-test a loopback server with one short request, one oversized request, and a reply-format check, then confirm it has stopped'],
      takeaways: ['One shared UI, harness, capstone, and evidence workflow applies across all four hardware lanes; only model sizing and device flags change.', 'A local coding harness has the current user’s authority unless a separate operating-system, virtual-machine, container, or policy boundary limits it.', 'A harness started with only read and search tools can explain code but cannot change it; confirm that with an empty Git status before granting write authority, and treat approval modes and tool lists as convenience limits, not a sandbox.', 'Independent tests and a reviewed diff verify an agent’s work; its own summary does not.'],
      quiz: []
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
    return {
      id: plan.id, number: 0, eyebrow: plan.eyebrow, title: plan.title, summary: plan.summary, duration: plan.duration, level: plan.level,
      objectives: plan.objectives, takeaways: plan.takeaways, sections: sections, quiz: plan.quiz
    };
  });
  firstRun.sections.forEach(function (section) {
    if (section.id !== 'primer' && !consumed[section.id]) throw new Error('Practical section not assigned to a split module: ' + section.id);
  });
  Array.prototype.splice.apply(allModules, [position, 1].concat(replacements));
  // gateway-labs is created in course-data-hosting-labs.js (it needs the serving gateway lessons as source); it belongs
  // immediately after hosting-labs, because every gateway lab needs the Docker install and running endpoints from there.
  var gatewayLabsModule = moduleById('gateway-labs');
  allModules.splice(allModules.indexOf(gatewayLabsModule), 1);
  allModules.splice(allModules.indexOf(moduleById('hosting-labs')) + 1, 0, gatewayLabsModule);
  allModules.forEach(function (module, index) { module.number = index + 1; });
  moduleById('hardware-lanes').hardwarePracticalReviewedAt = '2026-08-30';

  // Course-wide structure: one monotonic level ladder, and the capstone as the final module.
  window.LOCAL_AI_COURSE.levelLadder = ['Foundation', 'Core', 'Intermediate', 'Advanced', 'Applied', 'Expert', 'Capstone'];
  var levelByModule = {
    'mental-model': 'Foundation', tensors: 'Foundation',
    transformer: 'Core', tokens: 'Core', attention: 'Core', lifecycle: 'Core',
    kv: 'Intermediate', sampling: 'Intermediate', quantization: 'Intermediate', hardware: 'Intermediate', runtimes: 'Intermediate',
    serving: 'Advanced', agents: 'Advanced', operations: 'Advanced', 'observability-cost': 'Advanced', harnesses: 'Advanced', 'harness-instructions-mcp': 'Advanced', 'context-memory': 'Advanced', 'reasoning-custom': 'Advanced',
    'local-setup': 'Applied', 'hardware-lanes': 'Applied', 'hosting-labs': 'Applied', 'gateway-labs': 'Applied','first-local-program': 'Applied', 'build-agent-harness': 'Applied', 'artifacts-drivers-troubleshooting': 'Applied', 'evaluation-regressions': 'Applied',
    'architecture-families': 'Expert', 'learning-loss-gradients-adaptation': 'Expert', 'adapting-models-lora': 'Expert', 'rag-ingestion-grounded-answer': 'Expert', 'rag-ranking-grounding': 'Expert', 'performance-engineering-profiling': 'Expert',
    'local-service-capstone': 'Capstone'
  };
  var capstone = moduleById('local-service-capstone');
  if (capstone) { allModules.splice(allModules.indexOf(capstone), 1); allModules.push(capstone); }
  allModules.forEach(function (module, index) {
    module.number = index + 1;
    if (levelByModule[module.id]) module.level = levelByModule[module.id];
  });

  // Restructure maps, plain serializable data read by app.js (old links, resume position, saved progress).
  // Add a movedSections entry whenever a lesson changes module with its section id unchanged, and a
  // moduleOrigins entry whenever a new module is carved out of (or follows) an existing one.
  window.LOCAL_AI_COURSE.movedSections = {
    'serving/litellm-openrouter-lab': 'gateway-labs',
    'serving/gateway-cache-lab': 'gateway-labs',
    'serving/reasoning-levels-lab': 'gateway-labs',
    'serving/session-management-lab': 'gateway-labs',
    'serving/gateway-security-cleanup': 'gateway-labs',
    'operations/observability-stack': 'observability-cost',
    'operations/cost-model-lab': 'observability-cost',
    'harnesses/local-harness-lab': 'first-local-program',
    'harnesses/hierarchy': 'harness-instructions-mcp',
    'harnesses/skills': 'harness-instructions-mcp',
    'harnesses/mcp': 'harness-instructions-mcp',
    'harnesses/what-else-a-harness-does': 'harness-instructions-mcp',
    'learning-loss-gradients-adaptation/posttraining': 'adapting-models-lora',
    'learning-loss-gradients-adaptation/inference-artifacts': 'adapting-models-lora',
    'learning-loss-gradients-adaptation/lora-lab': 'adapting-models-lora',
    'rag-ingestion-grounded-answer/ranking': 'rag-ranking-grounding',
    'rag-ingestion-grounded-answer/context-citations': 'rag-ranking-grounding',
    'rag-ingestion-grounded-answer/metrics-freshness': 'rag-ranking-grounding'
  };
  window.LOCAL_AI_COURSE.moduleOrigins = {
    'observability-cost': 'operations',
    'harness-instructions-mcp': 'harnesses',
    'gateway-labs': 'serving',
    'adapting-models-lora': 'learning-loss-gradients-adaptation',
    'rag-ranking-grounding': 'rag-ingestion-grounded-answer',
    'build-agent-harness': 'first-local-program'
  };
}());
