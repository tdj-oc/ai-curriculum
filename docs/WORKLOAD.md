# Workload and credit arithmetic

This document gives an institution the arithmetic it needs to assign credit to the AI Curriculum course. It does not claim a credit value. **The institution determines credit, never the vendor.** The numbers below are inputs to that determination, derived directly from the shipped course data (34 modules, `data/course-data*.js`), not estimates made for this document. See [`MODULE-DESCRIPTOR.md`](MODULE-DESCRIPTOR.md) for how an institution might record its own credit decision, and [`SYLLABUS.md`](SYLLABUS.md) for a week-by-week schedule built on these figures.

## Total guided study time

**4,244 minutes, or 70 hours 44 minutes**, across 34 modules. This is the sum of the authored `duration` field on every module object, verified by loading the course data with the same loader the test suite uses (`scripts/lib/load-course.mjs`) and summing `module.duration`. It matches the figure in `README.md`.

This total assumes a learner completes **one** hardware lane in the first-local-model practical (modules 20-24 share one lane; see the module table below). A learner who repeats the hardware-lane module's lane for a second or third lane adds time beyond this figure. Module 21's duration counts the shared model-size lesson and one lane, not all four lanes.

On 2026-11-21 the total moved from 4,134 minutes (68h 54m) to 4,244 minutes (70h 44m), an increase of 110 minutes in three modules, from three new lessons: assistant agents (agents, +30), coding agents side by side (harness-instructions-mcp, +35), and pointing an open-source coding agent at a local model (first-local-program, +45). These minutes were set from the authoring estimate of reading and exercise time, not recomputed from the formula below. The release also added three learning objectives (149 to 152) and 12 pool questions (737 to 749; 363 presented, unchanged). On 2026-11-15 the total moved from 3,642 minutes (60h 42m) to 4,134 minutes (68h 54m), an increase of 492 minutes across all 34 modules. The release added 14 new lessons (a limits-and-responsible-use lesson, an attention-shapes lesson, launch examples, API keys, a concurrency sweep lab, instruction writing, durable memory, thinking in practice, reading a command, rules and frameworks, judge calibration, reading failures, an embedding lab, and capstone authentication and limits), expanded most existing lessons, and added 22 learning objectives. As before, each module's added minutes were set from the authoring agent's estimate of the reading and exercise time its additions need, then applied by the integrator; they were not recomputed from the formula below. Module durations changed in all 34 modules (the smallest change is +1 minute for gateway labs, the largest +40 for build-agent-harness and evaluation-regressions). The plain-language companion adds no minutes: it is an optional reading aid and is not part of the guided-study total. Before that, on 2026-11-01 the total moved from 3,405 minutes (56h 45m) to 3,642 minutes (60h 42m) when the frontier update added five lessons and extended 15 existing modules (237 minutes in all, set from each author's estimate of the reading and exercise time its additions need, not recomputed from the formula below). The 2026-10-04 restructure, described next, was the earlier change: the total had been 3,170 minutes (52h 50m) for 29 modules. The increase of 235 minutes comes from a restructure that moved the labs after the hosting module and split five dense modules in two (operations, harnesses, serving, training, and retrieval), adding the lessons that the split needed (request traces, alerts and labels, a structured-output lab, five adapter lessons, a metrics notation lesson, an index-settings lesson, and lessons on relative position, windows and sinks, and the env file). Durations were recomputed with the interface's own step-time formula (words divided by 180, plus 3 minutes per code block, 8 per lab, 6 per diagram, 4 per equation, and 0.3 per table row, plus the knowledge-check weight of the larger of 8 minutes and 1.5 times the questions presented). That formula gives content weight, and the authored durations across the course run about 1.0 to 3.1 times that weight because they include time to type commands, wait for runs, and think. To keep the new durations on the same scale as their neighbours, each split or changed module took its parent's authored-to-formula ratio (the parent's old duration divided by the formula weight of the lessons it held before the split) and applied it to its own formula weight, rounded to the nearest 5 minutes. Modules that only gained a lesson (tokens, context windows, local setup, first program) grew by the new lesson's weight at their own ratio. The formula weight alone would give about 1,900 minutes for the whole course (counting every hardware lane), which is a content-weight figure and not a study-time claim. This is a recomputation, not a figure fitted to a target length.

"Guided study" here means time actually reading, calculating, and operating inside the course as authored. It does not include time an institution adds for graded assignments, discussion, office hours, or an oral defense; see "Reaching a full-module workload" below for how those are added on top.

## Per-module duration

| # | Module | Level | Duration |
|---|---|---|---|
| 1 | The local AI mental model | Foundation | 67 min |
| 2 | Tensors, linear algebra, and numerical formats | Foundation | 69 min |
| 3 | Transformer blocks, residuals, and normalization | Core | 73 min |
| 4 | Tokenization, embeddings, positions, and RoPE | Core | 75 min |
| 5 | Attention math, causal masking, GQA, and MQA | Core | 89 min |
| 6 | The inference lifecycle: load, warm, prefill, decode | Core | 58 min |
| 7 | KV cache sizing, paging, and context | Intermediate | 76 min |
| 8 | Logits, sampling, and speculative decoding | Intermediate | 110 min |
| 9 | Quantization formats: GGUF, GPTQ, AWQ, and EXL2 | Intermediate | 90 min |
| 10 | CPU, GPU, NPU, bandwidth, and offload | Intermediate | 79 min |
| 11 | Runtimes and model formats | Intermediate | 73 min |
| 12 | APIs, routing, and reliable local endpoints | Advanced | 117 min |
| 13 | Agents, tools, RAG, memory, and security | Advanced | 230 min |
| 14 | Benchmarking, sizing, and what to watch | Advanced | 110 min |
| 15 | Metrics, traces, alerts, and the cost of a local box | Advanced | 128 min |
| 16 | What a harness is, interaction types, and the model ecosystem | Advanced | 85 min |
| 17 | Instruction files, skills, commands, and MCP | Advanced | 150 min |
| 18 | Context windows, recall, and memory | Advanced | 140 min |
| 19 | Reasoning, thinking, and custom models | Advanced | 145 min |
| 20 | Set up a bounded local machine | Applied | 112 min |
| 21 | Choose and complete one hardware lane | Applied | 167 min |
| 22 | Run and connect the model components | Applied | 130 min |
| 23 | Gateway labs: one endpoint for routing, caching, reasoning levels, and sessions | Applied | 206 min |
| 24 | Build, verify, and stop your first local program | Applied | 157 min |
| 25 | Build a small agent harness from scratch | Applied | 265 min |
| 26 | Artifacts, drivers, and troubleshooting | Applied | 175 min |
| 27 | Evaluation that catches regressions | Applied | 200 min |
| 28 | Architecture families beyond dense text decoders | Expert | 125 min |
| 29 | How models learn: loss, gradients, and optimizers | Expert | 110 min |
| 30 | Adapting models: post-training, LoRA, and a verified adapter | Expert | 140 min |
| 31 | Retrieval part 1: prepare, embed, and store evidence | Expert | 120 min |
| 32 | Retrieval part 2: rank, ground, and measure answers | Expert | 78 min |
| 33 | Performance engineering and profiling | Expert | 145 min |
| 34 | Ship a bounded local AI service | Capstone | 150 min |

**Total: 4,244 minutes (70h 44m).**

## By level tier

`module.level` is an authored field on every module (it also drives the badge shown in the interface). Grouping the same 4,244 minutes by tier shows where the guided-study time actually sits:

| Level tier | Modules | Minutes | Share |
|---|---|---|---|
| Foundation | 1-2 (2 modules) | 136 | 3.2% |
| Core | 3-6 (4 modules) | 295 | 7.0% |
| Intermediate | 7-11 (5 modules) | 428 | 10.1% |
| Advanced | 12-19 (8 modules) | 1,105 | 26.0% |
| Applied | 20-27 (8 modules) | 1,412 | 33.3% |
| Expert | 28-33 (6 modules) | 718 | 16.9% |
| Capstone | 34 (1 module) | 150 | 3.5% |

The **Applied + Capstone tiers together (1,412 + 150 = 1,562 minutes, 26h 2m, 36.8% of the course)** are where a learner installs software, downloads and verifies a real model file, runs it, writes a small agent harness, and operates a small service end to end. Everything below Applied (modules 1-19, 1,964 minutes) is conceptual: reading, worked numeric examples, and in-page calculators, with no requirement to run anything on real hardware.

## Activity-type breakdown (estimate, not a stopwatch measurement)

The course data does not tag every paragraph with an activity type, so this breakdown is derived, not authored. It reuses the exact content-weighting formula the shipped interface already applies to itself: `stepWeight()` in `app.js` (used to show "About N min for this step" on every lesson page) assigns a weight to each section from its word count, code blocks, tables, diagrams, and embedded equations, and a separate weight to each module's knowledge check of `max(8, 1.5 × presented-question-count)`. We reproduced that formula in a script over all 34 modules to split each module's authored total into four categories, then summed across the course. Treat the category totals as a reasonable estimate grounded in the shipped code, not a measurement of real learner behavior.

| Activity type | Minutes | Share | What it covers |
|---|---|---|---|
| Reading and explanation (including 34 term-first primers) | 1,299 | 30.6% | Prose sections with no code block, embedded equation, or in-page calculator |
| Worked examples and command walkthroughs | 2,113 | 49.8% | Sections with a numeric worked example, a math notation walkthrough, or a shell/API command block |
| Interactive calculators and checklists | 288 | 6.8% | Sections carrying an embedded interactive control panel (`section.lab` in the data; used across many modules, not only the hands-on hardware/hosting modules) |
| Knowledge checks | 545 | 12.8% | The one knowledge check per module, using the app's own per-question time estimate |

Two things to read carefully in this table:

- **The hands-on hardware, hosting, and harness-building work (modules 20-27) mostly lands in "worked examples and command walkthroughs," not "interactive calculators."** Those modules are authored as ordered shell and API command sequences inside the lesson body (code blocks), which this methodology classifies the same way it classifies a math derivation with a worked number. The "interactive calculators" row is a distinct, smaller feature (in-page sliders and toggles) used across the whole course, including purely conceptual modules.
- **Knowledge-check minutes (545 total) match "1.5 minutes × 363 presented questions" (544.5 min), rounded.** The category figures are rounded independently, so they add to within a minute of the 4,244-minute total. They come out equal here because we applied the app's `max(8, 1.5 × presented)` formula per module directly rather than rescaling it against each module's other content; see the script methodology note above for why a naive proportional rescaling produces an implausibly high quiz share.

222 sections in total across the course break down as 34 primers (one per module, the mandatory term-first opening required by `AGENTS.md`) and 188 further lesson sections.

**Recomputed on 2026-11-21 (method as described here; the 2026-11-15 table read 1,253, 2,053, 284 and 545 minutes).** The paragraph below describes the 2026-11-15 recomputation, whose method is unchanged.

**Recomputed on 2026-11-15.** The activity table was recomputed from the 2026-11-15 tree with the rules above: a section with a `lab` counts as an interactive calculator, a section with a code block or an embedded equation counts as a worked example, and every other section counts as reading, with each module's authored duration minus its knowledge-check weight shared across its sections by `stepWeight()`. The script that produced the 2026-11-01 figures (1,322, 1,516 and 268 minutes) was not kept in the repository; applying these rules to the 2026-11-01 tree gives 1,335, 1,505 and 266, so the earlier and current tables differ by up to 13 minutes per category from method alone. The large move from reading to worked examples (30.3% against 36.3%, and 49.7% against 41.6%) reflects the release itself: most of the 14 new lessons and the expanded sections add commands, outputs and numeric traces.

## Converting to credit systems

An institution applies its own credit-hour policy to notional study hours. The ratios below are the general policy figures, not this course's invention; converting 70h 44m through each gives the indicative range this course sits in under that system. **None of these numbers is a credit award.** Only the institution's own approval process assigns one.

| System | Basis | Conversion of 70h 44m (4,244 min) |
|---|---|---|
| ECTS (European Credit Transfer System) | 25-30 notional hours per credit | 4,244 ÷ 1,800 (30h) = **2.36 ECTS**; 4,244 ÷ 1,500 (25h) = **2.83 ECTS** |
| UK credit (SCQF/FHEQ convention) | 10 notional hours per credit | 4,244 ÷ 600 = **7.1 UK credits** |
| US semester credit hour | approximately 45 hours per semester credit hour (34 CFR 600.2) | 4,244 ÷ 2,700 = **1.57 semester credit hours** |
| Australia | no fixed hours-per-credit-point ratio nationally | no arithmetic conversion applies; the institution's own unit-of-study workload policy governs |

At roughly 2.4-2.8 ECTS, 7.1 UK credits, or about 1.6 US semester credit hours, this course is sized as a **micro-credential or a component contributing to a larger module**, not a stand-alone module at any of these institutions. A typical stand-alone module is sized around 125-150 notional hours (5 ECTS) or 200 notional hours (20 UK credits); this course covers roughly 47 to 57 percent of that at 5 ECTS and about 35 percent of that at 20 UK credits.

### The US correspondence-education trap

Beyond the hours arithmetic, a self-paced online course that a US institution wants to count toward federal student aid eligibility must also clear a definitional bar unrelated to hours: **regular and substantive interaction (RSI)** with an instructor, under 34 CFR 600.2. Without RSI, a self-paced course is classified as *correspondence education*, not *distance education*, and correspondence education is treated unfavorably for Title IV aid purposes (among other consequences, a program that is more than 50% correspondence courses is not aid-eligible, and correspondence enrollment does not count toward a student's enrollment status). This course as shipped has no built-in instructor interaction: it is a static, offline-capable site with browser-local progress. Meeting RSI is entirely the adopting institution's responsibility to add; see [`INSTRUCTOR-GUIDE.md`](INSTRUCTOR-GUIDE.md)'s regular-and-substantive-interaction plan for a concrete weekly structure that does not depend on any change to the course code.

## Reaching a full-module workload

If an institution wants to award a standard full module's worth of credit (5 ECTS or 20 UK credits) using this course as the technical core, it must add assessed work on top of the 70h 44m of guided study; the guided study alone does not add up to enough hours. The gap:

| Target | Full workload | Minus this course's 70h 44m (4,244 min = 70.7 h) | Additional hours to add |
|---|---|---|---|
| 5 ECTS at 25 h/credit | 125 h | 125 − 70.7 | **54.3 h** |
| 5 ECTS at 30 h/credit | 150 h | 150 − 70.7 | **79.3 h** |
| 20 UK credits at 10 h/credit | 200 h | 200 − 70.7 | **129.3 h** |

Ways an institution could plausibly close that gap, all outside this repository's scope to provide:

- **A graded practical project or portfolio** built on the module 34 capstone rubric (see `MODULE-DESCRIPTOR.md`'s assessment section), extended with an institution-set brief, additional test cases, or a second hardware lane repeated end to end (modules 20-24 completed again against a different lane; the README already notes the advertised duration assumes one lane only), or the module 25 agent harness repeated against a second model.
- **Instructor-marked written work**: a design document, an incident post-mortem, or a benchmark report modeled on the evidence artifacts modules 14, 25, 26, 27, and 34 already ask a learner to produce informally.
- **Facilitated seminar or discussion hours**: scheduled synchronous sessions built on the discussion prompts in `INSTRUCTOR-GUIDE.md`, which also serve the RSI requirement above.
- **Supervised or invigilated assessment**: because the built-in knowledge checks are open-book and the answer key is one print route or one learning-lens selection away from any learner (see `INSTRUCTOR-GUIDE.md`), a credit-bearing course needs a separate, supervised or orally-defended assessment component if it wants any high-stakes summative weight beyond the practical evidence artifacts.
- **Independent extension reading or research**, sized and graded by the institution, using `data/course-data-resources.js`'s citations as a starting bibliography.

None of this is prescriptive. The institution's own workload and assessment policy governs how these additions are sized and weighted; this section only shows the size of the gap and plausible categories of work that could close it.
