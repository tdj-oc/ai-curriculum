# Module descriptor: AI Curriculum

A formal specification for the course in the shape a university validation panel expects, covering the whole course as one unit of study. Fields marked **[Institution to complete]** are left as placeholders because only the adopting institution can set them; every other field is filled from the course's actual content. See [`WORKLOAD.md`](WORKLOAD.md) for the hours arithmetic behind the notional-hours field and [`OUTCOME-MAP.md`](OUTCOME-MAP.md) for the framework crosswalk behind the outcomes below.

## Module identification

| Field | Value |
|---|---|
| Title | AI Curriculum: local and agentic AI from first principles to production operation |
| Module code | **[Institution to complete]** |
| Level | **[Institution to complete]**: content spans introductory conceptual material (modules 1-11) through applied hands-on practice (20-27, 34) and specialist depth (12-19, 28-33); see `OUTCOME-MAP.md` for outcome-level detail an institution can use to place this at its own level (e.g., FHEQ level 5-6, or a mixed placement split across two levels) |
| Credit value | **[Institution to complete]**: do not adopt a credit value from this repository; see `WORKLOAD.md` for the notional-hours arithmetic the institution's own credit policy should apply |
| Notional hours | 68 hours 54 minutes of guided study as shipped (assumes one hardware lane), plus **[Institution to complete: hours added for assessed coursework, discussion, and instructor interaction]** |
| Delivery mode | Self-paced, offline-capable, browser-based; no server, account, or network dependency once loaded |
| Version | Course package version 0.4.0 (see `docs/CHANGELOG.md`); this descriptor should be re-checked against the current `README.md` totals whenever the course is updated |

## Prerequisites

None assumed by the course itself. The teaching contract in `AGENTS.md` requires every module to define a term before its first use and to build cumulatively only on what an earlier module already taught; a learner needs no prior AI vocabulary and no prior comfort with mathematical notation (equations are read aloud in words and worked through a numeric example before use). An institution placing this course inside a program should still consider adding its own prerequisite: basic command-line and text-editor comfort is assumed without separate instruction going into modules 18-23, since those modules have the learner run real shell and Docker commands.

## Aim

To give a learner a working, first-principles understanding of how a local large language model turns a prompt into an answer, how to size, run, secure, and operate one on real hardware, and how to evaluate whether a change to that system is actually an improvement, without requiring any prior AI or advanced-mathematics background.

## Intended learning outcomes

The course carries 152 module-level learning objectives (see `OUTCOME-MAP.md` for the complete list mapped to ABET student outcomes). At course level, a learner who completes the course should be able to:

1. Explain, in plain language and with worked numeric examples, how a transformer-based local model processes a prompt and generates tokens, including tokenization, attention, the KV cache, and sampling.
2. Estimate a model's memory footprint, throughput, and hardware fit before committing to a deployment, and explain the tradeoffs of quantization formats and hardware choices.
3. Install, verify, and run a local model using at least one runtime and container stack (Ollama, llama.cpp, Open WebUI, or vLLM), applying least-privilege defaults (loopback binding, pinned artifacts, checksum verification) throughout.
4. Build a bounded agentic system with tools, retrieval, and memory, and explain the layered controls (validation, isolation, egress control, approval, audit) that keep a model proposal from becoming an unauthorized effect.
5. Recognize direct and indirect prompt injection and apply least-privilege, capability-isolation controls rather than relying on a model's own refusal behavior.
6. Design and run a benchmark or evaluation suite that produces defensible before/after evidence, including uncertainty and critical-failure review, for a change to a local AI system.
7. Diagnose common local-model failures (out-of-memory, context overflow, template mismatch, driver/runtime mismatch, port conflicts) by isolating device, runtime, and model layers independently.
8. Operate a small local AI service with authentication, rate limits, structured logging, metrics, and a rehearsed rollback procedure.
9. Distinguish parametric knowledge, in-context information, and retrieved evidence, and explain the privacy and residency implications of each.
10. Read and act on a model or dataset license and provenance record before downloading, adapting, or deploying an artifact.

## Indicative content

Grouped by the course's own level tiers (see `WORKLOAD.md` for minutes per tier):

- **Foundation (1-2):** the local AI mental model; tensors, linear algebra, and numerical formats.
- **Core (3-6):** transformer blocks and normalization; tokenization, embeddings, and RoPE; attention math and masking; the inference lifecycle.
- **Intermediate (7-11):** KV cache sizing and paging; sampling and speculative decoding; quantization formats; hardware (CPU/GPU/NPU/offload); runtimes and model formats.
- **Advanced (12-19):** APIs and routing; agents, tools, RAG, memory, and security; benchmarking and sizing; metrics, traces, alerts, and cost; what a harness is; instruction files, skills, commands, and MCP; context windows and memory; reasoning and custom models.
- **Applied (20-27):** setting up a bounded local machine; choosing a model size and completing one hardware lane (single NVIDIA GPU, dual 24 GB NVIDIA GPUs, an Apple-silicon Mac mini, or a CPU-only or small-GPU machine); running and connecting Ollama, llama.cpp, Open WebUI, and vLLM; gateway labs (routing, caching, reasoning levels, and sessions); building, verifying, and stopping a first local program; building a small agent harness from scratch (checked tool loop, approval policy, audit log, stop conditions, scripted-model tests, injection drill); artifacts, drivers, and troubleshooting; evaluation that catches regressions.
- **Expert (28-33):** architecture families beyond dense text decoders; how models learn (loss, gradients, optimizers); adapting models (post-training, LoRA, and a verified adapter); retrieval part 1 (ingestion, embeddings, and stores) and part 2 (ranking, grounding, and metrics); performance engineering and profiling.
- **Capstone (34):** shipping a bounded local AI service, combining requirements, licensing, provenance, serving, RAG/tool boundaries, evaluation, and rollback.

## Teaching and learning methods

- Self-paced, one-lesson-per-page delivery, each module opening on a term-first primer before any deeper lesson.
- Worked numeric examples for every formal equation: a spoken reading, a symbol key, a shape/unit check, and a calculated example (per `AGENTS.md`'s teaching contract), stored in `data/course-data-math-notes.js`.
- Animated and static flow diagrams tracing concrete input, transformation, output, and interpretation data for every diagrammed operation (`data/course-data-flow-examples.js`), with a manual step-through mode under reduced motion.
- Static figures on selected lessons (`data/course-data-figures.js`): a labelled flow, cycle, comparison, stack, scale, or grid drawn from the lesson's own numbers, with a caption that states what to notice; they print and read in order with a screen reader.
- In-page interactive calculators for numeric exploration (memory sizing, context budgets, benchmark accounting) alongside the reading.
- Hands-on hardware and hosting labs (modules 20-27) with real shell, Docker, and API commands run by the learner on their own machine.
- A capstone module (34) integrating requirements, security, evaluation, and operations into one scored deliverable.
- A short plain-language companion for every lesson, written for ages 13 to 15 and shown in a closed disclosure above the lesson (open by default in the teenager lens); it is a reading aid, not a second syllabus, and carries no separate progress or assessment (see `docs/CLAIMS.md` for what may be said about it).
- A knowledge check at the end of every module, drawing a stratified, objective-covering subset from a larger question pool (see `docs/QUIZ-POOL.md`).

## Assessment methods and weighting

**The knowledge checks built into this course are open-book and, in effect, open-key.** Every question in a module's pool is visible, together with its correct answer, through `#/module/<id>/print` or the whole-course `#/print` route, and the `instructor-editor` learning lens (selectable by any learner, not access-controlled) shows the answer key inline during a normal online attempt. The per-attempt draw is seeded by the module ID, the attempt number, and a random value stored in the learner's browser, so different browsers draw different subsets; it is per browser, not per identity, and clearing course history draws afresh. Treat the knowledge checks as **formative, low-stakes practice**, not as a suitable basis for high-stakes summative grading, unless the institution adds its own invigilation.

The recommended weighting below reflects that constraint. An institution may adopt a different scheme, but should not assign a large share of the final grade to the built-in knowledge checks without adding proctoring, a randomized-per-learner question bank of its own, or an oral component.

| Component | Weight | Basis |
|---|---|---|
| Practical evidence submissions (modules 20-27: setup, hardware lane, hosting labs, gateway labs, first program, agent harness and its trace evaluation, troubleshooting log, evaluation suite) | 45% | Learner-produced artifacts: command transcripts, benchmark output, evaluation results, troubleshooting record |
| Capstone acceptance rubric (module 34) | 35% | The course's own 100-point, seven-deliverable rubric (requirements document, pinned artifact manifest, baseline benchmark, bounded RAG/tool transcript, acceptance gates and failure-injection record, tested rollback, redacted metrics and runbook); a pass requires 80 points or more with no deliverable scored zero |
| Instructor-verified defense (a short walkthrough of the learner's own capstone artifacts) | 10% | Institution-added; the course's own rubric explicitly calls itself "self-assessed evidence for a portfolio, not a certification," so an instructor check that the learner can explain their own artifacts is what turns it into credit-bearing evidence |
| Knowledge checks (formative) | 10% or pass/completion-only | Completion and good-faith engagement, not question-by-question grading at scale, given the open-key structure above |

## Outcome-to-assessment mapping matrix

| Intended learning outcome (course-level, numbered per above) | Practical evidence (20-27) | Capstone rubric (34) | Instructor defense | Knowledge checks |
|---|---|---|---|---|
| 1. Explain the inference mechanism | | | | ✓ |
| 2. Estimate memory/throughput/hardware fit | ✓ | ✓ | | ✓ |
| 3. Install, verify, run a local model | ✓ | ✓ | ✓ | |
| 4. Build a bounded agentic system | | ✓ | ✓ | ✓ |
| 5. Recognize and control prompt injection | | ✓ | ✓ | ✓ |
| 6. Run a defensible evaluation | ✓ | ✓ | | |
| 7. Diagnose local-model failures | ✓ | ✓ | ✓ | ✓ |
| 8. Operate a service with rollback | | ✓ | ✓ | |
| 9. Distinguish knowledge/context/retrieval | | | | ✓ |
| 10. Act on license and provenance | ✓ | ✓ | ✓ | |

## Reading and resources

`data/course-data-resources.js` supplies a curated set of primary and canonical sources per module (original research papers, standards, official project documentation, and established educational references), each with a plain-language note on what it adds, an HTTPS link with no tracking parameters, and an external-site privacy warning. No resource is fetched at runtime; they are optional further-reading pointers only. An institution adopting this course for credit should treat that file as its starting reading list and add its own required readings as local policy requires.

## Accessibility notes

Per the interface contract in `AGENTS.md`, the course:

- Preserves semantic landmarks, labels, keyboard operation, visible focus, and readable contrast throughout.
- Respects `prefers-reduced-motion`; every animated diagram remains meaningful with animation paused or disabled, through a manual step-through mode.
- Works at 320 px width with no horizontal page scrolling; tap targets, drawers, diagrams, tables, and code blocks are tested at that width.
- Ships with no remote fonts, analytics, trackers, or runtime CDN dependencies, and stores only theme, learning-lens, and progress preferences in browser `localStorage`, never learner-identifying data.
- Offers an `accessible-mobile-learner` review lens (keyboard, screen-reader, zoom, reduced-motion, narrow-screen) that any accessibility reviewer can select to audit the course from that perspective.

An institution with its own accessibility office should still run its standard conformance check (for example, against WCAG 2.2 AA) before publishing this course inside an institutional LMS, since this repository's own testing (`validate-ai-curriculum-browser` skill) is dependency-free and Playwright-oriented rather than a formal third-party audit.
