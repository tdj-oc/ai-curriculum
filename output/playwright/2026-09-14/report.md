# Browser evidence, 14 September 2026: per-browser quiz draw salt

Headless Chromium 151 via Playwright 1.62.1, site served over HTTP on 127.0.0.1, module `mental-model`
(pool 12, presented 8), viewport 320 x 640 for profile A. A Playwright script drove the real controls:
option inputs, the per-question Check button, the "Start a new attempt" button, and the "Clear course
history" button with the confirm dialog accepted. Raw booleans and the drawn question ids are in
`results-quiz-draw-salt.json`.

| Check | Result |
|---|---|
| Reload mid-attempt reproduces the same eight questions in the same order, same salt | pass |
| "Start a new attempt" draws a different set, salt unchanged | pass |
| "Clear course history" discards the salt and the next draw makes a new one | pass |
| A second, fresh browser profile gets a different salt | pass |
| The two profiles' first attempts draw different question sets of the same size | pass |
| No horizontal page overflow at 320 px on the quiz route | pass |

Notes: `answerKept` is false because selecting an option does not store an answer until the learner
presses Check; that is pre-existing behaviour, not part of this change. `saltAfterClear` is already a
fresh value rather than empty because clearing history re-renders the quiz, which draws immediately.

Not run: Firefox and WebKit.
