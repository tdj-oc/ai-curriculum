# Repository map for an auditor

Read this before slicing the course. It records where things live and the traps that produce false findings.

## What the repository is

A static, dependency-free website that teaches local and agentic AI in 34 modules. There is no build step and no server code: `index.html` loads eleven data scripts and `app.js`. Everything else is tooling around that site: tests, exporters for learning platforms, runnable lab files, and agent skills.

## Where content lives

| You want | Look in |
| --- | --- |
| Lesson bodies for modules 1–19 | `data/course-data.js` |
| Setup, troubleshooting, evaluation, architecture, capstone | `data/course-data-practical.js` |
| Training math, end-to-end retrieval, performance | `data/course-data-advanced.js` |
| Hosting walkthroughs (Ollama, llama.cpp, Open WebUI, vLLM) | `data/course-data-hosting-labs.js` |
| Hardware lanes and the coding-harness practical | `data/course-data-hardware-practicals.js` |
| The term table that opens every module | `data/course-data-primers.js` |
| Spoken readings and worked numbers for each equation | `data/course-data-math-notes.js` |
| The data trace behind each animated diagram | `data/course-data-flow-examples.js` |
| Static figures on lessons (flow, cycle, compare, stack, scale, grid) | `data/course-data-figures.js`, checked and imported with `scripts/figures.mjs` |
| External reading per module | `data/course-data-resources.js` |
| Question pools and the per-attempt draw | `data/course-data-quiz-bank.js`, contract in `docs/QUIZ-POOL.md` |
| Plain-language companion (ages 13 to 15), one entry per lesson | `data/course-data-plain-companion.js`, maintained with `scripts/plain-companion.mjs` |
| Per-lens worked examples, one per module on each audience lens's path | `data/course-data-lens-examples.js`, maintained with `scripts/lens-examples.mjs` |
| Learning lenses and persona search data | `data/persona-data.js` |
| Files a learner actually runs | `exercises/` |
| The model-size ladder every size, memory, and speed figure must agree with | hardware-lanes lesson `choose-model-size`; first derived in quantization lesson `gguf-quant-names` |
| What the course may and may not claim | `docs/CLAIMS.md` |
| The latest resume notes | newest `docs/HANDOFF-*.md` |

## Traps

1. **Source text is not the loaded text.** Later files mutate `window.LOCAL_AI_COURSE`: primers are prepended, sections and primer rows are inserted or reordered, and a practical-example paragraph is appended to each module's first content section. Audit the loaded form from `dump-loaded-course.mjs`; cite the source file only when proposing an edit.
2. **Module order is not file order.** Modules 20–25 (setup, hardware lanes, hosting labs, gateway labs, first program, and the build-a-harness module) are assembled from the practical, hosting, and hardware files. Use `--outline` for the real sequence.
3. **A string match is not a lesson.** A term in a primer table or a resource description does not mean the learner is shown how to do it.
4. **Known limits are documented, not defects.** The handoff document lists accepted limits such as the browser-local quiz draw and the reachable answer key. Do not re-report them.
5. **Lab output may be representative.** `docs/LAB-VALIDATION.md` says which lab steps have run on real hardware. Treat unvalidated command output as a claim to check, and never start containers or download models during an audit.
6. **The worktree may hold uncommitted work.** Run `./repo-git status --short` first and say which state you audited.

## Tooling

- `pnpm check` — syntax check, strict quiz-bank validation, and the full test suite.
- `node scripts/export-quiz-bank.mjs --format markdown --answer-key --module <id>` — a readable question pool with keys.
- `pnpm course:export --format md --module <id> --section <id>` — one lesson (or `--module` alone for a module) as loaded text with every block spelled out, diagram traces included; `--with-quiz` lists questions without keys; `--format json` for structured data. Prefer it to reading the data files.
- `node scripts/export-glossary.mjs --format markdown` — every primer term in course order, useful for define-before-use checks.
- `node .claude/skills/audit-ai-curriculum-personas/scripts/search-course.mjs --persona <id> --query "<words>"` — ranked section search.

## Slices that fit one reviewer each

Keep a slice under roughly 130 KB of loaded JSON so one reviewer can read it whole.

1. Modules 1–10: model mechanics, cache, sampling, quantization, hardware.
2. Runtimes, serving, operations, metrics and cost, artifacts and troubleshooting.
3. Agents, harnesses, instruction files and MCP, first local program, build a small agent harness, plus `exercises/GUIDE.md` and `exercises/agent-skeleton/` (lesson code excerpts must match these files line for line).
4. Context and memory, reasoning and customization, evaluation, architecture families, capstone, plus `exercises/eval-skeleton/`.
5. Local setup, hardware lanes, hosting labs, gateway labs, plus every other file in `exercises/`.
6. Training math, adapting models, retrieval parts 1 and 2, performance, plus `data/course-data-math-notes.js`.
7. Quiz keys, one export per module.
8. Application code: `app.js`, `sw.js`, `lms-adapters.js`, `scripts/`, the Pages workflow.
