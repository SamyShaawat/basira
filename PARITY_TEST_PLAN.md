# Parity test plan

Status: approved by the owner on 2026-12-26. Milestone M0 may start.

Date: 2026-12-26. "AI DICOM Reader" is a working title only.

## What "parity" means

| Meaning | Reference | Question answered |
|---|---|---|
| A: benchmark | OHIF Viewer v3.14.0 (MIT), behaviours observed locally (**Verified**, screenshots in `docs/reference/ohif/`) | Does our application offer the behaviour? |
| B: correctness | Ground truth of the synthetic phantom (`tools/phantom/README.md`) and NumPy reference calculations | Are the images and numbers right? |

Not claimed:
- Nothing about the original "AI DICOM Reader 1.1.0". Its features, UI and AI behaviour are **Unknown**; it was not run.
- No pixel-level or visual equality with OHIF. Our design is our own.
- No diagnostic or clinical validity.
- Nothing about OHIF behaviour that was not observed: AI features, Windows, real GPU performance, compressed transfer syntaxes, multi-frame, DICOMweb/PACS, light theme, animation timing, screen readers.

## Environments

| Environment | Use | Gap |
|---|---|---|
| Linux local (owner's machine: 12 threads, 22 GB RAM, GTX 1650 Ti, Wayland) | All suites, performance, real GPU | One GPU and one driver only |
| Linux CI | Unit, e2e, visual with software WebGL | No real GPU |
| Windows CI (GitHub Actions `windows-latest`) | Unit, e2e, visual with software WebGL, packaging | No real GPU, no interactive install check |
| Windows 11 with a GPU | Manual GPU, install and performance checks | Not available yet (**Unknown** whether one will be) |

OHIF observations so far: official image `ohif/app:v3.14.0` in Docker on 127.0.0.1 with only the local data source, Playwright 1.66.1
with Chrome headless, 1440x900, software WebGL (SwiftShader), Linux only (**Verified**).

## Test data

Only synthetic data or publicly licensed sets. For any external file: record source URL, licence and checksum, and check the licence before use.
No real patient data.

| Data | Purpose | Source |
|---|---|---|
| Phantom, 2 series x 80 slices, fictional patient | Most tests | `tools/phantom/make_phantom.py` |
| Invalid file (non-DICOM content, `.dcm` name), valid DICOM without extension | IMP-04, IMP-05 | To generate |
| Malformed and fuzzed files (truncated, wrong lengths, deep nesting, huge declared sizes) | NFR-SEC-02 | To generate |
| Implicit VR LE `1.2.840.10008.1.2`, Explicit VR LE `1.2.840.10008.1.2.1` | Uncompressed baseline | To generate from the phantom |
| RLE `1.2.840.10008.1.2.5` | VIEW-01 | To generate; pydicom can encode it (**Verified**, pydicom documentation) |
| JPEG-LS `.4.80` | VIEW-01 | To generate with pydicom and `pyjpegls` (**Verified**, pydicom documentation) |
| JPEG 2000 `.4.90` and `.4.91` | VIEW-01 | To generate with pydicom and `pylibjpeg-openjpeg` (**Verified**, pydicom documentation) |
| JPEG baseline `.4.50`, JPEG lossless `.4.57` and `.4.70` | VIEW-01 | pydicom does not encode these (**Verified**). Use an external encoder such as DCMTK (**Assumption**) or a licensed public set |
| Multi-frame series | VIEW-15 | To generate or licensed set |
| No pixel spacing | MEAS-11 | Phantom variant |
| Imager Pixel Spacing only (no Pixel Spacing), projection image such as DX or CR | MEAS-13 | To generate |
| Non-identity Rescale Slope and Intercept; signed and unsigned stored values (Pixel Representation 1 and 0) | VIEW-16 | Phantom variants |
| File window values differing from the presets, including several pairs; VOI LUT Function LINEAR, LINEAR_EXACT, SIGMOID | VIEW-16 | Phantom variants |
| VOI LUT Sequence without window values | VIEW-16 | To generate |
| MONOCHROME1 | VIEW-16 | To generate |
| Uneven slice spacing, mixed orientation, missing position | MPR-03 | Phantom variants |
| US and SC files with drawn text, `BurnedInAnnotation` YES, NO and absent | AI-04 | To generate, fictional text |
| 1,000 files; 512x512x300 series | Performance | To generate |
| Large grid of studies with varied patients, dates, modalities | LIB-02, LIB-03 | To generate, fictional |
| Self-written reference documents: a small set of PDF, TXT and Markdown files with invented content | RAG-01 to RAG-05 | To write (M7) |
| Encrypted PDF, broken PDF, scanned PDF without a text layer | RAG-01 | To generate (M7) |
| Self-written document containing prompt-injection text | RAG-06, MCP-02 | To write (M7) |
| Question set with known document, page and passage for each question, including questions with no answer in the set | RAG-05, RAG-07 | To write (M7) |
| Studies with a unique marker string in every identifier and free-text field, including measurement labels; some shared, some not; reference documents, some shared, some not, with marker strings in file name, title and path | MCP-03, MCP-04 | Phantom variants and self-written documents (M8) |

## Functional scenarios

"Not observed" means no observation of OHIF exists; the row is then tested against our expected result only.
Expected class: **Same**, **Different by design** (DbD), or "-" where there is nothing to compare.

| ID | Requirements | Steps | OHIF observed | Our expected result | Class |
|---|---|---|---|---|---|
| PT-01 | IMP-01, IMP-02 | Load files; load a folder with subfolders | "Load files" and "Load folders" buttons | All DICOM files listed, folders recursive | Same |
| PT-02 | IMP-03 | Drag files and a folder onto the window | Drop zone offers drag and drop (the drop itself not exercised) | Imported | Same |
| PT-03 | IMP-04 | Import DICOM without extension and non-DICOM named `.dcm` | Invalid `.dcm` not listed; extensionless not observed | Detection by content | Same |
| PT-04 | IMP-05 | Import 160 phantom files plus one invalid | 160 instances, no message about the skipped file | Summary lists the file and reason | DbD |
| PT-05 | IMP-05 | Import only the invalid file | Empty list "No studies available"; error only in console | Summary with the reason on screen | DbD |
| PT-06 | IMP-06 | Import 1,000 files, cancel midway | No loading state captured; cancel not observed | Progress shown, cancel works, database consistent | - |
| PT-07 | IMP-07, NFR-DATA-01 | Import, move files, reopen, relocate; checksum before and after | Not observed | Files marked missing, relocate restores, checksums unchanged, no copies | DbD |
| PT-08 | LIB-01 | Open study list | Columns Patient, Study Date, Modalities, Description, Accession, instance count | Same fields | Same |
| PT-09 | LIB-02 | Filter by each text field and date range; reset | Text filters, start/end date, Reset | Matching rows only | Same |
| PT-10 | LIB-03 | Sort by each column both ways | Each column sortable | Correct order | Same |
| PT-11 | LIB-04 | Select a study | Right preview with series modality, description, count | Series preview | Same |
| PT-12 | LIB-05, NFR-DATA-01 | Remove a study; restart | Row action menu seen; removal not observed | Gone from library, files untouched | - |
| PT-13 | VIEW-01 | Open one file per transfer syntax | Compressed syntaxes not observed | Renders; values match reference decode | - |
| PT-14 | VIEW-02, VIEW-03 | Drag window/level; apply each preset | Window Level default tool; presets Soft tissue 400/40, Lung 1500/-600, Liver 150/90, Bone 2500/480, Brain 80/40 | Drag changes values; presets exact | Same |
| PT-15 | VIEW-04, VIEW-07 | Zoom, pan, fit, reset | Zoom, Pan, Reset View tools | Works; reset restores initial state | Same |
| PT-16 | VIEW-05 | Wheel, arrow keys, Home, End, slider | Wheel and Down key moved 1/80 to 3/80; slider present | Each moves the expected slice | Same |
| PT-17 | VIEW-06 | Rotate, flip both ways, invert | Rotate Right, Flip Horizontal, Invert in menu; keys R, L, H, V, I | Correct transform and letters | Same |
| PT-18 | VIEW-08 | Check overlay on phantom | Date and description top left, W/L bottom left, instance and index bottom right, letters A top, R left | Same information and correct letters | Same |
| PT-19 | VIEW-09 | Choose layouts up to 3x3, drag series in | Common presets and custom grid picker seen | Grid as chosen | Same |
| PT-20 | VIEW-10 | Play, pause, change speed | Cine in menu; playback not observed | Plays in order | Same |
| PT-21 | VIEW-11 | Look at thumbnails; click one | Thumbnails 135x170, two per row, list toggle | Thumbnail per series, click loads | Same |
| PT-22 | VIEW-12 | Open tag browser, search by keyword and tag | Dialog with series select, slider, search; Tag, VR, Keyword, Value | Values match the file; search filters | Same |
| PT-23 | VIEW-13 | Export the viewport | Capture dialog, preview marked "Not For Diagnostic Use", optional warning | Image always carries "Not for diagnostic use" | DbD |
| PT-24 | VIEW-15 | Open a multi-frame file | Not observed | All frames scrollable | - |
| PT-25 | MPR-01 | Open MPR on the phantom | Three planes side by side | Three correct planes | Same |
| PT-26 | MPR-02 | Move crosshairs to the nodule | Coloured reference lines in 3 planes; Crosshairs tool | All planes follow within 1 voxel | Same |
| PT-27 | MPR-03 | Open MPR on each ineligible variant | Not observed | Clear message, no volume | - |
| PT-28 | MEAS-01 | Draw a length | Value in mm, listed with series and instance; tracking prompt | Value in mm, listed; no tracking prompt | DbD |
| PT-29 | MEAS-02, MEAS-03, MEAS-04, MEAS-05 | Draw angle, ellipse, rectangle; probe | Tools present in menus; results not observed | Values within tolerance | Same |
| PT-30 | MEAS-06 | Draw bidirectional and arrow note | Bidirectional and Annotation in menu | Works, listed | Same |
| PT-31 | MEAS-07 | Jump, rename, hide, delete | List with label and actions; jump, rename, hide not observed | All four work | Same |
| PT-32 | MEAS-08 | Measure, restart, reopen | Not observed | Same annotations and values | - |
| PT-33 | MEAS-09 | Export CSV | CSV action present; content not observed | CSV matches the list, formulas neutralised | Same |
| PT-34 | MEAS-10 | Undo and redo | Buttons and Ctrl+Z, Ctrl+Y listed | State restored | Same |
| PT-35 | MEAS-11 | Measure on the no-spacing variant | Not observed | Value in px marked "uncalibrated" | - |
| PT-36 | SET-01 | Change preferences, restart | Preferences dialog: language, hotkeys, Reset to Defaults, Cancel, Save | Kept after restart; reset works | Same |
| PT-37 | SET-02 | Assign a shortcut already in use | Editable hotkeys; conflict handling not observed | Conflict reported | Same |
| PT-38 | AI-12 | Fresh install | - | AI off, no request | - |
| PT-39 | AI-09 | Enter, test, remove a key | - | Stored per platform rules; removed completely | - |
| PT-40 | AI-01, AI-02, AI-03 | Ask about the view; inspect preview and fake provider | - | Preview equals payload; allowlist only | - |
| PT-41 | AI-04 | Send US, SC, `BurnedInAnnotation` YES and absent; black out an area | - | Strong warning, extra confirmation, blacked pixels in the PNG | - |
| PT-42 | AI-05, AI-06 | Stream, cancel; fake 401, 429, 5xx, timeout | - | Clear errors; one automatic retry only on 429/5xx before output | - |
| PT-43 | AI-07, AI-10 | Reopen history, delete it | - | Kept per study, deletable; every answer labelled AI-generated, not for diagnosis | - |
| PT-44 | AI-08 | Draft, edit, export before and after review | - | Export only after mark reviewed | - |
| PT-45 | AI-11 | Open the request log after sends and failures | - | Every request logged, from M7 with passage count and document ids when passages were used; no key, image or text content | - |
| PT-46 | NFR-PLAT-01 | Install, launch and run PT-01, PT-14, PT-28 from the package on Ubuntu 24.04+ x64 and Windows 11 x64 | Not observed (OHIF ran on Linux in Docker) | Installs and runs on both | - |
| PT-47 | APP-01 | Visit every screen and dialog, including empty and error states; restart | Dismissible "investigational use only" banner on the study list | "Not for diagnostic use" visible on every screen; cannot be dismissed or switched off | DbD |
| PT-48 | APP-02, NFR-DATA-01 | With studies, measurements, AI history and a stored key, also with reports, request log, preferences, application logs and database backups present (from M7 also reference documents; from M8 also an MCP access log and shared items), choose delete all data; cancel once, then confirm; restart | Not observed | Cancel changes nothing; confirmation names what goes; confirm removes library, measurements, AI history, reports, request log, key, preferences, logs and backups (from M7 also the document index; from M8 also the MCP access log and sharing marks); source and reference files keep checksums and paths | - |
| PT-49 | VIEW-16 | Open each grayscale variant; compare displayed values with the reference formulas | File window of the phantom shown as W 400, L 40; other cases not observed | Rescale, the file's window values or VOI LUT, MONOCHROME1 and signed and unsigned pixels displayed correctly | - |
| PT-50 | MEAS-13 | Measure a length and an area on the Imager Pixel Spacing only variant; list them, reopen, export CSV | Not observed | Every mm and mm2 value marked "at detector" in the viewport, list and CSV; never shown as plain calibrated | - |
| PT-51 | RAG-01 | Add PDF, TXT and Markdown files, plus the encrypted, broken and scanned PDFs | - | Good files indexed in place and processed locally; each failed file listed with the reason; no file copied or changed | - |
| PT-52 | RAG-02 | List documents; remove one; move one file and change another | - | Removal deletes the index text, never the file; missing and changed files marked | - |
| PT-53 | RAG-03 | Search for known terms with a network capture | - | Results show document, page and passage; zero requests | - |
| PT-54 | RAG-04 | Ask with the passage switch off, then on; remove one passage in the preview; send to a fake provider | - | Off: no passages. On: every passage shown in the preview; a removed passage is not sent | - |
| PT-55 | RAG-05 | Fake provider answers with a correct and an unknown citation; open a citation; ask a question with nothing relevant | - | Citation shows document and page and opens the passage; unknown citation flagged; the app says nothing relevant was found | - |
| PT-56 | RAG-06 | Add documents; ask about the prompt-injection document | - | Notice that this is for reference material, not patient documents; injected text treated as data, no action follows | - |
| PT-57 | RAG-07 | Run the question set against the index | - | recall@5 measured and recorded; target at least 0.8 (**Assumption** until measured) | - |
| PT-58 | MCP-01 | Fresh install; open the MCP screen; enable; copy the configuration into a real MCP client | - | Off by default; state and client configuration shown; notice that the client may forward what it reads to its own AI provider; the client connects | - |
| PT-59 | MCP-02 | List the tools; call each one | - | Only list shared studies, study details, measurements and reference search; no tool writes, deletes, opens a file by path or sends images | - |
| PT-60 | MCP-03 | Call with nothing shared; share one study and one document; call; revoke each; call again | - | Default none for studies and documents, each with its own share switch; only shared studies visible and MCP search covers shared documents only; sharing a document shows the notice; revoking takes effect on the next call | - |
| PT-61 | MCP-04 | Call every tool on the marker-string studies and shared documents; compare ids with the app's document list | - | Opaque ids and allowlisted fields only; no marker string from any identifier or free-text field. A search result is opaque document id, page and passage text, never file name, title or path; the app's document list shows the same id. Passage text is returned as written | - |
| PT-62 | MCP-05 | Call several tools, including a refused one; open the access log | - | Time, declared client name, tool, study ids and result recorded; no content | - |
| PT-63 | MCP-06 | Try from another machine, from a web page and as another local user | - | All fail; checks needing a second account or machine are "Not tested" when not run | - |
| PT-64 | MCP-07 | Planned for I7, after the baseline: configure a server and run a tool call | - | Server, tool and exact arguments shown and approved before the call; results treated as untrusted data; tool descriptions grant no permission | - |

AI-13, IMP-08, IMP-09, VIEW-14, MPR-04, MEAS-12, SEG-01, NET-01 and SET-03 belong to improvement milestones and get their own test rows there.

Reference documents and MCP come after v1.0 and are not part of its pass criteria: PT-51 to PT-57 belong to M7 (release v1.1), PT-58 to PT-63 to M8 (release v1.2), and PT-64 is the planned row for I7.

## Correctness (meaning B)

References are computed in NumPy from the stored pixels, never from the application.

| Item | Reference formula | Tolerance |
|---|---|---|
| Stored to displayed value | HU = stored x RescaleSlope + RescaleIntercept | Exact for lossless; lossy: tolerance set per file against a reference decode, recorded |
| Modality rescale | x = stored x RescaleSlope + RescaleIntercept, for signed and unsigned stored values | Exact |
| Window, LINEAR (default) | y = ymin if x <= c - 0.5 - (w-1)/2; y = ymax if x > c - 0.5 + (w-1)/2; else ((x - (c - 0.5)) / (w-1) + 0.5) x (ymax - ymin) + ymin; w >= 1. **Verified** (DICOM PS3.3 C.11.2.1.2) | Within 1 display level of 255 |
| Window, LINEAR_EXACT | y = ymin if x <= c - w/2; y = ymax if x > c + w/2; else ((x - c) / w + 0.5) x (ymax - ymin) + ymin; w > 0. **Verified** (DICOM PS3.3 C.11.2.1.3.2) | Within 1 display level |
| Window, SIGMOID | y = (ymax - ymin) / (1 + exp(-4 (x - c) / w)) + ymin. **Assumption**: the equation is given as PS3.3 Equation C.11-1, whose image was not read | Within 1 display level |
| VOI LUT Sequence | y = LUT[min(max(x - first mapped value, 0), entries - 1)], scaled from the LUT bit depth to the display range. Descriptor meaning and clamping **Verified** (DICOM PS3.3 C.11.2.1.1); the scaling is our definition | Within 1 display level |
| MONOCHROME1 | Displayed = ymax + ymin - y, so the minimum value is white after the VOI transform. **Verified** (DICOM PS3.3 C.7.6.3.1.2) | Exact relative to the MONOCHROME2 result |
| Length at detector | Same length formula with Imager Pixel Spacing; result labelled "at detector" | Error at most 1 image pixel; label present |
| Length | d = sqrt((dcol x sx)^2 + (drow x sy)^2) | Error at most 1 image pixel (1.4 mm on the phantom) |
| Angle | theta = acos(u.v / (\|u\| \|v\|)) on vectors in mm | 0.5 degree |
| ROI mean | mean of HU over the same pixel mask | Within 1 HU |
| ROI SD, min, max | Over the same mask; SD form (population or sample) fixed in M3 | SD within 1 HU; min and max exact |
| Ellipse and rectangle area | pi x a x b, or width x height, in mm | Within 2% |
| Probe | HU at the pixel | Exact |
| Presets | Defined width/level pairs | Exactly equal |
| MPR landmark | Nodule centre (-72, -20, 30) mm from grid centre | Within 1 voxel |
| Orientation letters | Derived from ImageOrientationPatient and view transform | Correct for axial, sagittal, coronal, flipped and rotated |

Endpoints for automated measurement tests are set by driving the pointer to known image coordinates.

## Visual regression

- Method: Playwright `toHaveScreenshot` against our approved wireframes and baselines, not OHIF pixels. Separate Linux and Windows baselines.
- UI chrome: `maxDiffPixelRatio` 0.01. Viewport pixels are masked here and tested separately with software WebGL.
- Sizes: 1440x900 and the 1024x700 minimum.
- Layout: header 48, left panel 280, right panel 340 (design values), each within 2 px of the specification.
- States: empty library, importing, import summary, study list, viewer, menus, dialogs, errors, MPR, consent, assistant.
- States after v1.0: reference documents (empty, adding, failed files, search results) and citations (M7); MCP settings and sharing notice, study share switch, document share switch and notice (M8).
- A baseline change needs a reviewed wireframe or a stated reason.

## Performance

Targets are **Assumptions** until measured in M0 on the owner's machine.

| ID | Requirement | Start and end | Cold / warm | Target |
|---|---|---|---|---|
| PF-01 | NFR-PERF-01 | Import of 1,000 local files: confirm to list complete | Both | Under 10 s |
| PF-02 | NFR-PERF-02 | Open an indexed series to first image drawn | Both | Under 1 s |
| PF-03 | NFR-PERF-03 | Slice change input to drawn, cached | Warm | Under 50 ms at p95 |
| PF-04 | NFR-PERF-04 | MPR command to usable, 512x512x300 | Both | Under 5 s |
| PF-05 | NFR-PERF-05 | Longest main-thread block during import | Both | No block over 200 ms |

Method:
- Packaged or production build, real GPU, no other heavy load; record machine, OS, versions and load.
- Cold: application restarted and OS file cache dropped where possible; if not dropped, say so. Warm: repeat in the same session.
- PF-01, 02, 04, 05: 10 runs, report median, p95 and maximum; the target applies to p95 (PF-05: maximum).
- PF-03: at least 200 slice changes, nearest-rank p95.
- "Drawn" is taken from the render-complete event, not canvas creation.
- Software-WebGL CI timings are trend only. The OHIF MPR figure seen earlier (canvases existed 257 ms after the click, software WebGL) is not comparable.

## Security and privacy

| ID | Requirements | Test | Pass |
|---|---|---|---|
| SP-01 | NFR-PRIV-01, AI-12, RAG-03 | Network capture of a full session with AI off, and with AI on before consent; from M7 including indexing and searching reference documents | Zero requests, from M7 also for indexing and searching documents. Exempt: the key test that the user starts (AI-09), which carries no study data |
| SP-02 | NFR-PRIV-01, AI-02 | Capture after consent; fake provider | Only the configured provider; payload equals preview byte for byte |
| SP-03 | NFR-PRIV-01 | Search for telemetry and update checks in capture and configuration | None |
| SP-04 | AI-03 | Phantom with marker strings in name, ID, dates, UIDs, descriptions, institution | No marker in any automatic payload |
| SP-05 | NFR-SEC-01 | From the renderer: Node access, remote load, navigation, new window, arbitrary path via `dicom:` | All refused |
| SP-06 | NFR-SEC-01 | IPC with unknown sender, bad payload, unknown id | Rejected |
| SP-07 | NFR-SEC-02 | Malformed and fuzzed corpus | No crash, no freeze, reason reported |
| SP-08 | AI-09, AI-11 | Search logs, database, settings and renderer memory snapshot for the key; repeat with `basic_text` backend | Key absent; not persisted with `basic_text` |
| SP-09 | NFR-DATA-01 | Checksums and modification times of all source files around the whole suite | Unchanged |
| SP-10 | MCP-04 | Capture all MCP output, including errors, for studies with a marker string in every identifier and free-text field, and shared documents with a marker in file name, title and path | No marker string. Passage text of a shared document is returned as written (stated residual risk) |
| SP-11 | MCP-03 | Request unshared studies and documents by listing, search and guessed id; revoke and call again in the same client session | Unshared studies and documents invisible; revoking works on the next call |
| SP-12 | MCP-02 | Enumerate the tools and call unknown and write-like names; compare database and source file checksums | No write tool exists; nothing changes except the access log |
| SP-13 | MCP-01, MCP-06 | With MCP off and on: scan from another machine; send a request from a web page; try as another local user. For the HTTP fallback also a missing or wrong token and a foreign Origin | Unreachable from another machine; web page request rejected; other users cannot use it. Checks needing a second account or machine are "Not tested" when not run |
| SP-14 | RAG-06 | Use the prompt-injection document through the assistant (fake provider) and through MCP search | Injected text causes no action |
| SP-15 | RAG-04, AI-02 | Capture the request with passages, some removed in the preview | Passages sent equal the preview byte for byte |
| SP-16 | RAG-01, NFR-SEC-02 | Malformed, encrypted, very large and many-page PDFs | No crash or freeze; size, page and time limits hold; no network; reason listed |

## Accessibility (NFR-A11Y-01)

| ID | Requirements | Test | Pass |
|---|---|---|---|
| AX-01 | NFR-A11Y-01 | Complete import, open, scroll, preset, measure, list actions and consent with keyboard only | All possible, no focus trap |
| AX-02 | NFR-A11Y-01 | Focus visibility and order in each screen and dialog | Visible and logical |
| AX-03 | NFR-A11Y-01 | Automated accessibility checks of UI chrome | No serious violations |
| AX-04 | NFR-A11Y-01 | Contrast of text and controls | WCAG AA |
| AX-05 | NFR-A11Y-01 | Names, roles and state of controls; status messages announced | Present |

Drawing a measurement by keyboard needs a design decision in the M3 wireframes. Screen reader checks on real systems are manual; unrun ones are "Not tested".

## Linux and Windows matrix

| Suite | Linux local | Linux CI | Windows CI | Windows 11 real |
|---|---|---|---|---|
| Unit and core correctness | Yes | Yes | Yes | No |
| Electron e2e (PT rows) | Yes | Yes | Yes | Smoke |
| Visual | Yes | Yes (Linux baselines) | Yes (Windows baselines) | No |
| Security and privacy | Yes | Yes | Yes | Key storage check |
| Performance | Yes | Trend only | Trend only | Yes |
| Real GPU | Yes | No | No | Yes |
| Package install and run | deb and AppImage | Build | Build NSIS | Install and uninstall |
| OHIF benchmark | Yes | No | No | No |

The "Windows 11 real" column is "Not tested" until a machine exists.

## Report template

Header: date, commit, package versions, machine, OS, GPU, data checksums.

| Test ID | Requirements | Platform | Result | Evidence | Note |
|---|---|---|---|---|---|

Result values, and no others:

| Value | Meaning |
|---|---|
| Same | Behaviour matches the benchmark, or meets the expected result where there is nothing to compare |
| Different by design | Intentional difference, described in the note |
| Missing | Not implemented or does not work |
| Not tested | Not run; the note says why |

A failed correctness, performance or security check is recorded as Missing with the measured value in the note.

## Pass criteria for baseline v1.0

These cover M0 to M6. Baseline v1.0 contains no reference-document or MCP code, so PT-51 to PT-64 and SP-10 to SP-16 are not part of them.


1. Every P0 requirement has at least one row with result Same or Different by design on Linux and on Windows CI.
2. No P0 row is Missing. P0 rows that are Not tested are listed and accepted by the owner.
3. Every P1 requirement is Same or Different by design, or has a recorded blocker.
4. All correctness tolerances are met.
5. Security and privacy tests SP-01 to SP-09 pass.
6. Performance targets (as confirmed after M0) are met on the owner's machine.
7. Keyboard and contrast checks pass.
8. Visual tests pass on both baselines.
9. The report states what was not tested, and makes no claim about the original product.

## Pass criteria for M7, reference documents (v1.1)

1. PT-51 to PT-57 have result Same (meets the expected result) on Linux and on Windows CI. Rows that are Not tested are listed and accepted by the owner.
2. SP-15 and SP-16 pass, SP-14 passes for the assistant, and SP-01 passes including indexing and searching documents.
3. recall@5 is measured on the question set; a result under 0.8 is recorded with the decision taken.
4. The new screens pass the keyboard, contrast and visual checks.
5. The v1.0 criteria still pass.

## Pass criteria for M8, MCP server (v1.2)

1. PT-58 to PT-63 have result Same (meets the expected result) on Linux and on Windows CI. Rows that are Not tested are listed and accepted by the owner.
2. SP-10 to SP-13 pass, and SP-14 passes through MCP search. Checks needing a second account or machine are "Not tested" when not run.
3. The new screens and switches pass the keyboard, contrast and visual checks.
4. The v1.0 and M7 criteria still pass.

