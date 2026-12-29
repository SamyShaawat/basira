# M3-8: angle and oval region

Issue #275, part of R4. Covers MEAS-02, MEAS-03, the A and R keys of VIEW-18 and PT-28 in part. Builds on [M3-1](M3-1-length.md).

The recorded screens are the design (owner, 2026-12-26). Frames 21 and 22 and evidence row 45 were used.

## Scope

In: the Angle and ROI tools and their keys.

Out: the rectangle and the point probe (#69), selecting or editing a drawing, the measurement list, saving, export and undo.

## Contracts

No IPC, preload, API, database, MCP or dependency change. Measurements are in memory only.

## What exists and what changes

- `core/measure.ts` is unchanged: it already had the angle, the oval statistics and the texts.
- `viewport.ts` gives the statistics of a region from the pixels of the image on the screen. The loader has usually rescaled them already, so they are not rescaled again; the further scaling of PET and dose images is taken back.
- `Drawings.tsx` draws three kinds. `Viewer.tsx` keeps one list for each image, in the order drawn.

## Behaviour

- Angle (button or A): three clicks, at the end of the first arm, the corner and the end of the second arm. A point is taken where the button is let go. The next arm follows the pointer. The first click must be on the image; later points are moved onto it. A click on the previous point is ignored.
- A half-finished angle is dropped by Esc, another tool, another image and Clear. Zoom, Fit, presets and resize keep it. It is not a drawing: it does not enable Clear.
- ROI (button or R): press, drag and let go from corner to corner of the box of an oval. Both corners are moved onto the image, also a start outside it, so area and mean cover the same part. An oval without width, height or a pixel centre is not added.
- The statistics are of the pixels whose centre is inside the oval. The standard deviation is the population one. The area is that of the oval. Minimum and maximum are computed and not shown.
- A value has HU only when the modality is CT and the file has a Rescale Slope and Intercept. MONOCHROME1 does not change values.
- A colour image starts no region; the line under the playback bar says "ROI needs a greyscale image."
- The statistics of a finished region are kept with it. During a drag they are computed once a frame at most.
- The line under the playback bar shows the last measurement of any kind; Clear removes all kinds on the image on the screen.
- A value is kept inside the image area while some part of its drawing is visible there, and hidden otherwise. An oval drawn all around the area is not visible.

## Test plan

`e2e/regions.spec.ts`, with files written by the test: angles of known geometry with equal and unequal spacing, fitted and zoomed; the three clicks; what drops or keeps a half-finished angle; statistics against the test's own calculation for CT, MONOCHROME1, MR, CT without rescale values, a dose image, no spacing and Imager Pixel Spacing; corners and empty regions; a colour image; the three kinds together; label places and visibility; the A and R keys.

Changed: `e2e/viewer.spec.ts` (all tools work), `e2e/shell.spec.ts` (the shortcuts list), `e2e/measure.spec.ts` (shared parts moved to `e2e/drawing.ts`), `test/dicom.ts` (colour and dose scaling).

## Decisions

| Decision | Reason |
|---|---|
| Three clicks for an angle | The recording does not show how the original takes the points |
| Population standard deviation | The pixels are the whole region, not a sample of it |
| The whole oval is kept in the image | Area and mean cover the same pixels |
| One list for each image with three kinds | The line below and Clear treat them alike |

## Differences from the recording

- The texts have a thin dark outline, as in M3-1.

Correction, 2026-12-28: how the points are taken is recorded after all, in the tooltip of Angle in the second capture folder: the corner first, then one point on each arm. [R3-2](R3-2-tooltips.md) changed the order.

## Not tested

- Windows and CI, a packaged application and a real GPU.
- A real mouse, pen or touch screen; a screen reader.
- A PET image with SUV values from the loader.
- Palette colour and multi-frame images.

## Results

Linux, 2026-12-27, on the slice branch over M3-1, hidden under `xvfb-run`. The viewer rendered with WebGL on SwiftShader; no real GPU.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 209 tests, 1 skipped |
| `e2e/regions.spec.ts` and `e2e/measure.spec.ts`, five times over, 4 workers | pass, 170 of 170 |
| `pnpm e2e --workers=4` (build, then all files), once | pass, 173 tests |
| `pnpm contracts:check`, `pnpm licenses:check` | pass |
| markdownlint on all documents, links, README, parity and no-DICOM checks, `git diff --check` | pass |

Each guard was broken once, `e2e/regions.spec.ts` was run, a test failed, and the source was restored.

| Broken guard | Failing test |
|---|---|
| Values rescaled twice; rescale assumed without the file's values; the dose scaling kept | statistics |
| A region of a colour image; its reason kept with another tool | colour image |
| An angle starts outside the image; a region cannot start outside; a corner not moved onto the image | three clicks; corners |
| A repeated click counts | three clicks |
| A half-finished angle lost at the end of a click, or kept over another image or tool, also while the button is held | angle tests |
| Clear keeps the half-finished angle; playback goes on; the arm does not follow | half-finished; three clicks |
| Text read out during a drag; no statistics during it; an empty region added | drag; corners |
| The line below shows the first measurement, not the last | three kinds |
| An oval all around the area, or only its box in view, counts as visible | visibility |
| The label of an angle or oval at another place; no A and R keys | label places; keys |

A region over a whole image of 3000 by 3000 pixels took 93 to 120 ms for each computation in the application (long tasks during a drag), so during a drag it is computed once a frame at most.

The screenshot, from the sample study, was looked at and compared with frame 22: [a distance, an angle and a region](../screenshots/M3-8/angle-roi.png). The focus was taken off the image before it was taken (see below).

After a click on the image and then a key, Chromium draws its focus ring around the image area: Cornerstone's element takes the focus. This comes from the earlier tool slices and is not changed here.

CI on Windows once did not have the sample study open within 5 s (3.4 s for each test in that run, near the usual 2.9 to 3.3 s; the 5.7-minute run before it was the fast exception). The tests now wait up to 20 s for the samples, shown with a delayed open; the cause is inferred, since CI keeps no picture of a failure. The next Windows run passed the 30 s limit of a test at about its 30th image comparison, with no wrong result: that test and the sample CT one take 14.2 s and 15.7 s here with 4 workers, every other test 8.1 s or less, and Windows CI needs about 1.5 times the time of Linux CI for each test, so both now have `test.slow()`. A third Windows run counted the application's own thumbnail as an image made from a file's text; that test now waits for the thumbnail and leaves it out, and the same kind of race was fixed where a test read thumbnails, held files, wheel events or a drawing before they were there.

## Plan review

By the delegating session.

## Code review

Read by the session that planned the task; no defect found. The focus ring it names is fixed in [M2-13](M2-13-pointer-line.md).
