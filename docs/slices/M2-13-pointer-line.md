# M2-13: the pointer line under the image

Issue #182, part of R3. Covers VIEW-17 and PT-106 in part. Builds on [M3-8](M3-8-angle-roi.md).

The recorded screens are the design (owner, 2026-12-26). Frames 1, 23, 25 and 29 show the line.

## Scope

In: the position and value of the pixel under the pointer, and the hint, in the line under the playback bar; the focus ring around the image.

Out: the point probe (#69), and checking the values against the NumPy reference, which does not exist yet.

## Contracts

No IPC, preload, API, database, MCP, CSP or dependency change.

## What exists and what changes

- The line existed and showed the last measurement, or nothing.
- `core/measure.ts`: `pointText` gives the text for a point of the image. It shares with the region statistics how a stored value becomes the shown one.
- `viewport.ts` reads the one pixel under a place of the canvas. A dose or PET image is no longer copied to take its further scaling back.
- `Viewer.tsx` keeps only the pointer's place in the image area. The text is derived from the drawn picture at each render, so it follows another image, zoom, pan, Fit and size under a resting pointer.

## Behaviour

- With every tool, and without a button, the pointer over the image gives "x 438, y 510 · value -941.0 HU": column and row of the pixel, the first pixel being 0, 0, and its value with one decimal.
- HU only when the modality is CT and the file has a Rescale Slope and Intercept; otherwise no unit. MONOCHROME1 does not change values. The values are those the ROI uses.
- A colour image shows three values without a unit: "x 3, y 4 · value 255, 0, 0". They are the red, green and blue that the loader gives. For RGB files these are the stored values; YBR files are converted by the loader, so the converted red, green and blue are shown. A fourth value (alpha) is not shown.
- Beside the pixels, or with the pointer not over the image area, the line shows the last measurement of the image on the screen, or "Point at the image to see the position and value." The hint also stands while no image is shown.
- A measurement being drawn is shown as it grows. While it has no value yet (pressed and not moved, or only one arm of an angle), the pointer is read.
- A finished measurement, and "ROI needs a greyscale image.", stay until the pointer next moves over the image area. Another image is read meanwhile.
- The line is not a live region, as it changes with each move. A finished measurement is still read out.
- After a click on the image and then a key, an amber ring appeared around the image. The element was the one handed to Cornerstone (`.canvas`), which Cornerstone gives `tabindex="-1"`, so a click on the picture focuses it. It is not a control and has no ring now.

## Test plan

`e2e/pointer.spec.ts`, with files written by the test and values computed from its pixels: corners, middle and points a third of a pixel off a centre, with equal and unequal spacing, fitted, zoomed and panned; slope and intercept, signed values, CT without rescale values, MR, MONOCHROME1, a dose image, RGB and YBR colour; beside the image and the area; a resting pointer while the image, zoom and window size change; measurements during and after drawing; Clear; an image that cannot be shown; the focus ring; rendering without a GPU. `test/measure.test.ts` covers the text.

Changed: `e2e/measure.spec.ts` and `e2e/regions.spec.ts` (where the line was empty it now reads the pointer or shows the hint), `test/dicom.ts` (colour values).

## Decisions

| Decision | Reason |
|---|---|
| Only the pointer's place is kept | The text cannot fall behind the picture |
| The pointer is read while a drawing has no value yet | There is no measurement to show |
| Each move renders the viewer again | Measured below: fast enough |

## Not tested

- Windows and CI, a packaged application and a real GPU.
- A real mouse, pen or touch screen; a screen reader.
- A PET image with SUV values from the loader; palette colour, compressed colour and multi-frame images.

## Results

Linux, 2026-12-27, on the slice branch, hidden under `xvfb-run`. The viewer rendered with WebGL on SwiftShader, and in one test without a GPU; no real GPU.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 222 tests, 1 skipped |
| `e2e/pointer.spec.ts`, five times over, 4 workers | pass, 90 of 90 |
| `pnpm e2e --workers=4` (build, then all files), once | pass, 191 tests |
| `pnpm contracts:check`, `pnpm licenses:check` | pass |
| markdownlint on all documents, links, README, parity and no-DICOM checks, `git diff --check` | pass |
| After merging the sample-study waits of M3-8: lint, typecheck, unit tests, markdownlint, `git diff --check`; `pointer`, `regions`, `measure`, `viewer` and `samples` specs once, 4 workers | pass, 91 end-to-end tests |

Each guard was broken once, `e2e/pointer.spec.ts` was run, a test failed, and the source was restored.

| Broken guard | Failing test |
|---|---|
| The pixel before the point, not the nearest; no bounds check | spacing; beside the image |
| HU for every modality; rescale assumed without the file's values; the dose scaling kept; MONOCHROME1 inverted | the value of each |
| A colour image read as grey | colour; refused region |
| No half pixel without a GPU | without a GPU |
| The text kept from the move, not derived at render | resting pointer; measurements |
| No hint; the place kept after the pointer left | beside the image; measurements |
| The drawing not first; a finished one not held, held for ever, or held on every image | measurements |
| A refusal not held, or lost by its own drag | refused region |
| The focus ring kept | focus ring |

One pointer move with lengths and regions on one image, from the event to the changed line, 200 moves each (production build, SwiftShader, measured once with a temporary test):

| Measurements | Median | 95th percentile |
|---|---|---|
| 0 | 0.9 ms | 1.2 ms |
| 20 | 2.1 ms | 2.4 ms |
| 40 | 2.9 ms | 3.7 ms |
| 100 | 4.8 ms | 6.0 ms |
| 200 | 9.7 ms | 10.4 ms |

It was not optimised: it passes 8 ms only between 100 and 200 measurements on one image.

The screenshot, from the sample study, was looked at: [the position and value on the axial chest](../screenshots/M2-13/pointer.png).

One full run failed in `e2e/shell.spec.ts`: the real pointer of the shared screen read a pixel before the line was compared around a dialog (reproduced with a second window over the application's); that test now places its window aside and takes the pointer off the image first.

## Plan review

By the delegating session.

## Code review

Read by the session that planned the task; no defect found.
