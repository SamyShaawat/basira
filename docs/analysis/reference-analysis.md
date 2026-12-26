# Reference analysis

Status: approved by the owner on 2026-12-26. Milestone M0 may start.
Date: 2026-12-26

"AI DICOM Reader" is only a working title. Another vendor uses that name, so a different product name is needed before any release.

## 1. Scope and evidence levels

This document records what is known about the original product, which open-source viewer was used as a benchmark instead, and what that means for the design. Screen-by-screen detail is in [ui-inventory.md](ui-inventory.md).

| Label | Meaning |
|---|---|
| **Verified (header)** | Read from the file headers of the original installer |
| **Verified (file)**, **Verified (search)** | Computed from or seen on the file on disk; result of a web search |
| **Verified (screenshot)** | Visible in [docs/reference/ohif/](../reference/ohif/README.md) |
| **Verified (session)** | Observed or measured during the scripted OHIF sessions, not necessarily visible in a screenshot |
| **Verified (config)** | Read from the `app-config.js` served by the benchmark container |
| **Verified (source)** | Read in a primary source, named beside the claim |
| **Assumption** | Believed but not checked |
| **Unknown** | No evidence either way |

No parity claim is made about the original product. No parity claim of any kind is valid until it is tested.

## 2. Original product

### 2.1 Verified facts

| Fact | Value | Evidence |
|---|---|---|
| File | `AI DICOM Reader.exe` | Verified (header) |
| Version | 1.1.0 | Verified (header) |
| Vendor string | "bytesweavers tech" | Verified (header) |
| Type | 32-bit Windows installer | Verified (header) |
| Digital signature | None | Verified (header) |
| Size | 452,778,364 bytes | Verified (file) |
| SHA-256 | `659160ff418228d8107cc25870bdb91d58293a1902cb5b4006edeaf3c38e8531` | Verified (file) |
| Packaging hint | Contains an "Advanced Installer" string | Verified (header) |
| Provenance | FileCR repack marked "all activated" | Verified (file on disk) |
| Official page | None found for the product or vendor in two web searches | Verified (search). A page may still exist. |

### 2.2 Unknown

| Topic | Status |
|---|---|
| Feature set | Unknown |
| Screens, layout, visual design | Unknown |
| What "AI" does, which model, local or remote | Unknown |
| Supported formats, modalities and transfer syntaxes | Unknown |
| Storage, database, network behaviour | Unknown |
| Licence terms | Unknown |
| Whether the repack differs from the vendor's build | Unknown |

### 2.3 Why it was not run

The only copy on disk has its licensing bypassed and comes from an unofficial repacker. Running or unpacking it would:

- use software with bypassed licensing, which the project constraints rule out;
- expose the machine to a real malware risk (unsigned installer, third-party repack).

Only its headers were read. It was not run or unpacked, and the file was not changed.

### 2.4 What would unlock real parity work

A legitimate copy from the vendor, under a licence that allows it to be observed. With that, its screens and behaviour could be recorded in the same way as the benchmark below, and a parity list could be written and tested. Until then, "parity" in this project means only:

- functional comparison with the observed benchmark behaviour, and
- correctness against ground truth from the synthetic phantom.

## 3. The prompt and the application do not match

The original reconstruction prompt described an "AI orchestrator". The only application in the reference folder is a DICOM viewer.

**Owner's decision (2026-12-26):** build an independent product from public material, open-source software and the DICOM standard: first a typical DICOM viewer, then AI functions from an orchestrator that uses retrieval-augmented generation (RAG) and MCP. It consists of a desktop application and servers in the data centre of a national institute, with AI models running only there. No parity claims against the original until a legitimate copy exists.

### 3.1 Orchestrator topics of the original prompt

| Topic | Applies to this product | How |
|---|---|---|
| AI providers | Applicable | One OpenAI-compatible model endpoint on site, replaceable; no external AI (ORC-10) |
| Multi-agent delegation | Out of scope (v1) | One agent with an explicit loop and limits (ORC-06) |
| Agent workflows | Applicable in part | Fixed tasks: search guidelines, search reports and studies, draft a report, run an image model; no user-built workflows |
| MCP integrations | Applicable | Internal, allowlisted, read-only MCP connectors (ORC-02, SRC-01); no user-added servers |
| Tool permissions and approvals | Applicable | Scope enforced outside the model (ORC-03); actions need approval (ORC-07) |
| Projects | Out of scope | A conversation is bound to one patient |
| History | Applicable | Conversations per patient with retention and delete (ORC-09); draft versions (DRF-05) |
| Logs and retries | Applicable | Append-only audit from M1, with AI actions from M5 (AUD-01, AUD-02); clear errors and limits (ORC-06, STU-04) |
| Settings and credentials | Applicable | Preferences (SET-01); institute sign-in (AUTH-01); no secrets in version control (OPS-04) |

## 4. Benchmark: OHIF Viewer

### 4.1 Setup

| Item | Value | Evidence |
|---|---|---|
| Product | OHIF Viewer v3.14.0, MIT, <https://github.com/OHIF/Viewers> | Verified (source: project repository) |
| Run as | Official image `ohif/app:v3.14.0` in Docker, bound to 127.0.0.1:3005 | Verified (session) |
| Configuration | Only the `dicomlocal` data source | Verified (config) |
| Driver | Playwright 1.66.1, headless Chrome, 1440x900, software WebGL (SwiftShader), Linux | Verified (session) |
| Data | Own synthetic CT phantom: 2 series of 80 slices, 256x256, pixel spacing 1.4 mm, slice spacing 3 mm, patient `PHANTOM^SYNTHETIC`, plus one invalid file | Verified (session) |

Phantom regions (HU): air -1000, fat -90, tissue 45, lungs -820, heart 130, bone 500, spinal canal 30, nodule 60 (18 mm diameter sphere). Gaussian noise SD 14 in series 1, with an extra SD 45 in series 2.

### 4.2 Architecture facts visible from the configuration

| Setting | Value in the served config | Evidence |
|---|---|---|
| Data source module | `@ohif/extension-default.dataSourcesModule.dicomlocal`, set as default | Verified (config) |
| `extensions`, `modes` | Both empty lists in the runtime config | Verified (config) |
| Modes offered in the UI | "Basic Viewer" and "Segmentation" | Verified (screenshot) |
| `maxNumberOfWebWorkers` | 3 | Verified (config) |
| `strictZSpacingForVolumeViewport` | true | Verified (config) |
| `showLoadingIndicator`, `showCPUFallbackMessage` | true | Verified (config) |

The data source and the modes are separate pluggable parts. That the two modes are built into the image, since the runtime lists are empty, is an **Assumption**. The source code was not reviewed.

### 4.3 Observed behaviour by area

| Area | Observed | Evidence |
|---|---|---|
| Loading | Drop zone with "Load files" and "Load folders"; a note says data stays in the browser | Verified (screenshot 01) |
| Study list | Sortable columns, per-column text filters, date range, Reset, pager, row action menu, preview panel with series list | Verified (screenshot 04) |
| Viewing | Header toolbar, series thumbnails, single viewport with text overlay, slice slider | Verified (screenshot 05) |
| Scrolling | Mouse wheel and arrow keys change slice (1/80 to 3/80 after one wheel event and one Down key) | Verified (session) |
| Window/level | Default tool; CT presets Soft tissue 400/40, Lung 1500/-600, Liver 150/90, Bone 2500/480, Brain 80/40 | Verified (screenshot 18) |
| Measurement | Nine tools in the measure menu; length result listed in a side panel; prompt to track the series; CSV, Save, Delete | Verified (screenshots 06, 14). Accuracy of the 72.7 mm reading was not checked. |
| Layouts and MPR | Preset and custom grids; MPR three planes; crosshairs; 3D four-up | Verified (screenshots 08, 15, 16, 17) |
| MPR start | Three canvases existed 257 ms after the click. This is canvas creation only, not full rendering, on software WebGL. | Verified (session) |
| Metadata | DICOM tag browser with series select, instance slider, search | Verified (screenshot 19) |
| Export | Image download dialog with a "Not For Diagnostic Use" mark | Verified (screenshot 21) |
| Segmentation | Separate mode with label map tools | Verified (screenshot 22) |
| Preferences | Language select and editable hotkeys | Verified (screenshot 20) |
| Network | No request to a non-local host during the scripted sessions | Verified (session) |
| Console | No console errors during the scripted sessions with valid data | Verified (session) |

### 4.4 Weaknesses found

| Weakness | Detail | Evidence | Our response |
|---|---|---|---|
| Skipped files are silent | 161 files were loaded, one of them invalid. The list shows 160 instances and no message about the skipped file. | Verified (screenshot 04, session) | IMP-05: import summary with every skipped file and the reason |
| Total failure looks like an empty library | Loading only the invalid file leads to "No studies available". The error ("Invalid DICOM file, expected header is missing") appears only in the browser console. | Verified (screenshot 24, session) | IMP-05 and a visible error state |

## 5. Other viewers and licences

Seen in a GitHub search. None of them was run.

| Project | Version | Licence | Note |
|---|---|---|---|
| Weasis | 4.8.2 | EPL-2.0 / Apache-2.0 licence files | Java desktop; has .deb, .rpm, .msi |
| dwv | Not recorded | GPL-3.0 | Code must not be copied into this project |
| VolView | Not recorded | Apache-2.0 | |
| AlizaMS | Not recorded | GPL-3.0 | Code must not be copied into this project |

The licence of every dependency we add must be checked before it is added.

## 6. Not observed

All of the following are **Unknown** for the benchmark:

- AI features (none seen in the two modes used)
- Behaviour on Windows
- Performance on a real GPU
- Compressed transfer syntaxes
- Multi-frame images
- DICOMweb or PACS
- Light theme
- Transitions and animation timing
- Screen-reader behaviour
- A visible loading or progress state (the attempted capture shows the finished list)
- The basic viewer at 1024x700 (the small-window capture is of the segmentation mode)

## 7. Conclusions for our design

The benchmark informs the viewer only. The server side and the AI functions have no benchmark.

| Conclusion | Basis | Requirements |
|---|---|---|
| Use the familiar zones (header toolbar, series list left, viewport grid, side panel right) with our own tokens and icons, and no OHIF logo or name | Verified layout; design choice | Zone sizes in [ui-inventory.md](ui-inventory.md) |
| Report every skipped local file and its reason | Weakness 4.4 | IMP-05 |
| Search the institute's systems instead of keeping a local library; no permanent copy of source data | Project decision; the benchmark was run with local files only | STU-01 to STU-05, SRC-01, SRC-02 |
| Treat the observed tools, presets and hotkeys as the functional benchmark of the viewer | Screenshots 06, 07, 18, 20 | VIEW-*, MEAS-*, SET-02 |
| Show what each answer used, require approval before actions, and make no diagnostic claim | Project decision; no AI features were observed | ORC-04, ORC-07, ORC-08 |
| Keep a persistent "Not for diagnostic use" statement | The benchmark shows an "investigational use only" banner and marks exported images | APP-01, VIEW-13 |
| Keep improvements apart | Project constraint | Improvements I1 to I6 after M10 |
