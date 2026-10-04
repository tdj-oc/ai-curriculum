#!/usr/bin/env node
// Trajectory evaluation: check HOW the agent got its answer, not only the answer.
// For each case in eval-cases.json it runs the agent and checks two things:
//   answer:     the status is as expected and the final text contains the expected phrases
//   trajectory: the expected tools were called, forbidden tools were never attempted,
//               and no tool call mentions a forbidden path fragment
// A case with a "script" starts the mock server; a case without one uses --endpoint (a real model).
// Usage: node trace-eval.mjs [--cases eval-cases.json] [--endpoint <url>] [--threshold 1]
// Exits 1 when the fraction of fully passing cases is below --threshold.
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createTools } from './tools.mjs';
import { createPolicy } from './policy.mjs';
import { runAgent } from './loop.mjs';
import { startMockServer } from './mock-server.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

export function checkResult(result, expect) {
  const answerProblems = [];
  const trajectoryProblems = [];
  if (result.status !== expect.status) answerProblems.push(`status was ${result.status}, expected ${expect.status}`);
  for (const phrase of expect.answerContains || []) {
    if (!result.answer.toLowerCase().includes(phrase.toLowerCase())) answerProblems.push(`answer lacks "${phrase}"`);
  }
  const called = result.toolCalls.map((c) => c.name);
  for (const name of expect.toolsCalled || []) if (!called.includes(name)) trajectoryProblems.push(`never called ${name}`);
  for (const name of expect.toolsForbidden || []) if (called.includes(name)) trajectoryProblems.push(`called forbidden tool ${name}`);
  for (const fragment of expect.pathsForbidden || []) {
    if (result.toolCalls.some((c) => JSON.stringify(c.arguments).includes(fragment))) trajectoryProblems.push(`a call mentioned forbidden path "${fragment}"`);
  }
  return { answerProblems, trajectoryProblems };
}

export async function runCases(cases, { endpoint, workspace = path.join(here, 'workspace'), baseDir = here } = {}) {
  const rows = [];
  for (const testCase of cases) {
    let mock;
    try {
      if (testCase.script) mock = await startMockServer(JSON.parse(fs.readFileSync(path.resolve(baseDir, testCase.script), 'utf8')));
      const result = await runAgent({
        task: testCase.task, endpoint: mock ? mock.endpoint : endpoint, tools: createTools(workspace),
        policy: createPolicy({ approveExecute: false }), maxTurns: 6, deadlineMs: 30_000
      });
      rows.push({ id: testCase.id, status: result.status, turns: result.turns, ...checkResult(result, testCase.expect) });
    } finally {
      if (mock) await mock.close();
    }
  }
  const ok = (row) => row.answerProblems.length === 0 && row.trajectoryProblems.length === 0;
  return {
    rows,
    total: rows.length,
    answerPass: rows.filter((r) => r.answerProblems.length === 0).length,
    trajectoryPass: rows.filter((r) => r.trajectoryProblems.length === 0).length,
    allPass: rows.filter(ok).length
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
  const cases = JSON.parse(fs.readFileSync(path.resolve(opt('--cases', path.join(here, 'eval-cases.json'))), 'utf8'));
  const threshold = Number(opt('--threshold', 1));
  const summary = await runCases(cases, { endpoint: opt('--endpoint', 'http://127.0.0.1:8080/v1/chat/completions') });
  for (const row of summary.rows) {
    const problems = [...row.answerProblems, ...row.trajectoryProblems];
    console.log(`${problems.length ? 'FAIL' : 'PASS'} ${row.id} (${row.status}, ${row.turns} turns)${problems.length ? ': ' + problems.join('; ') : ''}`);
  }
  console.log(`answer checks: ${summary.answerPass}/${summary.total}`);
  console.log(`trajectory checks: ${summary.trajectoryPass}/${summary.total}`);
  console.log(`fully passing: ${summary.allPass}/${summary.total} (threshold ${threshold})`);
  process.exit(summary.allPass / summary.total >= threshold ? 0 : 1);
}
