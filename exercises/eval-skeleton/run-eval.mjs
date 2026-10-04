#!/usr/bin/env node
// Minimal regression evaluator for a local OpenAI-compatible endpoint. No dependencies.
// Usage: node run-eval.mjs [--endpoint http://127.0.0.1:<port>/v1/chat/completions] [--model <name>] [--cases cases.json] [--threshold <percent>]
// The port defaults to LLAMA_PORT (or 8080) when --endpoint is not given.
import fs from 'node:fs';
import process from 'node:process';

const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);

function usage() {
  return [
    'Evaluate a local OpenAI-compatible chat endpoint against a small case file.',
    '',
    'Usage: node run-eval.mjs [--endpoint http://127.0.0.1:<port>/v1/chat/completions] [--model <name>] [--cases cases.json] [--threshold <percent>]',
    '',
    'The endpoint must be loopback (127.0.0.1). Its port defaults to the LLAMA_PORT environment variable, or 8080.',
    '--threshold is the minimum pass rate, as a percent from 0 to 100, for exit code 0. It defaults to 100 (every case must pass).',
    'Decide the threshold before you run, not after you see the score.'
  ].join('\n');
}

if (args.includes('--help') || args.includes('-h')) {
  console.log(usage());
  process.exit(0);
}

const endpoint = opt('--endpoint', `http://127.0.0.1:${process.env.LLAMA_PORT || '8080'}/v1/chat/completions`);
// Parse the URL instead of pattern-matching it: http://127.0.0.1:80@other.example/ starts with the loopback text but its host is other.example.
let target;
try { target = new URL(endpoint); } catch { console.error('Refusing an endpoint that is not a URL: ' + endpoint); process.exit(2); }
if (target.protocol !== 'http:' || target.hostname !== '127.0.0.1' || target.username || target.password) { console.error('Refusing a non-loopback endpoint: ' + endpoint); process.exit(2); }
const thresholdText = opt('--threshold', '100');
const threshold = Number(thresholdText);
if (thresholdText.trim() === '' || !Number.isFinite(threshold) || threshold < 0 || threshold > 100) { console.error('--threshold must be a number from 0 to 100, not: ' + thresholdText); process.exit(2); }
const model = opt('--model', '');
const cases = JSON.parse(fs.readFileSync(opt('--cases', new URL('./cases.json', import.meta.url)), 'utf8'));

if (!Array.isArray(cases) || cases.length === 0) { console.error('The cases file holds no cases, so there is nothing to measure.'); process.exit(2); }

let passed = 0;
for (const testCase of cases) {
  try {
    const response = await fetch(endpoint, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(120000), headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model, temperature: 0, max_tokens: 200, messages: [{ role: 'user', content: testCase.prompt }] }) });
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
const rate = (100 * passed) / cases.length;
console.log(`${passed}/${cases.length} passed (${rate.toFixed(1)}%)`);
const gatePassed = rate >= threshold;
console.log(`gate: pass rate ${rate.toFixed(1)}% ${gatePassed ? '>=' : '<'} threshold ${threshold}% -> ${gatePassed ? 'PASS' : 'FAIL'}`);
process.exit(gatePassed ? 0 : 1);
