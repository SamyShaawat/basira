# M1-11 Sample studies: generator

APP-04. The studies also serve IMP-05 and VIEW-11 later (files to open, series to show as thumbnails); this part implements neither. PT-93 is not run.

**The samples cannot be opened in the application yet. That needs M1-6.** No screen changes in this part.

## Scope

In: our own TypeScript code that computes the sample studies in memory when asked (`sampleStudies()`), and its tests. No DICOM file is committed and running it needs no Python. No new dependency.

Out: start page entry, loading into the viewer, the visible "sample" mark. The changelog has one line. The README and parity table are unchanged: nothing in them became untrue, and the Sample studies row stays "not done".

| Study | Date | Series | Images |
|---|---|---|---|
| CT chest (synthetic sample) | 2026-01-12 | Scout (CT, localizer) | 1, 512 x 512 |
| | | Axial chest 5 mm (12 key levels) (CT) | 12, 512 x 512, 0.78125 mm pixels |
| Chest X-ray PA and lateral (synthetic sample) | 2026-01-05 | Chest PA, Chest lateral (DX) | 1 each, 1024 rows x 880 columns |
| MRI brain (synthetic sample) | 2025-11-20 | Axial T2 (MR) | 6, 384 x 384, every 14 mm from the midbrain to near the vertex |

Patient name `SAMPLE^SYNTHETIC`, patient ID `SAMPLE`, Burned In Annotation `NO`, and an image comment and derivation text saying the image is computed and shows no patient. UIDs are fixed numbers under `2.25`. Files are Part 10, Explicit VR Little Endian, 12 217 742 bytes in total. CT opens at W 1700 L -200, with W 400 L 40 as a second pair.

The axial CT imitates a contrast scan. Values before noise, in HU: air in lung -865, fat about -100, chest wall muscle 55 to 66, heart muscle 90, liver 110, spleen 120, blood in the heart and large vessels about 180 (165 to 180 in the chambers), bone 210 to 720.

## Impact

New folder `apps/desktop/src/core/samples` (`index.ts`, `dicom.ts`, `raster.ts`, `chest.ts`, `brain.ts`) and `apps/desktop/test/samples.test.ts`. No existing file changes and nothing calls the module yet. It imports only itself, as the import rules require for `core`. No API, IPC, MCP or database change.

One anatomical chest model is used twice: the axial images cut it, and the scout and both radiographs are line integrals through it. One exception: the lung vessels and bronchi of the axial images are trees drawn level by level, so that each slice shows continuous branches; the radiographs use separate three dimensional trees. The brain is drawn level by level. Noise and shapes come from fixed seeds.

## Ground truth: the nodule

A round nodule in the right lung, on CT image 5 (`ct-1-2-05.dcm`).

| Property | Value |
|---|---|
| Centre in patient coordinates (LPS, mm) | x -74.609375, y -8.984375, z 32 |
| Centre pixel, 0-based | column 160, row 244 |
| Diameter | 8 mm |
| Value before noise | 30 HU |

The exported constant `NODULE` holds these. Measured on the stored pixels with pydicom: mean within 3 mm of the centre 12 HU, mean of the ring from 5.5 to 7.5 mm -884 HU, equivalent diameter of the area above -400 HU within 7 mm 7.9 mm. Noise and the small blur of the reconstruction explain the difference from 30 HU.

## Test plan

Vitest, `apps/desktop/test/samples.test.ts`: study, series and image counts; unique UIDs; DICM magic and a strict parse (tag order, even lengths, decimal strings of at most 16 characters); pixel length is rows x columns x 2; no name of a person; nodule tissue at the centre and lung around it; blood brighter than liver and chest muscle below both; two runs give the same bytes. No end-to-end test in this part because nothing in the app calls it; it comes with M1-6.

## Results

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

Pending.

## Code review

Pending.
