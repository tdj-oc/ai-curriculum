# Browser evidence, 2026-11-15 (0.4.0 merged tree: interface redesign + plain-language companion)

Playwright 1.62.1 (cached), Linux/WSL2, headless, loopback only (static server on a free high port, stopped afterwards). Driver: `harness.js <chromium|firefox> <port>`, adapted from the redesign branch's harness. The tree under test is the integration branch after the redesign merged, so it includes the final lesson text, the companion data and the release documentation.

| Engine | Version | Launched | Log |
|---|---|---|---|
| Chromium | 151.0.7922.34 | yes (libnspr4, libnss3, libasound2t64 extracted with apt-get download + dpkg -x, LD_LIBRARY_PATH) | chromium-log.txt |
| Firefox | 153.0 | yes (same three libraries) | firefox-log.txt |
| WebKit | build 2336 | NO (needs `sudo ... install-deps webkit`; see `../2026-11-01/README.md`) | none |

## What was run, per engine (92 views each, 184 in total)
Routes: contents page; `local-setup/primer`; `local-setup/reading-a-command`; `attention/math` (diagram and equation); `serving/gateway-controls` (two narrow tables); `local-service-capstone/auth-and-limits` (long listing); `harness-instructions-mcp/mcp`; the `hardware-lanes` quiz mid-attempt with a multiple-choice question that has a `scenario` block (`model-size-rung-for-small-laptop`) answered and checked, then the results panel; glossary; the search palette with "make things up"; the print route for `local-setup`. Each at 1440 px and 320 px, light and dark, with no lens and with the teenager lens (11 routes x 8 = 88), plus `attention/math` with `prefers-reduced-motion: reduce` at both widths with and without the teenager lens (4). Progress was seeded with every module passed so routes are not gated; the draw salt was fixed to `0000000000000000` so attempt 1 of `hardware-lanes` presents the scenario question.

Asserted per view: zero console errors and page errors, zero CSP violations (`securitypolicyviolation` events and console messages), zero failed or 4xx/5xx requests, no horizontal page scroll and no element outside the viewport (excluding scroll containers), no inline `style` attributes (the harness exempts only the script-set width on `#globalProgress`, the rail's course-progress bar), no tap target under 24 px (44 px for buttons, selects and text inputs), the current lesson visible in the open rail, and, with the teenager lens, a non-empty companion that is open and starts with "Picture it like this".

## Results
| | Views passed | Console errors | CSP violations | Failed requests | Horizontal scroll |
|---|---|---|---|---|---|
| Chromium 151 | 92 of 92 | 0 | 0 | 0 | none |
| Firefox 153 | 92 of 92 | 0 | 0 | 0 | none |

- Service worker (both engines): registers and becomes active; the only cache is `ai-curriculum-v11` with 19 entries, including `course-data-plain-companion.js`; no `exercises/` file is cached.
- Keyboard (both engines): the companion and a rail part open with Enter and close with Space; Ctrl+K opens the palette with focus in the input and Escape closes it; Alt+Shift+Right moves to the next lesson; a quiz option shows a 3 px focus ring; the 320 px drawer opens, keeps focus inside, closes on Escape and returns focus to the menu button, and its closed state has no focusable stops. Tab x70: no focus without a ring in Firefox; in Chromium one stop was `BODY`, which is focus leaving the page after the last control (the 70 presses wrapped past the end), not a control without a ring.
- Quiz reload (both engines): selecting a radio and reloading mid-attempt does NOT restore the selection; it comes back empty. A choice that was checked with "Check answer" is restored after reload. This is the known limit from the previous handoff, unchanged; not fixed.
- Search "make things up": results 1 to 3 are the grounding and citation lessons of module 32 (which carry "grounding" and "citation" as synonyms) and "From prompt to token"; the lesson that names hallucination, "Limits, honesty, and responsible use" (module 1), is 10th with no lens and 5th with the teenager lens. The query works, but the most direct lesson is not first. Not changed here (ranking lives in `persona-data.js`).
- One defect found and fixed during this run: search text joined the last word of one paragraph to the first word of the next ("token budget.Grounding"), visible in result snippets. `stripHtml` in `app.js` now adds a space after closing block tags; covered by a test in `tests/ui.test.js`. The Firefox run started before this fix, and the harness checks do not depend on snippet text; the fix was confirmed afterwards in Chromium by reading the first snippet.

## Looked at by eye (not only asserted)
Screenshots reviewed: contents at 1440 and 320, lesson with the companion open at 1440 and 320, math (equation, dark) at 320, both tables of `gateway-controls` at 320, the capstone listing at 320, the quiz answered at 1440 dark and 320 light, and the search palette at 320. Observations: the lesson tables at 320 px either stack into labelled entries or, for the raw second table, scroll sideways inside a focusable region with the third column cut off until scrolled (by design, with no visible scroll hint); the long listing scrolls sideways inside its block the same way. Nothing overlapped, nothing was clipped outside a scroll container, and no companion block rendered empty.

## What was not tested
WebKit and Safari; screen readers (NVDA, VoiceOver, TalkBack); real phones and tablets (320 px is emulated by viewport); forced-colours mode and print output beyond the print route's layout in these engines; high-contrast and zoom-to-400% beyond the 320 px viewport; the SCORM and other LMS exports; slow or offline networks beyond the cache listing. Contrast ratios (22 pairs in both themes) were measured on the redesign branch, not re-run here.

## Files
`harness.js` (the driver; it needs a static server on the repository root), `chromium-log.txt`, `firefox-log.txt` (one line per view), and 20 screenshots chosen as a representative set; the full 137-image run per engine is not committed.
