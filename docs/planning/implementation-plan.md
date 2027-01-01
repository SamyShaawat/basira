# Implementation plan

Status: approved by the owner on 2026-12-26. Milestone M0 may start.

Additions from the recorded session approved by the owner on 2026-12-26.

Build order changed by the owner on 2026-12-26: [reference parity](#reference-parity-first) comes first.

Date: 2026-12-26. Product name: Basira.

## Principles

- The typical DICOM viewer comes first, then the AI functions.
- Release v1.0 (M0 to M5) is the published feature set of the original, with on-site models in place of cloud providers and API keys, plus sign-in, study search and MPR, on synthetic data only. M6 onward adds the further orchestrator functions with retrieval and more MCP tools.
- Features of the original are **Verified (published)**, not tested. We claim only "matches published behaviour".
- **v1.0 (M0 to M5) is for synthetic data only. Real patient data needs M10 and the approval of the institute.**
- One slice is one pull request. Every screen starts with an approved design: the recorded screen for what it shows, otherwise a wireframe. Every slice ends with green gates.
- Development and tests use only synthetic data and a local test stack. No patient data or secrets in the repository.
- Risky technical questions are answered early.
- Source systems are never modified in v1.
- Improvements (I1 to I7) are never mixed into M0 to M10. I7 may start after M5 if the owner says so; it is also part of R6 below.
- Design and boundaries are those of `docs/architecture/system-architecture.md`.

## Milestone overview

| Milestone | Goal | Depends on |
|---|---|---|
| M0 | Foundations | Owner approval |
| M1 | Sign-in and study access | M0 |
| M2 | 2D viewer | M1 |
| M3 | Measurements | M2 |
| M4 | Multiplanar reconstruction | M2 |
| M5 | Orchestrator core | M2, M3 |
| M6 | Guideline retrieval | M5 |
| M7 | Reports and studies search | M5 |
| M8 | Report drafts | M3, M6, M7 |
| M9 | Image AI models | M5 |
| M10 | Hardening and pilot readiness | M0 to M9 |
| I1 to I6 | Improvements | M10 |
| I7 | Cloud provider settings | M5 and ADR 0019 accepted; after M10 unless the owner says otherwise |

```mermaid
graph LR
  M0 --> M1 --> M2
  M2 --> M3
  M2 --> M4
  M2 --> M5
  M3 --> M5
  M5 --> M6
  M5 --> M7
  M3 --> M8
  M6 --> M8
  M7 --> M8
  M5 --> M9
  M4 --> M10
  M8 --> M10
  M9 --> M10
  M10 --> I["I1 to I7"]
  M5 -. owner's OK .-> I
```

Priorities, as in `docs/requirements/functional-requirements.md`:

- **P1:** APP-03, APP-04, APP-05, APP-06, APP-07, VIEW-17, STU-05, IMP-08, VIEW-10, VIEW-13, VIEW-15, MPR-02, MEAS-06, MEAS-09, MEAS-10, SET-02, SET-04, ORC-09, ORC-12, ORC-13, RAG-07, FND-04, DRF-05, AUD-03, OPS-03, OPS-05, IMP-11, SET-05, SET-06, APP-09, ORC-15, ORC-17.
- **P2:** SRC-05, IMP-09, VIEW-14, MPR-04, MEAS-12, SET-03, SEG-01, ORC-16.
- **P0:** every other ID listed in M0 to M10.

## Reference parity (first)

Owner decisions (2026-12-26):

1. The first goal is that Basira has every screen and feature of the recorded reference application, looking and working the same, plus sign-in. This work comes before the institute features and before M0-8 (performance baseline).
2. The recorded screens are the approved design for what they show. Wireframes are still needed for screens that are not in the recording (for example sign-in) and for anything that differs.
3. The right panel has the reference's four tabs: Analyze, Observations, Chat and Summary. The separate Measurements tab is left out for now.
4. Our own name, code, icons, pictures, help and legal texts, and sample data stay, as in the clean-room rules. The already approved fixes to weak points also stay.

The epics are built in this order. Frame numbers refer to the [recorded evidence](../analysis/recorded-evidence.md).

| Epic | Content | Slices | Frames |
|---|---|---|---|
| R1 | Window and start page | M1-7, M1-8, M1-10, M1-11, M1-13, M2-11, R1-1 (new) | 1-5, 45, 82-84, 129-131 |
| R2 | Open studies from this computer | M1-6, M1-12, M1-14, R2-1 (new) | 36-43, 122-126 |
| R3 | Viewer | M2-1, M2-2, M2-3, M2-4, M2-6, M2-9, M2-12, M2-13, M2-14 | 6-12, 23-35 |
| R4 | Measurements on the image | M3-1, M3-2, M3-7, M3-8 | 20-22, 27 |
| R5 | Settings | M2-7, M2-15, M5-13, R5-1 (new), R5-2 (new), R5-3 (new) | 59-71 |
| R6 | AI analysis | M5-9, M5-10, M5-14, M5-16, I7, R6-1 (new) | 72-81, 85-89, 100-105 |
| R7 | Chat and summary | M5-4, M5-11 | 106-121 |
| R8 | Tour and help | M5-12, M5-15 | 44, 46, 47, 50-55, 90-99 |

New slices:

| Slice | Content |
|---|---|
| R1-1 | Keyboard shortcuts list |
| R2-1 | Series tree with thumbnails, taken out of M2-5, which keeps grid layouts |
| R5-1 | AI providers tab with stored keys and key test |
| R5-2 | Custom models tab |
| R5-3 | AI models keep themselves up to date |
| R6-1 | Connection to the local model with streaming and stop, in the desktop's main process (ADR 0019) |

After R1 to R8, sign-in and institute work continue in M1 to M10 with the slices that are left. Sign-in itself (M1-1) is part of the first goal and needs approved wireframes. Inside R1 to R8 the order of this table applies; the "Depends on" entries below apply to the slices that are left.

## M0: Foundations

**Goal:** a desktop and server skeleton that build, test and run against a local synthetic stack, with the main technical risks answered.

Requirements: OPS-04, NFR-SEC-01, NFR-PRIV-01

| Slice | Content |
|---|---|
| M0-1 | Desktop skeleton: pnpm workspace, electron-vite, TypeScript, Vitest, lint with import rules (S1) |
| M0-2 | Orchestrator skeleton: uv, FastAPI health endpoint, pytest, ruff, type check (S1) |
| M0-3 | Contracts: OpenAPI to TypeScript generation with a drift check |
| M0-4 | CI for both, secret scan, one Electron launch test: Windows runs unit tests, build and launch against fake services; container-based tests run on Linux (**Verified** in M0-4: the desktop builds, launches and passes its tests on a Windows runner) (S1) |
| M0-5 | Process isolation and network lock: sandbox, CSP, `dicom:` protocol, IPC validation, only main reaches the configured orchestrator and identity provider |
| M0-6 | Local test stack: Orthanc with phantom studies, Keycloak, PostgreSQL with pgvector, fake model endpoint, synthetic data only (S4) |
| M0-7 | Codec and Cornerstone spike under the CSP, one test file per transfer syntax; `tools/phantom` is extended to generate them (S2) |
| M0-8 | WebGL and performance baseline on a development machine (S3) |

**Depends on:** Owner approval (given 2026-12-26); M0-8 runs after R1 to R8. **Wireframes:** none (blank window).

**Exit criteria**

- CI is green on Linux and Windows for the same commit; container-based tests run on Linux only.
- Isolation and IPC rejection tests pass; a launch capture shows no connection beyond the configured orchestrator and identity provider.
- No secret is in the repository; services refuse to start without their secrets.
- The test stack starts offline with phantom data.
- Codec, WebGL and performance results are written down.

**Risks and fallback**

- Codecs fail under the CSP or protocol: use the loader fallbacks in the architecture; do not loosen the CSP without an owner decision.
- Version conflicts: pin older releases.

## M1: Sign-in and study access

**Goal:** a signed-in clinician finds and opens a study from the institute source, or local files for the session.

Requirements: APP-01, AUTH-01, AUTH-02, AUTH-03, AUTH-04, STU-01, STU-02, STU-03, STU-04, STU-05, SRC-01, SRC-02, SRC-03, IMP-01, IMP-02, IMP-03, IMP-04, IMP-05, IMP-06, NFR-SEC-02, NFR-DATA-01, NFR-PERF-05, AUD-01, AUD-02, APP-03, APP-04, IMP-08, APP-06, IMP-10, IMP-11

| Slice | Content |
|---|---|
| M1-1 | Sign-in and roles: OpenID Connect with PKCE, token validation, deny by default, admin and auditor separation |
| M1-2 | Connector core and DICOMweb connector: read-only search and retrieval with source permission checks and synthetic rules |
| M1-3 | Study search and results list with sort, filter and series preview |
| M1-4 | Study opening: instance proxy, `dicom:` protocol, progress, cancel, source errors |
| M1-5 | Encrypted temporary cache, lifetime, sign-out and idle lock |
| M1-6 | Local files for the session: open, drop, header parsing in a helper process, skip summary, nothing sent on open |
| M1-7 | App shell with the persistent "Non-Diagnostic Viewer — For Educational & Reference Use Only" statement |
| M1-8 | Malformed input suite, source-unchanged check and main-thread timing |
| M1-9 | Audit log: append-only table, record before answer, export |
| M1-10 | Start page: ways to open a study, drag hint, shortcuts link, notice |
| M1-11 | Sample studies: generate synthetic CT, MR and X-ray with our tools, bundle and open them |
| M1-12 | DICOMDIR: open a media set, list absent files, keep references inside the media folder |
| M1-13 | Menu bar: File, View, Analyze and Help with keyboard access to the main commands |
| M1-14 | Failed opens keep the open study and give the reason; recent list for the session |

**Depends on:** M0. **Wireframes:** sign-in, start page, study search and list, series preview, loading and source errors, locked screen, local file summary, sample studies, menu bar, failed open message, open recent list.

**Exit criteria**

- A user without permission sees neither the study nor its data.
- Every access to patient data has an audit entry; the application cannot alter entries.
- After sign-out or a killed process no readable patient data is on disk.
- The phantom study opens from the test server; test server data is unchanged.
- Fuzzed files and responses cause no crash or freeze.

**Risks and fallback**

- Source offers only a service account (open question 6): it stays disabled without an authoritative per-user permission feed. Gate before any real use.
- Slow source: progressive loading, timeouts, clear messages.

## M2: 2D viewer

**Goal:** read a series with the standard 2D tools.

Requirements: VIEW-01, VIEW-02, VIEW-03, VIEW-04, VIEW-05, VIEW-06, VIEW-07, VIEW-08, VIEW-09, VIEW-10, VIEW-11, VIEW-12, VIEW-13, VIEW-15, VIEW-16, SET-01, SET-02, NFR-PERF-02, NFR-PERF-03, SET-04, APP-07, VIEW-17, VIEW-18, SET-05

| Slice | Content |
|---|---|
| M2-1 | Stack viewport and viewer shell fed by the `dicom:` protocol |
| M2-2 | Grayscale and windowing: rescale, file window and VOI LUT, MONOCHROME1, signed pixels, drag and presets |
| M2-3 | View manipulation: zoom, pan, fit, reset; rotate, flip and invert were dropped by the owner (2026-12-29) |
| M2-4 | Slice scrolling by wheel, keys and slider; no text overlay and no orientation letters, as in the recorded reference; the "Show metadata overlay" setting |
| M2-5 | Grid layouts up to 3x3 (the series tree with thumbnails is R2-1) |
| M2-6 | Compressed transfer syntaxes, one test file each |
| M2-7 | Preferences (delivered by M2-15) and fixed keyboard shortcuts, as in the recorded original; editing them was dropped by the owner (2026-12-28) |
| M2-8 | Tag browser with search |
| M2-9 | Cine and multi-frame |
| M2-10 | Image export with the "Non-Diagnostic Viewer — For Educational & Reference Use Only" mark |
| M2-11 | Light and dark themes with contrast checks |
| M2-12 | Status bar with the loaded image count and a place for the observation count (shown from M5) |
| M2-13 | Pointer line under the image: position, pixel value and unit |
| M2-14 | Tool bar with one active tool and keyboard shortcuts that work from any focus except text fields |
| M2-15 | Viewer settings: default window, overlay on or off, playback speed |

**Depends on:** M0 codec spike; M1 for institute studies. **Wireframes:** viewer at 1440x900 and 1024x700, layout and preset menus, tag browser, preferences, export, decode error, light and dark themes, status bar, pointer line, tool bar, viewer settings.

**Exit criteria**

- Every listed transfer syntax renders with matching pixel values.
- Grayscale files and presets give the defined values.
- First image under 2 s and cached slice change under 50 ms at p95 (Assumptions).
- A P1 left out has a recorded blocker.

**Risks and fallback**

- A codec gives wrong values: show unsupported rather than a doubtful image.
- Large series exhaust memory: bounded cache, load on demand.

## M3: Measurements

**Goal:** measure, list and keep annotations on the server.

Requirements: MEAS-01, MEAS-02, MEAS-03, MEAS-04, MEAS-05, MEAS-06, MEAS-07, MEAS-08, MEAS-09, MEAS-10, MEAS-11, MEAS-13, MEAS-14, APP-08

| Slice | Content |
|---|---|
| M3-1 | Length and calibration marking, with geometry rules in `core` |
| M3-2 | Dropped by the owner (2026-12-29): rectangle and probe with statistics |
| M3-3 | Measurement storage API with authorization by study and author |
| M3-4 | Measurement list: jump, rename, hide, delete, restore on reopen |
| M3-5 | Bidirectional, arrow note, undo and redo |
| M3-6 | CSV export |
| M3-7 | Clear on the current image with undo, and the question before unsaved work of a local study is lost |
| M3-8 | Angle and oval region with statistics, on the parts of M3-1 |

**Depends on:** M2. **Wireframes:** tool menu, on-image labels, export dialog, Clear, unsaved work question.

**Exit criteria**

- Length within 1 pixel, angle within 0.5 degree, ROI mean within 1 HU, area within 2% on the phantom.
- Uncalibrated and "at detector" values are marked everywhere.
- Measurements return on another PC; other users cannot change them.
- CSV neutralises formulas.

**Risks and fallback**

- Library statistics differ from the reference: compute in `core` from the mask.
- Saved format tied to a library version: own schema.

## M4: Multiplanar reconstruction

**Goal:** three orthogonal planes from a suitable series.

Requirements: MPR-01, MPR-02, MPR-03, NFR-PERF-04

| Slice | Content |
|---|---|
| M4-1 | Volume eligibility rules in `core` with a clear message |
| M4-2 | Three-plane layout after the series has arrived |
| M4-3 | Linked crosshairs |
| M4-4 | Landmark accuracy and timing tests |

**Depends on:** M2. **Wireframes:** MPR layout, loading, "cannot build a volume", crosshairs.

**Exit criteria**

- Phantom landmarks within 1 voxel in all planes.
- Unsuitable series give a message, not a distorted volume.
- A downloaded 512x512x300 series is usable under 5 s (Assumption).

**Risks and fallback**

- GPU memory on staff PCs is Unknown: reduce resolution and say so.

## M5: Orchestrator core

**Goal:** an assistant for the open patient that uses on-site models and MCP tools within enforced scope. Release v1.0 is M0 to M5, for synthetic data only; real data needs M10 and the institute's approval.

Requirements: ORC-01, ORC-02, ORC-03, ORC-04, ORC-05, ORC-06, ORC-07, ORC-08, ORC-09, ORC-10, APP-05, ORC-11, ORC-12, ORC-13, ORC-14, SET-06, ORC-15, APP-09, ORC-17

| Slice | Content |
|---|---|
| M5-1 | Model endpoint client with fake and vLLM configurations, no external AI (S6) |
| M5-2 | MCP host and imaging connector server with signed scope context (S5) |
| M5-3 | Agent loop with tool allowlist, step, time and token limits; AI and tool actions recorded in the audit log |
| M5-4 | Assistant panel: streaming, cancel, AI labels, errors |
| M5-5 | Context-used panel |
| M5-6 | Approval cards for actions |
| M5-7 | Conversation history per patient with retention and delete |
| M5-8 | Scope and prompt injection test suite with a hostile fake model |
| M5-9 | Model choice: enabled on-site models, effort level, connection test |
| M5-10 | Series analysis: desktop rendering, image selection, count and destination before sending, burned-in text warning, optional context, observations linked to images, local studies and samples with nothing kept |
| M5-11 | Summary: editor, preview, print preview, PDF, DOCX, HTML and text export with notice and audit, administrator setting for approval before export |
| M5-12 | Guided tour: highlighted controls, skip and replay from Help |
| M5-13 | Analysis and summary settings with administrator limits |
| M5-14 | Local Ollama provider and models dialog, only after ADR 0014 is accepted, as changed by ADR 0019; NFR-PRIV-01, the isolation rows and SP-04 change in the same pull request |
| M5-15 | Welcome dialog, What's new and About |
| M5-16 | Let the AI choose the series: on-site models only, the sent list shown first and the choice confirmed by the user |

**Depends on:** M2, M3; M5-14 also on ADR 0014 accepted. **Wireframes:** assistant panel states, context panel, approval card, history, right panel tabs (Analyze, Observations, Chat, Summary), summary and print preview, send confirmation with burned-in text warning, summary approval, guided tour, analysis and summary settings, local models dialog, welcome, What's new, About, AI series choice.

**Exit criteria**

- Scope tests pass: no other patient, user or tool is reachable.
- Every AI and tool action has an audit entry.
- Analysis sends only the shown number of images; every export page carries the notice.
- A request for a local study carries rendered images and no DICOM data or identifiers (apart from the series list of ORC-17), and leaves only its audit entry on the server.
- With approval required, export and print of an unapproved summary are refused.
- A capture shows no connection outside the configured network.
- The context panel matches what the fake model received.

**Risks and fallback**

- No GPU yet: complete against the fake model; real model results marked "Not tested".
- Models call tools poorly: named tool choice or another model.
- No suitable vision model on the institute GPU (Unknown): series analysis runs against the fake model only and is marked "Not tested".

## M6: Guideline retrieval

**Goal:** cited answers from published guidelines in Arabic and English.

Requirements: RAG-01, RAG-02, RAG-03, RAG-04, RAG-05, RAG-06, RAG-07

| Slice | Content |
|---|---|
| M6-1 | Guideline publishing with versions and roles |
| M6-2 | Ingestion job: extraction with limits, passages with page numbers, embeddings |
| M6-3 | Hybrid search tool in the guidelines connector |
| M6-4 | Cited answers, open page, "nothing relevant" and withdrawal |
| M6-5 | Retrieval quality set and recall measurement (S7) |

**Depends on:** M5. **Wireframes:** guideline administration, upload errors, cited answer, page view.

**Exit criteria**

- Publish, search, cite and withdraw work end to end with test documents.
- A document with instructions causes no action.
- recall@5 is recorded per language against 0.8 (Assumption).

**Risks and fallback**

- Weak Arabic retrieval: try other embedding models.
- Guideline licences are unclear: use only documents with permission.

## M7: Reports and studies search

**Goal:** the assistant finds and quotes the open patient's earlier studies and reports.

Requirements: SRC-04, FND-01, FND-02, FND-03, FND-04, SRC-06

| Slice | Content |
|---|---|
| M7-1 | FHIR report connector against a synthetic server |
| M7-2 | Earlier studies tool and results linked to the viewer |
| M7-3 | Report search and verified quotes with source links |
| M7-4 | Measurement comparison over time with sources |
| M7-5 | Cross-patient leakage test suite |
| M7-6 | Patient identity across sources: exact identifier and issuer or mapping service, refusal with reason |

**Depends on:** M5. **Wireframes:** search results in the assistant, report view, comparison table.

**Exit criteria**

- Quotes match the source exactly and link to it.
- Marker strings from other patients never appear.
- Missing, conflicting or ambiguous identity returns nothing from the other source and says why.
- No report text is stored outside messages and drafts.

**Risks and fallback**

- The institute report system is not FHIR or searches poorly (Unknown): state the limit; a new connector is I3.

## M8: Report drafts

**Goal:** a cited draft that a clinician edits, approves and exports.

Requirements: DRF-01, DRF-02, DRF-03, DRF-04, DRF-05

| Slice | Content |
|---|---|
| M8-1 | Draft generation from chosen notes, measurements and reports |
| M8-2 | Citation and number checking with flagged statements |
| M8-3 | Draft editor with version history |
| M8-4 | Clinician approval bound to the content and text export |

**Depends on:** M3, M6, M7. **Wireframes:** input selection, draft editor, flags, approval, versions.

**Exit criteria**

- Unsupported statements and wrong numbers are flagged.
- Unapproved or changed drafts cannot be exported.
- Nothing is written to the report system.

**Risks and fallback**

- Drafts read as authoritative: labels, flags, approval. Checking cannot prove correctness.

## M9: Image AI models

**Goal:** approved models run on the GPU server and return labelled overlays.

Requirements: IAI-01, IAI-02, IAI-03, IAI-04, IAI-05, IAI-06

| Slice | Content |
|---|---|
| M9-1 | Model registry: versions, evaluation report, enable by administrator |
| M9-2 | Job queue and GPU worker with single-job data access |
| M9-3 | Synthetic test model and run with progress and cancel |
| M9-4 | Overlay display with model label, hide and stored reference |

**Depends on:** M5. **Wireframes:** model list, approval card, job progress, overlay controls, model administration.

**Exit criteria**

- The test model overlay aligns within 1 voxel.
- A model without a report cannot be enabled.
- Job input is deleted after success and failure.

**Risks and fallback**

- GPU facts or first task Unknown: ship the framework with the synthetic model only.

## M10: Hardening and pilot readiness

**Goal:** an accessible, installable and reviewed system ready for a shadow pilot.

Requirements: AUD-03, OPS-01, OPS-02, OPS-03, OPS-05, NFR-A11Y-01, NFR-PLAT-01, OPS-06

| Slice | Content |
|---|---|
| M10-1 | Accessibility pass for keyboard, focus and contrast |
| M10-2 | Security review and fixes against the threat table |
| M10-3 | Auditor view |
| M10-4 | Signed offline bundle and desktop installers |
| M10-5 | Backup and restore with a documented test |
| M10-6 | Health, metrics and support bundle without patient data |
| M10-7 | Pilot protocol: shadow use, evaluation, release report |
| M10-8 | Shadow-use mode: record AI output, mark it "not for care", export inside the institute |

**Depends on:** M0 to M9. **Wireframes:** auditor view, about and first-run notice, screens changed by accessibility.

**Exit criteria**

- Threat table tests pass.
- An offline install and a restore succeed on a clean machine.
- Performance is measured on institute hardware, or recorded as "Not tested".
- Shadow-use mode records and exports output; protocol and acceptance limits are the institute clinicians'.
- No clinical use before the institute approves it and the regulatory question is settled.

**Risks and fallback**

- No institute hardware or Windows machine: record "Not tested".
- Approval takes long: the pilot stays on synthetic or approved data.

## Improvement milestones (after M10)

Each has its own branch, wireframes and tests, and is marked "improvement". I7 is the one exception. It may start after M5 if the owner says so; otherwise after M10.

| Milestone | Goal | Requirements | Depends on | Wireframes | Exit criteria | Main risk and fallback |
|---|---|---|---|---|---|---|
| I1 | 3D volume, reference lines, sync | MPR-04, VIEW-14 | M10 | 3D layout, sync controls | Phantom landmarks correct | GPU limits: lower quality |
| I2 | Manual segmentation | SEG-01 | M10 | Segmentation tools | Volume within 2% of reference | Scope growth: brush only |
| I3 | Classic DICOM and database connectors | SRC-05 | M10 | none | Same connector tests pass | Vendor behaviour Unknown: test with the institute |
| I4 | Write-back to source systems | MEAS-12 | M10, institute approval | Write confirmation | SR validates; drafts reach the report system only after approval | Wrong patient write: confirmation, audit, separate security review |
| I5 | Arabic and right-to-left interface | SET-03 | M10 | Mirrored screens | No clipped text; images not mirrored | Layout breakage: logical CSS from the start |
| I6 | Zip archives | IMP-09 | M10 | Open options | Opens with the same summary as folders | Zip traversal and bombs: limits |
| I7 | Cloud provider settings | ORC-16 | M5, ADR 0019 accepted; after M10 unless the owner says otherwise | Provider settings | No study data reaches a provider: only the key test and the model list request, with the key; a cloud provider can be selected, but no analysis, chat or summary runs with it | A later change sends study data: PT-123 with a fake provider |

## Merged rebuild brief

**Taken from the recorded session:** the tool bar and its keys, the preset values, playback at 10 images/s, the start page while a study is open, the recent list, viewer, analysis and summary settings, the analysis choices, letting the AI choose the series, adding a model, the local models dialog, welcome, What's new and About, and cloud provider settings (I7; no study data is sent).

**Fixes to weak points of the original:** a failed open keeps the open study, unsaved work is not lost without a question, cleared drawings leave the summary, every generation can be stopped, keys work from any focus, CT presets are offered for CT only.

**Stays from the existing design:** Electron and React with Cornerstone3D, the on-site orchestrator and models, sign-in, read-only connectors, audit, synthetic data only until M10, and our own code, name, texts and design.

**Differs by design:** patient name, identifier and birth date are never sent; the recent list is kept for the session only; a presets entry for Liver is ours.

**Owner decisions (2026-12-26):**

1. The added and changed requirements are approved.
2. [ADR 0014](../adr/0014-local-ollama-and-optional-cloud-providers.md) is accepted.
3. Select is the default left-button tool.
4. "Let AI choose the series" is allowed for on-site models only, with modality, series description and image count (ORC-17).
5. Cloud AI providers are on by default until the owner turns them off, studies from institute sources included ([ADR 0017](../adr/0017-cloud-ai-on-by-default.md)). This replaces the cloud part of item 2.
6. (2026-12-28) No study data goes to a cloud AI provider; the provider settings stay for now ([ADR 0019](../adr/0019-no-study-data-to-ai-providers.md)). This replaces the sending part of item 5.

AI auto-measurements (approximate) waits for a recording of its effect (issue #198).

## Risk register

| ID | Risk | Effect | Mitigation | Fallback | Where |
|---|---|---|---|---|---|
| R1 | Codecs fail under protocol and CSP | No compressed images | M0 spike | Other loading path | M0 |
| R2 | Source interfaces differ from the defaults | Connectors do not fit | Ask early; connector boundary | New connector (I3) | M1, M7 |
| R3 | Only a service account at the source | Cannot restrict access per user | Permission feed required; source disabled without it | Real use blocked | M1 |
| R4 | GPU too small or shared | Weak models or slow jobs | Evaluate early; one job at a time | Smaller models; fewer functions | M5, M9 |
| R5 | Prompt injection through reports | Misleading answer | Read-only tools, enforced scope, approval | Disable the affected tool | M5, M7 |
| R6 | Cross-patient leakage | Privacy breach | Signed context, leakage tests | Disable the assistant | M5, M7 |
| R7 | Wrong pixel values or geometry | Misleading images or numbers | Ground-truth tests | Refuse with a message | M2 to M4 |
| R8 | Clinical use before approval | Safety and legal | Persistent statement, gate in M10 | Do not deploy | All |
| R9 | No test access to institute systems | Integration surprises | Synthetic servers; early interface questions | Integration phase on site by institute staff | M10 |
| R10 | Licence conflict (components, models, guidelines) | Cannot deliver | Check each before adding | Replace | All |
| R11 | Offline operation breaks a component | Install or run fails | Test the bundle without network | Vendor the missing file | M10 |
| R12 | Patient records wrongly linked across sources | Another patient's data shown | Exact identifier and issuer only | Disable cross-source functions | M7 |

## What needs the owner

Open questions (the same list as in the requirements and the architecture):

| No. | Question | Needed before |
|---|---|---|
| 1 | Which query interfaces do the image archive (PACS) and the report system offer? | M1 (DICOMweb), M7 (reports) |
| 2 | Which identity provider does the institute use? | M1 integration on site |
| 3 | Which GPU model, how much memory and how many are available? | M5 real model, M9 |
| 4 | Who approves clinical use, and what is the medical device position? | any clinical use (M10) |
| 5 | Which data retention rules apply? | any real data is stored (M3) |
| 6 | Are there per-user permissions at the source, or only a service account? If only a service account, can the institute provide an authoritative per-user permission feed? | M1 with real data (gate) |
| 7 | Which server operating system and container policy apply? | M10 |
| 8 | Which operating systems do staff PCs run? | M10 |
| 9 | What is the first image AI task? | M9 |
| 10 | Is there one master patient identifier, or a patient mapping service, across the source systems? | M7 |
| 11 | May observations from a general vision model be shown to clinicians before a clinical evaluation? | any real data is shown to clinicians (M10) |
| 12 | Owner: what is the product name? Answered 2026-12-26: Basira | M10: answered |
| 13 | Owner: which licence applies and who owns the code? Answered 2027-01-01: all rights reserved, owned by the copyright holder named in LICENSE; not open source. | the first release (M5): answered |

Defaults until answered: DICOMweb and FHIR, OpenID Connect, Docker on Linux, Windows 11 and Ubuntu desktops; observations are shown with synthetic data only.

Owner actions:

| Action | Needed before |
|---|---|
| Approval of the design and documents | M0: done 2026-12-26 |
| Wireframe approval for screens that are not recorded or that differ | Before the code of each such screen |
| Put the questions above to the institute | M1 |

## Definition of done

A slice is done when all gates in `docs/process/workflow.md` are green: approved design for visible changes (recorded screen or wireframe), written plan, plan review, small commits, independent code review, verification, merge gates and recorded lessons. Releases need the owner's permission each time.

A milestone is done when its slices are done, its exit criteria are met with recorded evidence, CI is green on Linux and Windows, and its rows in `docs/testing/parity-test-plan.md` have a recorded result.

## User stories

| Story | As a ..., I want ..., so that ... | Requirements | Slices |
|---|---|---|---|
| M0-S1 | As a developer, I want both applications to build and test on Linux and Windows, so that changes are safe | - | M0-1, M0-2, M0-3, M0-4 |
| M0-S2 | As an institute security officer, I want the desktop isolated and secrets kept out of code, so that patient data cannot leak through it | NFR-SEC-01, NFR-PRIV-01, OPS-04 | M0-5 |
| M0-S3 | As a developer, I want a synthetic test stack and measured technical risks, so that no real data is needed | - | M0-6, M0-7, M0-8 |
| M1-S1 | As a clinician, I want to sign in with my institute identity, so that I see only what I am allowed to | AUTH-01, AUTH-02, AUTH-04 | M1-1 |
| M1-S2 | As a clinician, I want to search and open studies, so that I can review them | STU-01, STU-02, STU-03, STU-04, STU-05, SRC-01, SRC-03 | M1-2, M1-3, M1-4 |
| M1-S3 | As the institute, I want patient data cleared from staff PCs, so that shared or lost machines expose nothing | AUTH-03, SRC-02, NFR-DATA-01 | M1-5 |
| M1-S4 | As a clinician, I want to open local files for the session, so that I can view media I was given | IMP-01, IMP-02, IMP-03, IMP-04, IMP-05, IMP-06, IMP-08, IMP-10, IMP-11 | M1-6, M1-12, M1-14 |
| M1-S5 | As a user, I want a safe and responsive application, so that bad input never misleads or blocks me | APP-01, NFR-SEC-02, NFR-PERF-05 | M1-7, M1-8 |
| M1-S6 | As an auditor, I want every access to patient data recorded, so that use can be reviewed | AUD-01, AUD-02 | M1-9 |
| M1-S7 | As a new user, I want a start page and sample studies, so that I can try the viewer without institute data | APP-03, APP-04 | M1-10, M1-11 |
| M1-S8 | As a keyboard user, I want a menu bar with the main commands, so that I can reach them without the mouse | APP-06 | M1-13 |
| M2-S1 | As a clinician, I want to window, zoom and scroll images, so that I can read a series | VIEW-02, VIEW-03, VIEW-04, VIEW-05, VIEW-06, VIEW-07, VIEW-08, VIEW-16, NFR-PERF-02, NFR-PERF-03, VIEW-18 | M2-1, M2-2, M2-3, M2-4, M2-14 |
| M2-S2 | As a clinician, I want several series side by side and any common encoding, so that I can compare | VIEW-01, VIEW-09, VIEW-11 | M2-5, M2-6, R2-1 |
| M2-S3 | As a clinician, I want preferences, tags, cine and export, so that the viewer fits my work | SET-01, SET-02, VIEW-10, VIEW-12, VIEW-13, VIEW-15, SET-05 | M2-7, M2-8, M2-9, M2-10, M2-15 |
| M2-S4 | As a user, I want a light or dark theme, so that the screen suits my room | SET-04 | M2-11 |
| M2-S5 | As a clinician, I want image counts and the value under the pointer, so that I know what is loaded and what I am looking at | APP-07, VIEW-17 | M2-12, M2-13 |
| M3-S1 | As a clinician, I want to measure images correctly, so that I can quantify findings | MEAS-01, MEAS-02, MEAS-03, MEAS-04, MEAS-05, MEAS-11, MEAS-13 | M3-1, M3-2 |
| M3-S2 | As a clinician, I want measurements saved and managed, so that I and colleagues can return to them | MEAS-06, MEAS-07, MEAS-08, MEAS-10 | M3-3, M3-4, M3-5 |
| M3-S3 | As a clinician, I want to export measurements, so that I can use them elsewhere | MEAS-09 | M3-6 |
| M3-S4 | As a clinician, I want cleared drawings really removed and a question before work is lost, so that my results are what I meant to keep | MEAS-14, APP-08 | M3-7 |
| M4-S1 | As a clinician, I want three linked planes, so that I can locate structures | MPR-01, MPR-02, MPR-03, NFR-PERF-04 | M4-1, M4-2, M4-3, M4-4 |
| M5-S1 | As a clinician, I want to ask about the open patient and see what the answer used, so that I can judge it | ORC-01, ORC-04, ORC-05, ORC-08, ORC-09 | M5-4, M5-5, M5-7 |
| M5-S2 | As the institute, I want the assistant limited to allowed models, allowed tools and one patient, so that it cannot overreach | ORC-02, ORC-03, ORC-06, ORC-07, ORC-10 | M5-1, M5-2, M5-3, M5-6, M5-8 |
| M5-S3 | As a clinician, I want to choose an on-site model and effort, so that I trade speed for depth | ORC-12 | M5-9 |
| M5-S4 | As a clinician, I want a series analysed with observations per image, so that I know which images to check | ORC-11, ORC-13, ORC-17 | M5-10, M5-16 |
| M5-S5 | As a clinician, I want to edit and export a summary, so that I can keep my notes | ORC-14 | M5-11 |
| M5-S6 | As a new user, I want a guided tour, so that I learn the controls quickly | APP-05, APP-09 | M5-12, M5-15 |
| M5-S7 | As a clinician, I want to set how analysis and summaries behave, so that I do not repeat the choices each time | SET-06 | M5-13 |
| M5-S8 | As a user, I want to run a model on my own PC, so that study data stays on it | ORC-15 | M5-14 |
| M6-S1 | As an administrator, I want to publish and withdraw guidelines, so that answers use current documents | RAG-01, RAG-02 | M6-1, M6-2 |
| M6-S2 | As a clinician, I want cited guideline answers in Arabic or English, so that I can check the source | RAG-03, RAG-04, RAG-05, RAG-06, RAG-07 | M6-3, M6-4, M6-5 |
| M7-S1 | As a clinician, I want the patient's earlier studies and reports found and quoted, so that I have the history | SRC-04, FND-01, FND-02, FND-04 | M7-1, M7-2, M7-3, M7-4 |
| M7-S2 | As a patient, I want my records never shown in another patient's context, so that my privacy holds | FND-03, SRC-06 | M7-5, M7-6 |
| M8-S1 | As a clinician, I want a cited draft report, so that I start from my own evidence | DRF-01, DRF-02 | M8-1, M8-2 |
| M8-S2 | As a clinician, I want to edit, approve and export the draft, so that only my approved text leaves | DRF-03, DRF-04, DRF-05 | M8-3, M8-4 |
| M9-S1 | As an administrator, I want to enable only evaluated models, so that untested ones cannot run | IAI-05, IAI-06 | M9-1 |
| M9-S2 | As a clinician, I want to run an approved model and see its labelled result, so that I can review it | IAI-01, IAI-02, IAI-03, IAI-04 | M9-2, M9-3, M9-4 |
| M10-S1 | As a user with access needs, I want full keyboard use and contrast, so that I can work | NFR-A11Y-01 | M10-1 |
| M10-S2 | As an auditor, I want to search the audit log, so that I can answer questions | AUD-03 | M10-3 |
| M10-S3 | As an institute operator, I want offline installation, backup and monitoring, so that I can run the system | OPS-01, OPS-02, OPS-03, OPS-05, NFR-PLAT-01 | M10-4, M10-5, M10-6 |
| M10-S4 | As the institute, I want a security review and a shadow pilot plan, so that any clinical use is a deliberate decision | OPS-06 | M10-2, M10-7, M10-8 |
| I1-S1 | As a clinician, I want a 3D view and synced series, so that I can compare anatomy | MPR-04, VIEW-14 | - |
| I2-S1 | As a clinician, I want to segment a structure, so that I can measure its volume | SEG-01 | - |
| I3-S1 | As the institute, I want other source interfaces supported, so that my systems can be queried | SRC-05 | - |
| I4-S1 | As a clinician, I want approved results stored in institute systems, so that others can see them | MEAS-12 | - |
| I5-S1 | As an Arabic-speaking user, I want the interface in Arabic, so that I can work in my language | SET-03 | - |
| I6-S1 | As a clinician, I want to open discs and archives, so that received media work | IMP-09 | - |
| I7-S1 | As the owner, I want provider keys and model choices kept without sending anything of a study, so that no AI provider gets study data | ORC-16 | - |
