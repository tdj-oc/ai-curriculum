# Browser validation — 2026-09-03

Engine: headless Chromium 151.0.7922.34 via Playwright 1.62.1, served from `pnpm dev` on 127.0.0.1:4173. Firefox and WebKit were not executed (unavailable); compatibility fallbacks were checked by source review only.

## First run (before fixes)

A leftover empty selector in `hideSiteInfoViews()` threw a `SyntaxError` on every route, so no lesson, quiz, cheat sheet, or print view rendered and the service worker never registered. Bare `<pre>` blocks in six new lessons and the lifecycle scenario quiz overflowed the viewport at 320 px. Screenshots `screenshots/BUG-unpatched-*.png` document the broken state and predate the fix.

## Second run (after fixes, no runtime patch)

221 of 221 checks passed, 0 console errors, 0 failed same-origin requests, no external link fetched.

- Home (desktop 1280 px, 320 px, keyboard): lens preview cards, "Use this lens", "Am I ready?" checklist, default lens preserved.
- Quiz engine (`kv`, `mental-model`, `lifecycle`, `serving`; desktop and 320 px; keyboard only): all six types grade on Check answer, show text markers, lock after the first response, unlock on Redo; ordering operable with move buttons; `local-ai-course-progress-v2` holds only numbers, arrays, and numeric-field objects.
- Ten new lesson routes at 320 px: `scrollWidth <= innerWidth`; tables and code blocks scroll inside their containers.
- `#/cheatsheet/kv-formula`, `#/cheatsheet/commands`, `#/cheatsheet/security`, `#/glossary`, `#/print`, `#/module/kv/print`: render, heading focus, back link.
- Light theme contrast: `.quiz-option.is-incorrect` 16.15:1, `.callout.warning h3` 6.80:1.
- Reduced motion: diagram meaning available with animation paused.
- Offline: service worker registered; reload with the context offline still renders a lesson.

Raw results: `results.json`. Screenshots: `screenshots/`.
