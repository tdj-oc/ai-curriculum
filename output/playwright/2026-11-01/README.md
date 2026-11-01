# Browser evidence, 2026-11-01 (CSP + Firefox/WebKit)

Playwright 1.62.1 (cached), Linux/WSL2, headless, loopback only. Driver: `matrix.js <chromium|firefox>`.

| Engine | Version | Launched | Log |
|---|---|---|---|
| Chromium | 151.0.7922.34 | yes (libnspr4/libnss3/libasound2t64 extracted with apt-get download + dpkg -x, LD_LIBRARY_PATH) | chromium-log.txt |
| Firefox | 153.0 | yes (needed only the same three libraries) | firefox-log.txt |
| WebKit | build 2336 (downloaded, installed in ~/.cache/ms-playwright/webkit-2336) | NO | none |

## Content-Security-Policy results
Routes: home, `#/module/mental-model/lesson/pipeline`, `#/module/mental-model/quiz`, `#/print`.
Violations are counted from `securitypolicyviolation` events plus console messages mentioning CSP. Result: 0 on every route, in Chromium and Firefox, for the public site (4173) and, in Chromium, for the unzipped SCORM 2004 package (4174, which correctly has no CSP meta). 0 console errors and 0 failed requests throughout.

## Matrix per launched engine (both engines)
320 px with and without reduced motion on all four routes: no horizontal scroll. Keyboard: Tab order and visible 2px outlines, Ctrl+K opens the palette, Alt+Shift+ArrowRight crosses to the next lesson. Quiz: keyboard Space selects an option. Note: after reload the selected radio is not re-checked in either engine; the same happens with CSP removed (baseline copy of the previous index.html), so it is not caused by this change. The earlier "search results visible" probe was invalid and its lines were removed from the logs. Not executed: real-device mobile, Safari/WebKit.

## WebKit blocker (owner item, needs sudo)
WebKit downloaded but cannot launch: `playwright install-deps --dry-run webkit firefox` reports 237 missing packages (about 40 shared libraries missing from the WPE MiniBrowser alone, e.g. libWPEWebKit-2.0, libsoup-3.0, libgstreamer-1.0 family, libflite, libwebp, libavif, libenchant-2, libwpe, libxslt, libjpeg8, libopus, libevent). Too many for the no-sudo trick. Fix: `sudo node ~/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/cli.js install-deps webkit` (or `sudo apt-get install` the list it prints). Until then WebKit/Safari is covered only by the structural fallback in `.claude/skills/validate-ai-curriculum-browser/references/browser-matrix.md`; the CSP meta, `<meta http-equiv>` form and hash-source syntax are standard CSP3 supported by Safari.
