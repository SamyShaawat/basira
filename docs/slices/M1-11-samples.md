# M1-11 Sample studies

APP-04, PT-93. The studies also serve VIEW-11 later (series to show as thumbnails); this slice does not implement it. It is built on [M1-6](M1-6-local-files.md).

## Scope

In: our own TypeScript code that computes the sample studies in memory when asked (`sampleStudies()`), and opening them in the application. No DICOM file is committed or written to disk, and running it needs no Python. No new dependency.

"Open sample study" (File menu, Open list, Help menu), the "Open the sample study" button of the start page banner and the "Try the sample studies" card open all three studies.

Out: showing images and thumbnails (other slices), the guided tour.

## Opening

| Decision | Reason |
|---|---|
| The studies are computed in the reading process of M1-6, on a request for samples in place of chosen paths | Cancel, the 10 s silence limit, a crash and "only a successful open replaces the study" hold as for files. Main and the page stay free |
| Their headers are read and grouped by the same code as files | No second list of studies to keep right |
| The reading process sends the bytes with its result; main keeps them in the map of the open study, and `dicom:` serves them from there | Nothing is written to disk. They go on close and on replacement, like paths |
| The result carries `sample: true` | The top bar says "Sample study · synthetic CT, X-ray and MRI" for every series, without guessing from names |
| The first series selected is the one with the most images in the first study | The recorded screen. Opening files still selects the first series |
| The progress dialog opens at once and says "Preparing the sample studies" | There is no file count to show |

| Images stay ordered by position along the slice normal; if the first then has a larger Instance Number than the last, the direction turns, and images in one place stay in the order of their numbers. Files and samples alike; this changes the order rule of [M1-6](M1-6-local-files.md) | The CT starts at the top of the chest as "Image 1 of 12", as recorded, and the MR at the midbrain |

No screen is added. The recorded frames 1 and 127 are the design, so there is no wireframe.

| Study | Date | Series | Images |
|---|---|---|---|
| CT chest (synthetic sample) | 2026-01-12 | Scout (CT, localizer) | 1, 512 x 512 |
| | | Axial chest 5 mm (12 key levels) (CT) | 12, 512 x 512, 0.78125 mm pixels |
| Chest X-ray PA and lateral (synthetic sample) | 2026-01-05 | Chest PA, Chest lateral (DX) | 1 each, 1024 rows x 880 columns |
| MRI brain (synthetic sample) | 2025-11-20 | Axial T2 (MR) | 6, 384 x 384, every 14 mm from the midbrain to near the vertex |

Patient name `SAMPLE^SYNTHETIC`, patient ID `SAMPLE`, Burned In Annotation `NO`, and an image comment and derivation text saying the image is computed and shows no patient. UIDs are fixed numbers under `2.25`. Files are Part 10, Explicit VR Little Endian, 12 217 742 bytes in total. CT opens at W 1700 L -200, with W 400 L 40 as a second pair.

The axial CT imitates a contrast scan. Values before noise, in HU: air in lung -865, fat about -100, chest wall muscle 55 to 66, heart muscle 90, liver 110, spleen 120, blood in the heart and large vessels about 180 (165 to 180 in the chambers), bone 210 to 720.

## Impact

The generator is the folder `apps/desktop/src/core/samples` (`index.ts`, `dicom.ts`, `raster.ts`, `chest.ts`, `brain.ts`). It imports only itself, as the import rules require for `core`; `indexer/read.ts` is its one caller in the application.

IPC contract: new channel `study:open-samples`, no arguments, refused from another origin or with any argument. The bridge gains `openSamples()`, which returns the same `OpenResult`; a `done` result may carry `sample: true`. No API, MCP or database change; CSP, sandbox and the network lock are unchanged.

| Changed | Callers searched |
|---|---|
| The reading process takes `IndexRequest` (paths or `'samples'`) through `index()`; `indexPaths` is unchanged | `indexer/index.ts`, the only entry of the process; `test/open.test.ts` still calls `indexPaths` |
| The result of the reading process may carry `files` (name to bytes) | `main/open.ts` |
| `studySession().path()` is now `source()`: a path or bytes | `main/index.ts`, `test/open.test.ts` |
| `handleProtocols` serves a path or bytes | `main/index.ts` |
| `Bridge` | `preload/index.ts`, `renderer/App.tsx`; `e2e/isolation.spec.ts` lists its functions |
| `OpenResult` | `renderer/App.tsx`, `renderer/Dialog.tsx`, `main/open.ts` |
| `StartPage` and `Progress` props | `renderer/App.tsx` |
| `choose`, `fetchInstance`, `indexer` and the net log check moved to `e2e/app.ts` | `e2e/open.spec.ts`, `e2e/samples.spec.ts` |

`e2e/shell.spec.ts` no longer expects the sample entries to be disabled.

One anatomical chest model is used twice: the axial images cut it, and the scout and both radiographs are line integrals through it. One exception: the lung vessels and bronchi of the axial images are trees drawn level by level, so that each slice shows continuous branches; the radiographs use separate three dimensional trees. The brain is drawn level by level. Noise and shapes come from fixed seeds.

## Ground truth: the nodule

A round nodule in the right lung, in the file `ct-1-2-05.dcm`, the 5th of the 12 images.

| Property | Value |
|---|---|
| Centre in patient coordinates (LPS, mm) | x -74.609375, y -8.984375, z 32 |
| Centre pixel, 0-based | column 160, row 244 |
| Diameter | 8 mm |
| Value before noise | 30 HU |

The exported constant `NODULE` holds these. Measured on the stored pixels with pydicom: mean within 3 mm of the centre 12 HU, mean of the ring from 5.5 to 7.5 mm -884 HU, equivalent diameter of the area above -400 HU within 7 mm 7.9 mm. Noise and the small blur of the reconstruction explain the difference from 30 HU.

## Test plan

Opening: `test/samples.test.ts` runs the request through the session and the function the reading process runs (3 studies, 5 series, 21 instances, ids only, bytes kept and dropped on close and replacement, a crash and a cancel keep the open study). `e2e/samples.spec.ts`: each of the five entries; names, dates, counts and first selection; the top bar mark for other series and after opening a file; the 21 served images equal to the generator's; 404 after replacement and close; no DICOM file or sample content in the user data folder and no connection in the net log; Cancel, a killed process and a live window while preparing; refused calls.

Generator: Vitest, `apps/desktop/test/samples.test.ts`: study, series and image counts; unique UIDs; DICM magic and a strict parse (tag order, even lengths, decimal strings of at most 16 characters); pixel length is rows x columns x 2; no name of a person; nodule tissue at the centre and lung around it; blood brighter than liver and chest muscle below both; two runs give the same bytes.

## Results

### Opening in the application

Run on Linux on 2026-12-26, hidden under `xvfb-run`.

| Check | Result |
|---|---|
| `pnpm install --frozen-lockfile` | pass |
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 146 tests in 9 files |
| `pnpm e2e`, two runs with 3 workers | pass, 69 tests each time |
| `pnpm contracts:check`, `pnpm licenses:check` | pass |
| markdownlint, links, README, parity, secret and no-DICOM checks, `git diff --check` | pass; Markdown lint leaves out the ignored `.venv` and `node_modules` folders |

PT-93: passed, as `e2e/samples.spec.ts`, with no server configured. The images are computed and served; showing them is not part of this slice.

Each guard was broken once, the unit tests and `e2e/samples.spec.ts` were run, and the source was restored.

| Broken guard | Failing tests |
|---|---|
| Close keeps the bytes | unit `goes through the helper...`; e2e `dicom: serves the generated bytes...` |
| No `sample` mark in the result | unit `goes through the helper...`; e2e `each of the five entry points...`, `keeps the sample mark...`, `writes no file...` |
| `study:open-samples` takes any payload | e2e `refuses the samples call...` |
| Main computes the studies itself | e2e `Cancel while preparing...` |

CI on Windows once failed in the older crash test of `e2e/open.spec.ts` (`kill ESRCH`). The reading process of the previous open can stay in Electron's process list for a moment after that open has finished (seen for a few milliseconds on Linux), so the test now waits until none is listed before it starts the reading it kills. Not run again on Windows.

![The application with the sample studies open: three studies in the series panel, the axial chest series selected, and the top bar reading Sample study](../screenshots/M1-11/open.png)

Compared with frame 1 of the recording: no thumbnails, image, tool bar, playback bar or right panel yet; the product name, the model button and the panel hint are ours, as in M1-6.

Not tested: Windows, CI, a packaged application. The Cancel test depends on the preparation taking longer than a key press (about 1.3 s here); on a much faster machine it would fail, not pass wrongly.

### Generator alone

Run on Linux, 2026-12-26, Node 26.15.0 unless said otherwise.

- `pnpm lint`, `pnpm typecheck`, `pnpm test` (115 tests in 8 files, 6 of them the sample tests), `pnpm e2e` (49 passed), `pnpm contracts:check` and `pnpm licenses:check` passed, as did Markdown lint, the link, README, parity, secret and no-DICOM checks and `git diff --check`. The secret scan covers committed history only.
- Each guard was broken once, the sample test failed, and the source was restored: one MR level removed (counts); magic changed to `DICX` (the whole file fails); Rows one too large (pixel length); another patient name; nodule not drawn; nodule of 16 mm; blood at 40 HU (contrast); a random seed in the brain (same bytes); decimal strings not rounded (parse, `-114.89999999999999`).
- Three unused items were removed (an `export` and two parameter defaults). SHA-256 of all 21 files was the same before and after.
- Time to generate all studies in a fresh Node process, 12 runs on an Intel i7-10750H: median 1.31 s, maximum 1.41 s; counted from process start, median 1.39 s, maximum 1.50 s. Target: at most 1.5 s. The load average was about 2 from other programs.
- pydicom 3.0.2 with strict reading read every element and decoded the pixels of all 21 files. Study, series and instance UIDs: 3, 5 and 21 unique. CT and MR slices share orientation and spacing in each series, are centred on x 0, y 0, and step down the CT by 22 or 23 mm and up the MR by 14 mm. The nodule values above were measured again and are the same.
- A contact sheet of the 6 MR and 12 CT levels was looked at. The MR levels run from the midbrain to the high convexity near the vertex; none shows the orbits.
- The picture below matches the current output (chest PA, CT image 8 in W 1700 L -200, MR image 3; grey values differ by rounding only).

![Three computed sample images side by side: a PA chest radiograph, an axial CT slice of the chest at heart level and an axial T2 MR slice of the brain with the lateral ventricles](../screenshots/M1-11/samples.png)

Not run: Windows, any DICOM conformance validator (none is installed), opening the files in Cornerstone or another viewer. "Same bytes" was checked in one Node version only; `Math` functions may round differently in another engine.

## Limits of the images

They are teaching and test pictures and would not pass as scans.

- CT: organs are flat with smooth outlines and little internal texture; the heart chambers look like overlapping round shapes; lung vessel trees are too regular and end at a similar distance from the chest wall, with small bronchus rings spread evenly; liver and stomach are smooth shapes; fissures are faint straight lines.
- Radiographs and scout: the closest to real films. Ribs are still too even with round ends, the spine is a repeated shape, the diaphragm is soft and bowel gas is faint.
- MR: all six read as T2 brain. Grooves are more uniform than real ones, the deep structures are flat shapes with sharp edges, the vessels are evenly sized black dots, and the chewing muscles are plain dark patches. There is no level with the orbits or the cerebellum.

## Plan review

The plan was made by the session that delegated the task. No separate reviewer.

## Code review

The application code and the generator were read by the session that planned the task, not by the writer. One finding: the chest CT started at its lowest slice. Fixed by taking the direction of the order from the instance numbers.
