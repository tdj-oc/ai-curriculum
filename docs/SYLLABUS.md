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

Each week lists the modules covered, the nominal guided-study minutes for that week (from the authored module durations), the week's learning outcomes (drawn from the modules' own objectives), and a formative checkpoint. Weeks 9-11 (the hands-on hardware and hosting modules) commonly take longer in wall-clock time than their nominal minutes suggest, because downloading a model, building or pulling a container image, and troubleshooting a first run add real time the lesson-reading estimate does not include; budget accordingly. **[REPLACE: map these 12 weeks onto this term's actual calendar dates.]**

| Week | Modules | Minutes | Learning outcomes this week | Formative checkpoint |
|---|---|---|---|---|
| 1 | 1-4: mental model; tensors; transformer blocks; tokenization | 250 | Separate parameters/runtime state/user data; derive matrix multiplication and dtype tradeoffs; trace pre-norm residual order; explain subword tokenization and RoPE | Attempt the module 1-4 knowledge checks (open-book; see integrity statement below) |
| 2 | 5-7: attention; inference lifecycle; KV cache | 200 | Compute a small causal-attention example; distinguish cold-start from steady-state latency; compute a full KV cache estimate | Attempt module 5-7 knowledge checks |
| 3 | 8-10: sampling; quantization; hardware | 230 | Apply temperature/top-k/top-p; distinguish quantization granularity and calibration; separate capacity from throughput constraints | Attempt module 8-10 knowledge checks |
| 4 | 11-12: runtimes; APIs and routing | 235 | Select a runtime by workload shape; specify chat/completion semantics; set safe serving limits | Attempt module 11-12 knowledge checks |
| 5 | 13-14: agents/RAG/security; benchmarking and observability | 290 | Recognize direct and indirect prompt injection; apply layered controls before a model proposal can act; design representative benchmark matrices | Attempt module 13-14 knowledge checks; instructor discussion prompt (see `INSTRUCTOR-GUIDE.md`) |
| 6 | 15-16: harnesses, skills, commands, MCP; context and memory | 205 | Apply instruction scope, skill loading, command allowlists, and MCP trust boundaries; distinguish trained/configured/in-context/application memory | Attempt module 15-16 knowledge checks |
| 7 | 17-19: reasoning and custom models; local machine setup; hardware lane selection | 280 | Distinguish base/instruct/reasoning models; verify a downloaded model file against its publisher revision and digest; choose a model size for the learner's own hardware lane | Attempt module 17-19 knowledge checks |
| 8 | 20-21: hosting components; first local program | 180 | Start and inspect Ollama, llama.cpp, Open WebUI, and vLLM; build and test a small program with local inference and record reproducible evidence | **Summative checkpoint A opens** (practical evidence submission begins; see below) |
| 9 | 22-23: artifacts, drivers, troubleshooting; evaluation | 285 | Create reproducible artifact provenance; separate device/runtime/model failures; choose metrics that match task contracts and run a regression suite | **Summative checkpoint A due**: practical evidence submission (modules 18-23) |
| 10 | 24-25: architecture families; how models learn | 250 | Identify architecture-specific inputs and outputs; compute cross-entropy from logits; run a LoRA fine-tune and produce a verified adapter | Attempt module 24-25 knowledge checks |
| 11 | 26-27: RAG from ingestion to grounded answer; performance engineering | 250 | Design robust ingestion and chunk identity; classify compute/bandwidth/latency bottlenecks; design a reproducible profile and benchmark | Attempt module 26-27 knowledge checks |
| 12 | 28: capstone (project week; no new lesson content beyond this module) | 120 | Turn requirements into an auditable deployment; operate an OpenAI-compatible endpoint safely; prove rollback, limits, metrics, and failure handling | **Summative checkpoint B due**: capstone acceptance rubric plus instructor-verified defense |

Total nominal guided study: 2,775 minutes (46h 15m) across the 12 weeks, an average of about 3h 51m per week. **[REPLACE: adjust week boundaries if this term's actual contact-hour or credit-hour policy requires a different weekly load; see `WORKLOAD.md` for the full per-module table if you need to re-slice the weeks.]**

## Summative assessment points and weighting

This mirrors the recommended weighting in `MODULE-DESCRIPTOR.md`:

| Component | When | Weight |
|---|---|---|
| Checkpoint A: practical evidence submission (modules 18-23) | Due end of week 9 | 45% |
| Checkpoint B: capstone acceptance rubric (module 28's own 100-point, seven-deliverable rubric; pass requires 80+ points with no deliverable at zero) | Due end of week 12 | 35% |
| Instructor-verified defense (a short walkthrough where the learner explains their own capstone artifacts) | End of week 12 | 10% |
| Knowledge-check completion across all 28 modules | Ongoing | 10% (completion-based; not question-by-question grading: see integrity statement) |

**[REPLACE: adjust weighting to match this institution's assessment policy; the split above is a recommendation, not a requirement.]**

## Academic integrity statement

The knowledge check at the end of every module draws a subset of questions from a larger per-module pool (see `docs/QUIZ-POOL.md`). Read this plainly: **the draw is deterministic by module and attempt number, not randomized per learner**: every learner's first attempt at a given module sees the same question set as every other learner's first attempt. The full question pool and its answer key are also directly viewable by any learner, through the course's own print view (`#/module/<id>/print` or the whole-course `#/print`) or by selecting the "Instructor or educator" learning lens, which is not access-controlled. **These knowledge checks are therefore open-book and open-key practice tools, not a secure assessment instrument.** Treat them as formative self-checks. Do not weight them heavily in a final grade, and do not treat a high knowledge-check score alone as evidence of mastery.

The credit-bearing assessment in this syllabus instead rests on the practical evidence submissions and the capstone rubric: artifacts a learner must actually produce (command transcripts, benchmark output, a pinned artifact manifest, a rollback log) and then explain in an instructor-verified defense. This follows the sector guidance favoring authentic, process-visible assessment over after-the-fact AI-detection tooling: a learner who can walk an instructor through their own benchmark numbers, their own rollback rehearsal, and their own failure-injection log has demonstrated understanding in a way a submitted document alone cannot fake as easily. **[REPLACE: insert this institution's standard academic integrity and misconduct policy language, including consequences for fabricated evidence artifacts.]**

## Accessibility and inclusion statement

The course itself is built to work with a keyboard alone, with a screen reader, at 320 px width, and with `prefers-reduced-motion` respected throughout (see `MODULE-DESCRIPTOR.md`'s accessibility notes and the course's own `accessible-mobile-learner` review lens). It stores only theme, learning-lens, and progress preferences locally in the learner's browser, with no account and no analytics.

Module 19 (choosing a hardware lane) assumes access to one of three lanes: a single NVIDIA GPU, two 24 GB NVIDIA GPUs, or an Apple-silicon Mac mini with substantial unified memory; **there is no CPU-only lane at module 19** (module 18's setup is CPU-first, but the hands-on hardware lane itself needs a qualifying GPU or Apple-silicon machine). A learner without qualifying hardware needs an accommodation from the institution, such as an institution-provisioned lab machine, remote lab access, or pairing with a hardware-owning classmate, arranged before week 7; see `INSTRUCTOR-GUIDE.md`'s hardware-reality section for detail. **[REPLACE: insert this institution's standard disability-accommodation contact and process, and confirm what hardware access the institution itself will provide.]**
