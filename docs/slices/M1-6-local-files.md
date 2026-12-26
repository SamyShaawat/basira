# M1-6: local files for the session

Covers IMP-02, IMP-03, IMP-04, IMP-05, IMP-06 and IMP-10, and IMP-01 and APP-07 in part.

The recorded screens are the design (owner, 2026-12-26). Frames 1, 84 and 122 to 126 were used.

## Scope

In: Open folder (menu, Ctrl+O, Open list, start card), files and folders dropped on the window, reading with progress and Cancel, studies and series in the left panel, the messages for nothing found, a failed open and skipped files, Close study, the start page with a way back, and `dicom://instance/<id>` for the open study.

Out: showing images, thumbnails (next slice), the tool bar and the right panel, DICOMDIR, sample studies, Open recent.

## Decisions

| Decision | Reason |
|---|---|
| Paths stay in main. The page gets random ids, descriptions, patient name, date, modality and file names of skipped files | The renderer is not trusted with the file system |
| There is no "open files" dialog; single files are opened by drop | The recorded application has none |
| The preload turns dropped `File` objects into paths (`webUtils.getPathForFile`). A `File` made by script has none | The page cannot name a path |
| Reading runs in a utility process, one per open, ended afterwards. Silence for 10 s ends it | A file that crashes or hangs the parser cannot take main down |
| Cancel kills the helper | No further file is read, and no cooperation is needed |
| DICOM means `DICM` at byte 128. Files without the preamble are skipped as not DICOM | IMP-04 asks for detection by content; guessing raw data sets would accept arbitrary files |
| Symbolic links are never followed, a chosen or dropped one included. They are listed as skipped | No loops and no way out of the chosen folder |
| Only the header is read: 64 KiB, then four times as much until the pixel data is reached | Large folders stay quick |
| Instances are ordered by position along the slice normal when the whole series shares one orientation, else by Instance Number | Positions of different planes cannot be compared |
| Studies are listed newest first, series by Series Number | The order of the recorded screen |
| A second file with the same SOP Instance UID is skipped | One image, listed once |
| Only an open that yields an image replaces the open study | IMP-10 |
| `dicom:` serves a path only while it is a regular file of at most 2 GiB | A link, folder or pipe put there later is not read |
| Messages are native modal `<dialog>` elements | The window behind is inert and focus returns by itself |
| The status bar shows no path | Approved difference: a path can hold names |
| The status bar counts the images of the selected series | The recorded screen. APP-07 says the images of the study; to be settled with the viewer |
| `dicom-parser` 1.8.21 (MIT) is now a direct dependency | It was already installed through the image loader |

## Limits

All are in `apps/desktop/src/core/limits.ts`.

| Limit | Value |
|---|---|
| Files examined in one open | 20,000 |
| Directory entries looked at | 100,000 |
| Folder levels | 16 |
| Size of one file | 2 GiB |
| Header of one file | 16 MiB |
| Silence before the helper is stopped | 10 s |
| Skipped files listed (the count stays exact) | 1,000 |
| Characters of one shown text | 256 |

- Character sets: the default repertoire, ISO_IR 100, 192, 144 and 127 are decoded. Others, and code extensions (ISO 2022), show only their ASCII part.
- Deflated files are skipped. A multi-frame file counts as one image. A DICOMDIR file inside a folder is listed as holding no image.
- Damaged pixel data is found only when the image is shown, except a file shorter than its stated pixel data.
- A file that changes after the open is served as it is then. A very slow drive could reach the 10 s limit.

## Impact

- IPC contract: new channels `study:open-folder`, `study:open-dropped`, `study:cancel`, `study:close` and the event `study:progress`. The bridge gains `openFolder`, `openDropped`, `cancelOpen`, `closeStudy` and `onProgress`; `e2e/isolation.spec.ts` lists them.
- `handleProtocols` gains the lookup of the open study; its only caller is `main/index.ts`. Unknown ids are still 404, so `isolation.spec.ts` and `codecs.spec.ts` are unchanged in this.
- `import-rules.js`: `indexer` may import only `indexer`, `core` and `shared`, and `renderer`, `preload` and `core` may not import it.
- `e2e/shell.spec.ts`: Open folder and its card are now enabled; the contrast measure moved to `e2e/app.ts`.
- The start page hint no longer mentions DICOMDIR.
- App shortcuts and menu keys are registered in a layout effect, so that a key pressed as the window appears is not lost. No shortcut acts while a dialog is open.
- No API, database or MCP change. CSP, sandbox and the network lock are unchanged.

## Test plan and results

Test files are built as bytes by `test/dicom.ts` into temporary folders; none is committed.

- `test/open.test.ts`: order, grouping, repeats, character sets, plain text, header reading, every skip reason, links and pipes, the limits, the open study after success, failure and cancel, and a silent or ended helper (fake process and fake timers).
- `e2e/open.spec.ts`: nesting and renamed files, the skip summary and its keyboard behaviour, empty and text-only folders, cancelled and failed opens, a link loop, real drops of folders and files through the DevTools protocol, progress and Cancel with 8,000 files, a killed helper, hostile text, `dicom:` before and after replacement and close, no path in what the page gets, the start page and Close study, both sizes and themes with contrast, refused IPC calls, and a network log without any connection. The folder dialog is answered by replacing `dialog.showOpenDialog` in main.

Run on Linux on 2026-12-26, hidden under `xvfb-run`.

| Check | Result |
|---|---|
| `pnpm install --frozen-lockfile` | pass |
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 137 tests |
| `pnpm e2e`, three runs one after another | pass, 63 tests each time |
| markdownlint, links, README, parity, secret and no-DICOM checks, `git diff --check` | pass |
| `pnpm contracts:check`, `pnpm licenses:check` (with `dicom-parser`) | pass |

An earlier run, before this verification, once exited 1 with an empty log. It did not happen in the three runs; its cause is not known.

Each guard was broken once, `test/open.test.ts` and `e2e/open.spec.ts` were run, and the source was restored.

| Broken guard | Failing tests |
|---|---|
| The `DICM` prefix check (`not-dicom`) | unit `names why each file is skipped`; e2e `lists skipped files by name...`, `shows hostile text...` |
| Symbolic links followed (`stat` for `lstat`) | unit `does not follow links or open pipes`; e2e `does not follow a symbolic link...` |
| `publish` gives paths | unit `gives the page ids...`, `keeps the open study...`; e2e `dicom: serves the open study only...`, `closes the study...`, `opening and reading files connects nowhere` |
| A failed open replaces the study | unit `keeps the open study...`; e2e `dicom: serves the open study only...` |
| The drop handler opens nothing | e2e `opens dropped folders and files...` |
| `openDropped` takes any list | e2e `refuses open calls...` |
| No `helper.kill()` | unit `keeps the open study...`, `stops a helper that goes silent...`; e2e `shows progress, and Cancel...`, `a crash of the reading process...` |

Screenshots, from synthetic files, each looked at:

- [Study open, light 1440x900](../screenshots/M1-6/study-light.png)
- [Study open, dark 1024x700](../screenshots/M1-6/study-dark-1024.png): long descriptions end in an ellipsis; nothing overlaps.
- [Skipped files](../screenshots/M1-6/skipped.png)
- [Start page](../screenshots/M1-6/start-light.png), shown in the README: the drop hint changed.

The first was compared with frame 1 of the recording; the differences are below.

## Differences from the recorded screens

- No thumbnails, image, tool bar, playback bar, pointer value line or right panel yet; the centre says that images come later.
- The dark image area has rounded corners and a margin; the recorded one meets the tool bar.
- The model button says "No AI model", and the product name is Basira.
- The hint of the series panel and the message texts are ours. Dialogs have no window icon, minimise or maximise button.
- With several studies the top bar shows the description of the selected one, not one line for all.
- The status bar shows no path, and says "1 image", not "1 images".
- The progress panel, the skip summary and the cancel are ours.
- Without Segoe UI, Linux uses its own `system-ui` font.

## Not tested

- Windows and CI, a packaged application, and `pnpm dev`.
- The native folder dialog on a screen, and a drop from a real file manager.
- A hanging helper end to end (unit test only).
- A screen reader.
- Real DICOM files from scanners; only synthetic ones.
- Time and memory with very large folders.

## Plan review

There was no separate plan review.

## Code review

The source diff was read by a session that did not write it, on 2026-12-26. No defect found. Tests and styles were not reviewed line by line.
