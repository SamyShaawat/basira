# Implementation plan

Status: approved by the owner on 2026-12-26. Milestone M0 may start.

Date: 2026-12-26. "AI DICOM Reader" is a working title only; another vendor uses that name.

## Principles

- Baseline v1.0 is defined by the requirement IDs, not by another product. The original product's features are **Unknown**; OHIF Viewer v3.14.0 is the functional benchmark.
- Every screen starts with an approved wireframe. Every slice ends with green gates.
- Slices are small, ordered and independently mergeable. An unfinished screen is not reachable from the UI.
- Risky technical questions are answered first, in M0.
- Source files are never changed. No patient data in the repository.
- Improvements (I1-I7) are never mixed into baseline slices.
- RAG (M7) and MCP (M8) come after v1.0. The baseline contains no RAG or MCP code, tables or settings; their tables arrive with their own migrations.
- Stack, structure and process boundaries are those of `system-architecture.md`. Compatibility of the chosen package versions is an **Assumption** until M0.

## Milestone overview

| Milestone | Goal | Depends on |
|---|---|---|
| M0 | Skeleton and spikes | Owner approval |
| M1 | Import and library | M0 |
| M2 | 2D viewer | M1 |
| M3 | Measurements | M2 |
| M4 | MPR | M2 |
| M5 | AI assistant | M2, M3 (measurement data for report drafts) |
| M6 | Hardening, accessibility, packaging, parity report: baseline v1.0 | M0-M5 |
| M7 | Reference documents (RAG): v1.1 | M5, M6 |
| M8 | MCP server: v1.2 | M3, M6, M7 |
| I1-I7 | Improvements | M6 (I7: M5, M8) |

M3 and M4 do not depend on each other and can swap.

```mermaid
graph LR
  M0 --> M1 --> M2
  M2 --> M3
  M2 --> M4
  M2 --> M5
  M3 --> M5
  M3 --> M6
  M4 --> M6
  M5 --> M6
  M5 --> M7
  M6 --> M7
  M3 --> M8
  M6 --> M8
  M7 --> M8
  M6 --> I1
  M6 --> I2
  M6 --> I3
  M6 --> I4
  M6 --> I5
  M6 --> I6
  M8 --> I7
  M5 --> I7
```

Priorities, as in `functional-requirements.md`:

- **P1:** APP-02, LIB-04, VIEW-10, VIEW-13, VIEW-15, MPR-02, MEAS-06, MEAS-09, MEAS-10, AI-07, AI-08, SET-02.
- **P2:** IMP-08, IMP-09, VIEW-14, MPR-04, MEAS-12, AI-13, SET-03, SEG-01, NET-01, RAG-01, RAG-02, RAG-03, RAG-04, RAG-05, RAG-06, RAG-07, MCP-01, MCP-02, MCP-03, MCP-04, MCP-05, MCP-06, MCP-07.
- **P0:** every other ID listed in M0-M6.

## M0: Skeleton and spikes

**Goal:** a secured empty application that builds and tests on Linux and Windows, with the main technical risks answered.

Requirements: NFR-SEC-01, NFR-PRIV-01

| Slice | Content |
|---|---|
| M0-1 | pnpm package, electron-vite, TypeScript, Vitest, lint, folder layout with the import rule enforced; phantom generator already in `tools/phantom` (spike S1) |
| M0-2 | CI on Linux and Windows: build, unit tests, one Playwright Electron launch test, phantom generation (S1, S7) |
| M0-3 | Process isolation: sandbox, contextIsolation, CSP, custom protocol, IPC sender and payload validation, blocked navigation and windows, no renderer network |
| M0-4 | Spike: Cornerstone3D loading through the custom protocol with web workers and WASM codecs under the CSP, one file per required transfer syntax (S2, S3). The implementer of this slice extends `tools/phantom` to generate those compressed test files; the encoders are an **Assumption** to settle here (S7) |
| M0-5 | Spike: SQLite (`node:sqlite` in the Electron runtime, else better-sqlite3); schema versioning, FTS5 available in the packaged runtime (S4) |
| M0-6 | Spike: hardware WebGL on the owner's Linux machine (NVIDIA, Wayland) and on Windows; first performance measurements (S5, S6) |

**Depends on:** owner approval of the documents. **Wireframes:** none (blank window).

**Exit criteria**

- CI green on Linux and Windows for the same commit.
- Security tests for isolation and IPC rejection pass; network capture of a launch shows zero requests.
- Each VIEW-01 transfer syntax decodes in the spike, or has a written fallback decision.
- FTS5 with `bm25` works in the chosen SQLite inside the packaged app.
- SQLite choice, package versions and GPU results are written down; performance targets confirmed or revised with the owner.

**Risks and fallback**

- Codecs or workers fail under the CSP or custom protocol: first fetch the bytes through `dicom:` and pass them to Cornerstone's `wadouri.fileManager.add`; if that also fails, register a small own image loader. Image bytes do not go over IPC. The CSP is not loosened beyond `wasm-unsafe-eval` without an owner decision.
- Package versions incompatible: pin older releases.
- No hardware WebGL on Wayland: run under XWayland and record it.

## M1: Import and library

**Goal:** open files and folders, index them in place, and find a study in a list.

Requirements: APP-01, IMP-01, IMP-02, IMP-03, IMP-04, IMP-05, IMP-06, IMP-07, LIB-01, LIB-02, LIB-03, LIB-04, LIB-05, NFR-SEC-02, NFR-DATA-01, NFR-PERF-01, NFR-PERF-05

| Slice | Content |
|---|---|
| M1-1 | Header mapping in `src/core` with unit tests, content-based DICOM detection |
| M1-2 | Database schema (study, series, instance) and migrations |
| M1-3 | Indexer utility process: open files and folders recursively, progress, cancel |
| M1-4 | Drop zone and drag and drop; app shell with the persistent "Not for diagnostic use" statement (APP-01) |
| M1-5 | Import summary with each skipped file and its reason |
| M1-6 | Study list with columns, sorting and filters |
| M1-7 | Series preview panel (text), remove from library |
| M1-8 | Missing files marked, relocate |
| M1-9 | Malformed and fuzzed file suite, indexing and main-thread timing |

**Depends on:** M0. **Wireframes:** empty library, import progress, import summary, study list with preview, missing files and relocate, remove confirmation.

**Exit criteria**

- The phantom plus one invalid file imports as 160 instances and the summary names the invalid file and reason.
- 1,000 local files index under 10 s; no main-thread block over 200 ms during import.
- Checksums of source files are identical before and after every import and remove test.
- The fuzz suite causes no crash and no UI freeze.

**Risks and fallback**

- Unusual headers or character sets: skip with a reason, add the case to the tests.
- Parser too slow or unsafe: restart the utility process per batch, or replace the parser behind the `src/core` mapping.
- Database holds identifiable data in clear text: user-only permissions; encryption depends on the owner's decision.

## M2: 2D viewer

**Goal:** read a series with the standard 2D tools.

Requirements: VIEW-01, VIEW-02, VIEW-03, VIEW-04, VIEW-05, VIEW-06, VIEW-07, VIEW-08, VIEW-09, VIEW-10, VIEW-11, VIEW-12, VIEW-13, VIEW-15, VIEW-16, SET-01, SET-02, NFR-PERF-02, NFR-PERF-03

| Slice | Content |
|---|---|
| M2-1 | Viewer shell and one stack viewport fed by the `dicom:` protocol |
| M2-2 | Correct grayscale (rescale, file window and VOI LUT, MONOCHROME1, signed and unsigned), window/level drag and presets |
| M2-3 | Zoom, pan, fit, rotate, flip, invert, reset |
| M2-4 | Scroll by wheel, keys and slider |
| M2-5 | Text overlay and orientation letters |
| M2-6 | Thumbnails and series switching |
| M2-7 | Grid layouts up to 3x3 |
| M2-8 | Compressed transfer syntaxes, one test file each, generated by `tools/phantom` as extended in M0-4 |
| M2-9 | Preferences, then editable shortcuts with conflict check |
| M2-10 | Tag browser with search |
| M2-11 | Cine, multi-frame |
| M2-12 | Export image with the "Not for diagnostic use" mark |

**Depends on:** M1; M0 codec spike. **Wireframes:** viewer at 1440x900 and 1024x700 (one side panel at a time below 1200 px, proposal), layout menu, preset menu, tag browser, preferences and shortcuts, export dialog, decode error state.

**Exit criteria**

- One test file per VIEW-01 transfer syntax renders with pixel values matching the reference decode (exact for lossless, within a stated tolerance for lossy).
- Grayscale test files (VIEW-16) show the expected values.
- Presets equal their defined values; orientation letters correct for flipped and rotated cases.
- First image under 1 s after opening an indexed series; cached slice change under 50 ms at p95.
- P0 requirements done; a P1 (VIEW-10, 13, 15, SET-02) left out has a recorded blocker.

**Risks and fallback**

- A codec gives wrong values: show a clear unsupported message rather than a doubtful image, and treat the syntax as a blocker to fix.
- Large multi-frame files exhaust memory: bounded cache, load frames on demand.

## M3: Measurements

**Goal:** measure, list and keep annotations.

Requirements: MEAS-01, MEAS-02, MEAS-03, MEAS-04, MEAS-05, MEAS-06, MEAS-07, MEAS-08, MEAS-09, MEAS-10, MEAS-11, MEAS-13

| Slice | Content |
|---|---|
| M3-1 | Length with statistics rules in `src/core` |
| M3-2 | Angle, ellipse, rectangle, probe |
| M3-3 | Calibration marking: no spacing gives px, "uncalibrated"; only Imager Pixel Spacing gives "at detector" |
| M3-4 | Measurement list: jump, rename, hide, delete |
| M3-5 | Save and restore between sessions (annotation table) |
| M3-6 | Undo/redo |
| M3-7 | Bidirectional and arrow note |
| M3-8 | CSV export |

**Depends on:** M2. **Wireframes:** tool menu, right panel Measurements tab (empty and filled), on-image labels, export dialog.

**Exit criteria**

- Against the phantom: length error at most 1 pixel (1.4 mm), angle at most 0.5 degree, ROI mean within 1 HU of a NumPy reference on the same mask, area within 2%.
- A file with only Imager Pixel Spacing shows every length marked "at detector".
- Restart restores every annotation with the same values.
- CSV export neutralises spreadsheet formulas in user text.

**Risks and fallback**

- Library statistics differ from the reference definition (edge pixels, SD form): compute statistics in `src/core` from the mask.
- Saved format tied to the library version: store own `data_json` schema and convert on load.

## M4: MPR

**Goal:** three orthogonal planes from a suitable series.

Requirements: MPR-01, MPR-02, MPR-03, NFR-PERF-04

| Slice | Content |
|---|---|
| M4-1 | Volume eligibility rules in `src/core` (spacing, orientation, slice count) with a clear message when not met |
| M4-2 | Axial, sagittal and coronal layout |
| M4-3 | Crosshairs |
| M4-4 | Landmark accuracy and timing tests |

**Depends on:** M2. **Wireframes:** MPR layout, loading state, "cannot build a volume" message, crosshairs.

**Exit criteria**

- Phantom landmarks within 1 voxel in all planes; orientation letters correct.
- Uneven spacing, mixed orientation and missing position each give the message, not a distorted volume.
- A 512x512x300 series is usable under 5 s.

**Risks and fallback**

- GPU memory limits (4 GB on the owner's machine): reduce volume resolution and say so on screen.

## M5: AI assistant

**Goal:** an optional assistant that sends only what the user has previewed and approved. It does not claim to detect or diagnose.

Requirements: AI-01, AI-02, AI-03, AI-04, AI-05, AI-06, AI-07, AI-08, AI-09, AI-10, AI-11, AI-12

| Slice | Content |
|---|---|
| M5-1 | Settings: off by default, key entry, test, remove, secure storage rules |
| M5-2 | Payload builder in `src/core`: metadata allowlist, image export without overlay, size cap, payload built and held by main; tested with a fake provider |
| M5-3 | Consent dialog showing the exact image and text |
| M5-4 | Burned-in text guard and blackout |
| M5-5 | Provider interface and Claude API adapter: streaming, cancel |
| M5-6 | Errors, the single automatic retry (SDK retries set to 0), request log |
| M5-7 | Labels on output, assistant panel for the current view |
| M5-8 | History per study, deletable |
| M5-9 | Report draft from notes and measurements, edit, mark reviewed, export text |

**Depends on:** M2; M3 for report drafts; owner decision on the provider. **Wireframes:** AI settings, consent dialog (normal and strong warning), blackout editor, assistant panel (empty, streaming, error), report editor, request log.

**Exit criteria**

- Network capture: zero requests with AI off; no study data before consent. The only request without a consent dialog is the user-started key test (AI-09).
- The payload received by the fake provider equals the preview byte for byte.
- No free-text DICOM field, name, date or UID appears in any automatic payload.
- Key never present in renderer, logs or database; with the `basic_text` backend it is not saved to disk.
- Every answer is labelled; an unreviewed report cannot be exported.

**Risks and fallback**

- Model answers read as diagnosis: fixed labels, system prompt limits, no detection wording in the UI.
- Burned-in text missed (no OCR): stronger warning and extra confirmation by rule; the user blacks out areas.
- No key or no approval: ship v1.0 with the assistant off and mark AI requirements "Not tested" against a real provider, or move M5 after the baseline if the owner decides so.

## M6: Hardening and baseline v1.0

**Goal:** an accessible, packaged application on both platforms with a parity report.

Requirements: APP-02, NFR-A11Y-01, NFR-PLAT-01

| Slice | Content |
|---|---|
| M6-1 | Keyboard-only pass, focus, names, contrast fixes |
| M6-2 | Security review and fixes; full malformed-file and privacy tests |
| M6-3 | Visual baselines for Linux and Windows |
| M6-4 | AppImage, deb and NSIS packages; install, upgrade and uninstall checks |
| M6-5 | Licence notices, final product name, delete all application data (APP-02) |
| M6-6 | Full run of `parity-test-plan.md`, performance measurements and report |

**Depends on:** M0-M5. **Wireframes:** about dialog, first-run notice, delete-all-data confirmation, any screen changed by the accessibility pass.

**Exit criteria**

- The pass criteria for baseline v1.0 in `parity-test-plan.md` are met. RAG and MCP rows are not part of them.
- Packages install and run on Ubuntu 24.04+ x64 and Windows 11 x64.

**Risks and fallback**

- No Windows machine: automated CI results only; real GPU and install checks recorded as "Not tested" and the release is labelled accordingly.
- Unsigned packages raise operating system warnings: document it; signing is an owner decision.

## M7: Reference documents (RAG)

**Goal:** search the user's medical reference documents locally and let the assistant cite them.

Requirements: RAG-01, RAG-02, RAG-03, RAG-04, RAG-05, RAG-06, RAG-07

| Slice | Content |
|---|---|
| M7-1 | Add documents and extraction process: utility process with size, page and time limits, reasons for failures, reference-material notice |
| M7-2 | Search index and document list: FTS5 keyword ranking, list, remove, missing and changed marks; delete all data (APP-02) also clears the index |
| M7-3 | Passages in consent preview: per-question switch, remove a passage, payload rebuilt in main |
| M7-4 | Citations and "nothing found": citation check, open passage, relevance rule, request log fields |
| M7-5 | Retrieval quality measurement: fixed question set, recall@5, recorded decision on embeddings |

**Depends on:** M5 and M6. **Wireframes:** document list, add dialog with notice, failed files, search results, consent dialog with passages, answer with citations, passage view.

**Exit criteria**

- Network capture during add and search shows zero requests.
- The payload received by the fake provider equals the preview, including passages; a removed passage is absent.
- Unknown citations are flagged; broken, encrypted and scanned PDFs are listed with the reason.
- recall@5 is measured and recorded against the 0.8 target (Assumption).
- The RAG pass criteria in `parity-test-plan.md` are met; release v1.1.

**Risks and fallback**

- Keyword search misses synonyms or Arabic questions over English documents: state it on screen; add local embeddings only if RAG-07 misses its target.
- Malicious or huge PDF: separate process, limits, restart.

## M8: MCP server

**Goal:** an MCP client on the same machine can read shared studies and documents, without study identifiers.

Requirements: MCP-01, MCP-02, MCP-03, MCP-04, MCP-05, MCP-06

| Slice | Content |
|---|---|
| M8-1 | Transport spike: stdio from the packaged app with `--mcp` on Linux and Windows, else the HTTP fallback (S8) |
| M8-2 | Server with read-only tools and identifier allowlist |
| M8-3 | MCP settings, share switches per study and per document with notice, access log; delete all data (APP-02) also clears the log and share flags |
| M8-4 | Security tests with a real MCP client |

**Depends on:** M3, M6 and M7. **Wireframes:** MCP settings with notice and client configuration, share controls in the library and document list, document share notice, access log.

**Exit criteria**

- A real MCP client sees exactly the four tools and only shared studies and documents; revoking works on the next call.
- The marker-string test leaks no study identifier, file name or path through any result or error.
- Checks needing a second user account or machine are recorded as "Not tested" when not run.
- The MCP pass criteria in `parity-test-plan.md` are met; release v1.2.
- The transport decision is recorded with evidence from both platforms, or Windows is marked "Not tested".

**Risks and fallback**

- stdio from a packaged app fails (Windows, second process, single-instance lock, RunAsNode fuse are Assumptions): Streamable HTTP on 127.0.0.1 with a random token and Origin check, only while the app runs.
- The client forwards data to its own provider: notice when enabling, sharing off by default.
- A shared document holds patient information, returned as written: notice when sharing; residual risk.

## Improvement milestones (after the baseline)

Each has its own branch, its own wireframes and tests, and is marked "improvement".

| Milestone | Goal | Requirements | Depends on | Wireframes | Exit criteria | Main risk and fallback |
|---|---|---|---|---|---|---|
| I1 | 3D volume rendering, reference lines, sync | MPR-04, VIEW-14 | M4 | 3D layout, sync controls | Phantom landmarks correct; reference line within 1 voxel | GPU limits: lower quality preset |
| I2 | Segmentation | SEG-01 | M3 | Segmentation panel and tools | Volume of a phantom structure within a tolerance agreed at planning | Scope growth: brush and threshold only |
| I3 | Local AI endpoint | AI-13 | M5 | Provider settings | Works offline with an OpenAI-compatible endpoint; same consent flow | Local models weak or too large for 4 GB: state limits |
| I4 | DICOMweb/PACS | NET-01 | M1 | Server settings, remote study list | Query and retrieve against a local test server; network rule updated and tested | Credentials and TLS: separate security review |
| I5 | SR export, DICOMDIR, zip | MEAS-12, IMP-08, IMP-09 | M1, M3 | Export and import options | SR passes a validator; DICOMDIR and zip import with the same summary | Zip path traversal and size bombs: extract with limits |
| I6 | UI languages including right-to-left Arabic | SET-03 | M6 | Mirrored versions of main screens | No clipped text; image orientation and overlay letters unchanged by mirroring | Layout breakage: logical CSS properties from the start |
| I7 | MCP client | MCP-07 | M5, M8 | Server settings, tool approval dialog | Every call approved with exact arguments; hostile server test has no effect without approval | Malicious server: approval per call, results as untrusted data; local servers run with user rights, so say so |

## Risk register

| ID | Risk | Effect | Mitigation | Fallback | Where |
|---|---|---|---|---|---|
| R1 | Codecs or workers fail under protocol and CSP | No compressed images | M0 spike | Other loading path | M0 |
| R2 | Package versions incompatible | Build blocked | M0 spike | Pin older versions | M0 |
| R3 | WebGL problems (NVIDIA + Wayland, Windows drivers) | Slow or blank viewport | Test on real hardware | XWayland; documented limits | M0, M6 |
| R4 | Wrong pixel values or geometry | Misleading images or numbers | Ground-truth tests | Refuse with a message | M2-M4 |
| R5 | Malformed file crashes or hangs | Data loss of session | Separate process, fuzz tests | Per-file time and size limits | M1, M6 |
| R6 | Patient data leaves the machine | Privacy breach | Off by default, preview, allowlist, capture tests | Disable AI | M5 |
| R7 | Clear-text database | Exposure on a shared or lost machine | User-only permissions | Encryption if the owner requires it | M1 |
| R8 | Use as a medical device | Safety and legal | Persistent statement, no diagnostic claims | Do not release | All |
| R9 | Electron size, memory and update burden | Large install, security patching | Track releases | Accepted | M6 |
| R10 | Licence conflict (GPL code, assets) | Cannot distribute | Licence check per dependency and test file; no GPL code | Replace | All |
| R11 | Original behaviour stays unknown | Expectations mismatch | Say so in every report | Re-scope if a legitimate copy appears | M6 |
| R12 | No Windows hardware | Windows defects unseen | CI | Label as not tested | M6 |
| R13 | Instructions hidden in reference documents | Misleading answers | Passages previewed and marked as data; model has no tools | Switch references off | M7 |
| R14 | Malicious PDF | Crash or code execution in extraction | Separate process, limits, patched library | Accept TXT and Markdown only | M7 |
| R15 | Over-sharing through MCP, including patient text inside a shared document | Data reaches another provider | Off by default, per-study and per-document sharing, allowlist, notices, access log | Disable MCP | M8 |
| R16 | Another local process uses the MCP server | Unwanted reading | No port with stdio; token for HTTP | Disable MCP | M8 |
| R17 | Malicious MCP server | Data theft or harmful actions | Approval per call, untrusted results | Do not ship I7 | I7 |

## What needs the owner

Open questions (the same list as in `functional-requirements.md` and `system-architecture.md`):

| No. | Question | Needed before |
|---|---|---|
| 1 | AI in the baseline: Claude API first (own API key, requests cost money), a local model first, or no AI? | M5 |
| 2 | Product name. | M6 (before any release) |
| 3 | Database encryption at rest in v1? | M1 |
| 4 | Will real patient data ever be used, and under which rules and country? | M1 (design), before any real use |
| 5 | Is a Windows 11 machine with a GPU available, or is real GPU and install testing on Windows accepted as not done? | M0 spike, M6 |
| 6 | Should consent also be confirmed in a native dialog owned by the main process? It closes the risk of a compromised renderer confirming by itself and adds one click. | M5 |
| 7 | Should measurements appear on the image sent to the AI? As designed, only image pixels are sent, as windowed, zoomed, panned, rotated and inverted on screen. | M5 |
| 8 | Should Windows packages be code signed? This needs a certificate. Unsigned packages raise operating system warnings. | M6 |

Decided defaults, which the owner can change:

- MCP direction: the server comes first (M7), the client later (I7).
- Documents for retrieval: medical reference material only, not patient reports.

Owner actions:

| Action | Needed before |
|---|---|
| Approval of the six documents | M0: done 2026-12-26 |
| Wireframe approval per milestone | Each milestone |
| Own API key, entered by the owner in the application (never in chat, files or the repository) | M5 real-provider test |

## Definition of done

A slice is done when all gates in `workflow.md` are green: approved wireframe for visible changes, written plan, plan review,
small commits, independent code review, verification (tests and a run of the application), merge gates, and lessons recorded. Releases need the owner's permission each time.

A milestone is done when its slices are done, its exit criteria are met with recorded evidence, CI is green on Linux and Windows,
and its `parity-test-plan.md` rows have a recorded result.
