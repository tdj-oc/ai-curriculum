# Browser validation matrix

Use the rows affected by the change. The support target is the current and previous major release of Chrome, Edge, Firefox, and Safari on operating systems where each browser is available.

## Baseline journeys

| Surface | Desktop check | 320 px / mobile check | Keyboard and assistive check |
|---|---|---|---|
| Full course | Default shows all 34 modules and full explanations | No page-level horizontal overflow | Continue, search, the contents rail, and lesson headings have useful focus |
| Learning lens | Select a condensed and a guided lens; change between recommended and full paths | Selector, actions, recaps, and examples stack without clipping | Native select works; path change keeps canonical progress |
| Lesson route | Next/previous crosses lesson, quiz, and module boundaries | No fixed or sticky bar covers content; the 320 px drawer opens, traps focus, and returns it | `Alt/Option+Shift+Arrow` works; ordinary browser history keys remain available |
| Search | Known learner phrase opens the matching lesson | Results fit the viewport and remain dismissible | `Ctrl+K` on Windows/Linux or `Command+K` on Apple opens the palette; arrows, Enter, Escape, and Tab work |
| Diagram | Input, action, output, and meaning update together | Diagram scroll stays inside its container | Pause/replay is labelled; reduced motion uses manual steps and preserves data |
| Storage | Reload restores theme, persona, path mode, exact lesson, and progress | Same | Unavailable storage displays a status without blocking reading |
| Theme | Dark and light states retain readable focus and text | Same | Theme button name describes the next action |

## Compatibility fallbacks

Source review must confirm:

- no core behavior depends on `:has()` or another experimental selector;
- each `dvh` sizing rule has a usable `vh` or inherited fallback;
- unsupported `IntersectionObserver` produces the complete static diagram rather than hiding content;
- the design uses no gradients, blur, or shadows, so nothing needs a fallback; keep it that way (a Part opened by hand in the rail closes again on the next navigation, and “Stage” names a module's section group);
- native buttons, links, selects, radio inputs, headings, landmarks, and `hidden` attributes provide the baseline interaction;
- shortcuts check both `metaKey` and `ctrlKey`, while visible labels use platform detection only for presentation;
- no runtime request is made to a remote font, analytics service, resource link, or content API.

## Failure record

Record: engine/version, operating system or emulation, viewport, route, persona, motion setting, steps, expected result, actual result, console output, and screenshot/trace path. Distinguish an emulated viewport from a real mobile browser.
