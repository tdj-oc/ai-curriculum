#!/usr/bin/env node
// Minimal regression evaluator for a local OpenAI-compatible endpoint. No dependencies.
// Usage: node run-eval.mjs [--endpoint http://127.0.0.1:<port>/v1/chat/completions] [--model <name>] [--cases cases.json]
// The port defaults to LLAMA_PORT (or 8080) when --endpoint is not given.
import fs from 'node:fs';
import process from 'node:process';

const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);

function usage() {
  return [
    'Evaluate a local OpenAI-compatible chat endpoint against a small case file.',
    '',
    'Usage: node run-eval.mjs [--endpoint http://127.0.0.1:<port>/v1/chat/completions] [--model <name>] [--cases cases.json]',
    '',
    'The endpoint must be loopback (127.0.0.1). Its port defaults to the LLAMA_PORT environment variable, or 8080.'
  ].join('\n');
}

if (args.includes('--help') || args.includes('-h')) {
  console.log(usage());
  process.exit(0);
}

const endpoint = opt('--endpoint', `http://127.0.0.1:${process.env.LLAMA_PORT || '8080'}/v1/chat/completions`);
if (!/^http:\/\/127\.0\.0\.1[:/]/.test(endpoint)) { console.error('Refusing a non-loopback endpoint: ' + endpoint); process.exit(2); }
const model = opt('--model', '');
const cases = JSON.parse(fs.readFileSync(opt('--cases', new URL('./cases.json', import.meta.url)), 'utf8'));

let passed = 0;
for (const testCase of cases) {
  try {
    const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model, temperature: 0, max_tokens: 200, messages: [{ role: 'user', content: testCase.prompt }] }) });
    if (!response.ok) { console.log(`FAIL ${testCase.id}: (HTTP ${response.status})`); continue; }
    const body = await response.json();
    const text = body.choices?.[0]?.message?.content ?? '';
    let ok = false;
    if (testCase.expect.type === 'contains') ok = text.includes(testCase.expect.value);
    if (testCase.expect.type === 'json') { try { const parsed = JSON.parse(text); ok = testCase.expect.keys.every((key) => key in parsed); } catch { ok = false; } }
    passed += ok ? 1 : 0;
    console.log(`${ok ? 'PASS' : 'FAIL'} ${testCase.id}: ${JSON.stringify(text).slice(0, 120)}`);
  } catch (error) {
    console.log(`FAIL ${testCase.id}: (${error.cause?.code || error.message})`);
  }
}
console.log(`${passed}/${cases.length} passed (${((100 * passed) / cases.length).toFixed(1)}%)`);
process.exit(passed === cases.length ? 0 : 1);
