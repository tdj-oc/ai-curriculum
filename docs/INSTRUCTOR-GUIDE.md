# Instructor guide

How to actually teach this course: what to prepare, the real hardware constraints, the answer-key and print facilities, common misconceptions the question bank already documents, and a concrete plan for the US regular-and-substantive-interaction (RSI) requirement. Read alongside [`MODULE-DESCRIPTOR.md`](MODULE-DESCRIPTOR.md) (assessment weighting), [`SYLLABUS.md`](SYLLABUS.md) (the week-by-week schedule this guide's touchpoints attach to), and [`docs/QUIZ-POOL.md`](QUIZ-POOL.md) (exactly how the knowledge-check draw works).

## Before the term starts

1. Read `AGENTS.md`'s teaching contract once; it explains the course's own ground rules (term-before-use, cumulative build, worked numeric examples) so you can recognize when a learner's question reflects a genuine gap versus content the course hasn't reached yet.
2. Skim `data/course-data-resources.js` for each module's curated primary sources; decide which, if any, you want to assign as required reading rather than optional.
3. Decide your assessment weighting using `MODULE-DESCRIPTOR.md`'s recommendation as a starting point, and adopt or adapt `SYLLABUS.md`'s 12-week schedule to your term's calendar.
4. If your institution needs visibility into learner progress beyond what the learner sees in their own browser, package the course with `node scripts/build-scorm.mjs --out dist/scorm` for your LMS, or configure `lms-adapters.js`'s `window.LOCAL_AI_COURSE_CONFIG = { xapi: { endpoint, auth, actor } }` on a self-hosted copy. **Without one of these, progress lives only in each learner's own browser `localStorage`: you have no visibility into who has started, finished, or scored what.**
5. Confirm which hardware lane(s) (module 21) your learners can actually reach; see below.

## Hardware reality

Modules 20-24 form the first-local-model practical. Module 20 (setting up a bounded local machine) is explicitly **CPU-first**: it has every learner check RAM, disk, and whether a GPU is even visible, and it treats a CPU-only path as a valid baseline with a small quantized model. Module 21 (choosing and completing one hardware lane) is different: it first has the learner choose a model size from a ladder (Small 1.5B, Medium 7B, Medium-large 14B, Large 32B) that their memory can hold, then offers **four** lanes: one NVIDIA GPU (for example an RTX 5090, 5070 Ti, or 5070), two 24 GB NVIDIA GPUs, an Apple-silicon Mac mini with substantial unified memory, or a **CPU-only or small-GPU machine (lane D)**, which uses the Small rung and joins the same shared lessons as every other lane. A learner with no graphics card can therefore complete modules 21-24 as designed, with a smaller model and slower answers. AMD and Intel graphics cards and Windows with WSL2 get notes in the same module but were not validated by the course. Module 25 (building a small agent harness) runs its scripted fake-model exercises on any machine.

For a learner who cannot run even the CPU-only lane (for example, a locked-down or very low-memory machine), plan one of these before the term reaches week 6 (see `SYLLABUS.md`):

- **Institution-provisioned access**: a shared lab machine, a remote workstation, or cloud GPU time the learner can book. This preserves the full module 21-24 experience.
- **Pairing**: two learners share one qualifying machine and both produce their own evidence record (module 24 already requires the learner to record enough evidence to reproduce the run, which supports this).
- **Reduced-scope credit from module 20 alone**: a learner completes the CPU-first setup and its measurements, and the instructor accepts that in place of the module 21-24 hands-on evidence, with an explicit note in the gradebook that this learner's practical evidence submission (see `MODULE-DESCRIPTOR.md`) is narrower than a peer's. This is an equity accommodation you arrange, not something the course does automatically.

The advertised course duration (70h 44m; see `WORKLOAD.md`) assumes a learner completes **one** hardware lane. Do not expect or require a learner to repeat modules 21-24 across multiple lanes unless you have separately budgeted the extra time.

## Print and answer-key facilities

- **`#/print`** renders the entire course as one printable document: every module, every lesson, every knowledge check, and one closing "Appendix: answers".
- **`#/module/<id>/print`** does the same for a single module.
- Both print views show the **full question pool unconditionally**, regardless of which learning lens is active, with questions free of answers and per-option feedback; all answers and explanations appear only in one appendix on a new page at the end (also when printing a lesson or the quiz step with Ctrl+P). An instructor can print the whole thing and detach the appendix, but anyone who opens that route can still read the appendix on screen.
- The **"Instructor or educator" learning lens** (`instructor-editor`; also selectable under the aliases instructor, educator, or editor) sets `quizAnswerKey: true`, which shows the answer key inline during a normal on-screen knowledge-check attempt, not only in print. This lens is `selectable: true` for anyone using the course: it is a convenience for review, not an access-controlled instructor mode. Do not rely on it being hidden from learners.
- **Consequence for grading**: because the answer key is one URL or one dropdown selection away from any learner, the knowledge checks cannot function as a secure, high-stakes assessment as shipped, regardless of how the questions are drawn. The draw itself is seeded by the module ID, the attempt number, and a random value stored in the learner's browser (per browser, not per identity; see `docs/QUIZ-POOL.md`), so it is not even the same subset for every learner's first attempt, but that has no bearing on the answer key still being open. `MODULE-DESCRIPTOR.md` and `SYLLABUS.md` already weight them as formative/completion-only for this reason; do not override that without adding your own proctoring.
- **The key travels with the page.** The answer key, explanations and hints ship to the browser in `data/course-data-quiz-bank.js` and inside SCORM packages, so the quizzes are self-check practice, not tamper-resistant assessment, and a SCORM score is whatever the learner's browser reports. The text export omits the keys only so that agents and readers of the text tree do not see them.
- A learner using a **core-only or core+stretch** learning lens draws fewer questions per attempt than the full pool would allow (the draw's `drawCount` formula scales down with the lens's allowed levels; see `docs/QUIZ-POOL.md`'s lens-composition rule). If you want every learner's knowledge-check attempt to draw from the same, full-width question count, require the **default "Full course: no learning lens"** setting for any attempt you intend to count, even informally; note that even under this default lens, two learners' browsers still draw different specific questions from that full-width pool.
- **The course now records this distinction for you.** Each saved attempt stores which question levels were in effect. An attempt that used the complete pool and scored at least 80% is reported as a **full-course pass**; an attempt taken under a level-filtering lens is not, even at 100%. The course-history panel states how many modules have a full-course pass and tells the learner to retake the rest with no lens selected. Module unlocking deliberately still accepts a lens-filtered pass, so a beginner is never locked out of the course by this rule; only the completion wording distinguishes the two.

## Common student misconceptions

Every multiple-choice question in the bank carries a `misconception` field naming the specific wrong belief its distractors target. A sample, one or two per module. Each row is taken from that module's `misconception` text in the shipped question bank. Some rows open with a short lead-in added for readability, such as "A learner may…" or "Believing…"; the rest of each row is the bank's own wording:

| Module | A misconception this module's questions specifically target |
|---|---|
| 1. Mental model | That the context window is itself a memory store rather than a limit on how many token positions one request may use. |
| 2. Tensors | That a shape mismatch is a formatting inconvenience that can be repaired by rearranging or trimming bytes. |
| 3. Transformer blocks | That the normalized vector replaces the residual stream, so later additions build on the normalized values. |
| 4. Tokenization | That an embedding stores a meaning or definition of the text piece rather than a learned row of numbers. |
| 5. Attention | That the square-root scale sharpens the distribution, so removing it would flatten the attention weights. |
| 6. Inference lifecycle | That a very slow request must be caused by that request's own work, rather than by one-time process setup being repeated over and over. |
| 7. KV cache | That paging shrinks the amount of cache each token needs, when it only stops reserving space for tokens that have not been generated yet. |
| 8. Sampling | That the model emits probabilities directly, so softmax is a display convenience rather than the transformation that creates them. |
| 9. Quantization | A learner may believe a matching perplexity score confirms the property that actually matters for the deployment, instead of checking task-specific accuracy. |
| 10. Hardware | A learner may assume that once weights fit in VRAM, speed should scale with the GPU's peak FLOPs, ignoring that decode is typically bandwidth-limited. |
| 11. Runtimes | A learner may treat the file format itself as the thing that runs the model, instead of recognizing format and execution engine as separate compatibility decisions. |
| 12. Serving | That available capacity alone should decide routing, overriding an explicit privacy or policy restriction. |
| 13. Agents | That an injected instruction's grammatical tone, rather than where it comes from, is what determines whether it is direct or indirect. |
| 14. Operations | A learner may assume useful debugging always requires recording the actual prompt and response text, instead of correlating stage timings through an opaque identifier. |
| 15. Metrics and cost | That finding one slow request needs the user's identity or the prompt text, rather than an opaque request ID that links its spans. |
| 16. Harnesses | A learner might conflate pinning a revision with a safety guarantee, such as malware scanning, rather than with repeatable identity. |
| 17. Instruction files and MCP | That writing a permission into an instruction file makes the harness grant it. |
| 18. Context/memory | That a runtime accepting a larger configured context is the same thing as the model having been shown to work reliably at that length. |
| 19. Reasoning/custom | A learner might assume any fluent continuation implies the model has also been shaped to follow instructions. |
| 20. Local setup | A learner might treat any matching checksum as proof of trustworthy origin, without asking whether the checksum itself came from a trustworthy source. |
| 21. Hardware lanes | Believing that headline VRAM minus file size already accounts for context and cache, so no live measurement is needed before serving requests. |
| 22. Hosting labs | Believing a bad or endless response always means broken or corrupted weights rather than a missing chat template. |
| 23. Gateway labs | That a much faster second response proves the gateway served it from the cache. |
| 24. First local program | Believing an agent's own natural-language claim that tests pass is equivalent to independently running the tests. |
| 25. Build an agent harness | Believing that schema validation also decides what a call is permitted to touch, rather than recognising that the shape check and the policy check make two separate decisions. |
| 26. Artifacts/troubleshooting | A learner might think any token-related failure is fixed by raising the context-length limit, confusing an allocation failure with a context-length violation. |
| 27. Evaluation | A learner might think repeated scoring is harmless as long as the set of cases never changes, missing that tuning decisions leak information into those decisions. |
| 28. Architecture families | A learner might think an advertised kernel name alone guarantees it runs, missing that support depends on matching head dimension, dtype, sequence shape, and backend. |
| 29. Loss and gradients | That the reported mean loss is comparable across batching changes, so a sudden drop must mean the model improved rather than that the denominator changed. |
| 30. Adapting models | That freezing weights removes them from memory instead of only removing their gradients and optimizer state. |
| 31. Retrieval part 1 | That normalization is a lossless clean-up step, so once the text reads correctly the original byte positions no longer matter. |
| 32. Retrieval part 2 | That a reranker can fix a recall problem, when reordering can only improve precision within the candidate set retrieval already produced. |
| 33. Performance engineering | That fewer weight bytes must mean faster decoding, so a slow quantized build has to be an arithmetic or precision problem rather than a kernel-selection problem. |
| 34. Capstone | A learner might assume that matching an API's request/response shape makes two servers functionally interchangeable, missing that compatibility says nothing about the pinned model, runtime, or limits behind it. |

Use these as discussion-prompt seeds (see below) or as a quick check when a learner's practical evidence submission shows a symptom of one of these misconceptions (for example, a learner who "fixes" an out-of-memory error by raising a context-length setting is showing exactly module 26's misconception).

## Regular and substantive interaction (RSI) plan

US institutions relying on this course toward Title IV-eligible distance education must clear the 34 CFR 600.2 bar: interaction that is both **regular** (predictable, scheduled, with proactive monitoring and outreach) and **substantive** (at least two of: direct instruction, assessing or giving feedback on coursework, responding to a student's content questions, and facilitating a discussion). The course itself supplies none of this on its own, since it is a static site with browser-local progress, so the instructor's own weekly plan is what closes the gap. The plan below maps each weekly touchpoint to the specific prong(s) it satisfies.

| Week(s) | Touchpoint | Substantive prong(s) satisfied | Regularity mechanism |
|---|---|---|---|
| Every week (1-12) | A scheduled office-hour or synchronous check-in at a fixed day/time | Responding to content questions | Fixed weekly calendar slot, announced at term start |
| Every week (1-12) | Instructor posts one discussion prompt tied to that week's modules (see prompts below) and responds to at least one learner reply per thread within 48 hours | Facilitating discussion; direct instruction (in the response) | Prompt posted on a fixed day each week; response-time SLA tracked |
| Weeks 5, 7 | Instructor reviews a sample of learners' misconception-pattern data (from SCORM/xAPI results, or a spot check of discussion answers) and posts a targeted clarification | Direct instruction | Scheduled at fixed points in the term, not ad hoc |
| End of week 10 | Feedback on the practical evidence submission (checkpoint A), returned with specific comments within a stated turnaround (for example, 5 business days) | Assessing/feedback on coursework | Fixed submission deadline and fixed feedback turnaround, both stated in the syllabus |
| End of week 12 | Instructor-verified capstone defense: a live or recorded walkthrough where the learner explains their own artifacts and the instructor asks follow-up questions | Assessing/feedback on coursework; responding to content questions | Scheduled slot per learner, booked in advance |
| Ongoing | Proactive outreach to any learner who has not engaged in the LMS/SCORM data for more than a stated number of days (for example, 10 days) | Supports "regular": monitoring engagement, not just waiting for questions | Requires the SCORM/xAPI integration above; `localStorage`-only progress gives no engagement signal to act on |

**Discussion prompts, one per teaching cluster, tied to specific modules:**

- Modules 1-6: "A colleague claims a longer context window just means the model 'remembers more.' Using this week's material, explain what's actually true and what fails if you act on the colleague's claim."
- Modules 7-11: "Given a KV cache estimate from module 7 and a hardware budget from module 10, argue for or against buying more VRAM versus using a smaller quantization for a specific workload you define."
- Modules 12-15: "Design one routing policy and one privacy-preserving telemetry rule for a service you imagine building. What would you refuse to log, and why?"
- Modules 16-19: "Give a concrete example (real or hypothetical) of indirect prompt injection reaching an agent through a document, a skill, or an MCP tool result. What single control from module 13 or 17 would have stopped it, and why that one specifically?"
- Modules 20-24: "Post your module 20 CPU-first baseline measurement and your module 21-24 hardware-lane result side by side. What changed, and what stayed the same?"
- Module 25: "Your harness refused a call that passed schema validation. Which of the two checks decided, what did the audit log record, and why does the log not contain file contents?"
- Modules 26-27: "Describe one failure you hit during troubleshooting or evaluation this week that the symptoms table in the module 26 lesson or one of the misconceptions listed above predicted. What told you it was that failure and not a different one?"
- Modules 28-33: "Pick one architecture family or performance bottleneck from this week and explain, to someone who has only completed module 1, why it matters in one paragraph."
- Module 34 (capstone): "Walk through your rollback rehearsal log. What would have gone wrong in production if you had skipped it?"

## Cross-references

- Notional hours and how a full-module workload would be reached: `WORKLOAD.md`.
- Framework crosswalks and where the course does not evidence an outcome: `OUTCOME-MAP.md`.
- The formal module specification and recommended assessment weighting: `MODULE-DESCRIPTOR.md`.
- The week-by-week schedule these touchpoints attach to: `SYLLABUS.md`.
- The exact mechanics of the knowledge-check draw referenced throughout this guide: `docs/QUIZ-POOL.md`.

## Importing the course into your platform

The repository can emit four packages. `pnpm scorm:build` writes SCORM 1.2 and SCORM 2004 packages
with one unit per module, so your gradebook records a score per module rather than one score for the
whole course. `pnpm qti:export` writes the question bank as QTI 3.0, which is the format to import if
you want your own platform to hold the questions, draw them per student, and mark them.
`pnpm cartridge:export` writes a Common Cartridge of the course structure. `pnpm badge:export` writes
an Open Badges achievement definition and an unsigned credential template.

Read these limitations before you plan an import.

- **They are verified as structurally correct, not as accepted.** The manifests and item files are
  checked by tests for well formedness, required structure, and, for the question bank, the element
  order the QTI schema requires. None of it has been validated against the official schema, because
  that needs a validator we will not add as a dependency, and none of it has been through a real
  import into a live platform. Import into a sandbox course first.
- **The cartridge carries no assessment.** Common Cartridge expects a much older question format than
  the bank is written in. Import the QTI package separately for the questions.
- **The course is a single page, and its packages assume relative paths survive.** A platform that
  serves an imported package as a live directory will work. A platform that rewrites every file into
  its own separate address can break the links between the course files.
- **Let the platform own sequencing.** Inside a package, each module unit reports only its own module,
  so navigating onward in the course will not overwrite the unit you launched. The course's own rule
  that a module unlocks at 80% still applies inside the page, and it can disagree with the order your
  platform presents. If you need enforced prerequisites, set them in your platform. The SCORM 2004
  sequencing rules are the proper long-term answer and are not implemented here.
- **What the course reports.** The `quiz-result` event carries `complete` (every presented question
  answered) and `passed` (the one 80% rule); a pass already reported is never downgraded by a later
  retake. The `quiz-interactions` event carries only the question just answered, so each answer is
  reported once rather than the whole attempt repeatedly. Each per-module SCO reports its own module's
  completion and ignores events for other modules.
- **Offline caching does not work inside a platform frame.** The service worker that makes the public
  site work offline will usually not register inside an embedded frame. The course still works; it
  just will not be available offline there.
