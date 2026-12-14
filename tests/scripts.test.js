const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync, spawn } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const root = path.resolve(__dirname, '..');
const node = process.execPath;

function run(scriptPath, args, options = {}) {
  return spawnSync(node, [scriptPath, ...args], { encoding: 'utf8', ...options });
}

function mkTmp(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function startServer(handler) {
  return new Promise((resolve) => {
    const server = http.createServer(handler);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

function stopServer(server) {
  return new Promise((resolve) => server.close(resolve));
}

// spawnSync blocks this process's event loop, so it must never be used while an in-process HTTP
// stub server (also running on this event loop) needs to answer the child process's request —
// that deadlocks both sides. Use this async spawn for anything that talks to a local stub server.
function runAsync(scriptPath, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(node, [scriptPath, ...args], options);
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('error', reject);
    child.on('close', (status) => resolve({ status, stdout, stderr }));
  });
}

// --- validate-quiz-bank ---------------------------------------------------

test('validate-quiz-bank CLI prints usage, emits a JSON report, and rejects an unknown module', () => {
  const scriptPath = path.join(root, 'scripts', 'validate-quiz-bank.mjs');

  const help = run(scriptPath, ['--help']);
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /Usage: node scripts\/validate-quiz-bank\.mjs/);

  const strict = run(scriptPath, ['--strict', '--module', 'local-setup', '--json']);
  assert.equal(strict.status, 0, strict.stderr);
  const report = JSON.parse(strict.stdout);
  assert.deepEqual(report.errors, []);
  assert.equal(report.strict, true);

  const unknown = run(scriptPath, ['--module', 'not-a-real-module']);
  assert.equal(unknown.status, 2);
  assert.match(unknown.stderr, /Unknown module/);
});

// --- export-quiz-bank ------------------------------------------------------

test('every export format carries the scenario of a multiple-choice question that has one', async () => {
  const quizModule = await import(pathToFileURL(path.join(root, 'scripts', 'export-quiz-bank.mjs')).href);
  const qtiModule = await import(pathToFileURL(path.join(root, 'scripts', 'export-qti.mjs')).href);
  const question = {
    id: 'demo-mc-scenario', type: 'multiple-choice', level: 'core', question: 'Which rung fits?',
    scenario: 'The laptop has 8 GB of RAM in total.', scenarioCode: 'free -h', options: ['Small', 'Large'], answer: 0,
    explanation: 'Small fits.', source: { moduleId: 'demo', sectionId: 's', objective: 0, route: '#/module/demo/lesson/s' }
  };
  const module = { id: 'demo', number: 1, title: 'Demo' };
  const entries = [{ module, question }];
  const markdown = quizModule.toMarkdown(entries, { answerKey: false });
  assert.match(markdown, /Situation: The laptop has 8 GB of RAM in total\./);
  assert.match(markdown, /free -h/);
  assert.match(markdown, /a\. Small/);
  assert.match(quizModule.toGift(entries), /The laptop has 8 GB of RAM in total\. Which rung fits\?/);
  assert.match(qtiModule.itemFor(module, question).xml, /<p>The laptop has 8 GB of RAM in total\.<\/p>/);
  // Questions without a scenario must not gain a Situation line.
  const plain = quizModule.toMarkdown([{ module, question: { ...question, scenario: undefined, scenarioCode: undefined } }], { answerKey: false });
  assert.doesNotMatch(plain, /Situation:/);
});

test('export-quiz-bank CLI writes json, gift, and markdown to a temp directory and fails closed on bad arguments', () => {
  const scriptPath = path.join(root, 'scripts', 'export-quiz-bank.mjs');
  const tmp = mkTmp('export-quiz-bank-');
  try {
    const jsonOut = path.join(tmp, 'bank.json');
    const jsonResult = run(scriptPath, ['--format', 'json', '--module', 'local-setup', '--out', jsonOut]);
    assert.equal(jsonResult.status, 0, jsonResult.stderr);
    const bank = JSON.parse(fs.readFileSync(jsonOut, 'utf8'));
    assert.ok(bank.questions.length > 0, 'json export must contain questions');
    for (const question of bank.questions) assert.match(question.source.route, /^#\/module\/[^/]+\/lesson\/[^/]+$/);

    const giftOut = path.join(tmp, 'bank.gift');
    const giftResult = run(scriptPath, ['--format', 'gift', '--module', 'local-setup', '--out', giftOut]);
    assert.equal(giftResult.status, 0, giftResult.stderr);
    assert.ok(fs.statSync(giftOut).size > 0);

    const mdOut = path.join(tmp, 'bank.md');
    const mdResult = run(scriptPath, ['--format', 'markdown', '--module', 'local-setup', '--out', mdOut]);
    assert.equal(mdResult.status, 0, mdResult.stderr);
    assert.match(fs.readFileSync(mdOut, 'utf8'), /# AI Curriculum quiz bank/);

    const badArgument = run(scriptPath, ['--bogus']);
    assert.equal(badArgument.status, 2, 'an unknown flag must exit 2');

    const badPersona = run(scriptPath, ['--format', 'json', '--persona', 'not-a-real-persona']);
    assert.equal(badPersona.status, 2, 'an unknown persona must exit 2 instead of throwing');
    assert.match(badPersona.stderr, /Unknown persona/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// --- export-glossary --------------------------------------------------------

test('export-glossary CLI renders markdown, json, and csv and rejects an unknown format', () => {
  const scriptPath = path.join(root, 'scripts', 'export-glossary.mjs');
  const tmp = mkTmp('export-glossary-');
  try {
    for (const format of ['markdown', 'json', 'csv']) {
      const out = path.join(tmp, `glossary.${format}`);
      const result = run(scriptPath, ['--format', format, '--out', out]);
      assert.equal(result.status, 0, result.stderr);
      assert.ok(fs.statSync(out).size > 0, `${format} export must not be empty`);
    }
    const entries = JSON.parse(fs.readFileSync(path.join(tmp, 'glossary.json'), 'utf8'));
    assert.ok(Array.isArray(entries) && entries.length > 0);
    assert.ok(entries[0].term && entries[0].route);

    const bad = run(scriptPath, ['--format', 'xml']);
    assert.equal(bad.status, 2);
    assert.match(bad.stderr, /--format must be markdown, json, or csv/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// --- build-scorm -------------------------------------------------------------

test('build-scorm CLI writes both packages to --out', () => {
  const scriptPath = path.join(root, 'scripts', 'build-scorm.mjs');
  const tmp = mkTmp('build-scorm-');
  try {
    const result = run(scriptPath, ['--out', tmp]);
    assert.equal(result.status, 0, result.stderr);
    const scorm12 = path.join(tmp, 'ai-curriculum-scorm12.zip');
    const scorm2004 = path.join(tmp, 'ai-curriculum-scorm2004.zip');
    assert.ok(fs.existsSync(scorm12), 'SCORM 1.2 package must be written');
    assert.ok(fs.existsSync(scorm2004), 'SCORM 2004 package must be written');
    assert.ok(fs.statSync(scorm12).size > 100000, 'SCORM package must contain the course files');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// --- persona search -----------------------------------------------------------

test('persona search CLI returns JSON evidence and rejects an unknown persona', () => {
  const scriptPath = path.join(root, '.claude', 'skills', 'audit-ai-curriculum-personas', 'scripts', 'search-course.mjs');

  const result = run(scriptPath, ['--persona', 'security-reviewer', '--query', 'Docker network secrets', '--json']);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.persona.id, 'security-reviewer');
  assert.ok(report.matches.length > 0);
  assert.ok(report.matches[0].sectionId);

  const bad = run(scriptPath, ['--persona', 'not-a-real-persona', '--query', 'test']);
  assert.equal(bad.status, 1, 'search-course currently exits 1 on a rejected argument');
  assert.match(bad.stderr, /Unknown persona/);
});

// --- run-eval ------------------------------------------------------------------

test('run-eval passes, fails, refuses non-loopback endpoints, and survives a broken server', async (t) => {
  const scriptPath = path.join(root, 'exercises', 'eval-skeleton', 'run-eval.mjs');

  await t.test('--help prints usage and exits 0', () => {
    const result = run(scriptPath, ['--help']);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /Usage: node run-eval\.mjs/);
  });

  await t.test('refuses a non-loopback endpoint', () => {
    const result = run(scriptPath, ['--endpoint', 'http://0.0.0.0:8080/v1/chat/completions']);
    assert.equal(result.status, 2);
    assert.match(result.stderr, /Refusing a non-loopback endpoint/);
  });

  await t.test('passes when the response contains the expected text', async () => {
    const server = await startServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: 'the answer is dual-gpu-ready' } }] }));
    });
    const tmp = mkTmp('run-eval-pass-');
    try {
      const port = server.address().port;
      const casesPath = path.join(tmp, 'cases.json');
      fs.writeFileSync(casesPath, JSON.stringify([{ id: 'pass-case', prompt: 'hi', expect: { type: 'contains', value: 'dual-gpu-ready' } }]));
      const result = await runAsync(scriptPath, ['--endpoint', `http://127.0.0.1:${port}/v1/chat/completions`, '--cases', casesPath]);
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, /PASS pass-case/);
      assert.match(result.stdout, /1\/1 passed \(100\.0%\)/);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
      await stopServer(server);
    }
  });

  await t.test('fails when the response does not contain the expected text', async () => {
    const server = await startServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: 'unrelated text' } }] }));
    });
    const tmp = mkTmp('run-eval-fail-');
    try {
      const port = server.address().port;
      const casesPath = path.join(tmp, 'cases.json');
      fs.writeFileSync(casesPath, JSON.stringify([{ id: 'fail-case', prompt: 'hi', expect: { type: 'contains', value: 'dual-gpu-ready' } }]));
      const result = await runAsync(scriptPath, ['--endpoint', `http://127.0.0.1:${port}/v1/chat/completions`, '--cases', casesPath]);
      assert.equal(result.status, 1);
      assert.match(result.stdout, /FAIL fail-case/);
      assert.match(result.stdout, /0\/1 passed \(0\.0%\)/);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
      await stopServer(server);
    }
  });

  await t.test('a non-2xx response gives a FAIL line, not a crash', async () => {
    const server = await startServer((req, res) => {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('internal error');
    });
    const tmp = mkTmp('run-eval-500-');
    try {
      const port = server.address().port;
      const casesPath = path.join(tmp, 'cases.json');
      fs.writeFileSync(casesPath, JSON.stringify([{ id: 'http500-case', prompt: 'hi', expect: { type: 'contains', value: 'x' } }]));
      const result = await runAsync(scriptPath, ['--endpoint', `http://127.0.0.1:${port}/v1/chat/completions`, '--cases', casesPath]);
      assert.equal(result.status, 1);
      assert.match(result.stdout, /FAIL http500-case: \(HTTP 500\)/);
      assert.doesNotMatch(result.stderr, /at .*\.mjs|^\w*Error/m, 'a handled HTTP failure must not print a stack trace');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
      await stopServer(server);
    }
  });

  await t.test('a refused connection gives a FAIL line, not a crash', async () => {
    const server = await startServer(() => {});
    const port = server.address().port;
    await stopServer(server);
    const tmp = mkTmp('run-eval-refused-');
    try {
      const casesPath = path.join(tmp, 'cases.json');
      fs.writeFileSync(casesPath, JSON.stringify([{ id: 'broken-case', prompt: 'hi', expect: { type: 'contains', value: 'x' } }]));
      const result = await runAsync(scriptPath, ['--endpoint', `http://127.0.0.1:${port}/v1/chat/completions`, '--cases', casesPath]);
      assert.equal(result.status, 1);
      assert.match(result.stdout, /FAIL broken-case: \(/);
      assert.doesNotMatch(result.stderr, /at .*\.mjs|^\w*Error/m, 'a handled fetch failure must not print a stack trace');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  await t.test('LLAMA_PORT sets the default endpoint port', async () => {
    const server = await startServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: 'dual-gpu-ready' } }] }));
    });
    const tmp = mkTmp('run-eval-llama-port-');
    try {
      const port = server.address().port;
      const casesPath = path.join(tmp, 'cases.json');
      fs.writeFileSync(casesPath, JSON.stringify([{ id: 'port-case', prompt: 'hi', expect: { type: 'contains', value: 'dual-gpu-ready' } }]));
      const result = await runAsync(scriptPath, ['--cases', casesPath], { env: { ...process.env, LLAMA_PORT: String(port) } });
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, /PASS port-case/);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
      await stopServer(server);
    }
  });
});

// --- serve.sh ------------------------------------------------------------------

test('serve.sh fails closed and forwards the expected flags to llama-server', (t) => {
  if (process.platform === 'win32') { t.skip('bash script; not applicable on win32'); return; }

  const serveShPath = path.join(root, 'exercises', 'serve.sh');
  const syntax = spawnSync('bash', ['-n', serveShPath], { encoding: 'utf8' });
  assert.equal(syntax.status, 0, syntax.stderr);

  const tmp = mkTmp('serve-sh-');
  try {
    const shimPath = path.join(tmp, 'llama-server');
    fs.writeFileSync(shimPath, '#!/usr/bin/env bash\nprintf "%s\\n" "$@" > "$ARGS_OUT"\n');
    fs.chmodSync(shimPath, 0o755);
    const modelPath = path.join(tmp, 'model.gguf');
    fs.writeFileSync(modelPath, '');
    const argsOut = path.join(tmp, 'args.txt');

    function cleanEnv(overrides) {
      const env = { ...process.env };
      for (const key of ['MODEL', 'PORT', 'LLAMA_PORT', 'HOST', 'DEVICES', 'SPLIT', 'LLAMA_SERVER', 'CTX', 'NGL', 'ARGS_OUT']) delete env[key];
      return { ...env, ...overrides };
    }

    const missingModel = spawnSync('bash', [serveShPath], { encoding: 'utf8', env: cleanEnv({}) });
    assert.equal(missingModel.status, 2, missingModel.stderr);
    assert.match(missingModel.stderr, /Set MODEL/);

    const nonLoopback = spawnSync('bash', [serveShPath], { encoding: 'utf8', env: cleanEnv({ MODEL: modelPath, HOST: '0.0.0.0' }) });
    assert.equal(nonLoopback.status, 2, nonLoopback.stderr);
    assert.match(nonLoopback.stderr, /loopback-only/);

    const missingModelFile = spawnSync('bash', [serveShPath], { encoding: 'utf8', env: cleanEnv({ MODEL: path.join(tmp, 'does-not-exist.gguf') }) });
    assert.equal(missingModelFile.status, 2, missingModelFile.stderr);
    assert.match(missingModelFile.stderr, /Model file not found/);

    const forwarded = spawnSync('bash', [serveShPath], {
      encoding: 'utf8',
      env: cleanEnv({ MODEL: modelPath, LLAMA_SERVER: shimPath, ARGS_OUT: argsOut, DEVICES: 'CUDA0,CUDA1', SPLIT: '--split-mode layer --tensor-split 7,4', PORT: '9999' })
    });
    assert.equal(forwarded.status, 0, forwarded.stderr);
    const argv = fs.readFileSync(argsOut, 'utf8').split('\n').filter(Boolean);
    assert.deepEqual(argv, [
      '--model', modelPath, '--ctx-size', '8192', '--n-gpu-layers', 'all', '--host', '127.0.0.1', '--port', '9999', '--parallel', '1',
      '--device', 'CUDA0,CUDA1', '--split-mode', 'layer', '--tensor-split', '7,4'
    ]);

    const llamaPortFallback = spawnSync('bash', [serveShPath], {
      encoding: 'utf8',
      env: cleanEnv({ MODEL: modelPath, LLAMA_SERVER: shimPath, ARGS_OUT: argsOut, LLAMA_PORT: '9333' })
    });
    assert.equal(llamaPortFallback.status, 0, llamaPortFallback.stderr);
    const argv2 = fs.readFileSync(argsOut, 'utf8').split('\n').filter(Boolean);
    assert.ok(argv2.includes('--port'));
    assert.equal(argv2[argv2.indexOf('--port') + 1], '9333', 'PORT should fall back to LLAMA_PORT when unset');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// --- exercise compose files -------------------------------------------------------

test('exercise compose files render with docker compose config when docker is available', async (t) => {
  const dockerCheck = spawnSync('docker', ['compose', 'version'], { encoding: 'utf8' });
  const dockerAvailable = !dockerCheck.error && dockerCheck.status === 0;
  const tmp = mkTmp('compose-config-');
  const emptyEnvPath = path.join(tmp, 'empty.env');
  fs.writeFileSync(emptyEnvPath, '');
  // Neutral, non-secret placeholders; never real GPU UUIDs or the sibling project's identifiers.
  const baseEnv = { ...process.env, WEBUI_SECRET_KEY: 'lab-placeholder-secret', WEBUI_ADMIN_EMAIL: 'lab@example.invalid', WEBUI_ADMIN_PASSWORD: 'lab-placeholder-password', MODELS_DIR: '/tmp/lab-placeholder-models', GPU_A: 'GPU-lab-a', GPU_B: 'GPU-lab-b', MODEL_FILE: 'lab-placeholder-model.gguf' };
  const composeFile = path.join(root, 'exercises', 'compose.yaml');
  const overlay1gpu = path.join(root, 'exercises', 'compose.llama-1gpu.yaml');
  const overlay2gpu = path.join(root, 'exercises', 'compose.llama-2gpu.yaml');

  function composeConfig(files, envOverrides = {}) {
    const args = ['compose', '--env-file', emptyEnvPath];
    for (const file of files) args.push('-f', file);
    args.push('config', '--format', 'json');
    const result = spawnSync('docker', args, { encoding: 'utf8', env: { ...baseEnv, ...envOverrides } });
    return result;
  }

  try {
    await t.test('base compose.yaml: loopback-only published ports, no privileged mode', (t) => {
      if (!dockerAvailable) { t.skip('docker compose is not available on this host'); return; }
      const result = composeConfig([composeFile]);
      assert.equal(result.status, 0, result.stderr);
      const config = JSON.parse(result.stdout);
      assert.ok(Object.keys(config.services).length > 0);
      for (const [name, service] of Object.entries(config.services)) {
        assert.notEqual(service.privileged, true, `${name} must not run privileged`);
        for (const port of service.ports || []) assert.equal(port.host_ip, '127.0.0.1', `${name} published port must bind to loopback`);
      }
    });

    await t.test('1gpu overlay renders CUDA_VISIBLE_DEVICES and OPENAI_API_BASE_URLS', (t) => {
      if (!dockerAvailable) { t.skip('docker compose is not available on this host'); return; }
      if (!fs.existsSync(overlay1gpu)) { t.skip('exercises/compose.llama-1gpu.yaml not written yet (owned by concurrent work)'); return; }
      const result = composeConfig([composeFile, overlay1gpu]);
      assert.equal(result.status, 0, result.stderr);
      const config = JSON.parse(result.stdout);
      assert.ok(config.services.llama, 'the overlay must define a llama service');
      assert.notEqual(config.services.llama.privileged, true);
      assert.ok('CUDA_VISIBLE_DEVICES' in (config.services.llama.environment || {}));
      const webui = config.services['open-webui'] || {};
      assert.ok((webui.environment || {}).OPENAI_API_BASE_URLS, 'open-webui must be pointed at the llama service');
      for (const [name, service] of Object.entries(config.services)) for (const port of service.ports || []) assert.equal(port.host_ip, '127.0.0.1', `${name} published port must bind to loopback`);
    });

    await t.test('2gpu overlay renders both configured devices', (t) => {
      if (!dockerAvailable) { t.skip('docker compose is not available on this host'); return; }
      if (!fs.existsSync(overlay2gpu)) { t.skip('exercises/compose.llama-2gpu.yaml not written yet (owned by concurrent work)'); return; }
      const result = composeConfig([composeFile, overlay2gpu]);
      assert.equal(result.status, 0, result.stderr);
      const config = JSON.parse(result.stdout);
      assert.ok(config.services.llama, 'the overlay must define a llama service');
      const devices = String((config.services.llama.environment || {}).CUDA_VISIBLE_DEVICES || '');
      assert.match(devices, /GPU-lab-a/);
      assert.match(devices, /GPU-lab-b/);
    });

    await t.test('LLAMA_PORT=8181 changes the published llama port', (t) => {
      if (!dockerAvailable) { t.skip('docker compose is not available on this host'); return; }
      if (!fs.existsSync(overlay1gpu)) { t.skip('exercises/compose.llama-1gpu.yaml not written yet (owned by concurrent work)'); return; }
      const result = composeConfig([composeFile, overlay1gpu], { LLAMA_PORT: '8181' });
      assert.equal(result.status, 0, result.stderr);
      const config = JSON.parse(result.stdout);
      const ports = config.services.llama.ports || [];
      assert.ok(ports.some((port) => String(port.published) === '8181'), 'LLAMA_PORT must change the published llama port');
    });

    await t.test('every compose file fails closed when MODELS_DIR is not exported', (t) => {
      if (!dockerAvailable) { t.skip('docker compose is not available on this host'); return; }
      const env = { ...baseEnv };
      delete env.MODELS_DIR;
      for (const files of [[composeFile], [composeFile, overlay1gpu], [composeFile, overlay2gpu]]) {
        const args = ['compose', '--env-file', emptyEnvPath];
        for (const file of files) args.push('-f', file);
        args.push('config', '--quiet');
        const result = spawnSync('docker', args, { encoding: 'utf8', env });
        assert.notEqual(result.status, 0, `${files.map((f) => path.basename(f)).join(' + ')} must not render without MODELS_DIR`);
        assert.match(result.stderr, /required variable MODELS_DIR is missing a value: set MODELS_DIR to the full path of the folder that holds the model file/);
      }
    });

    await t.test('the base file fails closed without the admin email or password and never holds the password', (t) => {
      if (!dockerAvailable) { t.skip('docker compose is not available on this host'); return; }
      for (const name of ['WEBUI_ADMIN_EMAIL', 'WEBUI_ADMIN_PASSWORD']) {
        const env = { ...baseEnv };
        delete env[name];
        const result = spawnSync('docker', ['compose', '--env-file', emptyEnvPath, '-f', composeFile, 'config', '--quiet'], { encoding: 'utf8', env });
        assert.notEqual(result.status, 0, `compose.yaml must not render without ${name}`);
        assert.match(result.stderr, new RegExp(`required variable ${name} is missing a value`));
      }
      const text = fs.readFileSync(composeFile, 'utf8');
      assert.match(text, /WEBUI_ADMIN_PASSWORD: \$\{WEBUI_ADMIN_PASSWORD:\?/);
      assert.doesNotMatch(text, /WEBUI_ADMIN_PASSWORD:\s*["']?[A-Za-z0-9]/, 'the password must come from the shell, never be written in the file');
    });

    await t.test('the llama overlays keep sign-ups closed when persistent config is off', (t) => {
      if (!dockerAvailable) { t.skip('docker compose is not available on this host'); return; }
      for (const overlay of [overlay1gpu, overlay2gpu]) {
        const result = composeConfig([composeFile, overlay]);
        assert.equal(result.status, 0, result.stderr);
        const environment = JSON.parse(result.stdout).services['open-webui'].environment;
        assert.equal(environment.ENABLE_PERSISTENT_CONFIG, 'False');
        assert.equal(environment.ENABLE_SIGNUP, 'False', `${path.basename(overlay)} must keep sign-ups closed`);
      }
    });
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// --- lesson/exercise drift ---------------------------------------------------------

function decodeHtmlEntities(text) {
  return String(text)
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

function normalizeConfigLines(text) {
  return String(text)
    .split('\n')
    .map((line) => line.replace(/\s*#.*$/, '')) // drop full-line and trailing comments
    .map((line) => line.replace(/\$\{[A-Za-z_][A-Za-z0-9_]*:-([^}]*)\}/g, '$1')) // ${X:-default} -> default
    .map((line) => line.trimEnd())
    .filter((line) => line.trim().length > 0);
}

function extractCodeBlocks(course) {
  const blocks = [];
  for (const module of course.modules) {
    for (const section of module.sections || []) {
      const body = String(section.body || '');
      for (const match of body.matchAll(/<pre><code>([\s\S]*?)<\/code><\/pre>/g)) {
        blocks.push({ moduleId: module.id, sectionId: section.id, code: decodeHtmlEntities(match[1]) });
      }
    }
  }
  return blocks;
}

test('downloadable exercise files stay in step with the lesson copies', async () => {
  const { loadCourse } = await import(pathToFileURL(path.join(root, 'scripts', 'lib', 'load-course.mjs')).href);
  const course = loadCourse(root);
  const blocks = extractCodeBlocks(course);

  const composeMatches = blocks.filter((block) => block.code.includes('ollama-models:/root/.ollama') && block.code.includes('open-webui-data:/app/backend/data'));
  assert.equal(composeMatches.length, 1, 'expected exactly one lesson copy of compose.yaml');
  const composeFileText = fs.readFileSync(path.join(root, 'exercises', 'compose.yaml'), 'utf8');
  assert.deepEqual(
    normalizeConfigLines(composeFileText),
    normalizeConfigLines(composeMatches[0].code),
    'exercises/compose.yaml has drifted from its lesson copy'
  );

  const litellmMatches = blocks.filter((block) => block.code.includes('litellm_settings:') && block.code.includes('cache_params:'));
  assert.equal(litellmMatches.length, 1, 'expected exactly one lesson copy of litellm_config.yaml');
  const litellmFileText = fs.readFileSync(path.join(root, 'exercises', 'litellm_config.yaml'), 'utf8');
  assert.deepEqual(
    normalizeConfigLines(litellmFileText),
    normalizeConfigLines(litellmMatches[0].code),
    'exercises/litellm_config.yaml has drifted from its lesson copy'
  );
});

// --- check-syntax.mjs (self-check) --------------------------------------------------

test('check-syntax CLI checks the repository and exits 0 when everything parses', () => {
  const scriptPath = path.join(root, 'scripts', 'check-syntax.mjs');
  const result = run(scriptPath, []);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /file\(s\) checked, 0 failure\(s\)\./);
});

// --- validate-labs.mjs (gate only; the real run needs GPUs and is never part of pnpm check) ---

test('validate-labs CLI does nothing without LAB_VALIDATE=1 and rejects unknown subcommands', () => {
  const scriptPath = path.join(root, 'scripts', 'validate-labs.mjs');
  const env = { ...process.env };
  delete env.LAB_VALIDATE;
  const gated = run(scriptPath, ['all'], { env });
  assert.equal(gated.status, 0, gated.stdout + gated.stderr);
  assert.match(gated.stdout + gated.stderr, /docs\/LAB-VALIDATION\.md/);
  assert.equal(fs.existsSync(path.join(root, 'exercises', '.env')), false, 'the gated path must not write exercises/.env');
  const help = run(scriptPath, ['--help'], { env });
  assert.equal(help.status, 0);
  assert.match(help.stdout, /preflight/);
  const bogus = run(scriptPath, ['bogus'], { env: { ...env, LAB_VALIDATE: '1' } });
  assert.equal(bogus.status, 2, bogus.stdout + bogus.stderr);
  const bogusLab = run(scriptPath, ['lab', 'bogus'], { env: { ...env, LAB_VALIDATE: '1' } });
  assert.equal(bogusLab.status, 2, bogusLab.stdout + bogusLab.stderr);
});

// Every export command in scripts/ must behave the same way at the command line, so a typo'd flag
// fails loudly instead of silently producing default output. export-glossary once exited 0 here.
test('every export CLI prints usage for --help and rejects an unknown flag', () => {
  const scripts = [
    'export-qti.mjs', 'export-common-cartridge.mjs', 'export-badge.mjs',
    'export-quiz-bank.mjs', 'export-glossary.mjs'
  ];
  for (const name of scripts) {
    const scriptPath = path.join(root, 'scripts', name);
    // Assert rather than skip: a renamed or deleted script must fail this test, not silently
    // shrink its coverage to nothing.
    assert.ok(fs.existsSync(scriptPath), `${name} is missing; update this list if it was renamed`);
    const help = run(scriptPath, ['--help']);
    assert.equal(help.status, 0, `${name} --help should exit 0: ${help.stdout}${help.stderr}`);
    assert.ok((help.stdout + help.stderr).trim().length > 0, `${name} --help should print usage`);
    const bad = run(scriptPath, ['--definitely-not-a-flag']);
    assert.equal(bad.status, 2, `${name} should exit 2 on an unknown flag, got ${bad.status}`);
  }
});

// --- validate-labs.mjs measurement helpers (pure; the only coverage the gated script can get) ---

async function loadValidateLabs() {
  return import(pathToFileURL(path.join(root, 'scripts', 'validate-labs.mjs')).href);
}

function timedResponse(overrides) {
  return {
    tokens_cached: 1780,
    truncated: false,
    timings: { prompt_n: 1520, prompt_ms: 400, prompt_per_second: 3800, predicted_n: 256, predicted_ms: 2000, predicted_per_second: 128, cache_n: 0, ...(overrides || {}) }
  };
}

test('buildMeasurementPrompt puts the nonce first and leaves the deterministic body untouched', async () => {
  const { buildMeasurementPrompt } = await loadValidateLabs();
  const body = buildMeasurementPrompt(1500);
  assert.equal(buildMeasurementPrompt(1500), body, 'the nonce-free prompt is byte-for-byte reproducible');
  const nonced = buildMeasurementPrompt(1500, 'split-7-4-run-0-abc');
  assert.ok(nonced.startsWith('Measurement run split-7-4-run-0-abc. '), 'a request begins with its own nonce so its token prefix differs from every other request');
  assert.equal(nonced.slice('Measurement run split-7-4-run-0-abc. '.length), body, 'the measured body after the nonce is identical across requests, so cells stay comparable');
  assert.equal(buildMeasurementPrompt(1500, ''), body, 'an empty nonce means the plain body');
});

test('summarizeMeasurementRuns reports prefill and decode medians and passes when no run touched the cache', async () => {
  const { summarizeMeasurementRuns } = await loadValidateLabs();
  const summary = summarizeMeasurementRuns([
    timedResponse({ predicted_per_second: 130, prompt_per_second: 3700 }),
    timedResponse({ predicted_per_second: 120, prompt_per_second: 3900 }),
    timedResponse({ predicted_per_second: 128, prompt_per_second: 3800, prompt_n: 1522 })
  ]);
  assert.equal(summary.runs.length, 3);
  assert.equal(summary.decodeTokensPerSecondMedian, 128, 'decode median is the middle of the three sorted values');
  assert.equal(summary.prefillTokensPerSecondMedian, 3800, 'prefill median comes from prompt_per_second');
  assert.equal(summary.promptNMedian, 1520);
  assert.equal(summary.predictedNMedian, 256);
  assert.equal(summary.cacheCheck, 'pass');
  assert.deepEqual(summary.cacheCheckDetails, []);
  assert.equal(summary.ok, true);
  assert.equal(summary.runs[0].tokensCached, 1780, 'tokens_cached is recorded for the report but not asserted on');
});

test('summarizeMeasurementRuns fails a cell when a run was served from the prompt cache, by prompt_n or by cache_n', async () => {
  const { summarizeMeasurementRuns } = await loadValidateLabs();
  // The prompt_n of a cached run collapses to roughly the nonce's tokens, even when cache_n is missing.
  const collapsed = summarizeMeasurementRuns([timedResponse({ cache_n: undefined }), timedResponse({ cache_n: undefined, prompt_n: 14, prompt_ms: 8, prompt_per_second: 1750 }), timedResponse({ cache_n: undefined })]);
  assert.equal(collapsed.cacheCheck, 'fail');
  assert.equal(collapsed.ok, false, 'a cell with a cache hit is not a valid measurement');
  assert.equal(collapsed.runs[1].promptCheck, 'fail');
  assert.equal(collapsed.runs[1].cacheNCheck, 'unverifiable', 'cache_n absent means that check alone cannot decide');
  assert.match(collapsed.cacheCheckDetails.join('\n'), /run 1: prompt_n 14 is below 95%/);
  // The server's own reuse count, when present, is decisive on its own.
  const reused = summarizeMeasurementRuns([timedResponse(), timedResponse({ cache_n: 1500 }), timedResponse()]);
  assert.equal(reused.cacheCheck, 'fail');
  assert.match(reused.cacheCheckDetails.join('\n'), /run 1: timings\.cache_n is 1500/);
});

test('summarizeMeasurementRuns never passes silently: missing fields are unverifiable, and throughput is derived from counts and durations when absent', async () => {
  const { summarizeMeasurementRuns } = await loadValidateLabs();
  const blind = summarizeMeasurementRuns([{ content: 'no timings at all' }, null, { timings: { predicted_per_second: 'fast' } }]);
  assert.equal(blind.cacheCheck, 'unverifiable');
  assert.equal(blind.decodeTokensPerSecondMedian, null);
  assert.equal(blind.ok, false, 'no valid measurement means the cell is not ok');
  const derived = summarizeMeasurementRuns([timedResponse({ prompt_per_second: undefined, predicted_per_second: undefined, prompt_n: 1000, prompt_ms: 500, predicted_n: 200, predicted_ms: 1000 })]);
  assert.equal(derived.runs[0].prefillTokensPerSecond, 2000, 'prefill = prompt_n / prompt seconds');
  assert.equal(derived.runs[0].decodeTokensPerSecond, 200, 'decode = predicted_n / predicted seconds');
  assert.equal(derived.cacheCheck, 'pass', 'a single run with cache_n 0 and a full prompt_n passes');
  assert.equal(summarizeMeasurementRuns([]).ok, false);
});

test('the llama.cpp server image is pinned by digest, identically, in both compose overlays and the lab validator', async () => {
  const { LLAMA_IMAGE } = await loadValidateLabs();
  assert.match(LLAMA_IMAGE, /^ghcr\.io\/ggml-org\/llama\.cpp:server-cuda@sha256:[0-9a-f]{64}$/, 'LLAMA_IMAGE names the tag and a full sha256 digest');
  for (const overlay of ['compose.llama-1gpu.yaml', 'compose.llama-2gpu.yaml']) {
    const text = fs.readFileSync(path.join(root, 'exercises', overlay), 'utf8');
    const images = text.split('\n').filter((line) => /^\s*image:/.test(line)).map((line) => line.replace(/^\s*image:\s*/, '').trim());
    assert.deepEqual(images, [LLAMA_IMAGE], `${overlay} must name exactly the pinned image the validator pulls`);
  }
});

// --- validate-labs.mjs driver changes from the 2026-11-21 hardware run (pure: no docker, no network) ---

test('learnForeignContainers hides foreign containers but leaves public product names readable', async () => {
  const { learnForeignContainers, newRedactionState, LAB_PREFIX } = await loadValidateLabs();
  const state = newRedactionState({});
  // A previous run (or an older driver) may already have mapped a product name; it must be forgotten.
  state.containerMap.set('ollama', 'other-container-9');
  learnForeignContainers(state, ['ollama', 'open-webui', 'llama-server', 'litellm', 'vllm', `${LAB_PREFIX}llama`, 'some-unrelated-service', '  ']);
  for (const product of ['ollama', 'open-webui', 'llama-server', 'litellm', 'vllm']) {
    assert.equal(state.containerMap.has(product), false, `${product} is a public product the course teaches, not an identifier to hide`);
  }
  assert.equal(state.containerMap.has(`${LAB_PREFIX}llama`), false, 'lab containers are ours and stay readable');
  assert.deepEqual([...state.containerMap.keys()], ['some-unrelated-service'], 'only a genuinely foreign name is replaced');
  assert.match(state.containerMap.get('some-unrelated-service'), /^other-container-\d+$/);
});

test('the generated lab overlay mounts the models directory read-only for Ollama only', async () => {
  const { writeGeneratedOverlay, LAB_PREFIX } = await loadValidateLabs();
  const dir = mkTmp('lab-overlay-');
  try {
    const modelsDir = path.join(dir, 'models');
    const overlayPath = writeGeneratedOverlay({ evidenceRoot: path.join(dir, 'evidence'), modelsDir });
    const text = fs.readFileSync(overlayPath, 'utf8');
    const ollama = text.match(/^ {2}ollama:\n((?: {4}.*\n|\s*\n)+)/m);
    assert.ok(ollama, 'the overlay has an ollama service block');
    assert.ok(ollama[1].includes(`- ${modelsDir}:/models:ro`), 'Ollama imports the pinned GGUF from disk, read-only');
    assert.equal((text.match(/:\/models/g) || []).length, 1, 'only one mount of the models directory, and it is Ollama\'s');
    assert.equal(/:\/models(?!:ro)/.test(text), false, 'the models mount is never writable');
    assert.match(text, new RegExp(`name: ${LAB_PREFIX}default`), 'the lab network keeps the lab prefix so clean can find it');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the generated LiteLLM config routes the local alias to the lab-model alias that the Modelfile creates', async () => {
  const { writeGeneratedLitellmConfig } = await loadValidateLabs();
  const dir = mkTmp('lab-litellm-');
  try {
    const configPath = writeGeneratedLitellmConfig({ evidenceRoot: path.join(dir, 'evidence') });
    const text = fs.readFileSync(configPath, 'utf8');
    assert.match(text, /model_name: local-general/);
    assert.match(text, /model: ollama_chat\/lab-model\s*$/m, 'the gateway asks Ollama for the alias the lab created, not for a file name');
    assert.match(text, /api_base: os\.environ\/OLLAMA_API_BASE/, 'the Ollama address still comes from the environment, never a literal');
    assert.equal(/\.gguf/.test(text), false, 'no model file name leaks into the gateway config');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// --- validate-labs.mjs llama-2gpu-large decision helpers (pure: no docker, no GPU) ---

test('parseLargeCells keeps comma-containing cell names whole and runs in canonical order', async () => {
  const { parseLargeCells } = await loadValidateLabs();
  assert.deepEqual(parseLargeCells('').cells, ['single-3090ti', '7,4', '6,5', '1,1', '4,3', '7,4-reversed'], 'unset means every cell');
  assert.deepEqual(parseLargeCells(undefined).unknown, []);
  assert.deepEqual(parseLargeCells('1,1,7,4-reversed,single-3090ti').cells, ['single-3090ti', '1,1', '7,4-reversed'], 'subset order follows the matrix, not the input');
  assert.deepEqual(parseLargeCells('7,4').cells, ['7,4'], '7,4 does not also select the reversed cell');
  const bad = parseLargeCells('1,1,nonsense');
  assert.deepEqual(bad.cells, ['1,1']);
  assert.deepEqual(bad.unknown, ['nonsense'], 'an unknown name is reported, not silently dropped');
});

test('positiveSeconds falls back on anything that is not a positive number', async () => {
  const { positiveSeconds } = await loadValidateLabs();
  assert.equal(positiveSeconds('90', 420), 90);
  for (const bad of [undefined, '', 'abc', '0', '-5']) assert.equal(positiveSeconds(bad, 420), 420);
});

test('classifyContainerState flags exits, restarts and OOM kills but lets a loading container run', async () => {
  const { parseInspectLine, classifyContainerState } = await loadValidateLabs();
  assert.deepEqual(parseInspectLine('running|0|false|0'), { status: 'running', exitCode: 0, oomKilled: false, restartCount: 0 });
  assert.equal(parseInspectLine(''), null);
  assert.equal(parseInspectLine('garbage'), null);
  assert.equal(classifyContainerState(null).verdict, 'unknown', 'no container yet is not a failure');
  assert.equal(classifyContainerState(parseInspectLine('created|0|false|0')).verdict, 'running');
  assert.equal(classifyContainerState(parseInspectLine('running|0|false|0')).verdict, 'running');
  const exited = classifyContainerState(parseInspectLine('exited|137|true|0'));
  assert.equal(exited.verdict, 'failed');
  assert.match(exited.reason, /OOMKilled/);
  assert.equal(classifyContainerState(parseInspectLine('restarting|1|false|2')).verdict, 'failed');
  const looped = classifyContainerState(parseInspectLine('running|0|false|1'));
  assert.equal(looped.verdict, 'failed', 'a running container with RestartCount > 0 is a crash loop');
  assert.match(looped.reason, /RestartCount/);
});

test('parseGpuMemory returns the used and total MiB of exactly the two lab cards', async () => {
  const { parseGpuMemory } = await loadValidateLabs();
  const out = '0, NVIDIA GeForce RTX 5090, 21000, 32607\n1, NVIDIA GeForce RTX 3090 Ti, 17100, 24564\n2, Other, 5, 8000\n';
  const parsed = parseGpuMemory(out, '0', '1');
  assert.equal(parsed.gpuA.usedMiB, 21000);
  assert.equal(parsed.gpuA.totalMiB, 32607);
  assert.equal(parsed.gpuB.usedMiB, 17100);
  assert.equal(parseGpuMemory(out, '9', '1').gpuA, null, 'a missing card is null, not a guess');
});

test('summarizeLargeCells passes only when 1,1 and another A-first cell loaded and measured', async () => {
  const { summarizeLargeCells } = await loadValidateLabs();
  const good = (name) => ({ name, outcome: 'loaded', measuredOk: true });
  const base = [
    { name: 'single-3090ti', outcome: 'load-failed' },
    good('7,4'), good('6,5'), good('1,1'), good('4,3'),
    { name: '7,4-reversed', outcome: 'timeout' }
  ];
  assert.equal(summarizeLargeCells(base).status, 'pass', 'recorded failures are fine for the single-card and reversed cells');
  assert.equal(summarizeLargeCells(base.map((cell) => (cell.name === 'single-3090ti' ? { ...cell, outcome: 'loaded', measuredOk: false } : cell))).status, 'pass', 'a spilled single-card load with a failed measurement is still a recorded outcome');
  assert.equal(summarizeLargeCells(base.map((cell) => (cell.name === '6,5' ? { name: '6,5', outcome: 'load-failed' } : cell))).status, 'fail', 'an A-first cell may not fail to load');
  assert.equal(summarizeLargeCells(base.map((cell) => (cell.name === '4,3' ? { ...cell, measuredOk: false } : cell))).status, 'fail', 'an A-first cell must also measure');
  assert.equal(summarizeLargeCells(base.map((cell) => (cell.name === '7,4-reversed' ? { name: cell.name, outcome: 'error' } : cell))).status, 'fail', 'an unrecorded outcome fails even for an optional cell');
  assert.equal(summarizeLargeCells([good('1,1')]).status, 'fail', '1,1 alone is not enough');
  assert.equal(summarizeLargeCells([good('7,4'), good('6,5')]).status, 'fail', '1,1 is required');
  assert.equal(summarizeLargeCells([good('1,1'), good('7,4')]).status, 'pass', 'a subset run can pass with 1,1 plus one other');
  assert.equal(summarizeLargeCells([]).status, 'fail');
});
