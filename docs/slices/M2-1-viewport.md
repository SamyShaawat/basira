# M2-1: the first image in the viewport

Issue #53. Covers VIEW-01, VIEW-04 (fit only), VIEW-08 (window and image number only) and VIEW-16 in part. Builds on [M1-6](M1-6-local-files.md) and the [M0-7 spike](M0-7-codecs.md).

The recorded screens are the design (owner, 2026-12-26). Frame 1 was used.

## Scope

In: the first image of the selected series in a Cornerstone3D stack viewport, fitted, with the file's window; "Loading image..." and errors inside the viewport; the tool bar card and the playback card of the recorded centre column, with the real window and image numbers and every control disabled.

Out: scrolling, tools, presets, playback, thumbnails, orientation letters, the text overlay, the pointer value line, frames after the first, the right panel.

## Contracts

No IPC, preload, API, database or MCP change. CSP, sandbox and the network lock are unchanged. Image ids are `wadouri:dicom://instance/<uuid>`.

## What exists and what changes

- `dicom://instance/<id>` serves the open study (M1-6). Cornerstone reads it with its own request.
- M0-7 showed that the loader, its worker and its WASM run under the app policy, and that the build needs `events: 'events/'` and ES workers. It becomes part of the renderer build.
- `@cornerstonejs/core` and `@cornerstonejs/dicom-image-loader` 5.29.0 and `events` become dependencies. `@cornerstonejs/metadata` 5.29.0, already installed by the loader, is named too: the loader keeps each file's bytes in its cache, not in the older wadouri one, so dropping images must clear it.
- New `src/renderer/viewport.ts` (all Cornerstone calls, loaded on the first study) and `src/renderer/Viewer.tsx`.
- `App.tsx` replaces the placeholder with `Viewer`, and drops the images when the study is closed or replaced.
- `test/dicom.ts` can write an image of a given size, pixels, format and window. By default its 2 by 2 image now states its pixel format.

## Impact

| Shared item | Users | Effect |
|---|---|---|
| `dicom()` in `test/dicom.ts` | `test/open.test.ts`, `e2e/open.spec.ts` | Defaults stay; the default file gains the image pixel elements |
| Placeholder text | `e2e/open.spec.ts` | Updated |
| `lowContrast` | `shell.spec.ts`, `open.spec.ts` | Unchanged |
| `electron.vite.config.ts` | build and `pnpm dev` | Events alias, ES workers, loader left out of dependency pre-bundling |
| `.viewer` in `style.css` | the placeholder only | Replaced |

## Test plan

`e2e/viewer.spec.ts`, with values computed by the test itself and read from screenshots of the viewport:

- Grey values, orientation and position of a known pattern: unsigned, signed with rescale, MONOCHROME1, and a file without a window.
- Aspect ratio with unequal pixel spacing.
- Window text and image count; switching series, including a slow load that a later one overtakes.
- Unsupported syntax (its UID), damaged pixel data, too little pixel data, and another series after an error.
- Resize; start page and back; close and open another drop the cached images.
- No network connection, no CSP violation, both sizes and themes with contrast.

Each guard (stale load, purge on close, file window, error text) is broken once and a test must fail.

## Decisions

| Decision | Reason |
|---|---|
| The image is loaded before it is given to the viewport | With the GPU, `setStack` resolves even when the image fails |
| Closing clears the image cache and the loader's file cache (`@cornerstonejs/metadata`) | The loader of 5.29.0 does not use the `wadouri` data set cache, which stays empty |
| A file read after its study was closed is dropped when it arrives | Otherwise its bytes stay in the cache |
| Pixel data shorter than rows times columns is an error | Cornerstone drew it without one |
| The image area is hidden while loading and after an error | The image of another series is never shown under this one |
| `viewport.held()` reports what is cached | The tests read it from the built chunk; the page does not use it |
| `pnpm dev` leaves the loader out of pre-bundling and names its codec dependencies | Without it no image was shown in development |
| The active tool's text is darker than the recorded blue | The recorded one is 4.24:1 on its background |

## Findings

- A file without the File Meta Information Group Length (0002,0000) is listed but cannot be shown: the loader refuses it. PS3.10 requires the element, but the indexer accepts such a file. The synthetic files of `test/dicom.ts` now have it.
- The loader's file cache has no size limit; the 1 GiB limit covers decoded images only. Only the first image of each viewed series is held now. Scrolling must bound it.
- Cornerstone's dependencies carry four licences that `tools/ci/check_licenses.py` does not allow: `argparse` (Python-2.0), `caniuse-lite` (CC-BY-4.0), `pako` (MIT AND Zlib) and `spark-md5` (WTFPL OR MIT). The check fails until the owner decides. It was not changed.

## Results

Linux, 2026-12-26, hidden under `xvfb-run`. The viewer rendered with WebGL on SwiftShader, so on the CPU, not a real GPU.

| Check | Result |
|---|---|
| `pnpm install --frozen-lockfile` | pass |
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 137 tests |
| `pnpm e2e`, three runs one after another, at most 4 workers | pass, 72 tests each time |
| `pnpm contracts:check` | pass |
| `pnpm licenses:check` | **fail**, the four packages above |
| `pnpm dev`, one uncompressed file dropped on the window | shown, after the configuration change above |

The renderer build grew from 599 kB to 9.1 MB, not minified. The start page loads 609 kB of script and style (599 kB before). The rest is loaded with the first study: the viewer (6.0 MB), its worker (0.5 MB) and the codecs.

Each guard was broken once, `e2e/viewer.spec.ts` was run, and the source was restored.

| Broken guard | Failing test |
|---|---|
| An older load may draw | `never shows a series that a later one has overtaken` |
| Closing does not clear the caches | `drops the images when the study is closed or replaced` |
| A file that arrives late is kept | `drops the images when the study is closed or replaced` |
| Another window replaces the file's | all nine |
| The unsupported UID is not named | `says why an image cannot be shown, and shows the next one` |
| Short pixel data is drawn | `says why an image cannot be shown, ...`, both `fits both sizes ...` |
| The image area is never hidden | `never shows a series ...`, `says why an image cannot be shown, ...` |

Screenshots, from synthetic files (a drawn chest slice), each looked at:

- [Light 1440x900](../screenshots/M2-1/viewer-light.png)
- [Dark 1024x700](../screenshots/M2-1/viewer-dark-1024.png)
- [An image that cannot be shown](../screenshots/M2-1/error.png)

The first was compared with frame 1 of the recording.

## Differences from the recorded screens

- No pointer value line under the playback bar; it comes when pointing works. No right panel, so the centre column is wider.
- Every control of both bars is disabled.
- The preset box, the slider and its handle are the platform's own. Fit and Clear are as high as the other buttons.
- The text of the active tool is a darker blue.
- No thumbnails in the series panel.

## Not tested

- Windows and CI, a packaged application, and a real GPU.
- Compressed syntaxes in the viewer; only the codec test decodes them. A compressed file in `pnpm dev`.
- Colour images, a VOI LUT sequence, the sigmoid VOI function, a modality LUT, big endian and multi-frame files.
- Image orientations other than none.
- A real scanner's file, a very large image, memory over a long session.
- A screen reader.

## Plan review

Pending.

## Code review

Pending.
