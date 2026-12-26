# Reference analysis

Status: approved by the owner on 2026-12-26. Milestone M0 may start.
Date: 2026-12-26

Our product is named Baseerah. "AI DICOM Reader" is the name of the original vendor's application.

## 1. Scope and evidence levels

This document records what is known about the original product (its published behaviour is in [original-app-analysis.md](original-app-analysis.md)), which open-source viewer was used as a benchmark instead, and what that means for the design. Screen-by-screen detail is in [ui-inventory.md](ui-inventory.md).

| Label | Meaning |
|---|---|
| **Verified (header)** | Read from the file headers of the original installer |
| **Verified (file)**, **Verified (search)** | Computed from or seen on the file on disk; result of a web search |
| **Verified (screenshot)** | Visible in [docs/reference/ohif/](../reference/ohif/README.md) |
| **Verified (session)** | Observed or measured during the scripted OHIF sessions, not necessarily visible in a screenshot |
| **Verified (config)** | Read from the `app-config.js` served by the benchmark container |
| **Verified (source)** | Read in a primary source, named beside the claim |
| **Verified (published)** | Shown or stated by the vendor, not tested by us |
| **Assumption** | Believed but not checked |
| **Unknown** | No evidence either way |

The only claim made about the original product is that a feature of ours matches its published behaviour, and only after it is tested.

## 2. Original product

### 2.1 Verified facts

| Fact | Value | Evidence |
|---|---|---|
| File | `AI DICOM Reader.exe` | Verified (header) |
| Vendor string | "bytesweavers tech" | Verified (header) |
| Type | 32-bit Windows installer | Verified (header) |
| Digital signature | None | Verified (header) |
| Size | 452,778,364 bytes | Verified (file) |
| SHA-256 | `659160ff418228d8107cc25870bdb91d58293a1902cb5b4006edeaf3c38e8531` | Verified (file) |
| Packaging hint | Contains an "Advanced Installer" string | Verified (header) |
| Provenance | The archive name carries the tag "FileCR" and the enclosed note says "all activated"; no digital signature (row above) | Verified (file on disk) |
| Whether it is an authentic, licensed copy | Unknown; no proof of origin seen | Unknown |
| Official pages | [Vendor product page](https://bytesweavers.tech/ai-dicom-reader/) and [Microsoft Store listing](https://apps.microsoft.com/detail/9NXS0T26ZDN5). An earlier search missed them. | Verified (published) |

### 2.2 Published and unknown

Features, screens, AI providers and supported formats are published by the vendor; see [original-app-analysis.md](original-app-analysis.md). These remain open:

| Topic | Status |
|---|---|
| Preferences, full menus and shortcuts, error states, multiplanar and metadata screens | Unknown |
| Whether sessions are saved; storage | Unknown |
| Network behaviour | Unknown beyond the vendor's privacy statements |
| Technology used | Unknown |
| Licence terms | Unknown; not read |
| Whether the local copy differs from the vendor's build | Unknown |

### 2.3 Why it was not run

The only copy on disk appears to be an unofficial, pre-activated copy; its origin and licence are unconfirmed. It is not run or unpacked, for two reasons:

- licence unconfirmed;
- malware risk of an unsigned file of unknown origin.

Only its headers were read. It was not run or unpacked, and the file was not changed.

Later on 2026-12-26 a session with the application was recorded on a Windows PC; see [original-app-analysis.md](original-app-analysis.md).

### 2.4 What would unlock real parity work

A licensed copy, for example from the Microsoft Store, run on a Windows 10 or 11 PC with synthetic data, under a licence that allows it to be observed. The script is in [original-app-analysis.md](original-app-analysis.md#unknown-and-how-to-settle-it). Until then, "parity" in this project means only:

- a match with the published behaviour of the original,
- functional comparison with the observed benchmark behaviour, and
- correctness against ground truth from the synthetic phantom.

## 3. The prompt and the application do not match

The original reconstruction prompt described an "AI orchestrator". The only application in the reference folder is a DICOM viewer.

**Owner's decision (2026-12-26):** build an independent product from public material, open-source software and the DICOM standard: first an application with the features of the original (own code, name and design), then an orchestrator that uses retrieval-augmented generation (RAG) and MCP. It consists of a desktop application and servers in the data centre of a national institute, with AI models running only there. Claims about the original are limited to its published behaviour.

### 3.1 Orchestrator topics of the original prompt

| Topic | Applies to this product | How |
|---|---|---|
| AI providers | Applicable | One OpenAI-compatible model endpoint on site, replaceable; users choose among enabled models; no external AI (ORC-10, ORC-12) |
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

The benchmark informs the viewer's behaviour. The original's published behaviour sets the first feature set, including its AI functions. The server side has neither.

| Conclusion | Basis | Requirements |
|---|---|---|
| Use the familiar zones (header toolbar, series list left, viewport grid, side panel right) with our own tokens and icons, and no OHIF logo or name | Verified layout; design choice | Zone sizes in [ui-inventory.md](ui-inventory.md) |
| Report every skipped local file and its reason | Weakness 4.4 | IMP-05 |
| Search the institute's systems instead of keeping a local library; no permanent copy of source data | Project decision; the benchmark was run with local files only | STU-01 to STU-05, SRC-01, SRC-02 |
| Treat the observed tools, presets and hotkeys as the functional benchmark of the viewer | Screenshots 06, 07, 18, 20 | VIEW-*, MEAS-*, SET-02 |
| Show what each answer used, require approval before actions, and make no diagnostic claim | Project decision; no AI features were observed | ORC-04, ORC-07, ORC-08 |
| Offer the features of the original first | [original-app-analysis.md](original-app-analysis.md) | APP-03 to APP-05, SET-04, ORC-11 to ORC-14, IMP-08 |
| Keep a persistent "Non-Diagnostic Viewer — For Educational & Reference Use Only" statement | The benchmark shows an "investigational use only" banner and marks exported images | APP-01, VIEW-13 |
| Keep improvements apart | Project constraint | Improvements I1 to I7 after M10 |
