# R2-1: thumbnails in the series list

Issue #227. Covers VIEW-11 and the thumbnail part of PT-19. Builds on [R3-1](R3-1-scroll.md).

The recorded screens are the design. Frame 1 was used.

## Scope

In: one thumbnail for each series, of its middle image; a placeholder with the reason.

Out: the grid of large thumbnails and its list toggle (PT-19, what OHIF does), multi-frame files.

## Contracts

No IPC, preload, API, database, MCP or dependency change. CSP, sandbox and the network lock are unchanged; the picture is a `data:` address, which the policy already allows for images.

## Behaviour

- The image is number floor(n/2) from 0, so the seventh of twelve. It has the file's own window and inversion, is not rotated or flipped, as in the viewer, and keeps the proportion of its pixel spacing.
- It is 36 pixels high and as wide as the image, at most 36; a wider image is fitted into a square, never cropped.
- A row asks for its thumbnail when it first comes into view. They are made one at a time, in list order, and never start while the viewer waits for a file. They go on beside the reading ahead.
- While it is made the box is empty and dark. If it cannot be made, the box shows `!` and the row has the viewer's message as tooltip and accessible description. The next one goes on.
- Only the small picture is kept. The decoded image and the file are dropped, unless the series on the screen holds them. The picture goes with its study.

## What changed

- `viewport.ts`: `thumbnail()` reads with the viewer's `read`, draws with Cornerstone's `renderToImageDataCPU` (window, rescale, MONOCHROME1) and scales on a canvas. It keeps one result for each series, so the start page and back does not read again.
- `SeriesPanel.tsx`: the row with its picture; one `IntersectionObserver` for all rows.
- `Viewer.tsx`: exports the loading of the viewer module and its error message.
- `style.css`: the row as recorded, its thumbnail from x 48 and text after it.

## Tests

`apps/desktop/e2e/viewer.spec.ts`: pixels of the thumbnails against generated files (window, signed with rescale, inverted, unequal spacing both ways, no window, odd and even middle), row and box sizes and the ellipsis; the five of the sample study, the CT's compared with all twelve files; unsupported, damaged and short data; the viewer first and one at a time; only rows in view, none read again after the start page; memory, close and replace, a late one of a closed study; no policy violation and no connection (the existing test now waits for a thumbnail).

Changed tests, because a thumbnail reads a file too:

| Test | Change |
|---|---|
| `reads no image that was passed over`, `never draws a slow older image`, `holds no more than the cache allows` | They count what the viewer reads: thumbnails are switched off in them |
| `drops the images when the study is closed or replaced` | An id asked for twice is counted once |
| `Keyboard shortcuts ... leaves the open study alone` (`shell.spec.ts`) | Waits for the five thumbnails before it compares the page |

## Decisions

| Decision | Reason |
|---|---|
| `renderToImageDataCPU`, not `loadImageToCanvas` | No hidden viewport or WebGL context for a picture of 72 pixels; `loadImageToCanvas` reads through its own request queue and by default draws in a viewport |
| 72 pixels on the longer side | Twice the box, sharp on a scaled screen |
| One `IntersectionObserver` | With one for each row, what came into view together was not told in list order |
| Kept in a `WeakMap` by the series' list of instances | Goes with the study without any clearing |

## Results

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 169 tests, 1 skipped |
| Build, then the whole end-to-end set once, 4 workers | pass, 120 tests, 3.2 minutes |
| The six thumbnail tests, five times each, 4 workers | pass, 30 runs |
| `pnpm contracts:check`, `pnpm licenses:check` | pass |
| markdownlint (without the local `.venv`), links, README, parity, secret and no-DICOM checks, `git diff --check` | pass |

Each guard was broken once, the tests named by a filter were run, and the source was restored.

| Broken guard | Failing test |
|---|---|
| The first image instead of the middle one | `shows a thumbnail of the middle image ...` |
| Column or row spacing ignored; the box may be wider than 36 | same |
| No size for the empty box | `reads for the viewer before any thumbnail ...` |
| Thumbnails do not wait for the viewer; all made at once | same |
| The decoded image is kept | `keeps only the small thumbnails ...` |
| The line is not reset when the study goes | same |
| Short pixel data is drawn | `says why a thumbnail cannot be drawn ...` |
| A failure stops the line; no reason on the row | same |
| Nothing kept for a series; rows out of view ask too | `reads a thumbnail only when its row comes into view` |

[Screenshot](../screenshots/R2-1/thumbnails.png): light, 1440x900, sample studies, image 5 of the chest CT, reduced to 256 colours. It and the dark theme were looked at.

CI on Windows once lost a drop in `e2e/recent.spec.ts`: the image was drawn between the helper's `dragOver` and `drop`, and Chromium discards such a drop. `drop` in `e2e/app.ts` now waits until no image is loading; a temporary test that drew the image at that moment failed 5 of 5 times before and passed 5 of 5 after.

## Differences from the recording

- The recording tints the thumbnail of the selected row blue; Basira does not.
- The pictures differ: Basira's samples are its own.

## Not tested

- Windows and CI, a packaged application, a real GPU, a screen reader.
- Colour images, compressed syntaxes as thumbnails, multi-frame files.
- A study of hundreds of series, and the time the drawing of a very large X-ray takes on the page's thread. Rows scrolled past before their turn are still made.

## Plan review

By the delegating session.

## Code review

The code and the screenshot were read by the session that planned the task, not by the writer. No defect found.
