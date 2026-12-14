# Sample syllabus (twelve weeks)

A ready-to-adapt syllabus built on the course's real module durations (see [`WORKLOAD.md`](WORKLOAD.md)) and the assessment scheme recommended in [`MODULE-DESCRIPTOR.md`](MODULE-DESCRIPTOR.md). Every field marked **[REPLACE: ...]** must be filled in by the adopting institution before use; nothing else in this document should be treated as institution-specific.

- **Course:** AI Curriculum: local and agentic AI from first principles to production operation
- **Institution:** [REPLACE: institution name]
- **Term:** [REPLACE: term name and dates]
- **Credit value:** [REPLACE: institution's own determination; see `WORKLOAD.md`]
- **Instructor:** [REPLACE: name, contact method, office hours]
- **Meeting pattern:** [REPLACE: synchronous session day/time, or "asynchronous with weekly deadlines"]
- **Prerequisites:** None assumed by the course; institution may add its own (see `MODULE-DESCRIPTOR.md`)

## Weekly schedule

Each week lists the modules covered, the nominal guided-study minutes for that week (from the authored module durations), the week's learning outcomes (drawn from the modules' own objectives), and a formative checkpoint. Weeks 6-10 (the hands-on setup, hardware, hosting, gateway, harness-building, and troubleshooting modules) commonly take longer in wall-clock time than their nominal minutes suggest, because downloading a model, building or pulling a container image, and troubleshooting a first run add real time the lesson-reading estimate does not include; budget accordingly. **[REPLACE: map these 12 weeks onto this term's actual calendar dates.]**

| Week | Modules | Minutes | Learning outcomes this week | Formative checkpoint |
|---|---|---|---|---|
| 1 | 1-4: mental model; tensors; transformer blocks; tokenization | 284 | Separate parameters/runtime state/user data; derive matrix multiplication and dtype tradeoffs; trace pre-norm residual order; explain subword tokenization and RoPE | Attempt the module 1-4 knowledge checks (open-book; see integrity statement below) |
| 2 | 5-7: attention; inference lifecycle; KV cache | 223 | Compute a small causal-attention example; distinguish cold-start from steady-state latency; compute a full KV cache estimate | Attempt module 5-7 knowledge checks |
| 3 | 8-10: sampling; quantization; hardware | 279 | Apply temperature/top-k/top-p; distinguish quantization granularity and calibration; separate capacity from throughput constraints | Attempt module 8-10 knowledge checks |
| 4 | 11-13: runtimes; APIs and routing; agents/RAG/security | 420 | Select a runtime by workload shape; specify chat/completion semantics; set safe serving limits; recognize direct and indirect prompt injection; apply layered controls before a model proposal can act | Attempt module 11-13 knowledge checks |
| 5 | 14-17: benchmarking and sizing; metrics, traces, alerts, and cost; what a harness is; instruction files, skills, and MCP | 473 | Design representative benchmark matrices; read metrics and traces and keep prompts out of telemetry; separate what the model decides from what the harness owns; apply instruction scope, skill loading, command allowlists, and MCP trust boundaries | Attempt module 14-17 knowledge checks; instructor discussion prompt (see `INSTRUCTOR-GUIDE.md`) |
| 6 | 18-20: context and memory; reasoning and custom models; local machine setup | 397 | Distinguish trained/configured/in-context/application memory and test a long-context claim; distinguish base/instruct/reasoning models; verify a downloaded model file against its publisher revision and digest | Attempt module 18-20 knowledge checks |
| 7 | 21-22: model-size and hardware lane selection; hosting components | 297 | Choose a model size for the learner's own hardware lane; start and inspect Ollama, llama.cpp, and Open WebUI; read a vLLM example | Attempt module 21-22 knowledge checks |
| 8 | 23-24: gateway labs; first local program | 363 | Run one authenticated gateway across a local and a hosted route and read its cache, reasoning-level, and session behavior; build and test a small program with local inference and record reproducible evidence | **Summative checkpoint A opens** (practical evidence submission begins; see below) |
| 9 | 25-26: build a small agent harness; artifacts, drivers, troubleshooting | 440 | Write a checked tool loop with an approval policy, audit log, stop conditions, and scripted-model tests including an injection drill; create reproducible artifact provenance; separate device/runtime/model failures | Attempt module 25-26 knowledge checks |
| 10 | 27-29: evaluation; architecture families; how models learn | 435 | Choose metrics that match task contracts and run a regression suite; identify architecture-specific inputs and outputs; compute cross-entropy from logits and work one optimizer update by hand | **Summative checkpoint A due**: practical evidence submission (modules 20-27); attempt module 27-29 knowledge checks |
| 11 | 30-32: adapting models with LoRA; retrieval part 1; retrieval part 2 | 338 | Count an adapter's parameters, run a LoRA fine-tune, and produce a verified adapter; design robust ingestion and chunk identity and tune an index; fuse ranked lists, assemble cited context, and compute Recall@k, MRR, and nDCG | Attempt module 30-32 knowledge checks |
| 12 | 33-34: performance engineering; capstone (project week; no new lesson content beyond these two modules) | 295 | Classify compute/bandwidth/latency bottlenecks and design a reproducible profile; turn requirements into an auditable deployment; operate an OpenAI-compatible endpoint safely; prove rollback, limits, metrics, and failure handling | **Summative checkpoint B due**: capstone acceptance rubric plus instructor-verified defense |

Total nominal guided study: 4,244 minutes (70h 44m) across the 12 weeks, an average of about 5h 54m per week. Weeks 4, 5, 6, 9, and 10 carry between 6 hours 37 minutes and 7 hours 53 minutes each (week 5 is the heaviest at 7h 53m, with week 9 at 7h 20m and week 10 at 7h 15m); an institution that finds that too heavy can stretch the schedule to 13 or 14 weeks by giving module 25 or the module 27-29 block its own week. The weeks were re-planned for the 34-module course by keeping each week to whole modules, grouping the two gateway and first-program modules together before the harness-building week, and keeping the two retrieval modules and the adapter module in the same week; module 25 (265 minutes) is the single largest module, so week 9 is the heaviest of the weeks that hold only practical modules; week 5, which holds four modules, is the heaviest overall. **[REPLACE: adjust week boundaries if this term's actual contact-hour or credit-hour policy requires a different weekly load; see `WORKLOAD.md` for the full per-module table if you need to re-slice the weeks.]**

## Summative assessment points and weighting

This mirrors the recommended weighting in `MODULE-DESCRIPTOR.md`:

| Component | When | Weight |
|---|---|---|
| Checkpoint A: practical evidence submission (modules 20-27) | Due end of week 10 | 45% |
| Checkpoint B: capstone acceptance rubric (module 34's own 100-point, seven-deliverable rubric; pass requires 80+ points with no deliverable at zero) | Due end of week 12 | 35% |
| Instructor-verified defense (a short walkthrough where the learner explains their own capstone artifacts) | End of week 12 | 10% |
| Knowledge-check completion across all 34 modules | Ongoing | 10% (completion-based; not question-by-question grading: see integrity statement) |

**[REPLACE: adjust weighting to match this institution's assessment policy; the split above is a recommendation, not a requirement.]**

## Academic integrity statement

The knowledge check at the end of every module draws a subset of questions from a larger per-module pool (see `docs/QUIZ-POOL.md`). Read this plainly: **the draw is seeded by the module ID, the attempt number, and a random value stored in the learner's browser, not by learner identity**: different browsers (and the same browser after clearing course history) draw different subsets on their first attempt at a given module. The full question pool and its answer key are also directly viewable by any learner, through the course's own print view (`#/module/<id>/print` or the whole-course `#/print`) or by selecting the "Instructor or educator" learning lens, which is not access-controlled. **These knowledge checks are therefore open-book and open-key practice tools, not a secure assessment instrument.** Treat them as formative self-checks. Do not weight them heavily in a final grade, and do not treat a high knowledge-check score alone as evidence of mastery.

The credit-bearing assessment in this syllabus instead rests on the practical evidence submissions and the capstone rubric: artifacts a learner must actually produce (command transcripts, benchmark output, a pinned artifact manifest, a rollback log) and then explain in an instructor-verified defense. This follows the sector guidance favoring authentic, process-visible assessment over after-the-fact AI-detection tooling: a learner who can walk an instructor through their own benchmark numbers, their own rollback rehearsal, and their own failure-injection log has demonstrated understanding in a way a submitted document alone cannot fake as easily. **[REPLACE: insert this institution's standard academic integrity and misconduct policy language, including consequences for fabricated evidence artifacts.]**

## Accessibility and inclusion statement

The course itself is built to work with a keyboard alone, with a screen reader, at 320 px width, and with `prefers-reduced-motion` respected throughout (see `MODULE-DESCRIPTOR.md`'s accessibility notes and the course's own `accessible-mobile-learner` review lens). It stores only theme, learning-lens, and progress preferences locally in the learner's browser, with no account and no analytics.

Module 21 (choosing a hardware lane) offers four lanes: a single NVIDIA GPU, two 24 GB NVIDIA GPUs, an Apple-silicon Mac mini with substantial unified memory, or a CPU-only or small-GPU machine that uses a small model and needs no graphics card. A learner can therefore finish the hands-on practical on an ordinary laptop, with slower answers. A learner whose machine cannot run even that lane (for example, a locked-down or very low-memory device) needs an accommodation from the institution, such as an institution-provisioned lab machine, remote lab access, or pairing with a classmate, arranged before week 6; see `INSTRUCTOR-GUIDE.md`'s hardware-reality section for detail. **[REPLACE: insert this institution's standard disability-accommodation contact and process, and confirm what hardware access the institution itself will provide.]**
