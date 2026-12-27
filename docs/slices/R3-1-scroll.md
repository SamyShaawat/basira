# R3-1: scrolling and playback

Issue #264. Covers VIEW-05 and VIEW-10 (stacks at the default speed), PT-14 and PT-113. Builds on [M2-1](M2-1-viewport.md).

The recorded screens are the design (owner, 2026-12-26). Frames 1, 25, 30 to 34, 36 and 45 were used.

## Scope

In: moving through the images of the selected series by wheel, Up, Down, Home, End, Previous, Next and the slider; Play and Pause by button and Space, looping at 10 images a second; reading the rest of the series ahead; a bound on the memory held.

Out: tools, window presets, zoom (Ctrl+wheel does nothing), Fit, Clear, the text overlay, orientation letters, the pointer value, thumbnails, multi-frame files, the setting for the speed.

## Contracts

No IPC, preload, API, database, MCP or dependency change. CSP, sandbox and the network lock are unchanged.

## What exists and what changes

- `viewport.ts` stays the only file that calls Cornerstone. `show` now takes the place of the image in the series, reads ahead, and releases the bytes of each file once it is decoded.
- `Viewer.tsx` holds the image asked for, the image drawn and whether it plays, and handles the wheel and the keys.
- `style.css`: the playback buttons are grey when they can do nothing; the image area shows no focus ring.
- `App.tsx` gives the image area the focus after an open.
- `Shortcuts.tsx` lists the wheel and Up, Down; Home, End; and Space. The screenshot of [R1-1](R1-1-shortcuts.md) was taken again.

## Impact

| Shared item | Users | Effect |
|---|---|---|
| `viewport.show` | `Viewer.tsx` | A third argument |
| `viewport.held` | `e2e/viewer.spec.ts` | Also tells the file bytes held |
| Window keys | menus, series list, dialogs, buttons | Left to whoever uses them, see below |

## Behaviour

- Number, slider, Previous, Next, window text and picture are those of the image on the screen. While another is read, the last one stays, with its own number.
- A move is counted from the image asked for, so five notches are five images even while one is read.
- One file at a time is read for the viewer. Images passed over are not read. An image already held is drawn at once.
- The wheel: an event of 40 pixels or more moves at least one image, and one more for each further 120; smaller ones, as a trackpad sends, are added up to 40.
- Play waits for an image that is not read yet. It stops at an image that cannot be shown, at a move by hand, when a dialog opens, and when the series or study changes or the start page is shown.
- After a study is opened, by any way, and on return from the start page, the image area has the focus. A dialog (skipped files) has it first, until it is closed. Other menu entries leave the focus on the menu's button, and picking a series leaves it in the list.
- Loading ahead goes one image at a time, nearest first, until the 1 GiB limit of decoded images would be passed or another image is asked for.

### Keys

Up, Down, Home, End and Space work from anywhere except:

| Where | Why |
|---|---|
| A text field or list box | They use the keys |
| An open menu or dialog | Same |
| The series list: Up and Down | They pick the series, which is how the keyboard moves in the list. Home and End move through the images |
| The slider: Home and End | A slider takes them itself, as it does Left, Right, Page Up and Page Down. Up and Down are taken over: previous and next image, as everywhere |
| A button that has the focus: Space | Space presses the button. On Play that is the same thing |

## Memory

Cornerstone 5.29.0 keeps what it parsed from each file, pixel bytes included, in a cache of `@cornerstonejs/metadata` without a limit. After decoding, the loader needs those bytes only to decode the image again; the viewport still asks for the description of the image (spacing, position, rescale). So the pixel bytes are removed as soon as the image is decoded, and the description goes when the image cache (1 GiB) drops the image. A file that fails to decode is dropped whole.

## Test plan

`e2e/viewer.spec.ts`: the focus after opening by menu, by keyboard and mouse, after the skipped files dialog and from the start page, and where it stays otherwise; `e2e/open.spec.ts` now expects the image area after that dialog, `e2e/dicomdir.spec.ts` after a DICOMDIR and `e2e/recent.spec.ts` after Open recent. `e2e/shell.spec.ts` has the three new lines of the shortcuts list. Every way of moving, with the pixels checked against the generated files; both ends; the slider by mouse and keyboard; fast moves; a slow older read; one image; Play and Pause, order, rate and every way it stops; an unreadable and a too short image in the middle; keys in a menu, a text field, a dialog and the series list; Ctrl+wheel; images of unequal shape; the bounds on memory and release at close.

The play rate is accepted from 8 to 10.5 images a second: a step is due every 100 ms and never early, one is late by a whole step when its image is not drawn yet, so 8 allows one in four to be late on a slow machine.

## Decisions

| Decision | Reason |
|---|---|
| The pixel bytes are removed from the parsed file | Bounds the memory without giving up what the viewport asks for, and without a new dependency |
| One `setInterval` of 100 ms | Enough for a fixed speed; the rate test measures it |
| Previous and Next are `aria-disabled` at the ends | A disabled button would drop the focus of the keyboard |
| The image area is focused by script only (`tabIndex` -1), is a group named "Image area" and has no focus ring | Tab order does not change, and a mouse user sees nothing new |
| Up and Down are taken from the slider | One meaning for Down, wherever the focus is after using the viewer |
| The wish to focus the image is React state, not a ref | With a ref, a late effect of the progress dialog's render saw it early and tried to focus behind the dialog; `gives the image the keys after any open ...` failed now and then. No test forces that order |
| Coming back from the start page shows image 1, paused | As opening the series does; the recording shows nothing else |
| Each image is drawn with its own file's window | The series of the recording share one window; a window chosen by the user comes with the tools |

## Results

Linux, 2026-12-26, after merging `dev` (with DICOMDIR, the shortcuts list and Open recent), hidden under `xvfb-run`, Intel i7-10750H. The viewer rendered with WebGL on SwiftShader, so on the CPU, not a real GPU.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 169 tests, 1 skipped |
| `pnpm e2e` (build, then one run, 4 workers) | pass, 114 tests |
| `e2e/viewer.spec.ts`, each test three times, 3 workers, before the merge | pass, 78 runs |
| `gives the image the keys after any open ...`, 60 times, 3 workers, before the merge | pass |
| markdownlint, links, README, parity and no-DICOM checks, `git diff --check` | pass |
| `pnpm licenses:check` | pass; the owner approved the four packages of M2-1 |

`pnpm contracts:check` and `pnpm dev` were not run.

Measurements, not tests (a temporary script, not committed; taken before the focus and slider key changes):

| What | Result |
|---|---|
| NFR-PERF-03: from the key to the image drawn, 220 changes through the sample CT (12 images held, 1440x900) | median 18.7 ms, 95th percentile 33.7 ms, largest 39.7 ms |
| ArrayBuffer memory of the page after 200 files of 512 by 512 were read | 60 MB; 165 MB with the release of the pixel bytes switched off |

Each guard was broken once, `e2e/viewer.spec.ts` (the tests named by a filter) was run, and the source was restored.

| Broken guard | Failing test |
|---|---|
| An older read may draw | `never draws a slow older image over a newer one` |
| A held image waits for the file being read | same |
| Images passed over are read | `reads no image that was passed over ...` |
| The number is that of the image asked for | same |
| No reading ahead | same, `holds no more than the cache allows ...` |
| Reading ahead ignores the cache size | `holds no more than the cache allows ...` |
| The description stays after its image is dropped | same |
| The pixel bytes are kept | same, `drops the images when the study is closed or replaced` |
| A file that failed is kept | `goes past an image that cannot be shown ...` |
| Play goes on past a broken image | same |
| A new series waits for the old one's read | `never shows a series that a later one has overtaken` |
| Play does not wait for the image | `waits for an image that is not read yet` |
| Play goes on behind a dialog, after a move by hand, or into another series | `stops at a move by hand, ...` (each) |
| Another play rate | `plays at ten images a second ...` |
| One image can be played | `has nothing to move or play ...` |
| No clamp at the ends; one step for each wheel event; turned-back trackpad travel kept; keys with a modifier move | `moves by wheel, keys, buttons and slider ...` (each) |
| Ctrl+wheel moves; the wheel is not prevented | `does nothing at Ctrl+wheel ...` (each) |
| Keys work behind a menu or dialog | `leaves the keys to a menu ...`, `stops at a move by hand, ...` |
| Keys taken from fields and buttons | `leaves the keys to a menu ...`, `plays at ten images a second ...` |
| Keys taken from the series list | `leaves the keys to a menu ...` |
| The slider keeps Up and Down | `moves by wheel, keys, buttons and slider ...` |
| No focus after a load | both `gives the image the keys ...` |
| The focus does not wait for the dialog to close | `gives the image the keys after any open ...` |
| No focus on return from the start page | same |
| The focus moves at every render | same, `leaves the focus in the series list ...` |
| The image area cannot be focused | both `gives the image the keys ...` |
| The image area shows a focus ring | `gives the image the keys when the sample study ...` |

Screenshots, from the sample studies, both looked at, reduced to 256 colours:

- [Light 1440x900, image 5 of 12](../screenshots/R3-1/viewer.png), shown in the README
- [Dark, playing](../screenshots/R3-1/playing.png)

## Not tested

- Windows and CI, a packaged application, and a real GPU.
- A real mouse or trackpad; the wheel events are made by the test.
- Compressed syntaxes while scrolling, colour and multi-frame images, series of thousands of images, memory over a long session.
- A single image larger than the whole image cache (1 GiB): it would not be shown.
- A screen reader.

## Plan review

By the delegating session.

## Code review

The code was read by the delegating session. Findings: the slider arrows and the focus after opening, both fixed.
