# Quiz question pool and per-attempt draws

How the knowledge checks draw a different question set on every attempt. This is the contract the quiz bank, `app.js`, the strict validator, and the tests implement; keep them in step when changing any of them.

Goal: each module's knowledge check draws a different subset per attempt from a pool 1.5x the presented size, covering every objective every time. Options are NEVER shuffled. Question ids stay stable.

## Data contract (course-data-quiz-bank.js)
- Each module carries `module.quizPresented`, the number of questions one attempt shows (the counts fixed on 2026-09-06 when the pool was introduced). The bank file sets it when it assigns `module.quiz`.
- The bank file also defines the pure, dependency-free, ES5 draw function and exposes it as `window.LOCAL_AI_COURSE.quizDraw` (so app.js and Node scripts share ONE implementation; `loadCourse()` already returns this object). No new script file may be added.
- The bank also exposes `quizDrawCount(module, levels)`, which returns only the number of questions a draw would contain (the drawCount formula below) so the course overview can total the knowledge checks without running a draw per module. It must always equal `quizDraw(...).length`; a test in `tests/app.test.js` asserts that for every module, lens, and attempts 1-5.
- Signature: `quizDraw(module, attempt, levels, salt)` -> array of question objects (subset of module.quiz, in draw order).
  - `levels`: array of allowed levels from the learning lens (`profile.quizLevels`), or null/empty for all levels.
  - `salt`: an optional string. `quizDraw` itself stays pure and deterministic given its four inputs; the only randomness anywhere in this feature is how the salt string is generated in app.js (see below), never inside the draw.
  - pool = module.quiz filtered by levels; if the filter empties the pool, use all levels (the same fallback app.js used before the pool existed).
  - presented = `presentedCount(module)` = integer `module.quizPresented` if 1 <= it <= module.quiz.length, else module.quiz.length.
  - Lens composition: drawCount = min(pool.length, ceil(presented * pool.length / module.quiz.length)). (Core-only lenses keep their smaller level-filtered sets.)
  - Priority per question = FNV-1a 32-bit hash of `salt + ':' + module.id + ':' + attempt + ':' + question.id` when `salt` is a non-empty string, or of `module.id + ':' + attempt + ':' + question.id` when `salt` is omitted or empty (byte-identical to the pre-salt behaviour). The browser passes its stored per-browser salt (see app.js below); Node tools (the validator, the exports, the Node test suite) pass no salt, so their draws stay reproducible from module ID and attempt number alone.
  - Stratify by `question.source.objective`: allocate drawCount across objectives present in the pool by largest-remainder proportional split with floor 1 per objective; within an objective take the highest-priority questions; if an objective has fewer questions than its allocation take them all and refill from the highest-priority leftovers across all objectives.
  - Level-floor pass: if the draw has < 3 core or 0 stretch and the pool can supply them, swap the lowest-priority surplus item for the highest-priority missing-level candidate (only when the pool contains that level).
  - Final order: core, then stretch, then expert; within a level by priority ascending.
  - When presented == module.quiz.length the draw returns every pool question (only the order may differ).

## app.js
- `presentedQuizQuestions(module)` returns `course.quizDraw(module, quizAttemptNumber(module.id), profile && profile.quizLevels, quizDrawSalt())`; falls back to plain level filtering if quizDraw is missing.
- `quizDrawSalt()` returns the browser's own draw salt: a 16-hex-character value made once per browser with `crypto.getRandomValues` (falling back to `Math.random` when that API is unavailable), generated lazily the first time a quiz is drawn, stored as the `salt` field of the version-2 local progress record (`local-ai-course-progress-v2`), and validated on load (a malformed stored value is regenerated). It is cleared by "Clear course history," so a cleared history draws afresh; it is never included in any learning event, LMS/xAPI statement, or export; and it identifies nobody. Without browser storage it lives only for the page's lifetime, exactly like the attempt counter.
- Use presentedCount instead of module.quiz.length at: normalizeQuizRecord total clamp (~292), stepWeight (~508), #quizCount (~745), the lens-subset banner condition in renderQuiz (~1463-1466). Update the quiz intro copy to say a fresh attempt may show different questions.
- The attempt number (state.attempts) and the draw salt (state.drawSalt) are the two persisted draw inputs, both stored in the v2 progress record; do not add any other persisted field that feeds the draw.
- The progress record also carries `structure` (an integer marker) and `inherited` (a list of module ids unlocked by a one-time restructure migration); neither is a draw input, and an inherited module is unlocked for gating but is never counted as a passed knowledge check.
- A record with no `structure` marker is treated as created before the restructure and gets the migration once; new and cleared records are written with the marker and inherit nothing.
- A passing history record is never replaced by a weaker record for the same module and attempt. Switching learning lens after a pass (which changes the filtered question set and so the result) therefore cannot re-lock later modules; the history keeps the earlier pass and gating reads it.
- Known limitation: an attempt left half-finished before the per-browser salt existed may redraw once, because the draw for that attempt was made without a salt and is now made with one. This is not fixable without a new persisted field, which the contract above forbids, so it is accepted and documented rather than patched.

## Validator (scripts/lib/quiz-invariants.mjs, strict mode)
- The 8-10 (compact) / 12-16 (heavy) per-module rule and the 250-400 total apply to `quizPresented`, NOT to pool size.
- New strict errors: pool >= ceil(1.5 * quizPresented); every objective has >= 2 pool questions; >= 3 core and >= 1 stretch in the pool (existing rule); simulation of attempts 1..50 for every module x every distinct `quizLevels` set in persona-data.js asserts each draw covers every objective present in the filtered pool, has >= 2 types, and has exactly drawCount questions.
- New strict WARNING (not error yet): two questions in the same module with the same source.objective whose normalized stems have word-set Jaccard >= 0.6.
- Answer-position balance stays course-wide over the whole pool.
- The strict simulation runs unsalted. The salted case (12 random salts x every lens x attempts 1-10, plus `quizDrawCount` agreement) is proven in `tests/quiz-draw.test.js`, so the validator alone does not establish that a salt is safe.

## Authoring rules for pool questions
- Schema: exactly the canonical v2 shape used in course-data-quiz-bank.js (id, type, level, bloom, question, options/answer per type, optionNotes for multiple-choice/multi-select/scenario, reasonNotes + reasons + reasonAnswer + scenario for scenario, explanation of >= 2 sentences, hint optional, misconception required for multiple-choice, source {moduleId, sectionId, objective}).
- Ids: new, kebab-case, unique in the module, descriptive.
- Numeric: answer {value, tolerance, unit}; the stem must give every number needed; show the arithmetic in explanation.
- Multiple-choice: 4 options, one best answer, distractors are distinct misconceptions, correct option <= 1.6x mean option length, correct index spread evenly across 0-3 within the batch.
- Multi-select: >= 4 options, >= 2 correct, >= 2 incorrect, answer sorted ascending. Ordering: >= 3 items, not already in order. Matching: >= 3 left, right >= left (extra right items are distractors). Scenario: scenario text >= 20 chars, options + reasons each >= 3.
- Content: only ideas the module (or earlier modules) explain; no undefined jargon; new questions cover the same objectives as existing ones with different scenarios, numbers, and misconceptions; the strict validator warns when two stems for the same objective share 60% or more of their words. Fill thin objectives first.
- Never include real credentials, private data, or unsafe commands.

## Presented and pool sizes (as of 2026-10-04)
Compact modules present 8-10 and hold a pool of 12-16: most present 8 from 12, sampling presents 10 from 15, quantization and hardware present 8 from 16, and the split modules present 8 or 9 from 12-14 (operations, observability-cost, harness-instructions-mcp, rag-ranking-grounding) or 10 from 16 (learning-loss-gradients-adaptation). Heavy modules present 12-15 and hold 18-26 (harnesses joined them on 2026-11-01 when a sixth section made it heavy). Per module (pool/presented): mental-model 12/8, tensors 12/8, transformer 12/8, tokens 12/8, attention 12/8, lifecycle 12/8, kv 12/8, sampling 15/10, quantization 16/8, hardware 16/8, runtimes 18/12, serving 18/12, agents 18/12, operations 13/8, observability-cost 13/8, harnesses 18/12, harness-instructions-mcp 12/8, context-memory 23/15, reasoning-custom 22/13, local-setup 20/12, hardware-lanes 23/12, hosting-labs 21/13, gateway-labs 18/12, first-local-program 26/13, build-agent-harness 19/12, artifacts-drivers-troubleshooting 18/12, evaluation-regressions 19/12, architecture-families 12/8, learning-loss-gradients-adaptation 16/10, adapting-models-lora 19/12, rag-ingestion-grounded-answer 19/12, rag-ranking-grounding 14/9, performance-engineering-profiling 22/13, local-service-capstone 20/13. Course-wide: 357 presented, 572 in the pool across 34 modules.

A question follows its lesson. When a lesson moves to another module (as happened when the labs moved after the hosting module and five dense modules were split in two), the question keeps its id and its content, and only its `source.moduleId` and `source.objective` change. Stored answers are keyed by module id and question id, so a learner's earlier answer to a question that moved does not carry over to the new module; the learner simply answers it again. Run `node scripts/validate-quiz-bank.mjs --strict` to print the current per-module pool, presented count, and per-objective counts.

## Growing a pool
1. Author new questions for the module in the canonical schema; give every question a new id and fill the objectives with the fewest questions first.
2. Append them to the module's array in `course-data-quiz-bank.js`. Do not change `quizPresented` unless the attempt length itself should change (the strict validator keeps it at 8-10 for compact and 12-16 for heavy modules).
3. Run `node scripts/validate-quiz-bank.mjs --strict` (the pool rules are on by default; `--no-pool` skips them while a module is mid-authoring), then `pnpm check`, then verify a quiz in the browser: reload mid-attempt reproduces the draw, "Start a new attempt" changes it, and two different browsers (or the same browser after clearing history) draw different first attempts.
4. Bump `CACHE_NAME` in `sw.js` before publishing.
