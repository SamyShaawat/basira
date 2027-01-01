# Functional requirements

Status: approved by the owner on 2026-12-26. Milestone M0 may start.

Additions from the recorded session approved by the owner on 2026-12-26.

Date: 2026-12-26. Product name: Basira, chosen by the owner on 2026-12-26. A trademark check, with a search for other products of this name, is still needed before release.

## 1. Purpose

A DICOM viewer for staff PCs, backed by servers in a national institute's data centre. Staff search and view studies held in the institute's systems, measure them, and use an assistant that searches guidelines, finds earlier studies and reports, drafts reports and runs image AI models. AI runs on the institute's own GPU by default; ORC-15 adds a model on the user's PC. No study data goes to a cloud AI provider. The assistant works through an orchestrator that uses retrieval (RAG) and MCP tools.

The institute's data stays in its systems. For now, a cloud AI provider that the user chooses with their own key gets rendered pictures and typed text ([ADR 0020](../adr/0020-cloud-providers-receive-study-images.md)). The developers have no access to it. Development uses only synthetic data and a local test stack.

The application does keep some patient-linked records of its own inside the data centre: measurements, conversations, drafts, audit entries and results of image AI. The institute sets their retention.

Evidence labels: **Verified** (observed or read in a primary source, which is named), **Assumption** (believed, not checked), **Unknown**.

**Verified (published)**, meaning shown or stated by the vendor and not tested by us: the main features of the original product, from its [Microsoft Store listing](https://apps.microsoft.com/detail/9NXS0T26ZDN5) and [vendor product page](https://bytesweavers.tech/ai-dicom-reader/), read on 2026-12-26. We use our own code, name, texts and design. Our only claim about published features is that a function "matches published behaviour".

**Verified (recorded)**, meaning seen in a recorded session of the original on Windows with its synthetic samples: see [original-app-analysis.md](../analysis/original-app-analysis.md) and [recorded-evidence.md](../analysis/recorded-evidence.md). It was recorded in a separate session on a Windows PC. Nothing was unpacked or decompiled. Whatever is neither published nor recorded stays **Unknown**.

Release v1.0 (M0 to M5) is the published feature set of the original, with on-site models in place of cloud providers and API keys, plus sign-in, study search and MPR, on synthetic data only.

v1.0 also takes the recorded behaviour and fixes to weak points of the original. [ADR 0014](../adr/0014-local-ollama-and-optional-cloud-providers.md) adds a local model service on the user's PC and, in I7, cloud provider settings. The on-site server stays the default. A local Ollama is available without an administrator's permission until a server exists (our proposal). What goes to a cloud provider is set by [ADR 0020](../adr/0020-cloud-providers-receive-study-images.md).

**Verified** (observed in a local run of OHIF Viewer v3.14.0, Linux, software WebGL): the behaviours marked "OHIF-observed" below. OHIF is a benchmark, not a source of code or design assets.

## 2. Users (Assumption)

| Role | Needs | Patient data |
|---|---|---|
| Clinician | Search, view, measure, ask, draft, run image AI | Only what the institute allows that person |
| Administrator | Publish guidelines, enable models, configure, operate | None through the application |
| Auditor | Read the audit log | Audit references only |

## 3. Non-diagnostic use

The application shows a persistent "Non-Diagnostic Viewer — For Educational & Reference Use Only" statement, in the words of the recorded original (owner's decision, 2026-12-26), until the institute approves clinical use and qualified people have settled the regulatory position. The institute intends it for real patients and clinical care, so this is a gate before such use. Medical device status is **Unknown**. These documents make no compliance claim. The assistant must not be presented as detecting or diagnosing disease; image AI results are unconfirmed model output.

**v1.0 (M0 to M5) is for synthetic data only. Real patient data needs M10 and the approval of the institute.**

## 4. Priorities and milestones

| Priority | Meaning |
|---|---|
| P0 | The milestone fails without it |
| P1 | Expected in its milestone |
| P2 | Improvement after M10 (exception: I7, see the implementation plan) |

| Milestone | Content |
|---|---|
| M0 | Foundations: desktop and server skeletons, contracts, CI, test stack, isolation, spikes |
| M1 | Sign-in, study search, open a study, local files and DICOMDIR for the session, start page, menu bar, sample studies, audit log |
| M2 | 2D viewer, status bar, pointer value line, light and dark themes |
| M3 | Measurements |
| M4 | MPR |
| M5 | Orchestrator core: model endpoint, MCP, agent loop, chat, series analysis, summary export, guided tour, AI actions in the audit. Release v1.0 is M0 to M5, for synthetic data only |
| M6 | Guideline retrieval |
| M7 | Reports and studies search |
| M8 | Report drafts |
| M9 | Image AI models |
| M10 | Hardening, security review, accessibility, offline packages, pilot readiness |
| I1 | 3D volume, reference lines, sync |
| I2 | Manual segmentation |
| I3 | Classic DICOM and database connectors |
| I4 | Write-back to source systems |
| I5 | Arabic and right-to-left interface |
| I6 | Zip archives |
| I7 | Cloud provider settings; analysis and chat with them |

"Basis" says where a requirement comes from: **OHIF-observed**, **published original** (matches published behaviour of the original), **recorded original** (seen in the recorded session), **fix of recorded original** (our fix to a weak point seen there), **own decision** or **DICOM standard**. The test data is a synthetic CT phantom (2 series of 80 slices, 256x256, pixel spacing 1.4 mm, slice spacing 3 mm, fictional patient) plus other synthetic files, reports and documents.

## 5. Application

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| APP-01 | Every screen shows a persistent "Non-Diagnostic Viewer — For Educational & Reference Use Only" statement. | The statement is visible and cannot be dismissed on sign-in, study search, viewer, MPR, assistant, draft, image AI, settings and every dialog, at 1440x900 and 1024x700. | P0 | M1 | recorded original, by the owner's decision |
| APP-03 | A start page offers the ways to open a study. | With no study open, the page offers open folder, open DICOMDIR and sample studies without sign-in, and study search after sign-in (owner, 2026-12-29). It shows a drag and drop hint, a link to the keyboard shortcuts and the non-diagnostic notice. Each entry opens its function, also by keyboard. View > Start page shows it again while a study is open, with a way back to that study. | P1 | M1 | published original; recorded original |
| APP-04 | Synthetic sample studies are bundled with the application. | On a PC with no access to any source, CT, MR and X-ray samples open from the start page. They are generated by our own tools, contain no patient data and are marked as samples. | P1 | M1 | published original |
| APP-05 | A guided tour explains the main controls. | The tour highlights real controls with Back, Next and Skip, can be skipped at any step, and can be started again from Help and with F1. Skipping is remembered. With a sample study open, the tour also covers the AI steps: choose images, see the count and destination, start, open an observation, open the summary. | P1 | M5 | published original |
| APP-06 | A menu bar with File, View, Analyze and Help gives keyboard access to the main commands. | The menus open and are used by keyboard alone. Each main command available in the current milestone is in one of them: opening studies under File, view commands under View, analysis commands under Analyze from M5, and shortcuts and the guided tour under Help. A command that cannot be used now is disabled. | P1 | M1 | published original |
| APP-07 | A status bar shows how many images are loaded, and how many observations there are. | The image count equals the number of images loaded for the open study, updates during loading and is zero with no study open. From M5 the observation count equals the number of observations listed for the open study. | P1 | M2 | published original |
| APP-08 | The user is asked before unsaved work of a local study is lost. | Before closing the application or the study, or opening another, a question appears if unsaved work of a local study or sample would be lost: measurements in M3; from M5 also observations, chat and the edited summary. Cancel is the safe default and keeps everything. With nothing to lose, no question appears. The idle lock (AUTH-03) does not wait for an answer. | P0 | M3 | fix of recorded original |
| APP-09 | The application has a welcome dialog, What's new and About. | A welcome dialog appears at first start and has "do not show again", which is kept. Help opens it again, What's new, and About with terms, disclaimer, privacy and how to report a problem, all in our own words. APP-01 applies to each. | P1 | M5 | recorded original |

## 6. Sign-in and access

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| AUTH-01 | The user signs in with the institute's identity. | Sign-in uses OpenID Connect authorization code with PKCE in the system browser against a test identity provider. The application never sees the password. A failed or cancelled sign-in shows a message and no patient data. | P0 | M1 | own decision |
| AUTH-02 | Roles decide what a user can do: clinician, administrator, auditor. | For each role, automated tests show that allowed calls succeed and all others are refused by the server. An administrator cannot read any patient data through the API. A user without a role gets nothing. | P0 | M1 | own decision |
| AUTH-03 | Sign-out and idle lock clear institute patient data from the PC. | After sign-out, or after 15 minutes of idle time, the screen shows no patient data, the cache of institute images is deleted and its key discarded, and returning to institute data requires authentication. Requests made with the old session are refused. At the idle lock an open local study and its unsaved measurements are kept, hidden, and can be returned to without signing in (owner, 2026-12-29). | P0 | M1 | own decision |
| AUTH-04 | Source-system permissions are respected, and access is denied by default. | A user denied a study or report at the test source does not see it in search, viewer or assistant. When the permission cannot be determined, access is refused. A source that offers only a service account stays disabled unless an authoritative per-user permission feed from the institute is configured; this is a gate before any real use. | P0 | M1 | own decision |

## 7. Study access

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| STU-01 | The user searches studies by patient name or identifier, date range, modality and accession number. | Against the test imaging server, each field and date bound returns exactly the expected studies. An empty search is refused or limited. | P0 | M1 | OHIF-observed |
| STU-02 | The results list can be sorted and filtered. | Each column sorts both ways, dates in date order and counts in number order. Filters narrow and reset the list. A result limit is announced when reached. | P0 | M1 | OHIF-observed |
| STU-03 | The user opens a study and sees loading progress. | The phantom study opens from the test server, images can be viewed while others load, progress is shown, and closing the study cancels remaining downloads. | P0 | M1 | OHIF-observed |
| STU-04 | A source that is unavailable or slow gives a clear message. | With the test server stopped or delayed, search and open show which system failed and offer retry within the configured time limit. The interface stays usable. | P0 | M1 | own decision |
| STU-05 | Selecting a study shows a preview of its series. | The preview lists each series with modality, description and instance count, and opens a series on activation. | P1 | M1 | OHIF-observed |

## 8. Source systems

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| SRC-01 | Source systems are reached only through read-only connectors. | Connectors expose no operation that creates, changes or deletes source data, and a test capture shows only read requests. The desktop never connects to a source system. | P0 | M1 | own decision |
| SRC-02 | No permanent copy of source data is kept, and cached data is encrypted and expires. | Images and report text are absent from the database and from files after the configured cache lifetime and after sign-out. A cache file read without the session key yields no readable data. | P0 | M1 | own decision |
| SRC-03 | A DICOMweb connector searches and retrieves studies. | Against an Orthanc test server, QIDO-RS search and WADO-RS retrieval of the phantom work, including failure and timeout cases. | P0 | M1 | DICOM standard |
| SRC-04 | A FHIR connector reads diagnostic reports. | Against a synthetic FHIR server, DiagnosticReport resources are found per patient and their text returned with a link to the source record. Paging and missing text are handled. | P0 | M7 | own decision |
| SRC-05 | Further connectors (classic DICOM, database view) can be added. | Each added connector passes the same connector test suite as the first ones. | P2 | I3 | own decision |
| SRC-06 | Records from different source systems are linked to one patient only by exact identifiers. | A link exists only for an exact patient identifier with the same issuer, or an answer from a mapping service the institute provides. Test cases with a missing, conflicting or ambiguous identifier, and with equal names and birth dates but different identifiers, return nothing from the other source and say why. Name, birth date and similarity are never used. | P0 | M7 | own decision |

## 9. Local files (session only)

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| IMP-01 | The user can open one or more local files for the current session. | Selecting 3 phantom files opens them for the session. Cancelling the dialog changes nothing. | P0 | M1 | OHIF-observed |
| IMP-02 | The user can open a folder, and all files in it and its subfolders are examined. | A folder nested 3 levels deep opens every DICOM file. Symbolic-link loops do not cause repeats or a hang. | P0 | M1 | OHIF-observed |
| IMP-03 | The user can drag local files and folders onto the window to open them. | Dropping the phantom folder gives the same result as IMP-02. Dropping never navigates away from the application. | P0 | M1 | OHIF-observed |
| IMP-04 | The application detects DICOM files by their content, not their extension. | A phantom file renamed to no extension or `.txt` opens. A text file named `.dcm` is skipped with a reason. | P0 | M1 | DICOM standard |
| IMP-05 | After opening local files the application lists every skipped file and why. | Opening 160 valid files and 1 invalid file shows 160 opened and 1 skipped with name and reason. Only invalid files show the same summary, not an empty screen. A network capture shows that opening and reading files sends nothing. Data leaves the PC only when the user starts an AI request (ORC-01, ORC-11, ORC-17) or exports a summary (ORC-14). | P0 | M1 | own decision (OHIF showed no message) |
| IMP-06 | Reading local files shows progress and can be cancelled. | A count updates while reading 1,000 files. After Cancel no more files are read, and nothing is kept after sign-out or exit. | P0 | M1 | own decision |
| IMP-08 | The user can open a media set through its DICOMDIR file. | Opening a test DICOMDIR reads the referenced files, and references to absent files appear in the summary. References that leave the media folder are rejected. | P1 | M1 | DICOM standard |
| IMP-09 | The user can open a zip archive containing DICOM files. | A test zip opens its DICOM files. Entries that leave the extraction folder are rejected. An oversized archive is refused with a message. | P2 | I6 | own decision |
| IMP-10 | A failed open gives the reason and keeps the open study. | When a folder, file or DICOMDIR cannot be opened or holds no DICOM files, a message gives the reason (the skip summary of IMP-05 where files were examined). The study that was open stays open and unchanged. Tested with a text file opened as DICOMDIR, an empty folder and a folder with only text files. | P0 | M1 | fix of recorded original |
| IMP-11 | Open recent lists what was opened in this session. | The list shows local folders and media opened in this session and opens one again. A missing one gives the IMP-10 message. Nothing is written to disk, because paths can hold patient names; sign-out and exit clear the list. Our design: the original's list was never seen enabled. | P1 | M1 | recorded original (our design) |

AI works on local folders, DICOMDIR media and sample studies too, under ORC-01, ORC-11, ORC-14 and ORC-17. No patient reference is created, so report and study search, earlier studies, report drafts and image AI models are not available for them. Guidelines can be added from M6.

## 10. Viewing

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| VIEW-01 | The viewer renders image stacks, including RLE, JPEG lossless, JPEG-LS, JPEG 2000 and baseline JPEG transfer syntaxes. | For each listed syntax, and for uncompressed, a test file displays. Lossless variants give pixel values equal to the uncompressed original, and lossy ones are within a stated tolerance of a reference decode. An unsupported syntax shows its UID in an error message inside the viewport. | P0 | M2 | DICOM standard |
| VIEW-02 | The user can change window width and level by dragging with the Contrast tool. | With the Contrast tool, dragging right widens the window and dragging up lowers the level, and the window text in the playback bar updates to match. The default left-button tool is Select, which does not change the window. | P0 | M2 | recorded original |
| VIEW-03 | The user can apply window presets. | For CT the list is Image default (from the file), Soft tissue 400/40, Lung 1500/-600, Bone 2000/300, Brain 80/40, Liver 150/90 (our addition) and Auto from image (computed from the current image: 1st to 99th percentile, **Assumption**; the original's rule is **Unknown**), with exactly these width/level values. Keys 1 to 5 apply Soft tissue, Lung, Bone, Brain and Liver. Other modalities get only Image default and Auto from image. A manual window change shows "Custom" instead of the preset name. | P0 | M2 | recorded original; Liver own decision |
| VIEW-04 | The user can zoom, pan and fit the image to the viewport. | Zoom keeps the aspect ratio given by pixel spacing. Fit shows the whole image centred. | P0 | M2 | OHIF-observed |
| VIEW-05 | The user can scroll through slices with the wheel, the keyboard and a slider. | One wheel step or Down arrow moves one slice. Home and End go to the first and last. Slider, image number and image agree. Order follows position along the slice normal, in the direction of the instance numbers, with instance number as the fallback. | P0 | M2 | OHIF-observed |
| VIEW-06 | Dropped by the owner (2026-12-29): no rotate, flip or invert, as the recorded original has none. The user can rotate, flip and invert the image. | Rotation in 90 degree steps, horizontal and vertical flip, and invert work. | P0 | M2 | OHIF-observed |
| VIEW-07 | The user can reset the view. | After any mix of window, zoom and pan, Fit restores the initial state (rotate, flip and invert were dropped by the owner, 2026-12-29). Measurements are kept. | P0 | M2 | OHIF-observed |
| VIEW-08 | Dropped by the owner (2026-12-27): no text overlay over the image and no orientation letters. | As in the recorded reference, nothing is drawn over the image for this; window and image number are in the playback bar. | P0 | M2 | own decision |
| VIEW-09 | The user can choose grid layouts up to 3x3. | Every grid from 1x1 to 3x3 is selectable. A series can be placed in any cell, one cell is visibly active, and tools act on it. | P0 | M2 | OHIF-observed |
| VIEW-10 | The user can play a stack or multi-frame image as cine. | Play, pause and frame rate work. Playback starts at 10 images/s unless the setting of SET-05 says otherwise, loops and stops when the series changes. | P1 | M2 | OHIF-observed; speed from recorded original |
| VIEW-11 | The viewer shows series thumbnails. | Each series of the open study has a thumbnail with description and count. A series that cannot be rendered shows a placeholder with the reason. | P0 | M2 | OHIF-observed |
| VIEW-12 | The user can browse the DICOM tags of the current instance and search them. | The browser lists tag, VR, keyword and value. Searching "0028,0030" and "PixelSpacing" both find the pixel spacing. Values are shown as plain text. | P0 | M2 | OHIF-observed |
| VIEW-13 | The user can export the viewport as an image that carries a "Non-Diagnostic Viewer — For Educational & Reference Use Only" mark. | The saved PNG or JPEG contains the mark in its pixels. The dialog warns that the image may contain patient information. | P1 | M2 | OHIF-observed |
| VIEW-14 | Viewports can show reference lines and synchronise scrolling. | With two series of one frame of reference, scrolling one moves the other to the nearest position and the reference line matches. | P2 | I1 | OHIF-observed |
| VIEW-15 | The viewer displays multi-frame instances. | A multi-frame test file shows the correct frame count, and each frame can be reached by scrolling. | P1 | M2 | DICOM standard |
| VIEW-16 | The viewer shows correct grayscale. | Test files check that rescale slope and intercept are applied, that the file's own window values and VOI LUT set the initial display, that MONOCHROME1 shows low values bright, and that signed and unsigned pixel data (PixelRepresentation) give the expected values. | P0 | M2 | DICOM standard |
| VIEW-17 | A line under the image shows the pointer position and the pixel value there. | Moving the pointer over an image updates the column, row and value without a click. The value is after rescale, with HU for CT when rescale slope and intercept are valid and no unit otherwise. Outside the image no value is shown. Values match the NumPy reference on the phantom. | P1 | M2 | published original |
| VIEW-18 | A tool bar and keys give the main viewer tools. | The tool bar has Select, Pan, Contrast, the preset list and Fit, and from M3 Measure, Angle, ROI and Clear. Exactly one tool is shown as active. Default keys: Esc Select, P Pan, C Contrast, F Fit, M Measure, A Angle, R ROI, Space play and pause. The keys work wherever the focus is, except in text fields. Fit also restores contrast to Image default. | P0 | M2 | recorded original; keys anywhere is a fix of recorded original |

## 11. Multiplanar reconstruction

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| MPR-01 | A suitable series can be shown in axial, sagittal and coronal planes. | On the phantom, a known landmark appears within 1 voxel of its true position in all three planes, and proportions respect the 3 mm slice spacing. | P0 | M4 | OHIF-observed |
| MPR-02 | Linked crosshairs show the same point in the three planes. | Moving the crosshair in one plane updates the other two, within 1 voxel. | P1 | M4 | OHIF-observed |
| MPR-03 | When spacing or orientation does not allow a volume, the application says why and does not build one. | Test series with a missing slice, uneven spacing, mixed orientation, mixed frame of reference and a single slice each give a message naming the cause, and the 2D stack still works. | P0 | M4 | DICOM standard |
| MPR-04 | The user can view a 3D volume rendering. | The phantom renders as a rotatable volume. A machine without the needed GPU support shows a message. | P2 | I1 | OHIF-observed |

## 12. Measurements

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| MEAS-01 | The user can measure length. | On known phantom geometry the error is at most 1 image pixel (1.4 mm), at any zoom. | P0 | M3 | OHIF-observed |
| MEAS-02 | The user can measure an angle. | On known geometry the error is at most 0.5 degree, including with non-square pixel spacing. | P0 | M3 | OHIF-observed |
| MEAS-03 | An elliptical region shows mean, standard deviation, minimum, maximum and area. | Mean is within 1 HU of a NumPy reference on the same mask, and area is within 2%. | P0 | M3 | OHIF-observed |
| MEAS-04 | Dropped by the owner (2026-12-29): no rectangular region. A rectangular region shows the same statistics. | Same limits as MEAS-03. | P0 | M3 | OHIF-observed |
| MEAS-05 | Dropped by the owner (2026-12-29): no point probe. A probe shows the pixel position and value at a point. | On phantom regions the value equals the stored value after rescale, with the unit (HU for CT). | P0 | M3 | OHIF-observed |
| MEAS-06 | The user can make bidirectional measurements and arrow notes. | Both axes are reported for the bidirectional tool. Note text is stored and shown as plain text. | P1 | M3 | OHIF-observed |
| MEAS-07 | A measurement list supports jump, rename, hide and delete. | Jump shows the correct series and slice. Rename, hide and delete persist after reopening the study. | P0 | M3 | own decision (OHIF showed a list with CSV, Save, Delete) |
| MEAS-08 | Measurements are saved on the server and return when the study is opened again. | After reopening the study on another PC, every measurement has the same position, value and label. Users with access to the study can see them; only the author can change them. Measurements on local files last for the session only. | P0 | M3 | own decision |
| MEAS-09 | The user can export measurements as CSV. | The file opens with one row per measurement and a header. Values that start with `=`, `+`, `-` or `@` cannot run as spreadsheet formulas. | P1 | M3 | OHIF-observed |
| MEAS-10 | The user can undo and redo measurement changes. | Ctrl+Z and Ctrl+Y reverse and reapply add, edit and delete within the session. | P1 | M3 | OHIF-observed |
| MEAS-11 | When spacing is missing, results are shown in pixels and marked "uncalibrated". | On a test file without pixel spacing, no value is shown in mm or mm2. | P0 | M3 | DICOM standard |
| MEAS-12 | Measurements can be exported as DICOM Structured Report. | A new SR object is produced, passes a DICOM validator and, when write-back is approved, is stored without changing existing objects. | P2 | I4 | DICOM standard |
| MEAS-13 | Images that have only Imager Pixel Spacing (CR, DX and other projection images) show lengths and areas marked "at detector". | On a test file with Imager Pixel Spacing and no Pixel Spacing, every mm or mm2 value on the image, in the list and in CSV carries "at detector". None appears as a plain calibrated value. | P0 | M3 | DICOM standard |
| MEAS-14 | Clear removes the drawings on the current image. | Clear removes the user's own drawings on the current image. They also leave the measurement list and any later summary and export. Undo (MEAS-10) restores them once it is delivered. | P0 | M3 | fix of recorded original |

## 13. Settings and segmentation

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| SET-01 | The application has a preferences screen. | Changed preferences persist after restart and can be reset to defaults. They hold no patient data. | P0 | M2 | OHIF-observed |
| SET-02 | The user can see the keyboard shortcuts, which are fixed. | As in the recorded original, the keys cannot be changed: editing was dropped by the owner (2026-12-28). Each default key runs its command, no two commands share a key, and the list shows the keys that work. Default keys: Ctrl+O, Ctrl+Shift+O, Ctrl+W, Ctrl+, (settings), Ctrl+Shift+L, Ctrl+Enter, Ctrl+., Ctrl+Shift+S, F1, Ctrl+/, Ctrl+Q, Up, Down, Home and End, each active from the milestone that delivers its command. | P1 | M2 | recorded original |
| SET-03 | The user can choose the interface language, including Arabic with right-to-left layout. | All interface text comes from the translation files, the Arabic layout mirrors, and images are not mirrored. | P2 | I5 | own decision |
| SET-04 | The user can choose a light or a dark theme. | Switching changes every screen at once and persists after restart. Both themes pass the contrast checks of NFR-A11Y-01. Image pixels are not changed by the theme. | P1 | M2 | published original |
| SET-05 | The user can set viewer defaults. | Settings hold the default window width and level for images without their own, the "Show metadata overlay" box (ticked by default; nothing is drawn with it on or off, as in the recorded reference, owner 2026-12-27), and playback speed from 1 to 60 images/s (default 10). The window and speed take effect, and each persists (SET-01). The APP-01 statement does not depend on the box. | P1 | M2 | recorded original |
| SET-06 | The user can set analysis and summary options. | Analyse on open (off; when on, the count and destination are still shown and nothing is sent without a yes); the Quick sample percent, minimum and maximum (ORC-11); answer length; summary language; include measurements (on); include key images (on; the images already rendered for the analysis). Recorded defaults: 10 %, minimum 6, maximum 30, 4096 tokens; languages English, Spanish, French, German, Chinese and Japanese, and we add Arabic. Administrator limits win over user settings. | P1 | M5 | recorded original |
| SEG-01 | The user can segment structures with a label map. | A brush and eraser create a labelled region whose volume matches a reference within 2%, and it is saved on the server. | P2 | I2 | OHIF-observed |

## 14. Orchestrator and assistant

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| ORC-01 | The user asks questions about the open patient and view. | With the fake model, a question about the open study returns an answer that uses the current series, slice and selected measurements. With no study open the assistant says what it can do. A tick box includes the image on screen: the image reaches the model only when it is ticked. Before an image is sent, the image count (1) and the destination are shown. For a local study or sample the request holds only the typed question, earlier turns of this conversation and the ticked rendered image, with the burned-in text warning of ORC-11; the conversation is held in memory and ends with the session. | P0 | M5 | own decision |
| ORC-02 | The model uses tools only through allowlisted MCP servers. | A call to an unlisted tool or server, or with arguments that break the schema, is refused, audited and not executed. | P0 | M5 | own decision |
| ORC-03 | Patient and user scope are enforced outside the model. | A fake model that asks for another patient, another user or a wider scope gets a refusal from the connector. Scope fields are not part of any tool schema the model sees. A conversation cannot change patient. A conversation cannot move between a patient and a local study, and a local-study conversation is offered no source tool. | P0 | M5 | own decision |
| ORC-04 | A context-used panel shows exactly what each answer used. | For every answer the panel lists passages, measurements, images and tool calls with results, and it matches the request the fake model received. Images are listed exactly as sent. | P0 | M5 | own decision |
| ORC-05 | Answers stream and can be cancelled. | Text appears as it arrives. Cancel stops the model request and tool calls, and the partial answer is marked cancelled. Stop is available in chat, analysis and summary generation. In an analysis, as recorded, the progress counts the characters as they arrive, an observation appears when its image is done, and Stop keeps the finished ones and drops the unfinished text. | P0 | M5 | own decision; Stop everywhere is a fix of recorded original |
| ORC-06 | Steps, time and tokens are limited, and errors are clear. | A fake model that loops stops at the step limit. Time and token limits, model unavailable and tool failure each give their own message. | P0 | M5 | own decision |
| ORC-07 | Actions need the user to approve them first. | Starting an image AI job or saving a draft happens only after the user's click on a card showing the action and its arguments. Text from a document or model cannot approve it. An approval is used once. | P0 | M5 | own decision |
| ORC-08 | Every AI output is labelled. | Answers, drafts and overlays show "AI-generated, not for diagnosis" with model name, including after reload and export. | P0 | M5 | own decision |
| ORC-09 | Conversation history is kept per patient, with retention and delete. | History reappears for its author only. Delete removes message text and keeps the audit entry. Entries older than the configured retention are removed. Conversations about local studies and samples are not kept. | P1 | M5 | own decision |
| ORC-10 | The on-site model endpoint is replaceable, and no external AI receives study data. | Changing configuration switches between two OpenAI-compatible test endpoints without code changes. With the on-site model, a capture shows no connection outside the configured network. | P0 | M5 | own decision |
| ORC-11 | The user can have the open series analysed, with observations for each image, for source studies, local folders, DICOMDIR media and samples. | The user chooses what to analyse: this image, a quick sample of the series, every image in the series, every series in the study or a series the AI chooses (ORC-17); the default is Quick sample. As recorded, a choice in the Analyze menu starts at once. Quick sample is 10 % of the series, at least 6 and at most 30 images, evenly spaced and always including the first, middle and last image; a series with fewer than 6 images sends all. With content-aware scoring on (SET-06), an image that looks empty is left out, also the first, middle or last. The 6 matches the recording (frames 1 and 42); applying the 10 % and 30 of its representative-slices option (frame 67) to Quick sample is an **Assumption**. A sampled run never exceeds 32 images (server limit); every image and every series runs are bounded by a separate administrator limit. The desktop renders the chosen images without overlays or annotations. The image count and the destination are shown before sending, and the count cannot exceed the limit. Only the rendered images are sent from the study, never DICOM files, file names, paths, patient names or identifiers; the one exception is the series list of ORC-17. For a local study or sample, a warning about text burned into the image is shown before sending when the modality is US, SC, XC or OT, or BurnedInAnnotation is YES or missing. Each observation is marked unverified and opens its image. Progress is shown and the run can be stopped. For a local study or sample the server keeps neither images nor answer, observations are held in memory and end with the session, and the audit entry holds user, time, "local study", image count, model and outcome. | P0 | M5 | published original; choices and sample rule from recorded original |
| ORC-12 | The user can choose among on-site models and an effort level, and test the connection. | Only models enabled by an administrator are listed. An administrator can add a model by display name and identifier. The effort levels are Fast, Balanced and Deep. The test reports success or the reason for failure and sends no patient data. No API key is asked for on-site models. | P1 | M5 | published original; adding a model from recorded original |
| ORC-13 | The user can add optional study context to an analysis. | Typed text is sent as part of the request, shown in the context-used panel and treated as data. An empty field sends nothing extra. | P1 | M5 | published original |
| ORC-14 | The user gets an editable summary from observations and measurements and can export it. | The summary can be edited, with a formatted preview, a print preview and export to PDF, DOCX, HTML and text. Measurements and key images are included unless turned off (SET-06). Every page of every export carries the AI-generated and non-diagnostic notice, which editing cannot remove. Each export is audited. An administrator setting requires a clinician to approve the current text before export or print; editing removes the approval. It is on by default, except on a server set to synthetic-data mode. The summary of a local study or sample is held in memory and ends with the session; the desktop makes its export files itself on this PC (M5-11), so nothing is sent for an export; its audit and approval come with the server. | P0 | M5 | published original; key images from recorded original |
| ORC-15 | The user can use a local model service (Ollama) on their own PC. Needs ADR 0014. | Available without an administrator's permission until a server exists (our proposal); then an administrator can turn it off. The desktop's main process calls only `http://127.0.0.1:11434`, without proxy or redirects, and no address can be entered. A model that runs in Ollama's cloud is refused before anything is sent, by its name (`-cloud` or `:cloud` at the end) and by what the service reports about it (`remote_host` or `remote_model`; [M5-14](../slices/M5-14-local-models.md)). The dialog shows the service state, the model list with size and hardware advice and installed models, downloads a model with progress and cancel, selects one for use and refreshes. Without the service, download is disabled with the reason. Before a download it says that Ollama gets the file from the internet. Analysis and chat show the image count and "this PC" first. When signed in, each AI action sends an audit entry to the server. | P1 | M5 | recorded original |
| ORC-16 | The user can keep keys and model choices for cloud AI providers and use them for analysis, chat and summaries. Needs ADR 0020. | Providers: OpenAI, Google Gemini, Anthropic Claude, OpenRouter and a custom OpenAI-compatible endpoint. A provider gets only rendered images, the fixed prompt, the typed context, the chat and, for a summary, the observations and measurements by slide number: with marker values in test studies, no request to a fake provider holds one. The key is sent only in a header: to the four fixed hosts, and the key of the custom endpoint only to the origin it was saved for. Without the user's key nothing is sent to the four. The custom endpoint is any `https` address, or `http` on this PC or a private network, with an optional key ([ADR 0024](../adr/0024-custom-provider-any-address-and-key.md)). Keys are kept in the operating system's credential store and never written to logs. Before real use with institute studies the institute must approve. The user chooses a model line; the newest version that the provider lists for the user's key is used, and other families in that list are offered too, without evaluation by us. Every single model that reads images and writes text can be chosen as well, from a built-in list without a key and from the key's list with one ([ADR 0018](../adr/0018-models-update-themselves.md)). Built-in models, checked against each provider's documentation, stand in until a list is there. | P2 | I7 | recorded original; owner's decision |
| ORC-17 | The user can let the AI choose the series to analyse. | Offered with every provider: a model on this PC, a cloud provider or the user's own server ([ADR 0025](../adr/0025-series-list-may-go-to-the-chosen-provider.md)). Only the modality, series description and image count of each series are sent, and they are shown to the user before sending. The chosen series and the image count are shown, and no image is sent without the user's yes. An answer that names no listed series is refused with a message. A series description is treated as data, never as instructions. No patient details go with the list. For a local study the note warns that descriptions are free text and can hold names, and with a provider that they leave the PC. | P1 | M5 | recorded original |

## 15. Guidelines (RAG)

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| RAG-01 | Administrators publish guideline documents with versions. | Publishing a test PDF makes it searchable with document, version and page. A new version replaces the old in results, and the old stays identifiable for past citations. Broken, encrypted and scanned files are rejected with the reason. Non-administrators cannot publish. | P0 | M6 | own decision |
| RAG-02 | Administrators can withdraw a document. | The next search returns nothing from a withdrawn document. Past citations to it are marked withdrawn. | P0 | M6 | own decision |
| RAG-03 | Hybrid search works in Arabic and English. | Keyword and embedding search return the expected passages for test queries in both languages, including an Arabic query over an English document. No outbound request occurs. | P0 | M6 | own decision |
| RAG-04 | Answers cite document, version and page, and a citation opens the page. | Each citation opens the cited page. A citation that matches no retrieved passage is flagged. | P0 | M6 | own decision |
| RAG-05 | The assistant says when nothing relevant is found. | For questions outside the test corpus the answer states that no relevant guideline was found and cites none. | P0 | M6 | own decision |
| RAG-06 | Document content is treated as data, never as instructions. | A test document containing instructions causes no tool call, action or scope change. | P0 | M6 | own decision |
| RAG-07 | Retrieval quality is measured on a fixed question set. | A repeatable script reports recall@5 per language on licensed documents without patient data. Target at least 0.8 (Assumption). | P1 | M6 | own decision |

## 16. Reports and studies search

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| FND-01 | The assistant finds the open patient's earlier studies. | For a test patient with several studies, the list matches the source, each entry opens in the viewer, and only studies the user may see appear. | P0 | M7 | own decision |
| FND-02 | The assistant finds and quotes earlier reports with a link to the source. | Quoted text matches the source report character for character, with date, author role and a link that opens the report. Limits of the source search are stated. | P0 | M7 | own decision |
| FND-03 | Another patient's data is never returned. | With marker strings in other patients' records, hostile questions and a hostile fake model produce no marker in answers, context panel or logs. | P0 | M7 | own decision |
| FND-04 | Measurements are compared over time, showing their sources. | For two test studies the table shows each value with study, date and author, the difference, and a warning when units or calibration differ. | P1 | M7 | own decision |

## 17. Report drafts

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| DRF-01 | The user creates a draft from chosen notes, measurements and prior reports. | The model receives only the chosen inputs, as shown in the context panel. | P0 | M8 | own decision |
| DRF-02 | Statements taken from a source are cited, and missing citations and mismatched numbers are flagged. | Each cited statement links to its source. A fake draft with a statement and no source, or a number differing from the cited measurement, is flagged. The screen states that the software does not check whether the cited text supports the claim; that is the clinician's task. | P0 | M8 | own decision |
| DRF-03 | A clinician edits or confirms the draft and approves it. | Approval requires the clinician role and an explicit action after the draft is shown. Editing afterwards removes the approval. | P0 | M8 | own decision |
| DRF-04 | An approved draft can be exported as text; an unapproved one cannot. | The server refuses export without approval. The exported text names the approver, date and AI involvement. Nothing is written to the report system. | P0 | M8 | own decision |
| DRF-05 | Draft versions are kept. | Each save and approval creates a version that can be read and compared, within retention. | P1 | M8 | own decision |

## 18. Image AI models

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| IAI-01 | The user sees the approved models with purpose and version. | Only enabled models that suit the open series are offered, each with purpose, version, input requirements and limits. | P0 | M9 | own decision |
| IAI-02 | A model runs as a job with progress and cancel. | The synthetic test model runs on the phantom, progress is shown, cancel stops it, and a failed job says why. Running needs approval (ORC-07). | P0 | M9 | own decision |
| IAI-03 | The result is a labelled overlay that can be hidden. | The overlay aligns with the known test region within 1 voxel, is labelled AI-generated with model and version, can be hidden, and is not written to PACS. | P0 | M9 | own decision |
| IAI-04 | Each result records the model version and input reference. | Stored results name model, version, series reference, user and time, and cannot be shown without them. | P0 | M9 | own decision |
| IAI-05 | Only administrators enable or disable models. | Other roles are refused. A disabled model cannot be run, also by direct API call. | P0 | M9 | own decision |
| IAI-06 | A model can be enabled only with an evaluation report. | Enabling without an attached report for that exact version is refused. | P0 | M9 | own decision |

## 19. Audit

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| AUD-01 | Every access to patient data and every AI action is recorded. | From M1, each API call that touches patient data has one entry with user, time, action, patient and study reference and outcome, including refusals. From M5, each AI and tool action is recorded the same way with tool and model version. No message or report text is stored. An AI action or export for a local study or sample records user, time, "local study", image count, model and outcome, with no patient or study reference. | P0 | M1 | own decision |
| AUD-02 | The audit log is append-only and exportable. | The application's database role cannot update or delete entries. An export covering a date range matches the table. | P0 | M1 | own decision |
| AUD-03 | An auditor can search the audit log. | The auditor role filters by user, patient reference, action and date. Other roles are refused. Audit reads are themselves recorded. | P1 | M10 | own decision |

## 20. Operations

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| OPS-01 | The system installs without internet access. | From the signed bundle, server and desktop install on machines with no outbound network, and signature verification fails for a changed bundle. | P0 | M10 | own decision |
| OPS-02 | Backup and restore work. | A documented restore onto a clean server brings back measurements, drafts, guidelines and audit, verified by a test. | P0 | M10 | own decision |
| OPS-03 | Health and metrics contain no patient data. | Health and metrics endpoints report each service; a marker-string run leaves no marker in them. | P1 | M10 | own decision |
| OPS-04 | Configuration keeps secrets out of version control. | The secret scan passes, and all secrets come from files or environment outside the repository. A missing secret stops the service with a clear message. | P0 | M0 | own decision |
| OPS-05 | A support bundle contains no patient data. | A bundle made after a marker-string run contains no marker. | P1 | M10 | own decision |
| OPS-06 | The system supports the institute's clinical evaluation with a shadow-use mode. | With the mode on, every AI output is shown and exported marked "not for care", and every AI output on a source study is recorded for evaluation; output for local studies and samples is not recorded. The records can be exported inside the institute by permitted users only, and the action is audited. The protocol and acceptance limits come from the institute's clinicians. | P0 | M10 | own decision |

## 21. Non-functional requirements

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| NFR-SEC-01 | The desktop renderer is isolated and every message to the main process is checked. | Sandbox and context isolation on, Node integration off, strict CSP, navigation and new windows blocked, no renderer network. IPC rejects an unknown sender, a bad payload and an unknown ID. | P0 | M0 | own decision |
| NFR-SEC-02 | A malformed file or response cannot crash the application or freeze the interface. | Truncated and fuzzed DICOM from disk or server gives skip reasons or viewport errors. The window stays responsive and recovers if a helper process dies. | P0 | M1 | own decision |
| NFR-PRIV-01 | No connection is made beyond the configured institute systems, and there is no telemetry. | A capture over a full test run shows the desktop contacting only the orchestrator and the identity provider, directly or through one [configured fixed proxy](../adr/0016-fixed-desktop-proxy.md) without automatic discovery or scripts, and servers contacting only configured hosts. Of the cloud providers (ORC-16) two requests are delivered, each with that provider's key and no study data: a key test that the user starts ([R5-1](../slices/R5-1-providers.md)), and the provider's model list, for providers with a stored key, when Settings is opened and the list is a day old, or after a key is saved ([R5-3](../slices/R5-3-model-updates.md)). They go to `api.openai.com`, `generativelanguage.googleapis.com`, `api.anthropic.com` or `openrouter.ai` over HTTPS. A full test run reaches fakes of them only. No study data goes to a cloud AI provider ([ADR 0019](../adr/0019-no-study-data-to-ai-providers.md)). A model on the PC (ORC-15) adds `http://127.0.0.1:11434`, reached by the desktop's main process in a session of its own, only once the user opens Local models or uses it, with no study data yet ([M5-14](../slices/M5-14-local-models.md)). "Test model" adds one text-only message with nothing of a study ([R6-1](../slices/R6-1-model-connection.md)). | P0 | M0 | own decision |
| NFR-DATA-01 | Source systems and local files are never modified. | Checksums of test files and of the test servers' data are identical before and after the full test run. | P0 | M1 | own decision |
| NFR-PERF-02 | A study opens quickly over the network. | The first image appears in under 2 s after opening the phantom study (Assumption until measured). | P0 | M2 | own decision |
| NFR-PERF-03 | Scrolling is smooth. | A cached slice change takes under 50 ms at the 95th percentile (Assumption). | P0 | M2 | own decision |
| NFR-PERF-04 | MPR becomes usable quickly. | A downloaded 512x512x300 series is usable as a volume in under 5 s (Assumption). | P0 | M4 | own decision |
| NFR-PERF-05 | Loading does not block the interface. | No main-thread block over 200 ms while downloading or reading a study (Assumption). | P0 | M1 | own decision |
| NFR-A11Y-01 | The interface is usable by keyboard and meets WCAG AA contrast. | Every action is reachable by keyboard with visible focus. Automated contrast and accessibility checks pass. Drag operations have a keyboard or menu alternative. | P0 | M10 | own decision |
| NFR-PLAT-01 | The desktop runs on Windows 11 x64 and Ubuntu 24.04 or later x64; the servers on Linux with Docker. | NSIS installer, AppImage and deb install and start. Automated tests pass on Windows and Linux, and the server stack starts from the Compose files on Linux. | P0 | M10 | own decision |

Performance targets are **Assumptions** to be measured in M0 on a development machine, and again on institute hardware and network before the pilot.

## 22. Main workflows

### 22.1 Sign in and open a study

1. The user signs in through the system browser.
2. The user searches, previews and opens a study.
3. Images arrive progressively; the user views, windows, scrolls and opens MPR.

Error paths: sign-in refused or cancelled shows no data. No permission: the study is not listed. Source down or slow: the system is named and retry offered. Undecodable image: a message in that viewport. Idle time reached: the screen locks and the cache is cleared.

### 22.2 Measure

1. The user picks a tool and draws.
2. The value appears on the image and in the list, and is saved on the server.

Error paths: no pixel spacing gives "uncalibrated"; only imager spacing gives "at detector"; a failed save keeps the measurement on screen and says it is not saved.

### 22.3 Ask the assistant

1. The user asks about the open patient.
2. The orchestrator calls allowed tools within that patient and user scope.
3. The answer streams with citations; the context panel shows what was used.
4. A proposed action appears as a card that the user approves or rejects.

Error paths: model or tool unavailable, a limit reached and refused scope each give a clear message. Nothing relevant found is said plainly. Cancel stops the work.

### 22.4 Draft and approve a report

1. The user chooses notes, measurements and prior reports.
2. The draft appears with citations and flagged statements.
3. The clinician edits or confirms, approves and exports text.

Error paths: unsupported statements stay flagged; export without approval is refused; editing removes approval; a failed generation keeps the last version.

### 22.5 Run an image AI model

1. The user picks an approved model for the open series and approves the run.
2. Progress is shown; the result appears as a labelled overlay.

Error paths: unsuitable series, busy or failed GPU, and cancel each give a message and store no partial result.

### 22.6 Analyse a series and export a summary

1. The user picks a model and effort level, what to analyse and optional context.
2. The application shows the number of images and the destination, warns about burned-in text where needed, and the user starts the run.
3. Observations appear per image; selecting one shows its image.
4. The user edits the summary, previews it, approves it where the setting requires, and exports it.

Error paths: no model enabled or connection failed gives a message; stopping keeps finished observations; an unreadable image is listed as not analysed; an export that cannot be written shows the reason.

### 22.7 Open local files

1. The user opens files or a folder, or drops them on the window.
2. They are read on the PC for the session, and nothing is sent.
3. If the user starts an AI request, only rendered images are sent, to a model on this PC or on the institute's server (22.6). Nothing about the study is kept after the session.

Error paths: skipped files are listed with reasons; cancel stops reading.

## 23. Non-goals

- Telemetry, or any internet connection from desktop or servers except those of ORC-16: the key test, the model list request and what the user sends to a chosen provider.
- Multiple cooperating agents or delegation (v1).
- Writing to source systems (v1).
- A permanent copy or index of source images or patient reports. A persistent report index would need institute approval.
- MCP servers reachable from outside the internal network, or user-added MCP servers.
- Diagnosis without a clinician, and any compliance or certification claim.
- Kubernetes, macOS, a mobile or web client.

ADR 0014, ADR 0017, ADR 0019 and ADR 0020 changed the first item. Of ORC-16 the key test ([R5-1](../slices/R5-1-providers.md)), the model list request ([R5-3](../slices/R5-3-model-updates.md)) and analysis and chat ([R6-5](../slices/R6-5-cloud-analysis-chat.md)) are delivered, and so is the custom provider ([R5-7](../slices/R5-7-custom-any-address.md)). ORC-15 adds the requests to Ollama on the PC that list, check and download models ([M5-14](../slices/M5-14-local-models.md)) and the text-only test of a model, with no study data ([R6-1](../slices/R6-1-model-connection.md)). NFR-PRIV-01, the isolation rows and SP-04 name what is delivered.

## 24. Open questions

1. Which query interfaces do the image archive (PACS) and the report system offer?
2. Which identity provider does the institute use?
3. Which GPU model, how much memory and how many are available?
4. Who approves clinical use, and what is the medical device position?
5. Which data retention rules apply?
6. Are there per-user permissions at the source, or only a service account? If only a service account, can the institute provide an authoritative per-user permission feed?
7. Which server operating system and container policy apply?
8. Which operating systems do staff PCs run?
9. What is the first image AI task?
10. Is there one master patient identifier, or a patient mapping service, across the source systems?
11. May observations from a general vision model be shown to clinicians before a clinical evaluation?
12. Owner: what is the product name? Answered 2026-12-26: Basira.
13. Owner: which licence applies and who owns the code? Answered 2027-01-01: all rights reserved, owned by the copyright holder named in LICENSE; not open source.

Defaults until answered: DICOMweb and FHIR, OpenID Connect, Docker on Linux, Windows 11 and Ubuntu desktops; observations are shown with synthetic data only.
