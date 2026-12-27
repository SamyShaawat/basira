# M2-4: the metadata overlay setting

Issue #56. Covers the rest of M2-4 after [R3-1](R3-1-scroll.md), which delivered scrolling, and SET-05. Builds on [M2-15](M2-15-settings.md).

The recorded screens are the design (owner, 2026-12-26). Frame 68 was used.

## Scope

In: the checkbox "Show metadata overlay" on the Viewer tab of Settings.

The box changes nothing visible, on or off.

Out: text over the image and orientation letters. The recorded reference draws neither on any image, and the owner decided on 2026-12-27 to do the same (VIEW-08 dropped). No DICOM tags are read for it. Image AI result overlays (M9) are another thing and are not touched.

## Contracts

No IPC, preload, API, database, MCP, CSP or dependency change.

## What exists and what changes

- `src/core/settings.ts`: a boolean `overlay`, true by default.
- `src/renderer/Settings.tsx` and `style.css`: the checkbox.

## Behaviour

- The box stands between "Default window level" and "Playback speed (images per second)", in the column of the inputs, and is ticked by default.
- As the other fields: it applies at Save; Cancel, Esc and × discard; "Reset to defaults" ticks it; it is kept over a restart. Space toggles it.
- Only a stored `false` unticks it: a missing or wrong value gives ticked.
- Ticked or not, the viewer is the same. Window and image number stay in the playback bar.

## Test plan

`e2e/settings.spec.ts`: ticked by default, the order and tab order in the tab, the box in the input column; Cancel, Esc and × discard; Reset ticks it; unticked by Space and kept over a restart; no text in the image area, and the same picture of it, with the box on and off.

`test/settings.test.ts`: a missing value, wrong types and `false`.

## Decisions

| Decision | Reason |
|---|---|
| Neither overlay text nor orientation letters | Owner, 2026-12-27: as in the original |
| The box, although it does nothing visible | Owner, 2026-12-27: the same as the original |
| No hint in the window that it does nothing | The same as the original |
| A native checkbox | No new dependency |

## Differences from the recording

Compared with frame 68:

- The Analysis and Summary tabs came later, with [M5-13](M5-13-analysis-summary.md).
- The window is narrower, and has no minimise or maximise button.
- "Reset to defaults" is our addition.
- The number fields show the system's spin buttons only at the pointer or focus, and all fields are a little lower than the recorded ones.

Screenshot, from the sample studies, in full colour: [Viewer tab, light](../screenshots/M2-4/viewer.png).

## Not tested

- Windows, a packaged application, a real GPU, and a screen reader.

## Results

Linux, 2026-12-27, on the slice branch, hidden under `xvfb-run`. The viewer rendered without a real GPU. The checks ran after the merge of R5-2 (Custom models), except the five repeats and the broken guards, which ran before it.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 250 tests, 1 skipped |
| `e2e/settings.spec.ts`, `--repeat-each=5 --workers=4`, before the merge | pass, 85 runs of 17 tests |
| `e2e/settings.spec.ts` and `e2e/providers.spec.ts`, once | pass, 58 tests, 1 skipped |
| All e2e files, after one build, in two shards at the same time with 4 workers each | pass, 260 tests, 1 skipped |
| `pnpm contracts:check`, `pnpm licenses:check` | pass |
| markdownlint on all documents, links, README, parity and no-DICOM checks, `git diff --check` | pass |

Each guard was broken once, the named test failed, and the source was restored.

| Broken guard | Failing test |
|---|---|
| Only a stored `false` unticks (read as "only `true` ticks", or always ticked) | `test/settings.test.ts` |
| The stored value is not read | restart |
| Default unticked | Reset |
| Save ignores the box | Reset, restart |
| Cancel applies the box | Save and Cancel, Reset |
| Reset keeps the box | Reset |
| The box after the playback speed | order in the tab |
| The box outside the input column | order in the tab |
| Text over the image | no text on the image |
| The image changes with the box off | no text on the image |

## Plan review

By the delegating session.

## Code review

Read by the session that planned the task; no defect found.
