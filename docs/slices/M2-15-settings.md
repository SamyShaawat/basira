# M2-15: the Settings window, Viewer and Appearance

Issue #203. Covers SET-05 (without the metadata overlay box), SET-01 and SET-04, PT-95 and PT-114. Builds on [M2-14](M2-14-tools.md).

The recorded screens are the design. Frames 65, 68 and 70 were used.

## Scope

In: the Settings window (File > Settings..., Ctrl+,), the tabs Viewer and Appearance, "Show advanced settings", the default window of CT images that have none, the playback speed, the theme, Reset to defaults, and the Ctrl+, line in the shortcuts list.

Out: the tabs AI providers, Custom models, Analysis and Summary, which come with later tasks and are not shown at all. "Show metadata overlay" is recorded on the Viewer tab, but Basira had no overlay: this slice left the box out. [M2-4](M2-4-overlay-setting.md) added it.

## Contracts

No IPC, preload, API, database, MCP, CSP or dependency change.

## What exists and what changes

- `src/core/settings.ts` (new): the values, their limits and the reading of what is stored.
- `src/renderer/stored.ts` (new) keeps them, `src/renderer/Settings.tsx` (new) is the window.
- `Dialog.tsx` takes which element has the focus at the start; `theme.ts` sets a theme instead of toggling it.
- `viewport.ts` gives a CT image without a window the default one; `Viewer.tsx` plays at the set speed; `SeriesPanel.tsx` asks for the thumbnails again when the default window changes.
- `App.tsx`, `Shortcuts.tsx`, `style.css`.

## Behaviour

- The window is modal. The active tab has the focus at the start. Esc, the × button, Cancel and Save close it and give the focus back.
- Without "Show advanced settings" there is only Appearance; with it, Viewer stands before Appearance and is the first one shown at the next opening. Unchecking it on the Viewer tab goes to Appearance. Left, Right, Home and End move between tabs.
- Nothing changes until Save, which applies everything at once. Cancel, Esc and × discard, also the checkbox.
- Default window width: 1 to 65535, 400 by default. Level: -32768 to 32767, 40. Playback speed: 1 to 60 images a second, 10. Whole numbers only. At an empty or wrong value Save keeps the window open, shows the Viewer tab, puts a message at the first such field and focuses it.
- Reset to defaults fills the fields of both tabs, the theme with Light, and still needs Save. It does not change the checkbox.
- The theme is the one of the top bar button, the View menu and Ctrl+Shift+L, which go on changing and keeping it at once.
- The viewer's keys and the menu shortcuts do nothing while the window is open.

### Default window

For a file without a usable window Cornerstone computes one from the smallest and the largest value of the image. Basira now gives a greyscale CT image the default window instead, when its file has no Window Center and Width pair with a width above 0 and no usable VOI LUT Sequence. It is in the units after rescale. Image default, Fit and the thumbnail use it, and a change applies to the image on the screen and to the thumbnails at Save.

**Our decision:** other modalities keep the computed window. 400/40 is a CT window: an MR or X-ray image shown with it could be unreadable. Colour images are not changed.

### Playback speed

The speed applies at Save. Opening any dialog pauses a running playback, as before, at its next step, so as a rule the new speed is heard at the next Play. A playback that has not yet paused takes the new speed at once.

### Storage

`localStorage`: the key `settings` holds the window, the speed and the checkbox as JSON; the theme stays in the key `theme`, read before the first paint. No patient data. A field that is missing, of the wrong type or out of range, or a text that is no JSON, gives the default, without an error. If storage cannot be written, the values hold until the application closes.

## Test plan

`e2e/settings.spec.ts`: opening by menu and key with and without a study, and the focus; tabs and their keys; Cancel, Esc and ×; validation at both ends of each range; Reset; a restart and damaged storage; the theme with the button; the viewer's keys; the playback speed, measured at 2 and 30 images a second, and for a playback that has not paused (the page's clock is held); the default window on CT without a usable window, its grey values computed by the test, also on screen and thumbnail after a change, and not on CT with a window, MR or colour; a series with and without windows; contrast and fit at 1024 by 700 in both themes.

`test/settings.test.ts`: the reading of stored text and the limits.

Changed: `e2e/shell.spec.ts` (Settings is enabled, the shortcuts list). `e2e/viewer.spec.ts`: its two images without a window are now MR, so that they still check the computed window.

## Decisions

| Decision | Reason |
|---|---|
| The default window is put on the decoded image | Drawing, Fit, the window text and the thumbnails then all use it |
| Native number inputs, select and checkbox | No new dependency |
| The window settings are read by the viewer module itself | Also a thumbnail or image read later has them |

## Differences from the recording

- Only the tabs that work are shown. The overlay checkbox came with [M2-4](M2-4-overlay-setting.md).
- "Reset to defaults" is our addition (SET-01), as are the range messages.
- The note on the Appearance tab names our ways to switch: the View menu, the top bar button and Ctrl+Shift+L.
- The number fields show the system's own spin buttons only at the pointer or focus, and the list is the system's own.

## Not tested

- Windows and CI, a packaged application, a real GPU, and a screen reader.
- A CT file with a VOI LUT Sequence and no window: the test files cannot hold one.
- A multi-frame CT file whose window is in its functional groups.
- Storage that cannot be read or written.

## Results

Linux, 2026-12-27, on the slice branch, hidden under `xvfb-run`. The viewer rendered without a real GPU.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` in `apps/desktop` | pass |
| `pnpm test` | pass, 229 tests, 1 skipped |
| `pnpm e2e settings.spec.ts --workers=4`, five times | pass, 15 tests each |
| `pnpm e2e --workers=4` (build, then all files), once | pass, 217 tests |
| `pnpm contracts:check`, `pnpm licenses:check` | pass |
| markdownlint on all documents, links, README, parity and no-DICOM checks, `git diff --check` | pass |

After the review rename (`src/renderer/stored.ts`) and the merge of `slice/M3-7-undo`: lint, typecheck, `pnpm test` (229 tests, 1 skipped), markdownlint and `git diff --check` pass; `settings.spec.ts`, `shell.spec.ts` and `viewer.spec.ts` with 4 workers, once, 71 tests pass. No two tracked files differ only in case.

Each guard was broken once, a test of `e2e/settings.spec.ts` failed, and the source was restored.

| Broken guard | Failing test |
|---|---|
| Stored values not checked | damaged storage |
| Focus on the first button; the Viewer tab always there | opening |
| Unchecking stays on Viewer; no tab keys | tabs |
| Cancel saves | Save and Cancel |
| No range check; empty counts as 0; the hidden tab not shown at a refusal | validation |
| Reset keeps the theme | Reset |
| Settings not stored | restart |
| Theme not applied at Save | theme in step |
| Fixed speed; speed only at the next Play | speed |
| Viewer keys act behind the dialog | keys |
| Every modality; colour too; a file's window ignored | other images |
| Width 0 or a level alone taken as a window; no default at read; image or thumbnail not drawn again | default window |

Screenshots, from the sample studies, looked at and compared with frames 68 and 70, reduced to 256 colours; the shortcuts screenshot of [R1-1](R1-1-shortcuts.md) was taken again:

- [Viewer tab, light](../screenshots/M2-15/viewer.png)
- [Appearance tab, dark](../screenshots/M2-15/appearance.png)

## Plan review

By the delegating session.

## Code review

Read by the session that planned the task. One defect found and fixed: two files whose names differed only in case, which Windows cannot tell apart.
