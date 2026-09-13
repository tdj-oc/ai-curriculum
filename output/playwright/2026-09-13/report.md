# Browser validation — 2026-09-13

Engine: headless Chromium 151.0.7922.34 via Playwright 1.62.1, served from `pnpm dev` on 127.0.0.1:4173. Firefox and WebKit are present in the same Playwright cache but were not launched for this pass; compatibility fallbacks were checked by source review only (see "Not tested" below).

Scope: (1) the three-state `courseCompletionMarkup` note in the course-history panel, (2) the rewritten privacy-page paragraph about optional LMS adapters, (3) the new `port-check` lesson at `#/module/local-setup/lesson/port-check`. No course content, application logic, or styling was changed.

75 of 75 checks passed, 0 console errors, 0 non-origin requests (every request stayed on `http://127.0.0.1:4173`; the `officialLink` external anchors in the port-check lesson were never fetched).

## Method notes

- The course has 28 modules, all with a quiz pool (`meta.total=28`, `quizModuleCount=28`).
- States 1 (full-course pass) and 2 (lens-partial pass) were reached by writing a `local-ai-course-progress-v2` record for every module directly to `localStorage`, using `window.LOCAL_AI_COURSE_INTERNALS.poolLevels`/`presentedCountFor` (exposed by `app.js`) to build valid, in-contract records instead of guessing at shapes. State 2 demoted 3 modules (`mental-model`, `tensors`, `transformer`) to `levels: ''` (simulating a lens-filtered attempt), leaving `25 of 28` modules with a full-course pass — the note's own count matched this exactly.
- The `port-check` lesson lives in the `local-setup` module, which `gatedModuleRedirect` locks behind every earlier module's knowledge check. Reaching it required seeding a full-pass record for all 28 modules before the first navigation to that route; seeding storage and then changing `location.hash` in the same step raced the app's own `saveState()` and clobbered the seed, so the working sequence is: load `#/`, seed `localStorage`, `reload()` (app re-initializes from the seed), then change the hash.
- Contrast was measured with the WCAG relative-luminance formula against the first non-transparent ancestor background, computed in-page via `getComputedStyle`.

## Course-completion note (three states)

| State | Wording confirmed | Desktop 1280px | 320px |
|---|---|---|---|
| Neither (default) | "Completion rule: … Passed: 0 of 28." | overflow-free, not clipped | overflow-free, tap targets ≥44px |
| Full-course pass | "…using the complete question set." | overflow-free, not clipped | overflow-free, tap targets ≥44px |
| Lens-partial pass | "…Some of those attempts used a learning lens that shows part of the question set. … **25 of 28** modules have a full-course pass." | overflow-free, not clipped | overflow-free, tap targets ≥44px |

- Keyboard: reached the `<details id="courseHistory">` summary after 33 Tab presses from page load (visible focus outline), Enter opened it, and Tab continued to reach the "Clear course history" button (visible focus) — that button is only focusable/enabled once history is non-empty, so this check used a seed with a populated `history` array.
- Reduced motion: no diagram/animation lives in this panel; note text renders identically with `reducedMotion: 'reduce'`.
- Contrast (state 2, `.course-complete-note` and its `<strong>`): light theme 4.8:1, dark theme 7:1 — both the plain text and the emphasized run pass 4.5:1 in both themes.

## Privacy page (`#/privacy`)

- The rewritten LMS-adapter paragraph was present and un-clipped at both viewports (no page-level horizontal scroll, no inline `<code>`/`<a>` extending past the viewport).
- Keyboard: first Tab from page load lands on a visible-focus link (the "← Course home" breadcrumb).
- Reduced motion: paragraph text present unchanged (no animation on this page).
- Contrast (the LMS-adapter paragraph): light theme 9.78:1, dark theme 13.67:1.

## `port-check` lesson (`local-setup` module)

- Confirmed the route renders the actual lesson (visible heading "Check ports before you start a lab, and move the lab if one is busy") rather than a gate redirect, at both viewports.
- No page-level horizontal scroll at either viewport. Five `<pre>` command blocks and the symptom `<table>` were checked individually: at 320px all five `<pre>` blocks scroll internally (`overflow-x: auto`, content wider than the viewport, as expected for command output); the table fits without needing to scroll. At desktop, one `<pre>` block (the longest command example) scrolls internally; the rest fit.
- Inline `<code>` spans and links in running text (excluding text deliberately inside a scrollable `<pre>`) stayed within the viewport at both widths.
- Keyboard: Tab reaches focusable controls including the external `exercises/GUIDE.md` link; final focus after the pass remains visible.
- Reduced motion: no diagram in this lesson; the symptom table's content is present and unaffected.

### Something to flag, not a defect

The `<pre>` command blocks carry no `tabindex="0"`; keyboard scrolling of their overflowing content in this Chromium build relies on Chromium's own auto-focus of scrollable containers with no focusable children (added in Chromium ≥130). This was not exercised in Firefox or WebKit here, so keyboard scrollability of those blocks in other engines is untested — flagging per the interface contract rather than claiming universal support.

## Not tested / explicitly out of scope

- Firefox and WebKit were not launched this pass (time-boxed to the three named areas); no engine-specific regression is claimed for them beyond the source-level compatibility fallback noted above.
- No animation/diagram exists in any of the three areas, so reduced-motion checks here only confirm text/content availability, not motion suppression.
- No content, logic, or styling was modified; this is verification only.

## Evidence

- Raw pass/fail list: `results.json`
- Screenshots: `screenshots/` — `completion-state{1,2,3}-*-{desktop,320px}.png`, `completion-keyboard-focus.png`, `completion-reduced-motion.png`, `completion-contrast-{light,dark}.png`, `privacy-{desktop,320px}.png`, `privacy-keyboard-focus.png`, `privacy-contrast-{light,dark}.png`, `port-check-{desktop,320px}.png`, `port-check-keyboard-focus.png`.

---

# Follow-up: `markScrollableBlocks` keyboard-reachable scroll containers

Same day, same environment: headless Chromium 151.0.7922.34 via Playwright 1.62.1, `pnpm dev` on 127.0.0.1:4173, libnspr4/libnss3/libasound2t64 extracted unprivileged (see method notes above). `pnpm check` (203/203) passed before this pass.

Scope: `app.js`'s `markScrollableBlocks(container)`, which runs after every route render (`navigateFromHash`) and 150ms after the last `resize` event, tagging any `pre` whose `scrollWidth` exceeds its `clientWidth` with `tabindex="0"`, `role="group"`, `aria-label="Scrollable code block"`, and removing all three when the block fits. Checked on `#/module/local-setup/lesson/port-check` (6 `pre` blocks) and `#/module/hosting-labs/lesson/ollama-hosting-lab` (4 `pre` blocks), reached with the same full-pass-seed-then-reload-then-hash sequence documented above (both modules gated behind quiz passes).

22 of 22 checks passed, 0 console errors, 0 non-origin requests.

## Check 1 — 320 px: overflowing blocks tagged, fitting blocks bare

| Lesson | Total `pre` | Overflowing (tabindex=0) | Fitting (no tabindex) |
|---|---|---|---|
| `port-check` | 6 | 5/5 correctly tagged | 1/1 correctly bare |
| `ollama-hosting-lab` | 4 | 2/2 correctly tagged | 2/2 correctly bare |

Every overflowing block also carried `role="group"` and `aria-label="Scrollable code block"`; no fitting block carried any of the three attributes.

## Check 2 — keyboard reachability (Chromium)

Tab reached the first overflowing `pre` in `port-check` (2–4 presses across runs — the exact count is not stable because the seeded quiz pool selection varies slightly run to run; this does not affect the result). `document.activeElement` was confirmed to be that `PRE`. Focus was visibly indicated (`outline-style: solid`, `outline-width: 2px`). `ArrowRight` ×3 then `ArrowLeft` moved `scrollLeft` from 0 → 120 → 80.

Note on method: Chromium's default arrow-key scroll on a focused overflow container is animated, so `scrollLeft` does not update synchronously with the keydown — reading it immediately after `page.keyboard.press` intermittently read 0 and looked like a failure. Waiting ~300ms after the key presses before reading `scrollLeft` resolved this; it was a test-timing artifact, not an app defect. This is recorded in case it resurfaces in a future pass.

## Check 3 — desktop widths and resize

At 1600px, both lessons' blocks fit (`ollama-hosting-lab`: 0/4 still overflow, 0 wrongly tagged; `port-check`: 1/6 still overflows at that width — the single long command example — and it correctly keeps its tag, 0 fitting blocks wrongly tagged). Resizing one live page session 320px → 1600px → 320px: after each resize plus a 400ms wait (debounce is 150ms), the 5 overflowing `port-check` blocks were untagged at 1600px and all 5 were re-tagged correctly on returning to 320px — the debounced resize listener keeps the attributes current rather than stale.

## Check 4 — no pointless tab stops, no page-level horizontal scroll

No fitting block ever carried `tabindex` at any width tested (320px or 1600px). At 320px, `document.documentElement.scrollWidth` and `document.body.scrollWidth` both equalled `window.innerWidth` (320) on both lessons — the page itself never scrolls horizontally even though individual `pre` blocks do internally.

## Check 5 — focus-indicator contrast

Measured the `:focus-visible` outline (`2px solid var(--lime)`) against the effective background behind the focused `pre` (its ancestor `.command-example`'s background), using the same relative-luminance method as the prior pass:

| Theme | Outline color | Background | Ratio |
|---|---|---|---|
| Light | `rgb(67, 104, 31)` | `rgb(244, 246, 242)` | 5.96:1 |
| Dark | `rgb(185, 233, 120)` | `rgb(5, 7, 8)` | 14.41:1 |

Both clear the WCAG 2.2 §1.4.11 non-text-contrast minimum of 3:1 by a wide margin.

## Check 6 — sanity re-run

`port-check` still renders its heading ("Check ports before you start a lab, and move the lab if one is busy"), 0 console errors and 0 non-origin requests were observed across every context opened in this pass (seeding, both lessons, both viewports, both themes, the resize test, and the keyboard test).

## Non-Chromium engines

Firefox and WebKit were **not** launched. Checked the same Playwright cache used successfully for Chromium (`~/.npm/_npx/e41f203b7505f1fb/node_modules/playwright`, browsers at `~/.cache/ms-playwright/`): only `chromium-1234`, `chromium-1237`, `chromium_headless_shell-{1234,1237}`, and `ffmpeg-1011` are present. Attempting `firefox.launch()` and `webkit.launch()` failed with "Executable doesn't exist" for `firefox-1538/firefox/firefox` and `webkit-2336/pw_run.sh` respectively — those browser binaries were never downloaded into this cache. Per the task instructions, nothing was installed. This means check 2's real cross-engine claim (the reason `markScrollableBlocks` exists — Firefox/WebKit do not auto-focus a scrollable container the way Chromium does) is verified here only in Chromium, where the fix is necessary-but-redundant-with-Chromium's-own-behavior; the WebKit/Firefox-specific benefit remains verified only by source review (the function's own reasoning, and that `:focus-visible` and `tabindex`/`role`/`aria-label` are standard, non-Chromium-specific attributes/pseudoclasses), not by executing those engines.

## Evidence (this pass)

- Raw pass/fail list: `results-scrollable-blocks.json`
- Screenshots: `screenshots/scrollable-port-check-{320px,desktop}.png`, `scrollable-ollama-hosting-lab-{320px,desktop}.png`, `scrollable-keyboard-focus-chromium.png`, `scrollable-contrast-{light,dark}.png`
