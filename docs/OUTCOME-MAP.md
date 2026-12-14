# Outcome map: crosswalks to external frameworks

This document maps the AI Curriculum's 34 modules and 152 learning objectives to external reference frameworks a validation panel is likely to ask about. It is a crosswalk, not a certification: mapping to a framework does not mean an accrediting or standards body has reviewed or endorsed this course. Where the course does not evidence part of a framework, that gap is stated plainly rather than stretched, per the course's own teaching contract in `AGENTS.md`.

See [`WORKLOAD.md`](WORKLOAD.md) for the notional-hours arithmetic behind this course, [`MODULE-DESCRIPTOR.md`](MODULE-DESCRIPTOR.md) for the formal module specification these outcomes feed, and [`docs/QUIZ-POOL.md`](QUIZ-POOL.md) for how the objective-to-quiz-question mapping already inside the course works.

**Framework wording caveat:** knowledge area names, outcome text, and skill/role codes below were checked against publicly available summaries of each framework at the time of writing (September 2026). Frameworks are revised on their own schedules (CS2023 superseded CS2013 in 2024; ABET and SFIA revise annually; QAA statements are periodically restated). Confirm exact current wording, section numbers, and edition against each framework's own published document before submitting this map to a validation panel.

## 1. Modules against CS2023 knowledge areas

CS2023 (the ACM/IEEE-CS/AAAI *Computer Science Curricula 2023* report, released June 2024) defines 17 knowledge areas. This course is a specialized elective track, not a general computer science curriculum, so it concentrates heavily in a few areas (Artificial Intelligence; Mathematical and Statistical Foundations; Systems Fundamentals) and touches several others lightly or not at all.

| # | Module | Primary CS2023 knowledge area(s) | Notes |
|---|---|---|---|
| 1 | The local AI mental model | Artificial Intelligence (AI) | Orientation; also touches Systems Fundamentals (SF) |
| 2 | Tensors, linear algebra, and numerical formats | Mathematical and Statistical Foundations (MSF) | Numeric formats also touch Architecture and Organization (AR) |
| 3 | Transformer blocks, residuals, and normalization | Artificial Intelligence (AI) | MSF for the underlying linear algebra |
| 4 | Tokenization, embeddings, positions, and RoPE | Artificial Intelligence (AI) | MSF for the rotation math |
| 5 | Attention math, causal masking, GQA, and MQA | Artificial Intelligence (AI) | MSF |
| 6 | The inference lifecycle: load, warm, prefill, decode | Systems Fundamentals (SF) | AI for the phases being modeled |
| 7 | KV cache sizing, paging, and context | Systems Fundamentals (SF) | AR for memory hierarchy reasoning |
| 8 | Logits, sampling, and speculative decoding | Artificial Intelligence (AI) | MSF for probability; SF for the speculative-execution idea |
| 9 | Quantization formats: GGUF, GPTQ, AWQ, and EXL2 | Architecture and Organization (AR) | AI for calibration methods |
| 10 | CPU, GPU, NPU, bandwidth, and offload | Architecture and Organization (AR) | Parallel and Distributed Computing (PDC) for multi-GPU |
| 11 | Runtimes and model formats | Systems Fundamentals (SF) | Software Engineering (SE) for compatibility practice |
| 12 | APIs, routing, and reliable local endpoints | Networking and Communication (NC) | Software Engineering (SE) for API design and reliability |
| 13 | Agents, tools, RAG, memory, and security | Artificial Intelligence (AI) | Security (SEC) for prompt-injection and authority-boundary content |
| 14 | Benchmarking, sizing, and what to watch | Systems Fundamentals (SF) | Security (SEC) for keeping prompt text out of signals |
| 15 | Metrics, traces, alerts, and the cost of a local box | Systems Fundamentals (SF) | Security (SEC) for privacy-preserving telemetry |
| 16 | What a harness is, interaction types, and the model ecosystem | Artificial Intelligence (AI) | Security (SEC) for the authority-boundary content |
| 17 | Instruction files, skills, commands, and MCP | Artificial Intelligence (AI) | Security (SEC) for trust-boundary content |
| 18 | Context windows, recall, and memory | Artificial Intelligence (AI) | SF for the resource-budgeting framing |
| 19 | Reasoning, thinking, and custom models | Artificial Intelligence (AI) | |
| 20 | Set up a bounded local machine | Systems Fundamentals (SF) | Security (SEC) for the safety-gate content |
| 21 | Choose and complete one hardware lane | Architecture and Organization (AR) | PDC for the two-GPU lane |
| 22 | Run and connect the model components | Systems Fundamentals (SF) | Software Engineering (SE) for containerized services |
| 23 | Gateway labs: one endpoint for routing, caching, reasoning levels, and sessions | Networking and Communication (NC) | Software Engineering (SE) for gateway contracts; Security (SEC) for cache isolation and key scope |
| 24 | Build, verify, and stop your first local program | Software Engineering (SE) | AI for the harness content |
| 25 | Build a small agent harness from scratch | Software Engineering (SE) | AI for the agent loop; Security (SEC) for the policy and injection-drill content |
| 26 | Artifacts, drivers, and troubleshooting | Systems Fundamentals (SF) | AR for device/driver diagnosis |
| 27 | Evaluation that catches regressions | Software Engineering (SE) | AI for the evaluation targets |
| 28 | Architecture families beyond dense text decoders | Artificial Intelligence (AI) | |
| 29 | How models learn: loss, gradients, and optimizers | Artificial Intelligence (AI) | MSF for the calculus and optimization |
| 30 | Adapting models: post-training, LoRA, and a verified adapter | Artificial Intelligence (AI) | MSF for the low-rank algebra; SF for the training-memory budget |
| 31 | Retrieval part 1: prepare, embed, and store evidence | Data Management (DM) | AI for embeddings |
| 32 | Retrieval part 2: rank, ground, and measure answers | Data Management (DM) | AI for retrieval and grounding; Security (SEC) for untrusted retrieved text |
| 33 | Performance engineering and profiling | Architecture and Organization (AR) | SF for the roofline methodology |
| 34 | Ship a bounded local AI service | Software Engineering (SE) | Security (SEC) for the deployment gates |

**CS2023 knowledge areas this course does not evidence:** Graphics and Interactive Techniques (GIT), Human-Computer Interaction (HCI, beyond incidentally operating a web UI), Foundations of Programming Languages (FPL), Specialized Platform Development (SPD, no mobile/embedded/web-platform development), Operating Systems (OS, beyond the process/port troubleshooting in module 26), and Society, Ethics, and the Profession (SEP) only as embedded safety/privacy content, not as a dedicated ethics or professional-practice treatment. A panel mapping this course into a broader CS program should expect it to substitute for, at most, one or two AI-focused electives, not for core coverage across the full CS2023 area list.

## 2. The 152 learning objectives against ABET student outcomes

ABET's Computing Accreditation Commission (CAC) defines five student outcomes shared by all computing programs (SO1-SO5), plus additional outcomes required by each program's specific criteria. For a program using "artificial intelligence," "machine learning," or similar terms in its title, the additional required outcome is that graduates can apply AI theories, models, and techniques to design and implement AI-based solutions to complex problems; call it **SO-AI** here.

- **SO1**: Analyze a complex computing problem and apply principles of computing and other relevant disciplines to identify solutions.
- **SO2**: Design, implement, and evaluate a computing-based solution to meet a given set of computing requirements in the context of the program's discipline.
- **SO3**: Communicate effectively in a variety of professional contexts.
- **SO4**: Recognize professional responsibilities and make informed judgments in computing practice based on legal and ethical principles.
- **SO5**: Function effectively as a member or leader of a team engaged in activities appropriate to the program's discipline.
- **SO-AI**: Apply artificial intelligence theories, models, and techniques to design and implement AI-based solutions that solve complex problems.

Each module's objectives, mapped to the outcome(s) they give a learner evidence toward:

**1. The local AI mental model**: Separate parameters, runtime state, and user data (SO1). Estimate memory and latency before choosing hardware (SO1, SO2). Evaluate local, hosted, and hybrid deployment constraints (SO1, SO2). Describe what a language model can and cannot do, and how to check, protect, and disclose its output (SO1, SO4).

**2. Tensors, linear algebra, and numerical formats**: Derive matrix multiplication dimensions (SO1). Compare the 32-bit (FP32), 16-bit (FP16), brain-float-16 (BF16), and integer number formats (SO1, SO-AI). Connect arithmetic intensity to practical speed (SO1, SO2).

**3. Transformer blocks, residuals, and normalization**: Trace the order in which a block normalizes, transforms, and adds back (pre-norm residual order) (SO-AI). Explain how a layer rescales its numbers (RMSNorm) and how its feed-forward step is gated (gated MLP) (SO-AI). Estimate layer compute (FLOPs, floating-point operations) from dimensions (SO1, SO-AI).

**4. Tokenization, embeddings, positions, and RoPE**: Explain how text is split into pieces (subword tokenization) and how to count the tokens a request uses (SO-AI). Relate looking up an embedding to picking one row of a matrix (SO-AI). Derive how rotary position embedding (RoPE) rotates query and key pairs, and where it stops working (SO1, SO-AI).

**5. Attention math, causal masking, GQA, and MQA**: Compute a small causal attention example (SO1, SO-AI). Explain scaling and masking (SO-AI). Calculate how much memory grouped-query attention (GQA) and multi-query attention (MQA) save in the cache (SO1, SO2). Follow the shapes of one attention layer: hidden state to queries, keys, values, heads, and back through the output projection (SO-AI).

**6. The inference lifecycle**: Distinguish cold-start and steady-state latency (SO1, SO2). Explain prefill/decode scheduling (SO-AI). Design a useful warmup measurement (SO2).

**7. KV cache sizing, paging, and context**: Compute a full KV cache estimate (SO1, SO2). Explain paged attention (SO-AI). Evaluate context and quantization tradeoffs (SO1, SO2).

**8. Logits, sampling, and speculative decoding**: Apply temperature, top-k, top-p, and min-p (SO-AI). Explain repetition penalties (SO-AI). Describe speculative verification (SO-AI). Explain how a schema or grammar constrains output, and why the result still needs validating (SO2).

**9. Quantization formats**: Distinguish quantization granularity and calibration (SO1, SO-AI). Compare common ecosystem formats (SO1, SO2). Plan quality validation (SO2, SO4).

**10. CPU, GPU, NPU, bandwidth, and offload**: Separate capacity from throughput constraints (SO1). Reason about offload and multi-GPU placement (SO1, SO2). Use a roofline-style estimate (SO1).

**11. Runtimes and model formats**: Select a runtime by workload shape (SO2). Separate container format from execution engine (SO1). Identify compatibility risks (SO2, SO4). Separate a runtime, model server, web UI, gateway, container, and Compose file (SO1, SO2). Read the launch command, first log lines, and context setting of llama.cpp, Ollama, and vLLM, and pick an engine for a given machine and number of users (SO2).

**12. APIs, routing, and reliable local endpoints**: Specify chat and completion request semantics (SO2). Use routing for capability and load (SO2). Set safe limits and failure behavior (SO2, SO4). Distinguish response caching, prompt caching, semantic caching, the model’s key/value cache, session state, and a reasoning-effort setting (SO1, SO2). Authenticate callers of a local endpoint with a bearer key, and explain what a single shared key cannot tell you (SO2, SO4).

**13. Agents, tools, RAG, memory, and security**: Contrast one-shot and agentic loops (SO-AI). Design retrieval and memory boundaries (SO2, SO4). Recognize direct and indirect prompt injection (SO4). Apply layered controls before a model proposal can cause an effect (SO2, SO4). Parse, validate, and answer a tool call in the OpenAI-compatible wire format (SO2). Translate one tool call between provider dialects and say what the harness must normalise (SO2, SO-AI). Choose between a single call, a workflow, and an agent, and name the five workflow patterns (SO2). Design an agent so it satisfies no more than two of untrusted input, private data, and external effects, and map its controls to the OWASP Top 10 for LLM Applications (SO2, SO4). Ask five questions of an assistant agent that has its own computer, memory, and schedule, and fill in a permission sheet before connecting an account (SO2, SO4).

**14. Benchmarking, sizing, and what to watch**: Design representative benchmark matrices (SO2). Size concurrency from memory and latency budgets (SO1, SO2). Name the pressure signals an operator watches and keep prompt text out of them (SO2, SO4).

**15. Metrics, traces, alerts, and the cost of a local box**: Read counters, gauges, and histograms on a metrics endpoint and estimate a percentile from histogram buckets (SO1, SO2). Follow one request through queue, prefill, and decode spans using an opaque request ID (SO2). Write alert thresholds and keep metric labels bounded so telemetry never records prompts (SO2, SO4). Compute local versus hosted cost per million tokens and the break-even volume (SO1, SO2).

**16. What a harness is, interaction types, and the model ecosystem**: Separate model hubs, model families, runtimes, providers, and harnesses, and say which jobs the model owns and which the harness owns (SO1). Choose an interaction type and name its main risk (SO2, SO4). Acquire a pinned Hugging Face model artifact and verify what was downloaded (SO2, SO4). Place a harness option on the two axes of who writes the loop and where tools execute, and name the data boundary that follows (SO1, SO4).

**17. Instruction files, skills, commands, and MCP**: Apply instruction scope: which file wins and why a file is never permission (SO4). Review a skill and a command before adopting them (SO2, SO4). Describe MCP hosts, clients, servers, tools, resources, and transports and the trust boundary at each (SO1, SO4). Recognise the other jobs a harness does, such as hooks, subagents, sessions, and compaction (SO1). Write a clear, testable instruction and say which source has authority over which (SO2, SO4). Explain how a remote MCP server signs you in and name the main MCP attacks with their controls (SO1, SO4). Compare coding agents on permission presets, sandbox, instruction files, session location, and model endpoint, and name the defaults that would surprise you (SO1, SO4).

**18. Context windows, recall, and memory**: Budget system, history, tools, retrieval, and output tokens (SO1, SO2). Distinguish trained, configured, in-context, and application memory (SO-AI). Diagnose lost context and choose a management strategy (SO2). Explain what RoPE scaling, sliding windows, and attention sinks change and what they do not, and how to test the claim (SO2, SO-AI). Design durable application memory with a write policy, an expiry, and a boundary against poisoned or stale notes (SO2, SO4).

**19. Reasoning, thinking, and custom models**: Distinguish base, instruct, and reasoning models (SO-AI). Allocate and verify inference-time compute (SO2). Choose prompting, retrieval, adapters, or fine-tuning from evidence (SO1, SO2). Choose an effort level from evidence and replay opaque reasoning state unchanged across turns (SO2, SO-AI). Diagnose an empty or cut-off reasoning reply and control thinking on hosted and local models (SO2).

**20. Set up a bounded local machine**: Choose a runtime and artifact deliberately (SO2). Verify a downloaded model file against its publisher revision and digest (SO4). Apply safe local defaults before considering shared or remote access (SO4). Read a terminal command before running it: what the prompt, a comment, a backslash continuation, a pipe, and Ctrl+C do, and why a command you do not understand is never pasted (SO4).

**21. Choose and complete one hardware lane**: Choose a model size for one NVIDIA GPU, two 24 GB NVIDIA GPUs, an Apple-silicon Mac mini, or a CPU-only machine (SO2). Read device memory and throughput evidence instead of trusting advertised capacity (SO1, SO2). Run one verified model on the selected lane with narrow device and network settings (SO2, SO4). Size a model for an on-device target and substitute a second model family with the same verification steps (SO2). Read a 2026 open-weights family’s total and active parameter counts and licence, and say which lane could hold it (SO1, SO2).

**22. Run and connect the model components**: Trace one chat request from prompt through template, prefill (reading the whole prompt once), decode (writing the answer one token at a time), and streamed response (SO1). Start and inspect Ollama, llama.cpp, and Open WebUI, and read a vLLM example, including the llama.cpp overlay that connects Open WebUI to llama.cpp (SO2). Use streaming, stopping, unloading, and a local HTTP API safely (SO2, SO4). Read the defaults that decide memory and exposure: Ollama’s context and parallel settings, a llama-server or vLLM API key and what it does not cover, and vLLM’s memory reservation (SO2, SO4).

**23. Gateway labs: one endpoint for routing, caching, reasoning levels, and sessions**: Send one streamed request and one schema-constrained request to a running local server, and check each reply (SO2). Run one authenticated LiteLLM gateway across an approved local route and an explicitly hosted OpenRouter route (SO2, SO4). Show a cache miss, a cache hit, and a required bypass, and tell the caches apart by evidence (SO1, SO2). Choose and verify a supported reasoning-effort level instead of treating higher effort as guaranteed quality (SO1, SO2). Show that the application, not a session label, supplies conversation history, then close the gateway and list the production gaps (SO2, SO4).

**24. Build, verify, and stop your first local program**: Connect one verified local model to Open WebUI and a coding harness without exposing an unauthenticated endpoint (SO2, SO4). Ask a local harness to build a small program, judge the result with your own tests and diff, then record enough evidence to reproduce the run (SO2, SO3). Inspect, stop, and clean up a running stack without losing data you meant to keep (SO2). Start a harness with read-only tools and confirm from an empty Git status that it changed nothing (SO2, SO4). Smoke-test a loopback server with one short request, one oversized request, and a reply-format check, then confirm it has stopped (SO2). Point an open-source coding agent at a local model only after a probe shows the model makes real tool calls, set deny-by-default permissions, and check the files rather than the agent’s own account of what it did (SO2, SO4).

**25. Build a small agent harness from scratch**: Write the harness loop: send messages and tool definitions, validate each proposed tool call, check policy, run the tool, and return the result to the model (SO2, SO-AI). Confine tools to one workspace and gate execution with an approval policy and an audit log that never records file contents (SO2, SO4). Stop a runaway or confused run with turn, time, repeat, invalid-call, and context-size limits that report why they fired (SO2, SO4). Test the harness with a scripted model, including an injection attempt, and score both the final answer and the tool-call sequence (SO2, SO4). Explain how the same read-only tools are offered through a Model Context Protocol server and which version details to re-check (SO1, SO2). Design tools a model can use well: clear names and descriptions, few tools, values the code already knows kept out of the arguments, and long results cut with a way to read more (SO2). Turn a failed run into a repeatable regression case, and resume work across sessions without trusting notes left by an earlier run (SO2).

**26. Artifacts, drivers, and troubleshooting**: Create reproducible artifact provenance (SO2, SO4). Separate device, runtime, and model failures (SO1). Diagnose memory, tokenizer, process, and endpoint problems (SO1, SO2). Record and compare model licences before download and deployment (SO4). Read a model licence for revenue or user thresholds and attribution duties, and re-check it per version (SO2, SO4). Map a small service to the OWASP LLM Top 10, the NIST AI Risk Management Framework, and the EU AI Act timeline, and say why this is orientation and not legal advice (SO4).

**27. Evaluation that catches regressions**: Choose metrics that match task contracts (SO2). Compare pre/post changes with uncertainty (SO1, SO2). Combine automated, judge, and human evidence (SO2, SO4). Declare and run a regression suite against a local endpoint with an evaluation tool (SO2). Calibrate a judge against human labels and read failures: pass^k, over-refusal, and turning a bad trace into a regression case (SO2, SO-AI).

**28. Architecture families beyond dense text decoders**: Identify architecture-specific inputs and outputs (SO-AI). Reason about sparse experts and attention kernels (SO-AI). Select a model based on runtime/operator support (SO2). Compute memory from total parameters and decode cost from active parameters for a mixture-of-experts model (SO1, SO-AI). Place a mixture-of-experts model across GPU memory and system RAM and predict its decode ceiling (SO1, SO-AI).

**29. How models learn: loss, gradients, and optimizers**: Compute cross-entropy from logits (SO1, SO-AI). Trace gradients backward through a computation graph and check their shapes (SO1, SO-AI). Work one AdamW update by hand and account for steps, schedules, and checkpoint state (SO1, SO-AI). Compute the gradient of softmax cross-entropy at the logits, carry it through a dense layer, and apply gradient clipping to a small example (SO1, SO-AI).

**30. Adapting models: post-training, LoRA, and a verified adapter**: Match each training stage to the signal it learns from and the artifact it produces (SO-AI). Count a LoRA adapter's trainable parameters, read its alpha-over-rank scale, and list what serving needs besides the weights (SO1, SO-AI). Run a LoRA fine-tune on a small dataset and read the loss log (SO2, SO-AI). Estimate training memory for a full fine-tune, LoRA, and QLoRA (SO1, SO2). Merge the adapter into a copy and verify it against a held-out prompt (SO2, SO4).

**31. Retrieval part 1: prepare, embed, and store evidence**: Design robust ingestion and chunk identity (SO2). Turn chunks into embeddings and score them with cosine similarity (SO1, SO-AI). Select a vector store from data location, index type, filtering, and tenancy needs (SO2). Tune an approximate index by measuring its overlap with an exact search against its latency (SO1, SO2). Produce real embeddings from a local server, compare two pairs by cosine similarity, and re-scale a vector after truncating it (SO1, SO2).

**32. Retrieval part 2: rank, ground, and measure answers**: Score chunks with BM25, fuse ranked lists with reciprocal-rank fusion, and apply filters and a reranker in the right order (SO1, SO-AI). Assemble deduplicated, labelled context within a token budget and treat retrieved text as untrusted data (SO2, SO4). Compute Recall@k, MRR, and nDCG, and check citations and freshness separately from retrieval (SO1, SO2).

**33. Performance engineering and profiling**: Classify compute, bandwidth, and latency bottlenecks (SO1, SO2). Relate batching and parallelism to hardware topology (SO1, SO2). Design a reproducible profile and benchmark (SO2). Estimate achieved bandwidth from tokens per second and choose a profiler for a kernel-level question (SO1, SO2).

**34. Ship a bounded local AI service**: Turn requirements into an auditable deployment (SO2, SO4). Operate an OpenAI-compatible local endpoint safely (SO2, SO4). Prove rollback, limits, metrics, and failure handling (SO2, SO4). Require a key on every request, cap input, output, and concurrency, and show the 200, 401, and 429 outcomes (SO2, SO4).

**Where this course under-evidences or does not evidence an ABET outcome:**

- **SO5 (teamwork/leadership) is not evidenced anywhere in this course.** It is authored and completed solo, self-paced, with no team exercise, peer review, or leadership component at any point across all 34 modules. An institution using this course inside an ABET-accredited program must supply SO5 evidence elsewhere in the program.
- **SO3 (communication)** is weakly evidenced. The learner reads explanations and answers quiz questions, but produces very little of their own written or spoken communication until the capstone (module 34), whose acceptance rubric does require a written requirements document, a benchmark report, and a runbook entry. Outside the capstone, there is no assessed learner-authored communication artifact.
- **SO4 (professional/ethical judgment)** is reasonably well evidenced through the security, privacy, licensing, and prompt-injection content threaded across modules 13, 14, 15, 17, 20, 21, 22, 23, 25, 26, and 34, but it is evidenced through recognition and application exercises, not through a dedicated professional-ethics case study or a graded ethical-reasoning assignment.
- The SO-AI mapping above assumes an institution accepts inference-time architecture, sampling, and adaptation content (modules 3-9, 19, 28, 29, 30) as "AI theories, models, and techniques"; a panel reviewing a training-focused AI program may expect more model-training depth than this course provides (only modules 29 and 30 cover gradient-based training directly, and only at a single LoRA fine-tune scale).

## 3. QAA Computing benchmark themes

The QAA (Quality Assurance Agency for Higher Education, UK) Subject Benchmark Statement for Computing (2022) frames what a UK computing graduate should know and be able to do around recurring themes rather than a single fixed list of knowledge areas. The mapping below groups this course's content against the general shape of those themes; confirm exact theme numbering and wording in the published 2022 statement before using this in a validation submission.

| QAA theme (paraphrased) | Modules that evidence it | Depth |
|---|---|---|
| Computational thinking, algorithms, and formal/mathematical reasoning | 2, 3, 4, 5, 7, 8, 29, 30, 33 | Strong: derivations with worked numeric examples throughout |
| Data, information, and knowledge management | 18, 31, 32 | Moderate: ingestion, retrieval, and context-budget content; no database-design or data-modeling treatment |
| Systems, architecture, and hardware | 6, 7, 9, 10, 21, 26, 33 | Strong: memory, bandwidth, and device-level reasoning is a course throughline |
| Software development and engineering practice | 11, 12, 22, 23, 24, 25, 27, 34 | Moderate: emphasizes operating and evaluating existing components over designing new software architecture from scratch |
| Security, privacy, and professional/ethical practice | 13, 14, 15, 17, 20, 21, 22, 23, 25, 26, 34 | Strong: least-privilege, provenance, and injection-boundary content is embedded near the action it governs throughout |
| Communication, teamworking, and professionalism | 34 (partially) | Weak: see the SO3/SO5 gaps above; this theme is the course's weakest area against QAA expectations |
| User-facing design (interaction, usability) | none directly | Not evidenced: the course teaches operating an existing web UI (Open WebUI), not designing one |

## 4. Practical modules against SFIA skills and NICE work roles

This mapping is deliberately narrower: it covers only the modules with clear hands-on, operational content (20-27, 34), against SFIA (the Skills Framework for the Information Age, version 9) skill codes and NICE (the US NICE Workforce Framework for Cybersecurity, NIST SP 800-181) work roles. Confirm exact skill/role names and current levels against the live SFIA and NICE Framework directories, since both are revised on their own schedules.

| Module | SFIA 9 skill(s) | NICE work role(s) |
|---|---|---|
| 20. Set up a bounded local machine | Programming/software development (PROG); Information security (SCTY) | Systems Security Analysis |
| 21. Choose and complete one hardware lane | Programming/software development (PROG) | (no direct NICE match; this is infrastructure sizing, not a cybersecurity role) |
| 22. Run and connect the model components | Programming/software development (PROG) | Secure Software Development (also listed by NICCS as "Secure Systems Development"; confirm current title) |
| 23. Gateway labs: one endpoint for routing, caching, reasoning levels, and sessions | Programming/software development (PROG); Information security (SCTY) | Secure Software Development |
| 24. Build, verify, and stop your first local program | Programming/software development (PROG); Testing (TEST) | Secure Software Development |
| 25. Build a small agent harness from scratch | Programming/software development (PROG); Testing (TEST); Information security (SCTY) | Secure Software Development |
| 26. Artifacts, drivers, and troubleshooting | Testing (TEST); Information security (SCTY) | Systems Security Analysis |
| 27. Evaluation that catches regressions | Testing (TEST); Data science (DATS) | (no direct NICE match; this is quality evaluation, not a cybersecurity role) |
| 34. Ship a bounded local AI service | Programming/software development (PROG); Information security (SCTY); Machine learning (MLNG) | Secure Software Development; Systems Security Analysis |

This table intentionally does not claim SFIA responsibility *levels* (SFIA skills are rated 1-7 by autonomy, complexity, and influence). The course produces evidence of a learner performing bounded, guided tasks against a single-user, single-machine deployment; it does not produce evidence of the higher SFIA levels associated with leading a team, setting organizational policy, or operating at production multi-tenant scale. An employer or institution using this course as SFIA evidence should treat it as supporting entry-level (roughly level 2-3) practice in the skills listed, not as full attainment of any level.
