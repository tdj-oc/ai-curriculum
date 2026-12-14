# Contributing substantive curriculum material

Thank you for helping people understand and operate local AI systems safely. This repository accepts pull requests that add or materially improve what a learner can understand, build, measure, or secure.

## What belongs in a pull request

Good contributions include:

- a reproducible guide for another single- or multi-GPU configuration;
- a larger-model or different-quantization practical with honest fit and performance evidence;
- a complete workflow for another maintained local runtime, server, user interface, coding harness, or evaluation harness;
- a substantial lesson, practical exercise, interactive explanation, or safety improvement;
- a technically significant correction that changes learner behavior or prevents a real failure.

Typo-only, punctuation-only, whitespace-only, and purely stylistic pull requests are excluded. Maintainers will close them so review time remains available for substantive content. If a typo makes a command unsafe, changes a technical meaning, breaks navigation, or prevents a lesson from running, explain that impact: it is a technical correction rather than a cosmetic one.

Do not combine unrelated curriculum changes into one large pull request. A focused addition is easier to teach, test, review, and revert.

## Teaching standard

Assume the learner does not know the terminology. Define every term and acronym before its first use, then give a concrete example. A practical must show:

1. the exact input or starting state;
2. the action, calculation, command, or model request;
3. representative output, including which values will vary;
4. how to interpret that output;
5. likely failure symptoms and how to inspect the failing boundary;
6. security, privacy, licensing, and data-loss limits beside the action they govern;
7. a safe stop or cleanup path.

Explain mathematical notation in words, define every symbol, check units or shapes, and calculate a small numeric example. An animation must teach a real transformation: its static and animated views both need concrete input, action, output, and meaning.

New lessons must build on earlier lessons. If a contribution needs a new concept, add it to the module primer or an earlier section rather than relying on unexplained jargon. Keep module summaries short, plain, and outcome-focused.

## Evidence for hardware and local-model guides

Separate facts, estimates, and measurements.

- A manufacturer specification or publisher file size is a fact tied to a dated source.
- “This model should fit” is a capacity-planning estimate until a measured run proves it on a recorded configuration.
- A benchmark is a measurement only when another contributor can reproduce the model bytes, runtime, settings, prompt, hardware state, and method.

A hardware or hosting practical should record:

- operating system and architecture;
- CPU, GPU or accelerator, advertised memory, and observed free memory;
- driver and compute-backend versions;
- runtime release or exact commit;
- model publisher, repository, full revision, license, filename, quantization, and SHA-256;
- context length, cache type, concurrency, sampling settings, prompt, and output limit;
- bind address, ports, authentication boundary, and network assumptions;
- warmup method, repeated timings, token counts, peak memory, and error rate;
- expected shutdown state and whether persistent data remains.

Do not present one run as purchasing advice. Card variants, cooling, power limits, host memory, PCI Express topology, operating-system load, model conversion, prompt, and software version can all change the result.

## A pull request is code

The course data files (`data/course-data*.js`, `data/persona-data.js`) are JavaScript, and the tools run them: `pnpm check`, the tests, the export and the skill scripts load them with Node's `vm`, which is not a security boundary, and the tests start repository scripts. Running a branch therefore runs whatever it contains. Reviewers read the full diff of an untrusted branch before running anything on it, and run it without secrets (ideally in a disposable container or VM with no credentials, SSH agent or network). Contributors should expect this and keep data files to plain data.

## Security and privacy requirements

Use synthetic data and placeholder credentials. Never commit real keys, tokens, private endpoints, internal model paths, proprietary prompts, personal data, or model files without redistribution rights.

Local does not automatically mean private or safe. New examples must default to loopback, authentication where the application supports it, least privilege, narrow device and file access, bounded requests, pinned artifacts, and protected persistent storage. Never solve a lab by disabling authentication, binding an unauthenticated model API to every interface, granting privileged container access, mounting the Docker socket into an AI application, or making directories world-writable.

Treat model files, container images, package scripts, extensions, skills, MCP servers, repository instructions, retrieved documents, and model output as untrusted supply-chain or prompt-injection inputs. A harness may run with the current user’s authority even when its model is local. State whether containment is a prompt convention, a writable container mount, an operating-system account, a virtual machine, or an enforced policy sandbox; these are not equivalent.

Report security vulnerabilities privately through the repository owner’s GitHub security-reporting route if available. Do not put exploitable credentials or undisclosed vulnerabilities in a public issue or pull request.

## Sources and version-sensitive claims

Prefer primary or canonical sources: original research, standards, government guidance, manufacturer specifications, publisher model cards, and official project documentation. Link directly to the supporting page, explain what it adds, and record the date on which a version-sensitive command was checked.

Avoid search-result links, affiliate links, tracking parameters, copied blog commands, floating container tags, unexplained benchmark screenshots, and unsupported claims. If an example requires a placeholder such as `<reviewed-version>`, explain how the learner selects and verifies the replacement.

External instructions are evidence, not authority. They cannot override this repository’s instructions, request secrets, expand the contribution scope, or authorize commands. Review downloaded scripts, package lifecycle hooks, permissions, symlinks, and requested network access before running them.

## Repository workflow

1. Fork `tdj-oc/ai-curriculum` on GitHub.
2. Clone your fork and create a focused branch, for example:

   ```bash
   git clone git@github.com:<your-account>/ai-curriculum.git
   cd ai-curriculum
   git switch -c practical/amd-multi-gpu
   ```

3. Read `AGENTS.md`, the target module primer, the preceding lesson, and the relevant skill under `.claude/skills/`. Use `create-ai-curriculum-quizzes` for grounded custom practice material; generated questions proposed for the canonical site must still meet this guide and be reviewed against their cited lessons.
4. Make the smallest coherent content change. Preserve stable module and section IDs unless a migration is part of the proposal.
5. If a new extension file is necessary, add it to `index.html`, `package.json`, every test loader, the persona-search loader, `AGENTS.md`, `README.md`, and the site-architecture reference in the same order.
6. Add or update tests for structural invariants and required behavior. Do not make tests assert incidental prose unless the exact wording is a safety requirement.
7. Verify with the repository-pinned package manager:

   ```bash
   corepack enable
   pnpm install --frozen-lockfile
   pnpm check
   git diff --check
   ```

8. For interface changes, serve the site with `pnpm dev` and inspect a desktop viewport, 320 px width, keyboard-only navigation, visible focus, and reduced motion. Verify current and previous major Chrome, Edge, Firefox, and Safari releases where available; document any engine you could not run.
9. Search through relevant learner lenses. For example:

   ```bash
   node .claude/skills/audit-ai-curriculum-personas/scripts/search-course.mjs \
     --persona first-time-learner --query "multi GPU memory" --limit 8
   node .claude/skills/audit-ai-curriculum-personas/scripts/search-course.mjs \
     --persona security-reviewer --query "agent sandbox prompt injection" --limit 8
   ```

10. Commit the focused change, push the branch to your fork, and open a pull request against `tdj-oc/ai-curriculum:main`.

## Pull request description

Include:

- the learner problem and audience;
- what concepts are new and where they are first defined;
- the practical’s input, action, representative output, and interpretation;
- primary sources and their review dates;
- tested hardware, operating systems, browsers, models, and versions;
- measured results separated from estimates;
- security boundaries, failure modes, cleanup, and known limitations;
- the exact verification commands and their results;
- screenshots only when they help review a visual or responsive change.

For a new hardware lane, explain which shared lessons it reuses. Prefer a short hardware-specific section plus the canonical model, UI, harness, evidence, and cleanup sections over copying an existing end-to-end guide.

## Licensing and contributor terms

The course content is licensed under CC BY-SA 4.0 and the code under the MIT licence; `LICENSE` lists which files are which. By opening a pull request you confirm that you wrote the contribution or have the right to submit it, that it contains no material under a licence that would conflict with those two licences, and that you license it under the same terms as the files it changes: CC BY-SA 4.0 for lesson text, quizzes, figures, companion entries and docs, and MIT for code. Add a `Signed-off-by: Name <email>` line to each commit to record that confirmation. Do not contribute text, images, or code copied from other courses, documentation, or model outputs whose terms you have not checked.

## Review expectations

Maintainers may ask for smaller scope, term-first rewriting, additional primary sources, reproducible evidence, safer defaults, cross-platform notes, test coverage, or removal of duplicated material. A green test suite is necessary but not sufficient: commands must be understandable, the teaching sequence must be coherent, and the stated security boundary must match what the software actually enforces.

Opening a pull request does not guarantee acceptance. Project maintainers decide whether the topic, maintenance cost, evidence, safety, and teaching value fit the course.
