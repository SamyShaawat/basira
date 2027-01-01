# M5-15: welcome dialog

Issue #207, second and last part. Covers the welcome dialog of APP-09 and PT-117. Builds on the [help windows](M5-15-help-windows.md) and the [tour](M5-12-tour.md).

The recorded screen is the design (owner, 2026-12-26): frame 47 of the reviewed recording.

## Scope

In: the dialog at start and from Help > "Welcome and tutorial...". No greyed entry is left in Help.

Out: the owner's approval of the texts of About and terms.

## Contracts

- Settings: no new field. `toured` now means that the dialog stays away at start: the tour has ended once, or the box was ticked.
- No IPC, CSP, dependency or network change.

## Behaviour

- It comes at each start until "Don't show this again" is ticked or the tour has been finished or skipped. A reload of the page is not a start.
- "Start the tour" has the focus, so Enter starts it. "Open the sample study" opens the samples without the tour. "Not now", Esc and the x only close.
- The box is kept in whichever way the dialog closes. From Help it shows what is kept, and unticking it brings the dialog back at start. So does "Reset to defaults" in Settings.
- From Help with a study open, the tour runs over that study, and opening the samples first asks about unsaved work.
- The keys of the viewer and the menus do nothing behind it. In a low window the text scrolls and the buttons stay.

## Differences from the recording

- Our own drawing and words, and the non-diagnostic notice in the dialog (APP-09 asks for it).
- Our own dialog frame, without minimise and maximise.
- That it stays away after the tour is our choice; what the original does then was not recorded.

## Test plan

`e2e/welcome.spec.ts`: the words, the notice, the unticked box and the focus; the next start after "Not now"; the box with each way of closing, kept and taken back; the tour by Enter and the next start after it; the samples; "Reset to defaults"; an open study with a measurement; both themes at 1440x900, 1024x700, 150 % and 200 % zoom, with contrast and fit.

Changed for all end-to-end tests: `launch()` closes the dialog with "Not now", as a person would; `start()` leaves it. The application has no switch for the tests. Both now set the display scale to 100 %, because sizes in the tests came out a pixel off on a Windows PC set to 125 %.

`shell.spec.ts`: "Welcome and tutorial..." is now enabled.

## Results

Windows 11, 2026-12-30, on a desktop of its own that is not shown.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | 275 passed, 5 skipped |
| `welcome`, `help`, `tour`, `shell` and `launch` end-to-end tests | 51 passed |
| `welcome.spec.ts` again, with the picture changed to show all three scans and the test of "Reset to defaults" added | 9 passed |

The whole end-to-end suite runs in CI.

Guards broken in copies, each seen to fail a test of `welcome.spec.ts`: the reload check, the stored mark at start, storing only a changed box, the box kept by Esc and the x, and the start of the tour.

![The welcome dialog](../screenshots/M5-15/welcome-light.png)

![The same, dark](../screenshots/M5-15/welcome-dark.png)
