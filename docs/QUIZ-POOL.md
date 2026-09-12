# Quiz question pool and per-attempt draws

How the knowledge checks draw a different question set on every attempt. This is the contract the quiz bank, `app.js`, the strict validator, and the tests implement; keep them in step when changing any of them.

Goal: each module's knowledge check draws a different subset per attempt from a pool 1.5x the presented size, covering every objective every time. Options are NEVER shuffled. Question ids stay stable.

## Data contract (course-data-quiz-bank.js)
- Each module carries `module.quizPresented`, the number of questions one attempt shows (the counts fixed on 2026-09-06 when the pool was introduced). The bank file sets it when it assigns `module.quiz`.
- The bank file also defines the pure, dependency-free, ES5 draw function and exposes it as `window.LOCAL_AI_COURSE.quizDraw` (so app.js and Node scripts share ONE implementation; `loadCourse()` already returns this object). No new script file may be added.
- The bank also exposes `quizDrawCount(module, levels)`, which returns only the number of questions a draw would contain (the drawCount formula below) so the course overview can total the knowledge checks without running a draw per module. It must always equal `quizDraw(...).length`; a test in `tests/app.test.js` asserts that for every module, lens, and attempts 1-5.
- Signature: `quizDraw(module, attempt, levels)` -> array of question objects (subset of module.quiz, in draw order).
  - `levels`: array of allowed levels from the learning lens (`profile.quizLevels`), or null/empty for all levels.
  - pool = module.quiz filtered by levels; if the filter empties the pool, use all levels (the same fallback app.js used before the pool existed).
  - presented = `presentedCount(module)` = integer `module.quizPresented` if 1 <= it <= module.quiz.length, else module.quiz.length.
  - Lens composition: drawCount = min(pool.length, ceil(presented * pool.length / module.quiz.length)). (Core-only lenses keep their smaller level-filtered sets.)
  - Priority per question = FNV-1a 32-bit hash of `module.id + ':' + attempt + ':' + question.id`. Deterministic; no Math.random.
  - Stratify by `question.source.objective`: allocate drawCount across objectives present in the pool by largest-remainder proportional split with floor 1 per objective; within an objective take the highest-priority questions; if an objective has fewer questions than its allocation take them all and refill from the highest-priority leftovers across all objectives.
  - Level-floor pass: if the draw has < 3 core or 0 stretch and the pool can supply them, swap the lowest-priority surplus item for the highest-priority missing-level candidate (only when the pool contains that level).
  - Final order: core, then stretch, then expert; within a level by priority ascending.
  - When presented == module.quiz.length the draw returns every pool question (only the order may differ).

## app.js
- `presentedQuizQuestions(module)` returns `course.quizDraw(module, quizAttemptNumber(module.id), profile && profile.quizLevels)`; falls back to plain level filtering if quizDraw is missing.
- Use presentedCount instead of module.quiz.length at: normalizeQuizRecord total clamp (~292), stepWeight (~508), #quizCount (~745), the lens-subset banner condition in renderQuiz (~1463-1466). Update the quiz intro copy to say a fresh attempt may show different questions.
- Attempt number is already persisted (state.attempts) and stable within an attempt; do not add new persisted fields.

## Validator (scripts/lib/quiz-invariants.mjs, strict mode)
- The 8-10 (compact) / 12-16 (heavy) per-module rule and the 250-400 total apply to `quizPresented`, NOT to pool size.
- New strict errors: pool >= ceil(1.5 * quizPresented); every objective has >= 2 pool questions; >= 3 core and >= 1 stretch in the pool (existing rule); simulation of attempts 1..50 for every module x every distinct `quizLevels` set in persona-data.js asserts each draw covers every objective present in the filtered pool, has >= 2 types, and has exactly drawCount questions.
- New strict WARNING (not error yet): two questions in the same module with the same source.objective whose normalized stems have word-set Jaccard >= 0.6.
- Answer-position balance stays course-wide over the whole pool.

## Authoring rules for pool questions
- Schema: exactly the canonical v2 shape used in course-data-quiz-bank.js (id, type, level, bloom, question, options/answer per type, optionNotes for multiple-choice/multi-select/scenario, reasonNotes + reasons + reasonAnswer + scenario for scenario, explanation of >= 2 sentences, hint optional, misconception required for multiple-choice, source {moduleId, sectionId, objective}).
- Ids: new, kebab-case, unique in the module, descriptive.
- Numeric: answer {value, tolerance, unit}; the stem must give every number needed; show the arithmetic in explanation.
- Multiple-choice: 4 options, one best answer, distractors are distinct misconceptions, correct option <= 1.6x mean option length, correct index spread evenly across 0-3 within the batch.
- Multi-select: >= 4 options, >= 2 correct, >= 2 incorrect, answer sorted ascending. Ordering: >= 3 items, not already in order. Matching: >= 3 left, right >= left (extra right items are distractors). Scenario: scenario text >= 20 chars, options + reasons each >= 3.
- Content: only ideas the module (or earlier modules) explain; no undefined jargon; new questions cover the same objectives as existing ones with different scenarios, numbers, and misconceptions; the strict validator warns when two stems for the same objective share 60% or more of their words. Fill thin objectives first.
- Never include real credentials, private data, or unsafe commands.

## Presented and pool sizes (as of 2026-09-06)
Compact modules present 8 (sampling 10) and hold a pool of 12 (sampling 15). Heavy modules present 12-15 and hold 18-23. Course-wide: 307 presented, 467 in the pool. Run `node scripts/validate-quiz-bank.mjs --strict` to print the current per-module pool, presented count, and per-objective counts.

## Growing a pool
1. Author new questions for the module in the canonical schema; give every question a new id and fill the objectives with the fewest questions first.
2. Append them to the module's array in `course-data-quiz-bank.js`. Do not change `quizPresented` unless the attempt length itself should change (the strict validator keeps it at 8-10 for compact and 12-16 for heavy modules).
3. Run `node scripts/validate-quiz-bank.mjs --strict` (the pool rules are on by default; `--no-pool` skips them while a module is mid-authoring), then `pnpm check`, then verify a quiz in the browser: reload mid-attempt reproduces the draw and "Start a new attempt" changes it.
4. Bump `CACHE_NAME` in `sw.js` before publishing.
