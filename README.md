# AI Curriculum

A dependency-free, 34-module interactive course with about 70 hours 44 minutes of guided study that explains local model inference from first principles through production operation. It serves newcomers, students, builders, operators, reviewers, and decision-makers with definitions, practical data, equations read in words, runnable workflows, and honest trade-offs—not just a list of tools.

## Run it

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

Open <http://localhost:4173>. Because the site has no build step or external assets, opening `index.html` directly also works.

The supported target is the current and previous major release of Chrome, Edge, Firefox, and Safari on Windows, macOS, Linux, Android, and iOS/iPadOS where the browser is available. Core reading and navigation do not depend on experimental CSS. Dynamic viewport units have classic fallbacks, reduced motion remains meaningful, and shortcut labels follow the operating system: `Ctrl+K` on Windows/Linux and `⌘K` on Apple platforms.

## Verify it

```bash
pnpm test
pnpm check
```

The checks validate JavaScript syntax, the curriculum schema, unique navigation IDs, the strict quiz-bank standard (ids, answer shapes, per-module counts, objective coverage, and answer-position balance), required topic coverage, and the static document hooks used by the interaction layer.

## Read the course as text

`pnpm course:export --format md --module <module-id> --section <lesson-id>` prints one lesson as Markdown (add `--with-quiz` for questions without answers, `--with-companion` for the plain-language companion, `--format json` for structured data, `--out <dir>` to write files). `node scripts/export-course.mjs --site --out <empty dir> --base-url <https URL ending in />` builds the static renditions that the Pages workflow publishes next to the interactive course: Markdown and plain-HTML pages per lesson, `llms.txt`, `llms-full.txt`, `course.json`, `sitemap.xml` and `robots.txt`. Answer keys are never exported. See `docs/PUBLISHING.md`.

## Package supply-chain policy

Project-level pnpm configuration requires every direct and transitive package release to be at least 10,080 minutes (seven days) old before it can be selected. This cooldown reduces exposure to newly published package compromises; it does not replace lockfiles, integrity checks, provenance review, or vulnerability response.

The project pins pnpm 11.22.0 through `packageManager`. `minimumReleaseAgeStrict: true` fails when no allowed version satisfies the cooldown, `minimumReleaseAgeIgnoreMissingTime: false` prevents missing registry dates from bypassing it, and no exclusions are configured. Use Corepack to activate the pinned client. pnpm 11 requires Node.js 22 or newer.

## Repository layout

- Root: the site shell and its service worker (`index.html`, `app.js`, `styles.css`, `sw.js`, `lms-adapters.js`, `manifest.webmanifest`, `favicon.svg`), the project files tools look for there (`README.md`, `LICENSE`, `AGENTS.md`, `CLAUDE.md`, `package.json`, the pnpm files, `.gitignore`, `repo-git`).
- `data/` — the 14 course data files (`persona-data.js` and `course-data*.js`), loaded in the order listed in `AGENTS.md`.
- `docs/` — guides, claims, the publishing notes and `docs/CHANGELOG.md`; `.github/` holds the workflows, `CONTRIBUTING.md`, `SECURITY.md` and `CODEOWNERS`.
- `scripts/`, `tests/`, `exercises/`, `fonts/`, `LICENSES/` and `.claude/skills/` — tools, tests, learner lab files, bundled fonts, licence texts and agent workflows. The file-by-file list is under Architecture below.

## Architecture

- `index.html` — semantic application shell and accessibility landmarks
- `styles.css` — one ordered stylesheet: an airy white light theme and a near-black dark theme from one token set (one blue accent), the bundled fonts, and responsive, print, reduced-motion, and forced-colour rules
- `fonts/` — Figtree and Geist Mono (Latin subset, WOFF2), their SIL Open Font License files, `Figtree-OFL.txt` and `GeistMono-OFL.txt`, and `SOURCES.md` recording where each file came from; served with the site, never from a font service
- `data/persona-data.js` — shared learning lenses, recommended canonical paths, assumptions, emphasis, and practical examples
- `data/course-data.js` — core curriculum from tensor math through customization
- `data/course-data-practical.js` — the build-your-own agent harness module, diagnosis, evaluation, architecture families, and capstone modules
- `data/course-data-advanced.js` — training math, end-to-end RAG, and performance engineering
- `data/course-data-hosting-labs.js` — security-conscious native, Docker, Compose, Ollama, llama.cpp, Open WebUI, and vLLM walkthroughs
- `data/course-data-hardware-practicals.js` — the model-size ladder plus one-card NVIDIA, dual-card NVIDIA, Mac mini, and CPU-only or small-GPU lanes that converge on one Open WebUI, Pi, and tested coding practical
- `data/course-data-primers.js` — term-first primers loaded before every module’s deeper lessons
- `data/course-data-math-notes.js` — notation primers plus spoken, symbol-level, shape/unit, and worked-example guides for every equation
- `data/course-data-flow-examples.js` — concrete input, transformation, output, and interpretation data for every animated diagram step
- `data/course-data-figures.js` — optional static figures for lessons (flow, cycle, compare, stack, scale, or grid), plain data drawn as HTML and CSS, validated and imported with `scripts/figures.mjs`
- `data/course-data-resources.js` — curated original papers, standards, official documentation, and established further-learning guides for every module
- `data/course-data-quiz-bank.js` — the canonical knowledge-check bank, one machine-graded question set per module
- `data/course-data-plain-companion.js` — the plain-language companion for ages 13 to 15: one entry per lesson with plain paragraphs and an analogy, fingerprinted against the lesson it paraphrases and maintained with `scripts/plain-companion.mjs`
- `data/course-data-lens-examples.js` — one worked example per module on each audience lens's recommended path, fingerprinted against the lesson it is anchored to and maintained with `scripts/lens-examples.mjs`
- `sw.js` and `manifest.webmanifest` — offline cache of the static course files and installable-app metadata
- `lms-adapters.js` — opt-in SCORM and xAPI reporting, inert unless an LMS or self-hosted configuration enables it
- `app.js` — persona-aware paths, one-lesson-per-route rendering, previous/next navigation, lesson-level search, exact-step progress, quizzes, diagrams, and calculators
- `exercises/` — copy-and-run lab files (Compose stacks, the evaluation skeleton, `front-door.mjs`, the capstone's small keyed front door for llama-server, and `agent-skeleton/`, the small agent harness the build module walks through with its scripted fake model, workspace, and fake-secret injection drill)
- `tests/` — dependency-free Node test suite
- `scripts/` — dependency-free quiz-bank validator, the course, glossary, QTI 3.0, Common Cartridge, Open Badges and SCORM exporters, plus the shared course loader used by tests and skills
- `AGENTS.md` and `CLAUDE.md` — shared project instructions for coding agents
- `.claude/skills/` — reusable site-management, learner-audit, browser-validation, and custom-quiz workflows; `.agents/skills` points to the same directory in a normal checkout
- `.github/workflows/pages.yml` — SHA-pinned, test-gated GitHub Pages packaging and deployment with a public-file allowlist

The curriculum includes prefill/decode math, KV cache, context and recall, quantization, hardware and runtimes, native and Docker hosting with Ollama, llama.cpp, Open WebUI, and vLLM, Hugging Face model acquisition, DeepSeek model families, Pi and can1357/Oh My Pi harness labs, LiteLLM and OpenRouter routing, exact/prompt/semantic caching, model-specific reasoning levels, application session management, LoRA/customization, interaction types, `AGENTS.md`, skills, commands, MCP, prompt injection and agent safety, troubleshooting, evaluation, MoE/multimodal systems, and a build-your-own agent harness with a scripted fake model and an injection drill, a model-size ladder for choosing a model your hardware can hold, and an end-to-end capstone. Every module begins on its own term-and-acronym primer page, then advances through one lesson per page, a knowledge check, and the next module. Search opens the matching lesson and Continue resumes the exact saved step. Mathematical notation is introduced before use and every formal equation can be expanded into a spoken reading, symbol key, shape/unit check, and numeric example. Flow diagrams autoplay once when scrolled into view, include pause/replay controls, and trace concrete data through input → transformation → output at every block. The numbered static view retains every example result, while reduced-motion mode becomes a manual step-through.

The default is **Full course — no learning lens**, which keeps all 34 modules and complete explanations. A learner can optionally choose one of ten lenses: curious beginner, teenager, university student, professional software engineer, agent builder, local AI operator, ML and systems engineer, product manager, security reviewer, or instructor or educator. An eleventh profile, accessible and mobile learner, is an access review profile used by the repository audits; it is not offered in the lens selector. Lenses reuse the canonical lessons: they select an ordered path, change emphasis, rank search results, and sometimes provide an expandable foundation recap. They never create a separate curriculum or progress record, and the full course remains one click away. The one paired text is the plain-language companion: every lesson has a short plain-words version with an analogy, written for ages 13 to 15. The teenager lens shows it open above each lesson; every other lens offers it in a closed disclosure. A test ties each entry to the exact lesson text it was written against, so a lesson cannot change without its companion being re-read. The companion is a reading aid reviewed for accuracy against the lessons; it is not an age rating or a child-safety assurance and has not been tested with learners (see `docs/CLAIMS.md`).

Modules 20 to 24 form the first-local-model practical: a bounded setup module, a hardware-lane module that first picks a model size from a ladder (Small 1.5B to Large 32B) and then offers optional lanes for one RTX 5090/5070 Ti/5070, two RTX 3090/3090 Ti cards, an Apple-silicon Mac mini with substantial unified memory, or a CPU-only or small-GPU machine that needs no graphics card at all. A learner completes one lane, then all lanes reuse the same Open WebUI connection, local Pi coding-harness exercise, study-log project, security gates, evidence record, and cleanup. After the lane, the hosting-labs module runs the model components, the gateway-labs module puts one gateway in front of them (routing, caching, reasoning levels, and sessions), and the first-program module builds, verifies, and stops a small local program, including a local coding-harness lab. The advertised course duration assumes one hardware lane rather than all four. Module 25 then has the learner write a small agent harness from scratch (checked tool loop, approval policy, audit log, stop conditions, and tests), first against a scripted fake model and then against the local model from the practical.

Progress, current quiz answers, aggregate quiz results, a bounded attempt history, theme, and learning-lens preferences use browser `localStorage`. Quiz history stores module IDs, attempt numbers, numeric counts, and timestamps—not question text, names, prompts, or external identifiers. A learner can start a new attempt from any quiz or use **Clear course history** to remove progress, answers, results, attempt history, and the resume position while retaining theme and learning lens. There are no accounts, analytics, network calls, or remote fonts. Serving over HTTP with `pnpm dev` is recommended because some browsers restrict persistence for pages opened directly with `file://`.

## Agent workflows

The repository includes five practical skills:

- [`audit-ai-curriculum-content`](.claude/skills/audit-ai-curriculum-content/SKILL.md) fact-checks lessons, labs, equations, and quiz keys against the text a learner actually loads, separates topics that are taught from topics that are only mentioned, and reports coverage gaps. Its repository map is the quickest orientation for a new agent.
- [`manage-ai-curriculum`](.claude/skills/manage-ai-curriculum/SKILL.md) explains how to make content, interaction, package, and release changes without breaking the teaching sequence or accessibility contract.
- [`audit-ai-curriculum-personas`](.claude/skills/audit-ai-curriculum-personas/SKILL.md) searches and reviews the course through the same learner and professional lenses used by the interface, plus an accessibility/mobile audit lens that applies to every path.
- [`validate-ai-curriculum-browser`](.claude/skills/validate-ai-curriculum-browser/SKILL.md) turns desktop, 320 px mobile, keyboard, reduced-motion, storage, and cross-engine checks into a repeatable Playwright-oriented workflow without silently installing packages or browsers.
- [`create-ai-curriculum-quizzes`](.claude/skills/create-ai-curriculum-quizzes/SKILL.md) creates custom Markdown or JSON practice quizzes grounded in canonical modules and lesson routes. It uses the persona-audit workflow for discovery and leaves the site unchanged unless the user explicitly asks to integrate questions.

For example, this dependency-free command finds Docker material through the security-reviewer lens and returns machine-readable evidence:

```bash
node .claude/skills/audit-ai-curriculum-personas/scripts/search-course.mjs \
  --persona security-reviewer --query "Docker network secrets" --limit 5 --json
```

In a skill-aware agent, a cloned repository can also be asked:

```text
Use $create-ai-curriculum-quizzes to make a 12-question first-time-learner quiz on numerical formats. Keep the answer key separate and cite every source lesson.
```

## Offline use and optional LMS export

Once opened over HTTP, the site registers a service worker that caches every course file, so lessons, quizzes, and progress keep working without a network connection; nothing outside the course is ever cached or requested. `#/print` renders the whole course, and `#/module/<id>/print` one module, as a printable handout whose questions carry no answers; every answer and explanation sits in one "Appendix: answers" on a new page at the very end. `node scripts/build-scorm.mjs --out dist/scorm` packages the site as SCORM 1.2 and SCORM 2004 zips for a learning-management system, with one unit per module so a gradebook records a score per module. `pnpm qti:export` writes the question bank as QTI 3.0 for a platform to hold and mark itself, `pnpm cartridge:export` writes a Common Cartridge of the course structure, and `pnpm badge:export` writes an Open Badges achievement definition with an unsigned credential template. The optional `lms-adapters.js` reports module results and per-question interactions when an LMS exposes its SCORM API to the page, or when a self-hosted copy defines `window.LOCAL_AI_COURSE_CONFIG = { xapi: { endpoint, auth, actor } }`; it sends identifiers, types, responses and correctness, never question or option text, and the public site configures neither.

## Publishing

[The publication plan](docs/PUBLISHING.md) describes the test-gated GitHub Pages project site at `https://tdj-oc.github.io/ai-curriculum/`. The SHA-pinned workflow verifies the course, packages only public runtime files, and deploys verified pushes to `main` after GitHub Pages is configured to use Actions. The guide also covers repository settings, smoke tests, custom domains, privacy language, and rollback.

## Privacy

The course code stores theme, learning-lens selection, progress, quiz choices, numeric results, bounded attempt history, and the resume position in browser `localStorage`. It has no account, analytics, advertising, telemetry, or server endpoint that receives that learning state. GitHub Pages separately logs visitor IP addresses for security and processes hosting data under GitHub's policies. The site’s [privacy and data page](https://tdj-oc.github.io/ai-curriculum/#/privacy) explains the boundary, external links, and deletion choices.

## Contributing

[The contribution guide](.github/CONTRIBUTING.md) explains how to propose substantive teaching material through a pull request. Useful additions include reproducible multi-GPU guides, larger-model measurements, different local runtimes or harnesses, significant security corrections, and complete practical exercises. Typo-only pull requests are intentionally out of scope so reviewer time stays focused on material that changes what learners can understand or do.

## License

The course content (lesson text, quizzes, figures, diagrams and data traces, the plain-language companion, the learning-lens examples and the documents) is licensed under [Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)](https://creativecommons.org/licenses/by-sa/4.0/). The code (the application, scripts, tests, lab code and workflows) is under the MIT licence. The bundled fonts keep their own SIL Open Font License files. [LICENSE](LICENSE) states exactly which files are which, and the full texts are in [LICENSES/](LICENSES/).

To credit the content, give the title (“AI Curriculum”), the author (tdj-oc), a link to the original (<https://tdj-oc.github.io/ai-curriculum/>), the licence (CC BY-SA 4.0), and say what you changed. Contributions are accepted under the same two licences; see [CONTRIBUTING.md](.github/CONTRIBUTING.md). Vulnerabilities go through GitHub's private reporting, described in [.github/SECURITY.md](.github/SECURITY.md). Version-sensitive lessons show the date on which their commands were last checked, and [docs/CHANGELOG.md](docs/CHANGELOG.md) records releases.

## Repository note

This workspace exposes `.git` as an immutable empty mount. The project therefore keeps repository metadata in `.repo-git` and includes `./repo-git` as a transparent wrapper around Git. Use it exactly as you would use `git` here:

```bash
./repo-git status
./repo-git log --oneline
```

When the project is moved to a normal filesystem, a standard `.git` directory can be created and the working tree imported normally.
