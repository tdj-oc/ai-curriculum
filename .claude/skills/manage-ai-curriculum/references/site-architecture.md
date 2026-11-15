# Site architecture and invariants

## Runtime shape

The site is static HTML, CSS, and browser JavaScript. It has no compilation step, server API, remote font, analytics request, or runtime package dependency. Browser progress, quiz results and attempt history, theme, and learning-lens preferences stay in localStorage.

The document loads these files in order:

1. persona-data.js defines the shared learner catalog, recommended paths, emphasis, assumptions, and practical examples.
2. course-data.js creates window.LOCAL_AI_COURSE and the base modules.
3. course-data-practical.js adds practical operating modules.
4. course-data-advanced.js adds deeper math and systems modules.
5. course-data-hosting-labs.js adds native and container hosting labs.
6. course-data-hardware-practicals.js adds alternative hardware lanes plus one shared UI, harness, coding, evidence, and cleanup path.
7. course-data-primers.js inserts vocabulary primers at section index zero.
8. course-data-math-notes.js enriches notation and equations.
9. course-data-flow-examples.js attaches concrete traces to diagrams and validates them.
10. course-data-resources.js attaches curated optional primary and official sources to each module.
11. course-data-quiz-bank.js is the sole source of each module's knowledge-check questions; module definitions in every earlier file carry only an empty `quiz: []` placeholder until this file assigns `module.quiz` from the bank. It also sets `module.quizPresented` (how many questions one attempt shows) and defines `course.quizDraw`, the deterministic per-attempt draw from the larger pool that app.js and the validator share; see `docs/QUIZ-POOL.md`.
12. course-data-plain-companion.js defines `course.sectionFingerprint`, `course.plainCompanionText`, and `course.plainCompanion`, the plain-language companion (one entry per lesson); see the contract below.
13. app.js renders and operates the interface.

Tests and scripts that load the course must use the same order in a VM sandbox with a window object.

## Learning-lens contract

`persona-data.js` is the sole persona catalog for the browser and repository search tool. A learning lens may select a canonical subset of modules, alter emphasis, rank search results, or replace a few foundation pages with complete term recaps. It must not clone lesson bodies or create alternative progress IDs. The plain-language companion (below) is the one sanctioned parallel text: it is a short paraphrase with an analogy, not a second copy of the lesson, it never replaces the lesson (the full lesson always follows it on the same page), and the repository mechanically detects when it drifts from the lesson it paraphrases.

“Full course — no learning lens” is the permanent default: every module and full explanation is visible. Changing lenses is reversible, never clears progress, stays only in local storage, and always offers a route back to the complete course and full explanations. Recommended paths preserve canonical module order. Accessibility remains universal rather than an optional selectable lens.

## Plain-language companion contract

`course-data-plain-companion.js` holds `course.plainCompanion = { version, audience, modules: { <module-id>: { intro, sections: { <section-id>: entry } } } }`. Each entry has `basedOn` (8-hex fingerprint), `plain` (2-5 paragraphs), `analogy` (`picture`, `maps` as 2-5 `[in the picture, in the lesson]` pairs, `breaks`), and optional `words` (0-5 pairs), `tryIt`, and `askFirst`. All strings are plain text; app.js escapes them.

Why a parallel text is safe here:

- **Pairing is enforced, not hoped for.** `course.sectionFingerprint(section)` is FNV-1a over the loaded lesson's title, body, table, callout, equations, lab, diagram (with its data trace), and `reviewedAt`. `tests/plain-companion.test.js` fails when any lesson lacks an entry, an entry has no lesson, or an entry's `basedOn` differs from the lesson's current fingerprint.
- **Re-stamping is a reviewed act.** `node scripts/plain-companion.mjs stamp <module-id>/<section-id>` (or `--module <id>`) rewrites only the named `basedOn` values, in place. There is no stamp-all. `stale` prints each stale entry beside the current lesson text; `check` lists missing, orphan, stale, shape, readability, and ask-first problems.
- **Readability is a product requirement.** Mean sentence length at most 16 words and no sentence over 28, using the one splitter in `scripts/lib/plain-companion.mjs`; no HTML or entities.
- **Safety boundaries travel with it.** Lessons with an interactive lab or a learner-run command block need an `askFirst` note.
- **Progress, routes, and quizzes are untouched.** The companion has no ids of its own and no stored state.

Rendering: a lens whose profile has `plainCompanion: 'open'` (the teenager lens) gets an open section above the lesson followed by a "The full lesson" divider; every other lens and the full course get the same text in a closed `<details>`. On the primer step the module `intro` leads. Print routes leave it out. Search indexes the companion as a separate lower-weight field (`plain` in `rankSections`), counted fully for the `open` lens. `node scripts/plain-companion.mjs import <dir> --fingerprints <json>` assembled the file once from writers' per-module JSON; after that the file is maintained by hand.

## Module contract

Each module has:

- stable id, sequential number, title, plain summary, duration, and level;
- at least three objectives;
- a primer as its first section;
- at least three substantive sections after enrichment;
- at least one explicitly labelled practical example;
- at least three quiz questions with one valid answer and an explanation;
- at least three takeaways.

The primer table uses Term, Meaning, and Concrete example columns. The definition must add information rather than restate the term.

Long, multi-stage modules may define `sectionGroups`. This is a reading hierarchy, not a second navigation system: the primer remains outside the groups, each group contains at least two related lessons, and the flattened group IDs must match every non-primer section ID exactly once and in the same order. Use a beginner-readable group title and one-sentence purpose. Keep short modules flat so headings remain useful landmarks instead of visual noise.

## Lesson route contract

The interface renders one section at a time. Canonical routes are:

- `#/module/<module-id>/lesson/<section-id>` for the primer and each lesson;
- `#/module/<module-id>/quiz` for the knowledge check and takeaways.

Module-only legacy routes open the primer. The ordered sequence is primer, lessons in data order, quiz, then the next module's primer. Previous and next controls cross module boundaries, search results link to the matching lesson, and local progress stores the last exact step so Continue resumes in place. `sectionGroups` supply a “Stage N of M” label on relevant lesson pages; they do not wrap multiple lessons into one page. A “Part” is different: it groups modules by their `level` and `levelLadder` data (seven parts) and appears in the contents rail, the course map and the breadcrumb.

Site-information routes `#/privacy` and `#/skills` sit outside the lesson sequence. They hide course views, focus their own heading at the top, leave the saved lesson resume position unchanged, and remain reachable from the sidebar and global footer. External repository, contribution, policy, and skill links must retain no-referrer and opener protections.

## Local history contract

The `local-ai-course-progress-v2` record keys current answers by `moduleId:questionId`; a `local-ai-course-progress-v1` record (index-keyed) is migrated once on load, then removed. The record and owns module completion, current quiz answers, aggregate quiz results, bounded attempt history, the current attempt number, and the resume position. History records only canonical module IDs, attempt numbers, answered/correct/total counts, and timestamps. Do not store question text, learner prompts, names, account identifiers, or telemetry.

Keep at most 200 attempt records to avoid unbounded browser storage. A new quiz attempt clears only that module's current selections and latest result while retaining earlier attempt summaries. **Clear course history** removes completion, answers, results, attempts, history, and resume position, but retains theme and learning-lens preferences. Storage failure must leave the course readable and explain that the current session will not persist.

## Diagram contract

A section diagram defines labelled visual steps. course-data-flow-examples.js attaches:

- a concrete scenario;
- an order that visits each block exactly once;
- one trace step per visual block;
- input, action, output, and interpretation text for every step.

The file ends with an explicit expected diagram count. Treat that count as a deliberate review checkpoint: update it only after every new or removed diagram has a matching trace and test coverage.

## Additional-resource contract

`course-data-resources.js` owns one shared source catalog and maps at least two optional resources to each canonical module. Prefer original papers, standards, government guidance, official project documentation, and established educational material. Every entry states why it is useful. Validate HTTPS URLs and allowed domains; do not add affiliate links, search-result URLs, remote scripts, tracking parameters, or resources that duplicate required lesson explanations.

Resources appear after a module quiz and are not prerequisites for the next module. The browser must not request an external resource until the learner activates its link. External links use no-referrer and opener protections and display a privacy/data warning.

## Interface contract

index.html owns landmarks and stable element IDs. app.js expects those IDs and tests verify the relationship. styles.css owns both theme and responsive behavior.

The interface is a printed field manual, not a dashboard:

- **One stylesheet**, ordered top-down: tokens, base typography, layout shell, components, contents page, quiz, secondary views, responsive, print, reduced motion, forced colours. Light (paper and ink) and dark (warm near-black) come from one token set with an oxblood accent. No gradients, glows, shadows, pills, or uppercase micro-labels. System stacks only: serif for reading (about 18 px, a 65-character measure), sans for interface, mono for code.
- **Shell:** a quiet top bar (title, breadcrumb, search, glossary, theme) and a contents rail, with no sticky bars. Below 1000 px the rail is the drawer behind “Contents”. The rail groups the 34 modules into seven Parts derived from the module `level` data, opens only the current Part (a Part opened by hand closes again on the next navigation) and lists the current module's lessons; the learning-lens control lives in the rail. A “Stage” is a module's section group, a “Part” a course level group.
- **Contents page:** title, description, a facts sentence, the lens control, a course-map strip (Parts are not links) and a table of contents by Part. There is no hero, terminal graphic or stat row.
- **Lesson page:** header “Section N.M” with a meta row, then the plain-language companion (analogy first, then plain words, words to know, something to try, and the “ask first” note as a caution) and the body. Code blocks are numbered “Listing N.” with captions. Warnings are ruled notes told apart by label and rule style; definition, practice, and tip notes sit in a right margin at 1200 px and wider. Diagrams and equations sit on paper. Tables stack into labelled entries at narrow widths (explicit table roles keep the semantics); raw inline tables scroll sideways in a focusable region. Previous and next buttons show their destination.
- **Quiz:** a worksheet; behaviour and storage are unchanged. Glossary and cheat-sheet views render inside `<main>`.

When adding an interaction:

- use a native control where possible;
- provide a programmatic label and visible focus;
- support keyboard use and touch;
- announce changing status when needed;
- retain useful static content when JavaScript or animation is unavailable;
- avoid motion as the only explanation;
- prevent page-level horizontal scrolling at 320 px.

## Package and supply-chain contract

package.json pins pnpm and requires a compatible Node and pnpm engine. pnpm-workspace.yaml stores project settings. minimumReleaseAge is measured in minutes, so seven days is 7 × 24 × 60 = 10,080.

Strict age enforcement, failure on missing publish times, lockfile re-verification, and blocked exotic transitive sources are intentional. No release-age exclusions are permitted by default.

pnpm-lock.yaml is committed even while the project has no external dependencies. A future dependency change must update it through the pinned pnpm client.

## Repository behavior

The managed development environment mounts .git separately and uses .repo-git plus the ./repo-git wrapper. It also masks .agents as read-only; the Git tree contains .agents/skills as a symlink to the canonical .claude/skills directory. Normal clones expose that symlink.

The expected publication source is the main branch of git@github.com:tdj-oc/ai-curriculum.git. Deployment configuration is separate from a Git push and must be explicitly authorized.
