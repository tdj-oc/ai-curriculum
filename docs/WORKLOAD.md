# Workload and credit arithmetic

This document gives an institution the arithmetic it needs to assign credit to the AI Curriculum course. It does not claim a credit value. **The institution determines credit, never the vendor.** The numbers below are inputs to that determination, derived directly from the shipped course data (34 modules, `course-data*.js`), not estimates made for this document. See [`MODULE-DESCRIPTOR.md`](MODULE-DESCRIPTOR.md) for how an institution might record its own credit decision, and [`SYLLABUS.md`](SYLLABUS.md) for a week-by-week schedule built on these figures.

## Total guided study time

**3,642 minutes, or 60 hours 42 minutes**, across 34 modules. This is the sum of the authored `duration` field on every module object, verified by loading the course data with the same loader the test suite uses (`scripts/lib/load-course.mjs`) and summing `module.duration`. It matches the figure in `README.md`.

This total assumes a learner completes **one** hardware lane in the first-local-model practical (modules 20-24 share one lane; see the module table below). A learner who repeats the hardware-lane module's lane for a second or third lane adds time beyond this figure. Module 21's duration counts the shared model-size lesson and one lane, not all four lanes.

On 2026-11-01 the total moved from 3,405 minutes (56h 45m) to 3,642 minutes (60h 42m) when the frontier update added five lessons and extended 15 existing modules (237 minutes in all, set from each author's estimate of the reading and exercise time its additions need, not recomputed from the formula below). The 2026-10-04 restructure, described next, was the earlier change: the total had been 3,170 minutes (52h 50m) for 29 modules. The increase of 235 minutes comes from a restructure that moved the labs after the hosting module and split five dense modules in two (operations, harnesses, serving, training, and retrieval), adding the lessons that the split needed (request traces, alerts and labels, a structured-output lab, five adapter lessons, a metrics notation lesson, an index-settings lesson, and lessons on relative position, windows and sinks, and the env file). Durations were recomputed with the interface's own step-time formula (words divided by 180, plus 3 minutes per code block, 8 per lab, 6 per diagram, 4 per equation, and 0.3 per table row, plus the knowledge-check weight of the larger of 8 minutes and 1.5 times the questions presented). That formula gives content weight, and the authored durations across the course run about 1.0 to 3.1 times that weight because they include time to type commands, wait for runs, and think. To keep the new durations on the same scale as their neighbours, each split or changed module took its parent's authored-to-formula ratio (the parent's old duration divided by the formula weight of the lessons it held before the split) and applied it to its own formula weight, rounded to the nearest 5 minutes. Modules that only gained a lesson (tokens, context windows, local setup, first program) grew by the new lesson's weight at their own ratio. The formula weight alone would give about 1,900 minutes for the whole course (counting every hardware lane), which is a content-weight figure and not a study-time claim. This is a recomputation, not a figure fitted to a target length.

"Guided study" here means time actually reading, calculating, and operating inside the course as authored. It does not include time an institution adds for graded assignments, discussion, office hours, or an oral defense; see "Reaching a full-module workload" below for how those are added on top.

## Per-module duration

| # | Module | Level | Duration |
|---|---|---|---|
| 1 | The local AI mental model | Foundation | 55 min |
| 2 | Tensors, linear algebra, and numerical formats | Foundation | 65 min |
| 3 | Transformer blocks, residuals, and normalization | Core | 70 min |
| 4 | Tokenization, embeddings, positions, and RoPE | Core | 65 min |
| 5 | Attention math, causal masking, GQA, and MQA | Core | 75 min |
| 6 | The inference lifecycle: load, warm, prefill, decode | Core | 55 min |
| 7 | KV cache sizing, paging, and context | Intermediate | 70 min |
| 8 | Logits, sampling, and speculative decoding | Intermediate | 100 min |
| 9 | Quantization formats: GGUF, GPTQ, AWQ, and EXL2 | Intermediate | 85 min |
| 10 | CPU, GPU, NPU, bandwidth, and offload | Intermediate | 75 min |
| 11 | Runtimes and model formats | Intermediate | 65 min |
| 12 | APIs, routing, and reliable local endpoints | Advanced | 102 min |
| 13 | Agents, tools, RAG, memory, and security | Advanced | 170 min |
| 14 | Benchmarking, sizing, and what to watch | Advanced | 95 min |
| 15 | Metrics, traces, alerts, and the cost of a local box | Advanced | 120 min |
| 16 | What a harness is, interaction types, and the model ecosystem | Advanced | 75 min |
| 17 | Instruction files, skills, commands, and MCP | Advanced | 80 min |
| 18 | Context windows, recall, and memory | Advanced | 110 min |
| 19 | Reasoning, thinking, and custom models | Advanced | 120 min |
| 20 | Set up a bounded local machine | Applied | 100 min |
| 21 | Choose and complete one hardware lane | Applied | 165 min |
| 22 | Run and connect the model components | Applied | 120 min |
| 23 | Gateway labs: one endpoint for routing, caching, reasoning levels, and sessions | Applied | 205 min |
| 24 | Build, verify, and stop your first local program | Applied | 100 min |
| 25 | Build a small agent harness from scratch | Applied | 225 min |
| 26 | Artifacts, drivers, and troubleshooting | Applied | 160 min |
| 27 | Evaluation that catches regressions | Applied | 160 min |
| 28 | Architecture families beyond dense text decoders | Expert | 110 min |
| 29 | How models learn: loss, gradients, and optimizers | Expert | 100 min |
| 30 | Adapting models: post-training, LoRA, and a verified adapter | Expert | 125 min |
| 31 | Retrieval part 1: prepare, embed, and store evidence | Expert | 95 min |
| 32 | Retrieval part 2: rank, ground, and measure answers | Expert | 70 min |
| 33 | Performance engineering and profiling | Expert | 130 min |
| 34 | Ship a bounded local AI service | Capstone | 125 min |

**Total: 3,642 minutes (60h 42m).**

## By level tier

`module.level` is an authored field on every module (it also drives the badge shown in the interface). Grouping the same 3,642 minutes by tier shows where the guided-study time actually sits:

| Level tier | Modules | Minutes | Share |
|---|---|---|---|
| Foundation | 1-2 (2 modules) | 120 | 3.3% |
| Core | 3-6 (4 modules) | 265 | 7.3% |
| Intermediate | 7-11 (5 modules) | 395 | 10.8% |
| Advanced | 12-19 (8 modules) | 872 | 23.9% |
| Applied | 20-27 (8 modules) | 1,235 | 33.9% |
| Expert | 28-33 (6 modules) | 630 | 17.3% |
| Capstone | 34 (1 module) | 125 | 3.4% |

The **Applied + Capstone tiers together (1,235 + 125 = 1,360 minutes, 22h 40m, 37.3% of the course)** are where a learner installs software, downloads and verifies a real model file, runs it, writes a small agent harness, and operates a small service end to end. Everything below Applied (modules 1-19, 1,652 minutes) is conceptual: reading, worked numeric examples, and in-page calculators, with no requirement to run anything on real hardware.

## Activity-type breakdown (estimate, not a stopwatch measurement)

The course data does not tag every paragraph with an activity type, so this breakdown is derived, not authored. It reuses the exact content-weighting formula the shipped interface already applies to itself: `stepWeight()` in `app.js` (used to show "About N min for this step" on every lesson page) assigns a weight to each section from its word count, code blocks, tables, diagrams, and embedded equations, and a separate weight to each module's knowledge check of `max(8, 1.5 × presented-question-count)`. We reproduced that formula in a script over all 34 modules to split each module's authored total into four categories, then summed across the course. Treat the category totals as a reasonable estimate grounded in the shipped code, not a measurement of real learner behavior.

| Activity type | Minutes | Share | What it covers |
|---|---|---|---|
| Reading and explanation (including 34 term-first primers) | 1,322 | 36.3% | Prose sections with no code block, embedded equation, or in-page calculator |
| Worked examples and command walkthroughs | 1,516 | 41.6% | Sections with a numeric worked example, a math notation walkthrough, or a shell/API command block |
| Interactive calculators and checklists | 268 | 7.4% | Sections carrying an embedded interactive control panel (`section.lab` in the data; used across many modules, not only the hands-on hardware/hosting modules) |
| Knowledge checks | 536 | 14.7% | The one knowledge check per module, using the app's own per-question time estimate |

Two things to read carefully in this table:

- **The hands-on hardware, hosting, and harness-building work (modules 20-27) mostly lands in "worked examples and command walkthroughs," not "interactive calculators."** Those modules are authored as ordered shell and API command sequences inside the lesson body (code blocks), which this methodology classifies the same way it classifies a math derivation with a worked number. The "interactive calculators" row is a distinct, smaller feature (in-page sliders and toggles) used across the whole course, including purely conceptual modules.
- **Knowledge-check minutes (536 total) match "1.5 minutes × 357 presented questions" (535.5 min), rounded.** The category figures are rounded independently, so they add to within a minute of the 3,642-minute total. They come out equal here because we applied the app's `max(8, 1.5 × presented)` formula per module directly rather than rescaling it against each module's other content; see the script methodology note above for why a naive proportional rescaling produces an implausibly high quiz share.

205 sections in total across the course break down as 34 primers (one per module, the mandatory term-first opening required by `AGENTS.md`) and 171 further lesson sections.

## Converting to credit systems

An institution applies its own credit-hour policy to notional study hours. The ratios below are the general policy figures, not this course's invention; converting 60h 42m through each gives the indicative range this course sits in under that system. **None of these numbers is a credit award.** Only the institution's own approval process assigns one.

| System | Basis | Conversion of 60h 42m (3,642 min) |
|---|---|---|
| ECTS (European Credit Transfer System) | 25-30 notional hours per credit | 3,642 ÷ 1,800 (30h) = **2.02 ECTS**; 3,642 ÷ 1,500 (25h) = **2.43 ECTS** |
| UK credit (SCQF/FHEQ convention) | 10 notional hours per credit | 3,642 ÷ 600 = **6.1 UK credits** |
| US semester credit hour | approximately 45 hours per semester credit hour (34 CFR 600.2) | 3,642 ÷ 2,700 = **1.35 semester credit hours** |
| Australia | no fixed hours-per-credit-point ratio nationally | no arithmetic conversion applies; the institution's own unit-of-study workload policy governs |

At roughly 2.0-2.4 ECTS, 6.1 UK credits, or about 1.35 US semester credit hours, this course is sized as a **micro-credential or a component contributing to a larger module**, not a stand-alone module at any of these institutions. A typical stand-alone module is sized around 125-150 notional hours (5 ECTS) or 200 notional hours (20 UK credits); this course covers roughly 40 to 49 percent of that at 5 ECTS and about 30 percent of that at 20 UK credits.

### The US correspondence-education trap

Beyond the hours arithmetic, a self-paced online course that a US institution wants to count toward federal student aid eligibility must also clear a definitional bar unrelated to hours: **regular and substantive interaction (RSI)** with an instructor, under 34 CFR 600.2. Without RSI, a self-paced course is classified as *correspondence education*, not *distance education*, and correspondence education is treated unfavorably for Title IV aid purposes (among other consequences, a program that is more than 50% correspondence courses is not aid-eligible, and correspondence enrollment does not count toward a student's enrollment status). This course as shipped has no built-in instructor interaction: it is a static, offline-capable site with browser-local progress. Meeting RSI is entirely the adopting institution's responsibility to add; see [`INSTRUCTOR-GUIDE.md`](INSTRUCTOR-GUIDE.md)'s regular-and-substantive-interaction plan for a concrete weekly structure that does not depend on any change to the course code.

## Reaching a full-module workload

If an institution wants to award a standard full module's worth of credit (5 ECTS or 20 UK credits) using this course as the technical core, it must add assessed work on top of the 60h 42m of guided study; the guided study alone does not add up to enough hours. The gap:

| Target | Full workload | Minus this course's 60h 42m (3,642 min = 60.7 h) | Additional hours to add |
|---|---|---|---|
| 5 ECTS at 25 h/credit | 125 h | 125 − 60.7 | **64.3 h** |
| 5 ECTS at 30 h/credit | 150 h | 150 − 60.7 | **89.3 h** |
| 20 UK credits at 10 h/credit | 200 h | 200 − 60.7 | **139.3 h** |

Ways an institution could plausibly close that gap, all outside this repository's scope to provide:

- **A graded practical project or portfolio** built on the module 34 capstone rubric (see `MODULE-DESCRIPTOR.md`'s assessment section), extended with an institution-set brief, additional test cases, or a second hardware lane repeated end to end (modules 20-24 completed again against a different lane; the README already notes the advertised duration assumes one lane only), or the module 25 agent harness repeated against a second model.
- **Instructor-marked written work**: a design document, an incident post-mortem, or a benchmark report modeled on the evidence artifacts modules 14, 25, 26, 27, and 34 already ask a learner to produce informally.
- **Facilitated seminar or discussion hours**: scheduled synchronous sessions built on the discussion prompts in `INSTRUCTOR-GUIDE.md`, which also serve the RSI requirement above.
- **Supervised or invigilated assessment**: because the built-in knowledge checks are open-book and the answer key is one print route or one learning-lens selection away from any learner (see `INSTRUCTOR-GUIDE.md`), a credit-bearing course needs a separate, supervised or orally-defended assessment component if it wants any high-stakes summative weight beyond the practical evidence artifacts.
- **Independent extension reading or research**, sized and graded by the institution, using `course-data-resources.js`'s citations as a starting bibliography.

None of this is prescriptive. The institution's own workload and assessment policy governs how these additions are sized and weighted; this section only shows the size of the gap and plausible categories of work that could close it.
