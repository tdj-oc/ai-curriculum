#!/usr/bin/env node
// Minimal regression evaluator for a local OpenAI-compatible endpoint. No dependencies.
// Usage: node run-eval.mjs [--endpoint http://127.0.0.1:<port>/v1/chat/completions] [--model <name>] [--cases cases.json] [--threshold <percent>] [--max-tokens <n>]
// The port defaults to LLAMA_PORT (or 8080) when --endpoint is not given.
import fs from 'node:fs';
import process from 'node:process';

const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);

function usage() {
  return [
    'Evaluate a local OpenAI-compatible chat endpoint against a small case file.',
    '',
    'Usage: node run-eval.mjs [--endpoint http://127.0.0.1:<port>/v1/chat/completions] [--model <name>] [--cases cases.json] [--threshold <percent>] [--max-tokens <n>]',
    '',
    'The endpoint must be loopback (127.0.0.1). Its port defaults to the LLAMA_PORT environment variable, or 8080.',
    '--threshold is the minimum pass rate, as a percent from 0 to 100, for exit code 0. It defaults to 100 (every case must pass).',
    'Decide the threshold before you run, not after you see the score.',
    '--max-tokens is the reply cap sent with every case (default 200). A reply cut off by the cap fails with a "truncated" line.',
    '',
    'Expectation types in the cases file:',
    '  equals    the whole reply, with spaces and newlines at both ends removed, must be exactly "value".',
    '  contains  "value" appears somewhere in the reply (it does not check that nothing else was said).',
    '  regex     the reply matches the pattern "value" (JavaScript syntax; optional "flags", for example "i").',
    '  json      the reply parses as JSON and has every name in "keys". A Markdown code fence fails unless the case sets "stripFence": true.',
    'Any <think>...</think> block is removed from the reply before scoring.'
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
const maxTokensText = opt('--max-tokens', '200');
const maxTokens = Number(maxTokensText);
if (maxTokensText.trim() === '' || !Number.isInteger(maxTokens) || maxTokens < 1) { console.error('--max-tokens must be a whole number of at least 1, not: ' + maxTokensText); process.exit(2); }
const cases = JSON.parse(fs.readFileSync(opt('--cases', new URL('./cases.json', import.meta.url)), 'utf8'));

if (!Array.isArray(cases) || cases.length === 0) { console.error('The cases file holds no cases, so there is nothing to measure.'); process.exit(2); }

const KNOWN_TYPES = ['equals', 'contains', 'regex', 'json'];
for (const testCase of cases) {
  const type = testCase?.expect?.type;
  if (typeof testCase?.id !== 'string' || typeof testCase?.prompt !== 'string' || !KNOWN_TYPES.includes(type)) { console.error('Every case needs a string id, a string prompt, and an expect.type of ' + KNOWN_TYPES.join(', ') + '. Problem case: ' + JSON.stringify(testCase?.id)); process.exit(2); }
  if (type === 'regex') { try { new RegExp(testCase.expect.value, testCase.expect.flags); } catch { console.error('Case ' + testCase.id + ' has a regex that does not compile: ' + testCase.expect.value); process.exit(2); } }
}

// Remove a reasoning model's <think>...</think> block, so thinking text cannot satisfy or break a check.
const withoutThinking = (text) => text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
// Remove ONE surrounding Markdown code fence (a line of three backticks, optionally with a language name, before and after).
const withoutFence = (text) => text.replace(/^```[A-Za-z0-9_-]*[ \t]*\r?\n([\s\S]*?)\r?\n?```$/, '$1').trim();

function score(expect, reply) {
  if (expect.type === 'equals') return reply === expect.value;
  if (expect.type === 'contains') return reply.includes(expect.value);
  if (expect.type === 'regex') return new RegExp(expect.value, expect.flags).test(reply);
  try {
    const parsed = JSON.parse(expect.stripFence ? withoutFence(reply) : reply);
    return parsed !== null && typeof parsed === 'object' && expect.keys.every((key) => key in parsed);
  } catch { return false; }
}

let passed = 0;
for (const testCase of cases) {
  try {
    const response = await fetch(endpoint, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(120000), headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model, temperature: 0, max_tokens: maxTokens, messages: [{ role: 'user', content: testCase.prompt }] }) });
    if (!response.ok) { console.log(`FAIL ${testCase.id}: (HTTP ${response.status})`); continue; }
    const body = await response.json();
    if (body.choices?.[0]?.finish_reason === 'length') { console.log(`FAIL ${testCase.id}: (truncated at max_tokens ${maxTokens}; raise --max-tokens, or lower the thinking effort)`); continue; }
    const text = withoutThinking(body.choices?.[0]?.message?.content ?? '');
    const ok = score(testCase.expect, text);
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
