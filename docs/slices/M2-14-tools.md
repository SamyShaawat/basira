# M2-14: tools, window presets, zoom and pan

Issue #202, part of #54 and #55. Covers VIEW-18, VIEW-02, VIEW-03 and VIEW-04 (without rotate, flip and invert), PT-13, PT-110, PT-111 and PT-112. Builds on [R3-1](R3-1-scroll.md).

The recorded screens are the design (owner, 2026-12-26). Frames 6, 23, 24, 26 and 28 and evidence row 45 were used.

## Scope

In: the Select, Pan and Contrast tools; the window preset list; pan by drag; zoom by Ctrl+wheel around the pointer; Fit; the keys Esc, P, C, F and 1 to 5; their lines in the shortcuts list.

Out: Measure, Angle, ROI and Clear (drawn, disabled and greyed), rotate, flip, invert, the pointer value line, changing the keys.

## Contracts

No IPC, preload, API, database, MCP or dependency change. `@cornerstonejs/tools` is not used. CSP, sandbox and the network lock are unchanged.

## What exists and what changes

- `viewport.ts` stays the only file that calls Cornerstone. It now sets the window (`setProperties`, `voiRange`), pans and zooms through the camera, computes the Auto window, and keeps point and zoom on a resize.
- `Viewer.tsx` holds the chosen window, handles the drag, Ctrl+wheel and the new keys.
- `App.tsx` holds the active tool, which lasts while a study is open.
- `Shortcuts.tsx`, `style.css` (a cursor for each tool).

## Behaviour

- Measure, Angle, ROI and Clear are greyed like other commands that do nothing yet.
- A chosen window does not change the thumbnails ([R2-1](R2-1-thumbnails.md)): they are drawn from the image with its file's own window.
- One tool is shown as active; Select is the default. Dragging with Select does nothing. A drag needs the left button, goes on outside the image area and ends when the button is let go.
- Pan moves the image by the distance of the drag.
- Contrast: right widens, left narrows, up lowers the level, down raises it. One CSS pixel changes the value by the file's window width divided by 500 (**Assumption**; the original's rule is unknown), in whole units where that is 1 or more. The width is at least 1. The text follows the drag and the preset box shows "Custom", which cannot be chosen.
- Presets: Image default and Auto from image for every modality; on CT also Soft tissue 400/40, Lung 1500/-600, Bone 2000/300, Brain 80/40 and Liver 150/90. Auto takes the 1st and 99th percentile (nearest rank) of the values of the image on the screen, after rescale.
- Ctrl+wheel zooms by 1.1 for each notch around the pointer, from 0.1 to 20 times the fitted size. A trackpad's small movements are added up as in scrolling. The plain wheel moves through the images with every tool.
- A preset, a dragged window, pan and zoom stay while the series is scrolled or played. Image default draws each image with its own file's window. Auto keeps the values of the image on which it was chosen.
- Another series, another study and the return from the start page reset window, pan and zoom. The tool stays; closing the study returns it to Select.
- Fit centres the whole image and returns to Image default; the tool stays.
- On a resize of the window the same point of the image stays in the middle, at the same zoom relative to the new fit. A fitted image stays fitted.
- While no image is on the screen the preset list and Fit are disabled, and drag, Ctrl+wheel, F and 1 to 5 do nothing.

### Keys

Esc, P, C, F and 1 to 5 work wherever the focus is, except in a text field, an open menu or dialog, or with Ctrl, Alt, Shift or the system key held. P, C and F follow the physical key on layouts without Latin letters. 1 to 5 do nothing on other modalities than CT.

In a closed preset list that has the focus these keys act as everywhere and change no preset by typing: no entry starts with C, P or F, and the key press is not passed on to the list. Other letters pick an entry, as in any list.

The tool buttons and Fit do not take the focus when clicked, and a choice made in the preset list by mouse gives the focus to the image, so Space, Up and Down go on working. A choice made by keyboard leaves the focus in the list.

## Test plan

`e2e/tools.spec.ts`, with every grey and place computed by the test from the files it writes: each preset by list and key; the MR and DX list and keys; Auto; the drag in four directions, "Custom" and the minimum width; Select, the right and middle buttons; pan, also released outside; the zoom factor around the pointer and both limits; unequal spacing with zoom, pan and Fit; persistence while scrolling and playing and the reset; the start page and another study; the keys from the image, series list, slider, preset list and buttons, and not from a menu, dialog, text field or with a modifier; the focus after mouse use; page errors while nothing is shown; MONOCHROME1; an image that cannot be shown; a resize.

Changed: `e2e/viewer.spec.ts` (the tools are no longer all disabled; Ctrl+wheel now zooms), `e2e/shell.spec.ts` (the shortcuts list).

## Decisions

| Decision | Reason |
|---|---|
| Tools are pointer handlers on the image area and Cornerstone's viewport calls | Three small tools need no new dependency |
| The window of each image is set again after it is drawn, once one was chosen | Cornerstone would keep the first file's window for the images after it |
| A new stack is fitted explicitly | Cornerstone carries zoom and pan over to a new stack |

## Differences from the recording

- After a contrast drag the recording still reads "Image default" (frame 23); Basira shows "Custom" (VIEW-03).
- The preset list is the system's own list box, and Measure, Angle, ROI and Clear are greyed and disabled until their slice.
- Liver is our own preset. The recording shows six entries on MR and DX too; Basira offers two there.
- The recorded sensitivity, zoom limits and resize behaviour are unknown.

## Results

Linux, 2026-12-26, on the slice branch over scrolling (R3-1), hidden under `xvfb-run`, Intel i7-10750H. The viewer rendered with WebGL on SwiftShader, not a real GPU.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 169 tests, 1 skipped |
| `pnpm e2e --workers 4` (build, then all files), twice in a row on the final code | pass, 132 tests each |
| `pnpm contracts:check`, `pnpm licenses:check` | pass |
| markdownlint on the changed documents, links, README, parity, no-DICOM and secret checks, `git diff --check` | pass |

Some earlier runs failed in drag tests, each time another one. Two causes were found:

- Under load the release of the button could carry a position that no move had told (W 1150 where 1200 was due). The release now counts; `counts the point where the button is let go` reproduces it.
- The windows of a run share the one real pointer of `xvfb`, which rests in the middle of the screen. When another window opened or closed, a window over it got a move with no button in the middle of a drag, which ended the drag. `e2e/tools.spec.ts` now places its window right of the middle. The slider drag of `viewer.spec.ts` is exposed to the same and did not fail here.

One run failed once in `e2e/recent.spec.ts` (a drop of two folders), which this slice does not change; it then passed 30 of 30 alone and in the two full runs.

Each guard was broken once, the tests of `e2e/tools.spec.ts` named by a filter were run, a test failed, and the source was restored.

| Broken guard | Failing test |
|---|---|
| No fit for a new stack; a series shown before is not stacked again | scrolling and reset; cannot be shown |
| Window not set after a draw; Image default keeps the first file's window | scrolling and reset, MONOCHROME1, presets |
| Auto without rescale, or from smallest to largest | percentiles |
| No upper or lower zoom limit; zoom not around the pointer; plain wheel travel counts for zoom | zoom |
| A resize fits again | resize |
| Any button drags; Select drags; a press without a move shows Custom | Select and buttons |
| No pointer capture; a drag never ends; the release position ignored | pan, release |
| No minimum width; Fit keeps the window | drag directions; Fit |
| CT presets listed or applied by key on MR and DX | modality |
| Keys in text fields, behind a menu or dialog, or with modifiers | menu, dialog, text field |
| A tool button takes the focus; the list keeps it after the mouse, or loses it after keys | keys after mouse use |
| Controls, drag, Ctrl+wheel or keys work while nothing is shown; the tool is not reset on close | cannot be shown; start page and close |

One guard has no observable effect and no failing test: the tool keys are not passed on to a focused preset list, but no entry starts with C, P or F.

Screenshots, from the sample studies, both looked at and compared with frames 6 and 26, reduced to 256 colours; the shortcuts screenshot of [R1-1](R1-1-shortcuts.md) was taken again:

- [Lung preset](../screenshots/M2-14/lung.png)
- [Zoomed and panned](../screenshots/M2-14/zoom-pan.png)

## Not tested

- Windows and CI, a packaged application and a real GPU.
- A real mouse, trackpad or pinch; the events are made by the test.
- The native popup of the preset list, a screen reader, and a layout without Latin letters for P, C and F.
- Colour images, images with a VOI LUT Sequence or a sigmoid function, and floating point values.

### After merging `dev` with the thumbnails (R2-1)

Linux, 2026-12-27.

| Check | Result |
|---|---|
| `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 169 tests, 1 skipped |
| `pnpm e2e --workers 4` (build, then all files), once | pass, 139 tests |
| `pnpm contracts:check`, `pnpm licenses:check` | pass |
| markdownlint on all documents, links, README, parity, no-DICOM and secret checks, `git diff --check` | pass |

`draws a thumbnail with its file's window while a preset is on` (`e2e/viewer.spec.ts`) was added. It was not run against a broken guard: no code of this slice draws thumbnails. The screenshots were taken again.

## Plan review

By the delegating session.

## Code review

Code review: read by the session that planned the task; no defect found.
