# AI Curriculum

A dependency-free, 25-module interactive course that explains local model inference from tensor math and training dynamics to production operations. It is designed for technical learners who want the real mechanics, equations, memory calculations, runnable workflows, and trade-offs—not just a list of tools.

## Run it

```bash
npm run dev
```

Open <http://localhost:4173>. Because the site has no build step or external assets, opening `index.html` directly also works.

## Verify it

```bash
npm test
npm run check
```

The checks validate JavaScript syntax, the curriculum schema, unique navigation IDs, quiz answer bounds, required topic coverage, and the static document hooks used by the interaction layer.

## Package supply-chain policy

Project-level npm configuration requires every package release to be at least seven days old before it can be selected. This cooldown reduces exposure to newly published package compromises; it does not replace lockfiles, integrity checks, provenance review, or vulnerability response.

The policy requires npm 11.10.0 or newer, the first npm release line with `min-release-age` support. `engine-strict=true` prevents an older npm client from silently ignoring the cooldown. No package exclusions are configured, so the rule applies to every future dependency and transitive dependency.

## Architecture

- `index.html` — semantic application shell and accessibility landmarks
- `styles.css` — responsive dark/light visual system
- `course-data.js` — core curriculum from tensor math through customization
- `course-data-practical.js` — setup, diagnosis, evaluation, architecture families, and capstone modules
- `course-data-advanced.js` — training math, end-to-end RAG, and performance engineering
- `course-data-hosting-labs.js` — security-conscious native, Docker, Compose, Ollama, llama.cpp, Open WebUI, and vLLM walkthroughs
- `course-data-primers.js` — term-first primers loaded before every module’s deeper lessons
- `course-data-math-notes.js` — notation primers plus spoken, symbol-level, shape/unit, and worked-example guides for every equation
- `course-data-flow-examples.js` — concrete input, transformation, output, and interpretation data for every animated diagram step
- `app.js` — rendering, navigation, search, progress, quizzes, diagrams, and calculators
- `tests/` — dependency-free Node test suite

The curriculum includes prefill/decode math, KV cache, context and recall, quantization, hardware and runtimes, native and Docker hosting with Ollama, llama.cpp, Open WebUI, and vLLM, LiteLLM-style routing, reasoning models, LoRA/customization, agent harnesses, interaction types, `AGENTS.md`, skills, commands, MCP, safe model acquisition, troubleshooting, evaluation, MoE/multimodal systems, and an end-to-end capstone. Every module begins with a term-and-acronym primer, then builds into practical examples and a knowledge check. Mathematical notation is introduced before use and every formal equation can be expanded into a spoken reading, symbol key, shape/unit check, and numeric example. Flow diagrams autoplay once when scrolled into view, include pause/replay controls, and trace concrete data through input → transformation → output at every block. The numbered static view retains every example result, while reduced-motion mode becomes a manual step-through.

Progress and theme preferences use browser `localStorage`. There are no accounts, analytics, network calls, or remote fonts. Serving over HTTP with `npm run dev` is recommended because some browsers restrict persistence for pages opened directly with `file://`.

## Repository note

This workspace exposes `.git` as an immutable empty mount. The project therefore keeps repository metadata in `.repo-git` and includes `./repo-git` as a transparent wrapper around Git. Use it exactly as you would use `git` here:

```bash
./repo-git status
./repo-git log --oneline
```

When the project is moved to a normal filesystem, a standard `.git` directory can be created and the working tree imported normally.
