# R3-2: tooltips, the middle button, two clicks and the angle's corner

Issue #293. Covers part of VIEW-04, VIEW-18, MEAS-01 and MEAS-02. Builds on [M2-14](M2-14-tools.md), [M3-1](M3-1-length.md), [M3-8](M3-8-angle-roi.md) and [R6-1](R6-1-model-connection.md).

The recorded screens are the design (owner, 2026-12-26). Frames 16 to 41 of the second capture folder were used, and frame 70 of the reviewed recording for the Appearance note. The tooltips are listed in the [recorded evidence](../analysis/recorded-evidence.md#second-capture-folder).

## Scope

In: tooltips on the top bar, tool bar and playback bar; the middle button, which pans with any tool; a length by two clicks, beside the drag; an angle with its corner first; the note under Settings, Appearance, now in the recorded words.

Out: the tooltip of the Tour button, which comes with the tour (#190).

## Contracts

No IPC, preload, API, database, MCP, CSP, settings or dependency change. Measurements are in memory only, so no stored angle has to change.

## Behaviour

- Each tooltip is the `title` of its button. The system draws it. The name of a button stays its text or label, and the tooltip is its description.
- The middle button pans from anywhere in the image area while an image is shown, until it is let go. The tool, the window, the drawings and a half-finished drawing stay. A button pressed while another is held starts nothing. The browser's autoscroll and paste are stopped.
- Measure: a click sets the first point where the button goes down, which must be on the image. A press that goes no further than 3 CSS pixels is a click (our choice: a hand moves a little); one that goes further is a drag, also when it comes back. The line follows the pointer with its value. The second click sets the end, moved onto the image. The second click may be as near as wanted; one on the first point sets nothing. A drag works as before.
- A half-finished line is dropped and kept as a half-finished angle is: dropped by another image, series, tool, Esc, Clear of a finished drawing, Ctrl+Z, playback and the start page; kept by zoom, pan, wheel zoom, Fit, a preset, a resize and a click elsewhere. It is not counted, asked about or read out. The wheel without Ctrl changes the image and so drops it.
- Angle: the corner first, then one point on each arm. Both arms are drawn from the corner, and the value is the angle at the corner. No value shows while the pointer is still on the end of the first arm. A third click on the corner or on the first arm's end sets nothing.

## Keys named in the tooltips

Esc, P, M, A, R, C, F, Space, Up, Down and Ctrl+Shift+L do what the tooltips say. As before, and as [R3-1](R3-1-scroll.md) says: Space presses a button that has the focus, Up and Down pick the series while the series list has it, and the wheel moves through the images over the image area only.

## Differences from the recording

- The system draws the tooltips; the recording shows them dark with its own style.
- Ours, not recorded: the tooltips of Previous, Clear, Pause and the theme button in the dark theme.
- Measure also takes a drag.
- The effect of the middle button is not shown in any frame; only the tooltip of Pan says it.

## Test plan

`e2e/tooltips.spec.ts`: every text, name and description, in both themes and while playing; the note in Settings. `e2e/middle.spec.ts`: each tool; outside the area; the pointer taken away; a half-finished line and angle; the left button during the pan and the pan during a left drag; autoscroll and paste stopped; no image. `e2e/measure.spec.ts`: two clicks with equal and unequal spacing, zoomed between them; the same point, outside and dragged second click; a click with 2 pixels of movement and a drag of 5; a colour image; the tool changed during the press; playback and Clear; a lost pointer. `e2e/regions.spec.ts`: the angle's clicks and lines; what drops and keeps a half-finished line and angle; the value only with an arm in view. `e2e/undo.spec.ts` and `e2e/unsaved.spec.ts` have the half-finished line too. `drawing.ts` has the click helper that `regions.spec.ts` had.

For two buttons at once the middle spec sends its own mouse events. Playwright names no button on a move after any release, and Chromium then ends the pointer capture. With moves that name the held button, as a real mouse's do, the capture stays.

Existing tests changed, where the behaviour was meant to change:

| Test | Change |
|---|---|
| `tools.spec.ts`, "changes nothing by a drag with Select, or with the right button" | No middle drag in it; the middle button now pans |
| `measure.spec.ts`, "follows the drag, and adds nothing without a move or from outside the image" | A press without a move now sets a first point, which the test drops before it goes on |
| `regions.spec.ts`, the angle tests | Corner first. The click-by-click test also reads both lines. The half-finished test runs for a line as well |

## Results

Linux, 2026-12-29, hidden under `xvfb-run`, with `dev` merged in.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 265 tests, 1 skipped |
| `middle`, `tooltips`, `measure`, `regions`, `undo`, `unsaved` and `tools` specs, `--repeat-each=5 --workers=4` | pass, 600 runs on 2026-12-28, before the click tolerance |
| `measure`, `regions`, `undo` and `tools` specs, `--repeat-each=5 --workers=8` | pass, 360 runs |
| All e2e files, after one build, in two shards at the same time with 4 workers each | pass, 353 tests, 1 skipped |
| markdownlint, link, README, parity and no-DICOM checks, `git diff --check` | pass |

Each guard was broken alone, a test was seen to fail, and the source was restored.

| Broken guard | Failing spec |
|---|---|
| Tool tooltips; the Pause tooltip; the theme tooltip by theme; `Menu` passes its title | `tooltips` |
| The middle press starts a pan; capture; ends at release; ends when the pointer is taken; only with an image shown; autoscroll and paste prevented | `middle` |
| The second click of a line is a click; no new first point at the second press; a line has two points | `measure` |
| A press without a move sets the first point; a moved drag is not one; only with Measure still chosen | `measure` |
| A click may move up to 3 pixels, not 0 and not 6; a drag that comes back stays a drag | `measure` |
| An interrupted drag is dropped; a waiting line survives the release of the button | `measure` |
| A waiting line or angle goes with its tool; a tool change during the second press | `regions` |
| A second click on the start, or a third on the corner, sets nothing | `measure`, `regions` |
| The angle is at the corner; no angle while on the first arm's end; no second line on the corner | `regions` |
| Both arms start at the corner; the value stands at the corner and only with an arm in view | `regions` |

The check for the second line on the corner was added after its guard was broken and no test failed.

## Screenshot

Our application with synthetic data, 1440x900: [Settings, Appearance](../screenshots/R3-2/appearance.png).

## Not tested

- Windows, a packaged application and a real GPU.
- A real mouse, pen or touch screen.
- The tooltip as the system draws it, and a screen reader.
- The real autoscroll and paste of the middle button: the test reads that their events are prevented.

## Plan review

By the delegating session.

## Code review

Done on 2026-12-28 by the main session, which did not write the code: one finding, corrected (a click with a pixel of movement made a tiny line).
