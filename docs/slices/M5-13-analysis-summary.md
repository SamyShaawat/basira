# M5-13: the Analysis and Summary tabs of Settings

Issue #209. Covers the two recorded tabs of SET-06. Builds on [M2-4](M2-4-overlay-setting.md) and [R5-2](R5-2-custom-models.md).

The recorded screens are the design (owner, 2026-12-26). Frames 67 and 69 were used.

## Scope

In: the tabs Analysis and Summary, shown with "Show advanced settings", with their values stored and checked. The tab order is AI providers, Custom models, Analysis, Viewer, Summary, Appearance.

**Nothing uses these values yet.** AI analysis is R6 and summaries are R7.

## Not built

- Administrator limits, which win over the user's values (SET-06). No server exists yet; they follow in #287.
- "Enable AI auto-measurements (approximate)" is stored and has no effect: the recording does not show what it does (#198).
- No value is used before R6 and R7.

For R6:

- "Auto-analyze on open" never sends without the number of images, the destination and a yes (SET-06).
- "Use content-aware scoring" only counts while "Use representative slices" is on; its stored value may be on while that is off.

## Contracts

No request, IPC, preload, main process, API, database, MCP, CSP or dependency change. Settings, in the page's `localStorage`, gain the keys below.

## Values

| Key | Text | Default | Taken |
|---|---|---|---|
| `auto` | Auto-analyze on open | off | on, off |
| `measure` | Enable AI auto-measurements (approximate) | off | on, off |
| `sample` | Use representative slices (fast) | off | on, off |
| `percent` | Representative sample percent | 10 | whole, 1 to 100 |
| `min` | Representative min slices | 6 | whole, 1 to 32 |
| `max` | Representative max slices | 30 | whole, 1 to 32, not below `min` |
| `score` | Use content-aware scoring (skip air/background slices) | off | on, off |
| `threshold` | Content score threshold | 0.15 | 0 to 1, at most two decimals |
| `batch` | Slides per batch | 10 | whole, 1 to 50 |
| `delay` | Delay between slides (ms) | 500 | whole, 0 to 10000 |
| `language` | Summary language | `en` | `en`, `es`, `fr`, `de`, `zh`, `ja`, `ar` |
| `tokens` | Max tokens | 4096 | whole, 256 to 32768 |
| `withMeasurements` | Include measurements in summary | on | on, off |
| `withImages` | Include key images in summary | on | on, off |

The recording shows no limits: they are our choice, except 32, the most images a sampled run sends (ORC-11). Arabic is our addition.

What is stored is not trusted. A missing or wrong field gives its default, a box changes only at the exact opposite of its default, and a stored minimum above the maximum gives both their defaults.

## What exists and what changes

- `src/core/settings.ts`: the values, limits and reading.
- `src/renderer/Settings.tsx`: the two tabs; each number field knows its tab.
- `style.css`: one height for all tabs, that of the highest panel.

## Behaviour

- As the other settings: everything applies at Save; Cancel, Esc and × discard; "Reset to defaults" resets these too (custom models stay).
- Save goes to the first wrong field, in the order of the tabs, shows its tab and says why. A maximum below the minimum is said at the maximum.
- "Use content-aware scoring" is disabled while representative slices are off, and keeps its value. The threshold stays enabled, as recorded, and so do the other number fields.
- Unticking "Show advanced settings" on either tab goes to Appearance.
- All tabs have one height, that of the highest one (now Analysis), so the window is higher than before. It comes from the content and follows the font: the panels lie in one grid cell, and the inactive ones are invisible, so they keep their place and are out of the keyboard order and the accessibility tree. A message in the highest tab makes the window higher by its line. Where the page is lower than that, for example zoomed in, the tab scrolls and the tabs and buttons stay. With a wider font the longest checkbox text takes two lines.

## Test plan

`e2e/settings.spec.ts`: the tabs and their arrow keys; texts, order, defaults and keyboard order; the disabled box; every limit, one below and above, empty, not a number and not whole; minimum above maximum; the threshold; Save from other tabs; Save, Cancel and Esc; Reset; restart; damaged and older stored text; no request from the page; one height, fitting at 1440x900 and 1024x700, scrolling when zoomed, tab names in one row and each on one line; contrast and fit in both themes. `e2e/providers.spec.ts`: the list of tabs.

`test/settings.test.ts`: the reading of each value.

## Decisions

| Decision | Reason |
|---|---|
| The limits above | No recorded ones; 32 is ORC-11's server limit |
| The number fields stay enabled with their box off | As recorded for the threshold |
| One height for all tabs | The buttons do not move between tabs |
| The height comes from the content, not from a number | A fixed 490px held only with the font it was measured with |
| Native inputs and select | No new dependency |

## Screenshots

From the sample studies, 1440x900, light, in full colour: [Analysis](../screenshots/M5-13/analysis.png), [Summary](../screenshots/M5-13/summary.png).

Differences from frames 67 and 69:

- The window is drawn inside the application, narrower (620 against about 760), with no minimise or maximise button.
- The fields hold the bare number: the recorded "%" and "ms" inside the fields are not shown, and the delay's label says "(ms)".
- The fields are a little lower, their spin buttons show only at the pointer or focus, and the list is Chromium's.
- The inputs of Analysis start a little left of those of Viewer, so that the longest checkbox text stays on one line with this computer's font (Noto Sans).
- "Reset to defaults" is our button, as are the range messages and Arabic in the language list.
- The Summary tab shows no difference of its own.

## Not tested

- Windows, a packaged application, a real GPU, and a screen reader.
- Requests of the main process: it has no code for these values. The test watches the page only.

## Results

CI of pull request 288 failed on Linux, in "keeps one height of all tabs": the Analysis tab did not fit at 1440x900 (window 626 high). Windows passed, as did 305 other tests. Cause: the panels had a fixed height of 490px, measured with Noto Sans. With DejaVu Sans, set here by a private fontconfig, the test failed the same way: the content-aware scoring text takes two lines and the content is 504px. That the CI runner uses such a font is a guess.

After the fix, Linux, 2026-12-28, hidden under `xvfb-run`:

| Check | Result |
|---|---|
| `e2e/settings.spec.ts`, `--repeat-each=5 --workers=4`, with Noto Sans and with DejaVu Sans | pass, 115 runs each |
| `e2e/providers.spec.ts` and `e2e/unsaved.spec.ts`, with each of the two fonts | pass, 82 tests each |
| All e2e files, after one build, in two shards at the same time with 4 workers each, Noto Sans | pass, 307 tests, 1 skipped |
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 254 tests, 1 skipped |
| markdownlint, link check, `git diff --check` | pass |

Broken on purpose, and restored: with inactive panels taking no room, the tabs had six heights; without the maximum height, the zoomed tab did not scroll. Both failed "keeps one height of all tabs".

After the merge of `dev` with M3-7b (f78806a): Linux, 2026-12-28, hidden under `xvfb-run`.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 254 tests, 1 skipped |
| All e2e files, after one build, in two shards at the same time with 4 workers each | pass, 307 tests, 1 skipped |
| `pnpm contracts:check`, `pnpm licenses:check` | pass |
| markdownlint, links, README, parity, no-DICOM and secret scan checks, `git diff --check` | pass |

Before that merge: Linux, 2026-12-27, on the slice branch, hidden under `xvfb-run`.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 254 tests, 1 skipped |
| `e2e/settings.spec.ts`, `--repeat-each=5 --workers=4` | pass, 115 runs of 23 tests |
| All e2e files, after one build, in two shards at the same time with 4 workers each | pass, 266 tests, 1 skipped |
| `pnpm contracts:check`, `pnpm licenses:check` | pass |
| markdownlint on all documents, links, README, parity and no-DICOM checks, `git diff --check` | pass |

Each guard was broken alone, a test was seen to fail, and the source was restored. A first version of the one-line rule for the tab names had no effect and was removed.

| Broken guard | Failing test |
|---|---|
| A box changes only at the opposite of its default; two decimals of the stored threshold; minimum not above maximum; known language | the four reading tests (unit) |
| Empty field; maximum below minimum; message cleared; the field's own tab; check order | refuses a wrong value of the Analysis tab |
| Content scoring disabled | tabs as recorded, content scoring |
| Unticking advanced leaves the new tabs | moves between tabs |
| Save takes the boxes | moves between tabs, content scoring, Save and Reset, restart |
| Cancel discards; Reset resets; no request at Save | keeps the values only at Save |
| Panel high enough; panel scrolls; panel fits a low page; tab names and the longest text on one line | one height of all tabs |

## Plan review

By the delegating session.

## Code review

Read by the session that planned the task: the reading of stored values, the refusal and its tab, Save and Reset. No defect found.
