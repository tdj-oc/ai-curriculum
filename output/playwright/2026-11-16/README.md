# Browser verification, 2026-11-16 (branch fm2611b/tailor, uncommitted tree)

Driver: `harness.js` (Playwright from the npx cache; static server on 127.0.0.1, ephemeral port; stopped at exit). Raw results: `results.json`. Screenshots (Chromium): `screens/` (6 teen lessons at 320 light and 1440 dark; one example per lens at 320 light).
Browsers: Chromium 151.0.7922.34, Firefox 153.0. Progress record seeded so gated routes open. Viewports 1440x900 and 320x640.

## Results: 568 page views, 1700 assertions passed, 0 failed

- Check 1 (teen, 6 lessons, both engines, 320/1440 x light/dark): companion `section.plain-companion.is-open` present and visible, analogy picture text non-empty, "Try it" paragraph non-empty. All pass.
- Check 2 (9 lenses x 2 modules, anchored lesson, both engines, 4 viewport/theme combos): exactly one `section.persona-example`, title equals data title, parts Input/Action/Output/Meaning all non-empty; a different lesson of the same module has zero. All pass.
- Check 3 (Chromium 1440): 208 of 208 lens/module pairs passed (one block, correct title, four non-empty parts).
- Check 4: no lens, and accessible-mobile-learner, on lifecycle/primer, serving/api, hardware/resources, both engines: zero persona-example blocks. Pass.
- Check 5: no console or page errors on any view; no horizontal overflow at 320 (scrollWidth <= innerWidth) on any view. Pass.
- Check 6: product-manager lens, query = title of its fourth lensExamples entry ("What should happen when a customer pastes a 50,000-token document?") typed into the Ctrl+K palette: anchored lesson is among the results (both engines). With no lens the same query ran without error and returned 9 results including the anchored lesson (the course text itself is searchable).
- Check 7: reduced motion emulated (matchMedia confirmed) at 320 and 1440 on teenager serving/api (companion renders) and security-reviewer first example (one example block renders); both engines. Pass.

Failures: none. Source files were not edited. Screenshots were not visually inspected by the driver; they are evidence files only.

## 320 px sweep (driver: `sweep320.js`, raw results: `results-sweep320.json`)

Run: Set `LD_LIBRARY_PATH` to the extracted system libs, then `node sweep320.js`. Playwright is found under `~/.npm/_npx/*/node_modules/playwright` (first install with both Chromium and Firefox present) or `$PW_MODULE`. Static server on 127.0.0.1, ephemeral port, stopped at exit. Chromium 151.0.7922.34, Firefox 153.0; viewport 320x640, light theme, deviceScaleFactor 2; progress seeded as in `harness.js`.

Counts:
- Check 1 (Chromium, all lensExamples pairs, nine lenses): 208 pairs; 207 clean, 1 failing.
- Check 2 (Chromium, teenager lens, every lesson): 219 lessons; 219 clean (companion `section.plain-companion.is-open` present and visible, non-empty Try it paragraph, no page overflow, no overflow inside the block).
- Check 3 (Firefox, local-ai-operator and software-engineer): 44 pairs; 44 clean.
- Check 5: no console or page errors on any view in any of the three sweeps.
- Overflow test: page `scrollWidth <= innerWidth`; for the example/companion block and every descendant `scrollWidth <= clientWidth + 1`; the block's bounding rect must also lie within the viewport.
- `harness.js` was re-run after its Playwright lookup was made portable: 568 views, 1700 passed, 0 failed (unchanged).

Failures (1 pair, Chromium only; this is a real defect in the content or CSS, not fixed here):
- lens `first-time-learner`, module `harness-instructions-mcp`, section `writing-instructions` ("How do I make an assistant answer in a form a program can use?"): page `scrollWidth=380` vs `innerWidth=320`; `section.persona-example` `scrollWidth=364` vs `clientWidth=288`; its `div.persona-example-grid` `scrollWidth=364` vs `clientWidth=288`. All grid children are laid out 364 px wide. Offending text is the Output part: `Illustrative reply: {"category":"bug","priority":"normal","summary":"App closes at login on phone since update; website works."}`. The unbroken run `{"category":"bug","priority":"normal","summary":"App` (52 characters, no space or break opportunity) sets the grid's minimum content width. Source: `course-data-lens-examples.js` (the `output` field). The text is clipped on the right and the page scrolls sideways. Not tested in Firefox (only two lenses required).

Other long tokens that did NOT overflow: `{"tool":"lookup_policy","arguments":{"policy_id":"P-17"},"request_id":"r-123"}.` (79 characters, agent-builder, local-service-capstone/bounded-rag; it wraps because the string contains break opportunities or the block breaks words), `Qwen2.5-Coder-7B-Instruct-Q4_K_M.gguf`, `inference_kv_cache_occupancy_ratio`, `torch.cuda.max_memory_allocated()`. (The "longest token" metric is computed from the block's concatenated text, so it is approximate.)

Element screenshots (Chromium 320 light, `screens/blocks/`, 13 + 1 images): one persona-example per lens (`persona-<lens>-<module>-<section>.png`; the software-engineer and local-ai-operator ones use the example with the longest unbroken token: runtimes/launch-examples and observability-cost/observability-stack), `FAILING-persona-first-time-learner-harness-instructions-mcp-writing-instructions.png`, and the teen companion blocks `companion-hardware-resources.png`, `companion-lifecycle-primer.png`, `companion-operations-observe.png`, `companion-serving-primer.png`.

What I saw when opening images (7 opened):
- FAILING first-time-learner example: text is clipped at the right edge in the Input, Action, Output and Meaning paragraphs ("app close", "is o", `"sum`, "a pro"); the heading fits. Confirms the measured overflow.
- software-engineer (`llama-server -m Qwen2.5-Coder-7B-Instruct-Q4_K_M.gguf -c 8192 -ngl 99 --host 127.0.0.1 --port 8080`): command wraps at hyphens across four lines; nothing clipped, last character visible at the right edge, Input/Action/Output/Meaning all readable.
- local-ai-operator (`inference_kv_cache_occupancy_ratio`): the long metric name fits on its own line; no clipping.
- agent-builder (mental-model/pipeline): plain prose, nothing clipped, four labelled parts stacked with dividers.
- Teen companion hardware/resources, serving/primer, operations/observe (images are tall, about 592 x 5400-6400 px, and were displayed downscaled so small text was only roughly legible): all show the "Plain-language version" heading, "Picture it like this" analogy with the in-the-picture / in-the-lesson pairs, "Where the picture stops working", "In plain words", "Words to know", and a visible "Try it" paragraph with a concrete task; serving/primer and operations/observe also show an "Ask first" boxed note after Try it. Nothing runs off the edge and no text is clipped in any of them. lifecycle/primer was captured but not opened.

Portability: `harness.js`, `sweep320.js`, this README and the results files contain no user-home or session-scratch absolute paths (checked by grep).

## After the fix (same day)

The one overflow above (first-time-learner, `harness-instructions-mcp/writing-instructions`, a 52-character unbroken
JSON run in the Output field) was fixed in `styles.css`: grid children of `.persona-example-grid` get `min-width: 0`
and its paragraphs `overflow-wrap: anywhere`. `sweep320.js` was re-run afterwards: 208 of 208 pairs clean in Chromium,
219 of 219 teenager lessons clean, 44 of 44 Firefox pairs clean, 0 failures. `results-sweep320.json` holds that re-run.
