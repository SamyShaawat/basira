# M3-1: measure a length, and Clear

Issue #68, part of R4. Covers MEAS-01, MEAS-11, MEAS-13, MEAS-14 (without the list, summary and undo), the M key of VIEW-18, PT-27 and PT-115 in part. Builds on [M2-14](M2-14-tools.md).

The recorded screens are the design (owner, 2026-12-26). Frames 20, 26, 27, 28 and 128 and evidence row 45 were used.

## Scope

In: the geometry and texts of length, angle and elliptical region (`core/measure.ts`); the Measure tool; lines on the image; the line under the playback bar; Clear; the M key and its line in the shortcuts list.

Out: the Angle and ROI tools (#69; drawn, disabled and greyed), selecting or editing a line, the measurement list, saving, export, undo and the question before unsaved work is lost (#205), the pointer value line (#182).

## Contracts

No IPC, preload, API, database, MCP or dependency change. `@cornerstonejs/tools` is not used. CSP, sandbox and the network lock are unchanged. Measurements are in memory only, never written or logged.

## What exists and what changes

- `core/measure.ts`: pure geometry, calibration and texts, with unit tests.
- `viewport.ts` stays the only file that calls Cornerstone. After each draw it reports the image on the canvas, its calibration and the way from image points to the canvas and back.
- `Drawings.tsx`: an SVG over the canvas. It takes no pointer events.
- `Viewer.tsx`: the Measure drag, the readout and Clear. `App.tsx` holds the measurements by instance id.

## Behaviour

- Measure (button or M) draws by pressing the left button, dragging and letting go. The line and its value follow the drag. Several lines per image.
- A press outside the image, a press without a move and a line without length add nothing. An end outside the image is moved to its edge.
- When another image is asked for during a drag, the unfinished line is dropped. A press during playback pauses it on the image on the screen.
- Pixel Spacing gives mm. Only Imager Pixel Spacing gives "mm at detector". Neither gives "px (uncalibrated)".
- A line shows only on its own image and follows zoom, pan, resize and Fit; its width and text size do not change.
- While some part of a line is in the image area, its value is kept inside the area. A line completely outside the area has no value on the image.
- Lines stay while the study is open, also over another series and the start page. Closing or replacing the study drops them.
- The line under the playback bar shows the last measurement of the image on the screen. Screen readers hear a value when its line is finished.
- Clear removes at once, without a question, the lines of the image on the screen. It is greyed when that image has none. There is no undo.

## Test plan

`e2e/measure.spec.ts`, with files written by the test and places computed by it: a known length with equal and unequal spacing, fitted, zoomed and panned; no spacing; only Imager Pixel Spacing; zoom, pan, Fit and resize; the value of a line in and out of view; images, series, start page, close and reopen; Clear; press without move, start and release outside, the other buttons; a change of image during a drag and playback; the M key; an image that cannot be shown; rendering without a GPU. `test/measure.test.ts` covers the geometry.

Changed: `e2e/viewer.spec.ts` (Measure works; Clear is disabled without a line), `e2e/shell.spec.ts` (the shortcuts list), `test/dicom.ts` (Imager Pixel Spacing).

## Decisions

| Decision | Reason |
|---|---|
| Our own SVG over the canvas, not `@cornerstonejs/tools` | No new dependency for a line |
| The image data's `worldToIndex` and `indexToWorld`, not Cornerstone's `imageToWorldCoords` | In 5.29.0 the latter multiplies x by the row spacing and shifts by half a pixel |
| Without a GPU half a pixel is taken off those places | There Cornerstone counts from the corner of the first pixel |
| Calibration is read from the file's Pixel Spacing and Imager Pixel Spacing | Cornerstone's image plane module mixes the two and fills in defaults |

## Differences from the recording

- The value has a thin dark outline, so that it can be read on bright tissue.
- The recording does not show when Clear is greyed; here it is when the image has no line.

Correction, 2026-12-28: the tooltip of Measure in the second capture folder says "Click two points to measure a distance". [R3-2](R3-2-tooltips.md) added the two clicks; a click, a press that moves no more than 3 pixels, now sets the first point.

## Not tested

- Windows and CI, a packaged application and a real GPU.
- A real mouse, pen or touch screen; the events are made by the test.
- A screen reader.
- Multi-frame files whose spacing is only in their functional groups: they would show as uncalibrated.

## Results

Linux, 2026-12-27, on the slice branch over the tool bar (M2-14), hidden under `xvfb-run`. The viewer rendered with WebGL on SwiftShader, and in one test without a GPU; no real GPU.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 209 tests, 1 skipped |
| `e2e/measure.spec.ts`, five times over, 4 workers | pass, 65 of 65 |
| After the value of a line out of view was hidden: `pnpm lint`, `pnpm typecheck`, `e2e/measure.spec.ts` three times over, markdownlint, `git diff --check` | pass, 42 of 42 |
| `pnpm e2e --workers=4` (build, then all files), once | pass, 152 tests |
| `pnpm contracts:check`, `pnpm licenses:check` | pass |
| markdownlint on all documents, links, README, parity and no-DICOM checks, `git diff --check` | pass |

Each guard was broken once, `e2e/measure.spec.ts` was run, and the source was restored.

| Broken guard | Failing test |
|---|---|
| No half pixel without a GPU, or one with WebGL | without a GPU; lines and zoom, drag |
| Imager Pixel Spacing shown as plain mm | at detector |
| The drawings not redrawn after a draw of the image | 11 tests |
| A drawing over a series that is not yet drawn, or over an image that cannot be shown | own image; cannot be shown |
| A start outside the image draws; an end is not moved to the edge, or to the pixel centre | follows the drag; edge |
| A line without length is kept; the release of the left button ignored | follows the drag; 9 tests |
| A line survives a change of image during its drag; playback goes on | change of image |
| The line does not follow the drag; a value is read out during it | follows the drag |
| Clear removes all images' lines, or takes the focus | Clear |
| The value leaves the image area | zoom, pan and resize |
| A line completely out of view keeps its value | value in and out of view |
| No M key | 12 tests |

Dropping the lines when a study is closed has no observable effect and no failing test: a study that is opened again has new instance ids.

The unit tests of `core/measure.ts` were each seen to fail against a broken guard when the module was written.

The screenshot, from the sample study, was looked at and compared with frame 20: [a distance on the axial chest](../screenshots/M3-1/measure.png).

## Plan review

By the delegating session.

## Code review

Read by the session that planned the task. One change: the value of a line that is completely out of view is hidden.
