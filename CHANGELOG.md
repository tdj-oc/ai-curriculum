# Changelog

All notable changes to the AI Curriculum are recorded here. Dates are ISO 8601. Version-sensitive lesson content also carries its own "checked on" date inside the lesson.

## Unreleased

### Added
- A new "Check ports before you start a lab" lesson in the local-setup module (right after the safety and version contract) defines listening and port ownership, lists this course's six canonical ports, shows owner lookups for Linux, macOS, Windows, and Docker, and walks through moving a busy Ollama port with the new port-discovery tool.
- `exercises/ports.mjs`, a dependency-free helper that checks whether each lab's canonical port is free, reports a best-effort owner when it is busy, and writes `exercises/.env` with the next free port per service so a Compose file or shell can pick it up without editing any lesson command.
- Five documents an institution needs before it can adopt the course: `docs/WORKLOAD.md` shows how the 46h 15m total is derived and converts it into each credit system without claiming a credit value, `docs/OUTCOME-MAP.md` maps every module and objective to the recognised computing curricula and accreditation outcomes and states plainly where the course evidences nothing, `docs/MODULE-DESCRIPTOR.md` is a formal module specification, `docs/SYLLABUS.md` is an adaptable twelve-week schedule, and `docs/INSTRUCTOR-GUIDE.md` covers teaching it, including a weekly interaction plan.
- `docs/CLAIMS.md` records which words we may and may not use about what this course confers, and what would have to change before each becomes available. A new test enforces it against the course text and, separately, against the application's own interface copy.
- A quiz attempt now records which question levels were in effect, so the course can tell a pass on the complete question set apart from a pass on a filtered subset.

### Changed
- The local-setup knowledge check now presents 12 questions from a pool of 19 (up from 8 of 12), reflecting the new port-check lesson: recognising a port's owner before stopping it, why the port tool keeps probing upward past a busy port instead of skipping a fixed number, reading a Docker owner lookup, safe defaults for `exercises/.env` and Compose port overrides, and the busy-port arithmetic behind sequential probing.
- The Ollama, llama.cpp, and Open WebUI hosting labs, the LiteLLM gateway lab, and the hardware lanes that run llama.cpp natively each gained one line showing the environment-variable override form (`LLAMA_PORT`, `OLLAMA_PORT`, `--env-file exercises/.env`) for a busy canonical port, alongside their existing fixed-port commands.
- Forty-two short conceptual lessons across modules 3 to 28 now teach in full instead of asserting a formula and a number. Each rewritten lesson opens by naming what the previous lesson produced, keeps its original claims and worked numbers, explains why the design beats the obvious alternative, interprets its numbers, shows one concrete failure, and hands its result to the next lesson. Each module carries one running example through its lessons (the [3,4] toy vector in module 3, the ID-42 lookup in module 4, the 32-layer/8-KV-head cache in module 7, the 0.73 → 0.7 rounding in module 9, and one policy question-answering capstone in module 28). Checklist lessons such as the runtime selection checklist, the warm-up experiment, and the quantization validation are now one guided worked case each. No lesson in this pass changed a module duration; the guided-study total later moved to 46h 15m when the port-check lesson was added below.

### Fixed
- The course reported the same completion status to every learner regardless of how much of the question pool they were shown. The 80% rule was measured against the filtered draw, so a learner using a core-only learning lens and a learner answering the full pool both read that every knowledge check was passed. Completion now distinguishes a full-course pass from a pass taken under a lens, and says how many modules have one. Module unlocking is unchanged and still accepts a lens-filtered pass, so no learner is locked out by this.
- The completion count read only the current result while the gating rule also accepted a pass from an earlier attempt. A module passed and later retaken with a lower score was counted as unpassed, which could hide the completion note entirely.
- The machine-readable course description advertised forty hours of study while the page showed 46h 15m. A catalogue or search engine reads the machine-readable figure. Both now come from the module durations, and a test fails if they ever disagree again.
- The KV cache precision lesson used “prefix caching” and “tenant” before the course defined them; both are now explained in plain language where they appear.
- Five practical lessons showed literal `&quot;` text inside JSON payloads and commands because the entities were escaped twice in the source.
- The README advertised 39h 50m of guided study while the site advertised the figure derived from the module durations.
- Changing your learning lens on the course overview no longer visibly pauses the page: it was doing the same sidebar and readiness-checklist work twice on every change (once immediately, once again while redrawing the page), and rebuilding the glossary term list from scratch each time even though it never changes while the course is open. Both are now done once and reused, and the module cards, the knowledge-check count, and the sidebar list only redraw when what they show has actually changed. Measured with the processor slowed four times, a lens change on the overview dropped from about 110 ms (including an 82 ms uninterruptible pause) to about 60 ms with no pause at all.
- An animated flow diagram kept playing — and using the device's battery and processing power — for up to about 24 seconds after you scrolled past it. It now pauses the moment it scrolls out of view and picks back up where it left off when you scroll back, using the same Pause/Continue button as manually pausing it.
- The sidebar, top bar, and sticky lesson footer no longer blur whatever scrolls behind them. Their backgrounds were already almost opaque, and the blur forced the browser to recomposite the full-height sidebar every time the lens menu or module list changed, which is expensive on machines without graphics acceleration. They are now plain opaque surfaces with the same colours, and text contrast on them was re-verified in both themes.
- The home page no longer scrolls sideways on desktop screens: the decorative hero background extended past the viewport edge.
- If the course is updated while you have it open in a tab, the page now either refreshes itself once to pick up the update, or, if you are in the middle of a knowledge check where a refresh could lose an unchecked answer, shows a quiet notice instead of refreshing out from under you.

## 0.2.0 - 2026-09-06

### Fixed
- The MCP trust-topology diagram paired the model and audit-boundary trace steps with the wrong blocks. The long-context RoPE example no longer claims an unreachable 2i/d = 1; the quantization error example states its sign convention; the tensors equation defines the bias vector it uses; three illustrative speed and load-time figures are labelled as measurements with the configuration that produced them.
- Resource links: the PyTorch tensors tutorial (was 404), RFC 9110, the OpenAI chat reference, the Qdrant indexing page, and the OpenAI reasoning guide now point at current pages.
- LoRA lab: the transcript shows the six loss lines it promises and the TRL pin note explains why it stays on 0.29.1 while a newer major exists. The gateway lab states that the Docker bridge address is reachable by every container on that bridge. The downloadable LiteLLM config carries the same cache TTL as the lesson. The Mac mini lane lists the current 16 GB base tier. The SCORM packaging test now checks both manifest casings.
- Module study-time estimates now scale with the added lessons and questions (nine modules; the guided-study total is 46h 5m).
- A leftover empty selector in the view-hiding helper threw on every route in a real browser and left the page blank; removed, with a source guard in the interface tests. Code blocks in lessons and quiz scenarios now scroll inside their own container at 320 px.
- Removed the dead inline quiz arrays from the module files; the bank file is the only source of questions. Corrected module-number cross-references left over from the module split.
- Quiz result panel now updates in place so screen readers announce score changes; the lesson container is no longer a live region that re-announced every page.
- Light theme defines wrong-answer, warning, and accent colors that meet contrast requirements.
- Scripts load with `defer` and the theme is applied before first paint, honoring the system color-scheme preference when no theme is saved.
- Lab sliders update their outputs while dragging.
- Corrected the tokenizer UUID token-count example, the operations module's misplaced practical example, the roofline diagram's model label, the KV-cache concurrency example, the continuous-batching trace positions, the LoRA merge scale (α/r), the roofline worked numbers, and several wording errors.
- Gateway lab cleanup no longer prints secrets; the Compose lab reserves the GPU and documents the Apple-silicon limit; Linux learners get a least-privilege way to reach Ollama from the gateway container; port-collision and download-cache failure modes are shown.

### Added
- Knowledge checks now draw from a question pool 1.5× the size of each attempt (460 pool questions, 303 presented): every attempt still covers every objective of the module, mixes question types and levels, and a new attempt draws a different set. The draw is deterministic per attempt, so reloading mid-attempt shows the same questions; options are never reordered. Learning lenses keep their smaller level-filtered sets. The strict validator now checks the pool ratio, at least two questions per objective, and simulates fifty attempts per module and lens; print views show the full pool with its size labelled.
- Every choice-style question now explains why the correct option is right and why each wrong option is wrong (shown under the options after checking); the strict validator requires these notes and a two-sentence explanation.
- A learner must pass a module's knowledge check (80% or better on any attempt; retries allowed) before the next module unlocks: the Next module control is disabled with a note, later modules are marked locked in the sidebar, and direct routes redirect to the pending check.
- A Previous/Next row appears under each question once it is checked.
- Quiz pages now present one question at a time with Previous, Next, a jump list, and a "Show all questions" toggle; question cards have a single clean border and the stem in the body font.
- Ten new lessons closing the coverage gaps found in the review: structured output with schemas and grammars (sampling), the tool-calling wire format (agents), an observability stack and a multi-user cost model (operations), long-context techniques (context memory), vector-store choice (RAG), a runnable LoRA fine-tuning lab (learning), evaluation tooling (evaluation), model licensing (artifacts), and an on-device lane with a second model family (hardware lanes). Each carries dated version notes, primer terms, resources, and quiz items; the bank is now 303 questions.
- "Am I ready?" checklist and lens preview cards on the course overview; printable cheat sheets for the KV formula, commands, and security checks at `#/cheatsheet/...`.
- Learning lenses: the teenager and agent-builder paths now include the KV cache, quantization, and hardware modules that the practical lanes depend on.
- Rewritten knowledge-check bank: 274 machine-graded questions across the 28 modules (138 multiple choice, 46 numeric, 33 two-tier scenarios, 21 matching, 21 multi-select, 15 ordering) with core, stretch, and expert levels, Bloom tags, per-objective coverage, balanced correct-option positions, and misconception feedback; the strict validator now runs in `pnpm check` and the test suite.
- Capstone acceptance rubric: seven scored deliverables with concrete pass thresholds, a 100-point scale, and an 80-point pass rule that mirrors the course completion rule.
- Quiz engine version 2: stable question ids, storage migration, explicit “Check answer” grading that locks each attempt, six machine-graded question types, lens-selected difficulty levels, and an instructor answer key.
- `scripts/validate-quiz-bank.mjs`, `scripts/export-quiz-bank.mjs` (JSON, GIFT, Markdown), `scripts/export-glossary.mjs`, and `scripts/build-scorm.mjs`.
- The first-local-model practical is now four modules (setup, hardware lanes, hosting labs, first program); the capstone is the final module and levels form one ladder.
- Glossary route, printable module and course views, per-step time estimates, an 80% completion rule, offline service worker, and opt-in SCORM/xAPI adapters.
- `LICENSE` (all rights reserved), contributor terms, and this changelog.
- Per-lesson "checked on" dates for every lesson that contains commands.
- Pinned GGUF download and verification steps before the hardware lanes.

## 0.1.0 - 2026-08-31

- Initial 25-module interactive course with learning lenses, quizzes, diagrams, labs, and GitHub Pages publication.
