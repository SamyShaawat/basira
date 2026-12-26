# Functional requirements

Status: approved by the owner on 2026-12-26. Milestone M0 may start.

Date: 2026-12-26. Working title: "AI DICOM Reader". Another vendor uses that name, so a different product name is needed before any release.

## 1. Purpose

A desktop application for Ubuntu and Windows that opens local DICOM files, keeps a study library, shows images in 2D and in three planes, takes measurements, and offers an optional AI assistant that the user consents to before each send. After v1.0, the assistant can use passages from the user's own medical reference documents (retrieval-augmented generation, RAG), and a local MCP server can give another application read-only access to studies and documents the user shares.

Evidence labels used in these documents:

- **Verified**: observed or read in a primary source, which is named.
- **Assumption**: believed, not yet checked.
- **Unknown**: not known.

Reference position:

- **Unknown**: the feature set, user interface and AI behaviour of the original "AI DICOM Reader 1.1.0". Only an unlicensed repack is on disk. It was not run or unpacked. No parity claim about it is possible.
- **Verified** (observed in a local run of OHIF Viewer v3.14.0, Linux, software WebGL): the behaviours marked "OHIF-observed" below. OHIF is a benchmark, not a source of code or design assets.

## 2. Users (Assumption)

| User | Needs |
|---|---|
| Person who has their own imaging on disc or in a folder | Open it, look through it, understand the terms |
| Student or researcher working with de-identified or synthetic data | Viewing, measurements, export |
| Developer or evaluator of the product | Repeatable behaviour that can be tested |

Clinicians making diagnostic or treatment decisions are **not** a target user.

## 3. Not for diagnosis

The application is **not a medical device** and is **not for diagnostic use**. It must show a persistent "Not for diagnostic use" statement on every screen. The AI assistant must not claim to detect or diagnose. Clinical use would need regulatory work that is out of scope.

## 4. Priorities and milestones

| Priority | Meaning |
|---|---|
| P0 | Needed for the baseline |
| P1 | In the baseline if nothing blocks it |
| P2 | After the baseline |

| Milestone | Content |
|---|---|
| M0 | Skeleton and spikes |
| M1 | Import and library |
| M2 | 2D viewer |
| M3 | Measurements |
| M4 | MPR |
| M5 | AI assistant |
| M6 | Hardening, accessibility, packaging, parity report. This is "baseline v1.0" |
| M7 | Reference documents (RAG), after v1.0, release v1.1 |
| M8 | MCP server, release v1.2 |
| I1 | 3D volume, reference lines, sync |
| I2 | Segmentation |
| I3 | Local AI endpoint |
| I4 | DICOMweb and PACS |
| I5 | SR, DICOMDIR, zip |
| I6 | Arabic and right-to-left |
| I7 | MCP client |

M3 and M4 both depend on M2 and can swap. M5 needs M2, plus measurement data from M3 for report drafts. M6 needs M0 to M5. M7 depends on M5 and M6. M8 depends on M3, M6 and M7. I7 depends on M5 and M8. The baseline contains no RAG or MCP code, tables or settings. Items in M7, M8 and I1 to I7 come after the baseline, each on its own branch, never mixed into baseline work.

"Basis" says where a requirement comes from: **OHIF-observed** (the behaviour was seen in OHIF), **own decision**, or **DICOM standard**. "OHIF-observed" means the behaviour exists there, not that our version must look or work the same in every detail.

The test data is the synthetic CT phantom (2 series of 80 slices, 256x256, pixel spacing 1.4 mm, slice spacing 3 mm, fictional patient) plus extra synthetic files where a criterion needs them.

## 5. Application

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| APP-01 | Every screen shows a persistent "Not for diagnostic use" statement. | The statement is visible and not dismissable on the empty library, study list, viewer, MPR, settings and every dialog, at 1440x900 and 1024x700. | P0 | M1 | own decision |
| APP-02 | The user can delete all application data. | After a confirmation that names what goes, the library, measurements, AI history, reports, request log, API key, preferences, application logs and database backups are gone. From v1.1 and v1.2 this also covers the reference document index, MCP access log and sharing flags. Cancelling changes nothing. Source files keep their checksums and paths. | P1 | M6 | own decision |

## 6. Import

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| IMP-01 | The user can open one or more selected files. | Selecting 3 phantom files in the file dialog adds 3 instances to the library. Cancelling the dialog changes nothing. | P0 | M1 | OHIF-observed |
| IMP-02 | The user can open a folder, and all files in it and its subfolders are examined. | A folder with files nested 3 levels deep imports every DICOM file. Symbolic-link loops do not cause repeats or a hang. | P0 | M1 | OHIF-observed |
| IMP-03 | The user can drag files and folders onto the window to import them. | Dropping the phantom folder gives the same result as IMP-02. Dropping onto the window never navigates away from the application. | P0 | M1 | OHIF-observed |
| IMP-04 | The application detects DICOM files by their content, not their extension. | A phantom file renamed to no extension or `.txt` is imported. A text file named `.dcm` is skipped with a reason. | P0 | M1 | DICOM standard |
| IMP-05 | After each import the application shows a summary listing every skipped file and why. | Importing 160 valid files and 1 invalid file shows "160 added, 1 skipped" with the file name and reason. An import of only invalid files shows the same summary, not an unexplained empty list. Duplicates are reported as such. | P0 | M1 | own decision (OHIF showed no message) |
| IMP-06 | A running import shows progress and can be cancelled. | A count of processed files updates during a 1,000-file import. After Cancel no further files are processed, already indexed files remain, and the summary says the import was cancelled. | P0 | M1 | own decision |
| IMP-07 | Files are indexed where they are, missing files are shown, and the user can relocate them. | No copy of an imported file is created. After moving the folder, its instances are marked missing. Choosing the new folder clears the marks only for files whose SOP Instance UID matches. | P0 | M1 | own decision |
| IMP-08 | The user can import a media set through its DICOMDIR file. | Opening a test DICOMDIR imports the referenced files, and references to absent files appear in the summary. | P2 | I5 | DICOM standard |
| IMP-09 | The user can import a zip archive containing DICOM files. | A test zip imports its DICOM files. Entries with paths that leave the extraction folder are rejected. An archive over the size limit is refused with a message. | P2 | I5 | own decision |

## 7. Library

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| LIB-01 | The library lists studies with patient, date, modality, description, accession number and instance count. | After importing the phantom, one row shows "PHANTOM^SYNTHETIC" (formatted), its date, CT, description, accession and 160. Empty values show as empty, not as "undefined". | P0 | M1 | OHIF-observed |
| LIB-02 | The user can filter the study list by text and by study date range, and reset the filters. | With 3 test studies, each text filter and each date bound returns exactly the expected rows. Reset restores all rows. | P0 | M1 | OHIF-observed |
| LIB-03 | The user can sort the study list by each column. | Each column sorts ascending and descending, with dates in date order and counts in number order. | P0 | M1 | OHIF-observed |
| LIB-04 | Selecting a study shows a preview of its series. | The preview lists both phantom series with modality, description and instance count, and opens a series on activation. | P1 | M1 | OHIF-observed |
| LIB-05 | The user can remove a study from the library without deleting any file. | A confirmation names what will be deleted (measurements, reports, AI history). After confirming, the study is gone and the checksum and path of every source file are unchanged. | P0 | M1 | own decision |

## 8. Viewing

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| VIEW-01 | The viewer renders image stacks, including RLE, JPEG lossless, JPEG-LS, JPEG 2000 and baseline JPEG transfer syntaxes. | For each listed syntax, and for uncompressed, a test file displays. Lossless variants give pixel values equal to the uncompressed original, and lossy ones are within a stated tolerance of a reference decode. An unsupported syntax shows its UID in an error message inside the viewport. | P0 | M2 | DICOM standard |
| VIEW-02 | The user can change window width and level by dragging. | Dragging changes both values and the overlay updates to match. It is the default left-button tool. | P0 | M2 | OHIF-observed |
| VIEW-03 | The user can apply window presets. | For CT, the presets give exactly: Soft tissue 400/40, Lung 1500/-600, Liver 150/90, Bone 2500/480, Brain 80/40 (width/level). Keys 1 to 5 apply them. | P0 | M2 | OHIF-observed |
| VIEW-04 | The user can zoom, pan and fit the image to the viewport. | Zoom keeps the aspect ratio given by pixel spacing. Fit shows the whole image centred. | P0 | M2 | OHIF-observed |
| VIEW-05 | The user can scroll through slices with the wheel, the keyboard and a slider. | One wheel step or Down arrow moves one slice. Home and End go to the first and last. Slider, overlay and image agree. Order follows position along the slice normal, with instance number as the fallback. | P0 | M2 | OHIF-observed |
| VIEW-06 | The user can rotate, flip and invert the image. | Rotation in 90 degree steps, horizontal and vertical flip, and invert work, and orientation letters follow the displayed image. | P0 | M2 | OHIF-observed |
| VIEW-07 | The user can reset the view. | After any mix of window, zoom, pan, rotate, flip and invert, Reset restores the initial state. Measurements are kept. | P0 | M2 | OHIF-observed |
| VIEW-08 | Each viewport shows a text overlay and orientation letters. | The overlay shows study date, series description, window width and level, and slice number. Letters are correct for axial, sagittal, coronal, flipped and rotated test cases. Without orientation data no letters are shown. | P0 | M2 | OHIF-observed |
| VIEW-09 | The user can choose grid layouts up to 3x3. | Every grid from 1x1 to 3x3 is selectable. A series can be placed in any cell, one cell is visibly active, and tools act on it. | P0 | M2 | OHIF-observed |
| VIEW-10 | The user can play a stack or multi-frame image as cine. | Play, pause and frame rate work. Playback loops and stops when the series changes. | P1 | M2 | OHIF-observed |
| VIEW-11 | The viewer shows series thumbnails. | Each series of the open study has a thumbnail with description and count. A series that cannot be rendered shows a placeholder with the reason. | P0 | M2 | OHIF-observed |
| VIEW-12 | The user can browse the DICOM tags of the current instance and search them. | The browser lists tag, VR, keyword and value. Searching "0028,0030" and "PixelSpacing" both find the pixel spacing. Values are shown as plain text. | P0 | M2 | OHIF-observed |
| VIEW-13 | The user can export the viewport as an image that carries a "Not for diagnostic use" mark. | The saved PNG or JPEG contains the mark in its pixels. The dialog warns that the image may contain patient information. | P1 | M2 | OHIF-observed |
| VIEW-14 | Viewports can show reference lines and synchronise scrolling. | With two series of one frame of reference, scrolling one moves the other to the nearest position and the reference line matches. | P2 | I1 | OHIF-observed |
| VIEW-15 | The viewer displays multi-frame instances. | A multi-frame test file shows the correct frame count, and each frame can be reached by scrolling. | P1 | M2 | DICOM standard |
| VIEW-16 | The viewer shows correct grayscale. | Test files check that rescale slope and intercept are applied, that the file's own window values and VOI LUT set the initial display, that MONOCHROME1 shows low values bright, and that signed and unsigned pixel data (PixelRepresentation) give the expected values. | P0 | M2 | DICOM standard |

## 9. Multiplanar reconstruction

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| MPR-01 | A suitable series can be shown in axial, sagittal and coronal planes. | On the phantom, a known landmark appears within 1 voxel of its true position in all three planes, and proportions respect the 3 mm slice spacing. | P0 | M4 | OHIF-observed |
| MPR-02 | Linked crosshairs show the same point in the three planes. | Moving the crosshair in one plane updates the other two, within 1 voxel. | P1 | M4 | OHIF-observed |
| MPR-03 | When spacing or orientation does not allow a volume, the application says why and does not build one. | Test series with a missing slice, uneven spacing, mixed orientation, mixed frame of reference and a single slice each give a message naming the cause, and the 2D stack still works. | P0 | M4 | DICOM standard |
| MPR-04 | The user can view a 3D volume rendering. | The phantom renders as a rotatable volume. A machine without the needed GPU support shows a message. | P2 | I1 | OHIF-observed |

## 10. Measurements

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| MEAS-01 | The user can measure length. | On known phantom geometry the error is at most 1 image pixel (1.4 mm), at any zoom. | P0 | M3 | OHIF-observed |
| MEAS-02 | The user can measure an angle. | On known geometry the error is at most 0.5 degree, including with non-square pixel spacing. | P0 | M3 | OHIF-observed |
| MEAS-03 | An elliptical region shows mean, standard deviation, minimum, maximum and area. | Mean is within 1 HU of a NumPy reference on the same mask, and area is within 2%. | P0 | M3 | OHIF-observed |
| MEAS-04 | A rectangular region shows the same statistics. | Same limits as MEAS-03. | P0 | M3 | OHIF-observed |
| MEAS-05 | A probe shows the pixel position and value at a point. | On phantom regions the value equals the stored value after rescale, with the unit (HU for CT). | P0 | M3 | OHIF-observed |
| MEAS-06 | The user can make bidirectional measurements and arrow notes. | Both axes are reported for the bidirectional tool. Note text is stored and shown as plain text. | P1 | M3 | OHIF-observed |
| MEAS-07 | A measurement list supports jump, rename, hide and delete. | Jump shows the correct series and slice. Rename, hide and delete persist after restart. | P0 | M3 | own decision (OHIF showed a list with CSV, Save, Delete) |
| MEAS-08 | Measurements are saved between sessions. | After closing and reopening, every measurement has the same position, value and label. No save button is needed. | P0 | M3 | own decision |
| MEAS-09 | The user can export measurements as CSV. | The file opens with one row per measurement and a header. Values that start with `=`, `+`, `-` or `@` cannot run as spreadsheet formulas. | P1 | M3 | OHIF-observed |
| MEAS-10 | The user can undo and redo measurement changes. | Ctrl+Z and Ctrl+Y reverse and reapply add, edit and delete within the session. | P1 | M3 | OHIF-observed |
| MEAS-11 | When spacing is missing, results are shown in pixels and marked "uncalibrated". | On a test file without pixel spacing, no value is shown in mm or mm2. | P0 | M3 | DICOM standard |
| MEAS-12 | Measurements can be exported as DICOM Structured Report. | A new SR file is written to a location the user picks, passes a DICOM validator, and source files are unchanged. | P2 | I5 | DICOM standard |
| MEAS-13 | Images that have only Imager Pixel Spacing (CR, DX and other projection images) show lengths and areas marked "at detector". | On a test file with Imager Pixel Spacing and no Pixel Spacing, every mm or mm2 value on the image, in the list and in CSV carries "at detector". None appears as a plain calibrated value. | P0 | M3 | DICOM standard |

## 11. AI assistant

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| AI-01 | The user can ask a question about the current view. | With AI enabled and a fake provider, a question sends one image of the active viewport without text overlay, long edge at most 1092 px, and shows the answer. | P0 | M5 | own decision |
| AI-02 | Before every send, a dialog shows the exact payload and waits for consent. | The bytes received by a fake provider for text and image equal those previewed. Closing or cancelling sends nothing. There is no "do not ask again". | P0 | M5 | own decision |
| AI-03 | Only allowlisted metadata is sent. | A test study with unique marker strings in names, IDs, dates, UIDs, descriptions and institution produces a request containing none of them. Patient sex and age bucket are absent unless switched on. | P0 | M5 | DICOM standard |
| AI-04 | A burned-in text guard warns the user and lets them black out areas. | With BurnedInAnnotation YES or missing, or modality US, SC, XC or OT, a stronger warning needs an extra confirmation. Blacked-out rectangles are zero-value pixels in the sent PNG, not an overlay. | P0 | M5 | DICOM standard |
| AI-05 | Answers stream and can be cancelled. | Text appears as it arrives. Cancel closes the connection, and the message is marked cancelled with any partial text kept. | P0 | M5 | own decision |
| AI-06 | Errors are clear, and retry is the user's action, except one automatic retry on 429 or 5xx before any output. | A fake provider returning 429 once then success gives one answer after exactly 2 requests. Returning 500 always gives exactly 2 requests and an error with a Retry action. An error after output starts gives no automatic retry. 401 and network failures give their own messages. | P0 | M5 | own decision |
| AI-07 | Conversation history is kept per study and can be deleted. | History reappears after restart. Deleting it removes the message text; the request log of AI-11 remains. | P1 | M5 | own decision |
| AI-08 | The user can get a report draft, edit it, mark it reviewed and export it as text. | The draft uses only the user's notes, measurements and allowlisted metadata. Export is disabled until marked reviewed. Editing afterwards clears the reviewed mark. The exported text states it is AI-generated and not for diagnosis. | P1 | M5 | own decision |
| AI-09 | The user can enter, test and remove the API key. | Test reports success or the reason for failure and sends no study data. After Remove the key is gone from disk. When no secret store exists, the key is kept for the session only and the screen says so. | P0 | M5 | own decision |
| AI-10 | All AI output is labelled. | Every answer and draft shows "AI-generated, not for diagnosis", including after reload. | P0 | M5 | own decision |
| AI-11 | A local log records each request. | Each request records time, provider, model, image count, field names sent, consent time, token counts when returned, and result. It contains no key, image or message text. | P0 | M5 | own decision |
| AI-12 | AI is off by default. | On a new install the assistant is inactive and no network request happens until the user enables it. | P0 | M5 | own decision |
| AI-13 | The user can use a local OpenAI-compatible model endpoint. | With a local test endpoint, a question is answered with no traffic leaving the machine. | P2 | I3 | own decision |

## 12. Reference documents (RAG, after v1.0)

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| RAG-01 | The user can add PDF, TXT and Markdown reference files, which are indexed in place and processed on the machine. | Adding one file of each type makes its text searchable, with page numbers for PDF. No copy of the file is made and no network request occurs. A broken PDF, an encrypted PDF, a scanned PDF without text and an oversized file are each listed with the reason, and the other files are still indexed. | P2 | M7 | own decision |
| RAG-02 | The user can list and remove reference documents. | The list shows id, name, type, pages and state. Removing a document makes its text unsearchable and leaves the file unchanged. A moved file is marked missing and a modified one changed; neither appears in results until added again. | P2 | M7 | own decision |
| RAG-03 | The user can search the reference documents locally. | A query returns ranked results with document, page and passage. A network capture during add and search shows zero requests. Input containing search syntax characters is treated as plain words and causes no error. | P2 | M7 | own decision |
| RAG-04 | The assistant can use retrieved passages, switched on by the user for each question. | With the switch off, no passage is sent. With it on, the request log also records the number of passages and the document ids, every passage to be sent appears in the consent preview with document and page, any can be removed there, and a fake provider receives exactly the remaining ones. | P2 | M7 | own decision |
| RAG-05 | Answers cite document and page, and citations are checked. | A citation opens the passage that was sent. A citation that matches no sent passage is flagged as unknown. When no passage passes the relevance rule, the app says so before sending and in the answer view. | P2 | M7 | own decision |
| RAG-06 | Adding documents shows that the feature is for reference material, not patient documents, and document text is treated as data. | The notice appears in the add dialog. A test document containing instructions causes no file, network or setting change, and its text is sent only inside a marked passage block shown in the preview. | P2 | M7 | own decision |
| RAG-07 | Retrieval quality is measured on a fixed question set with known passages. | A repeatable script reports recall@5 over the question set and its documents, which contain no patient data and are licensed for this use. The target is at least 0.8 (Assumption until measured). The result and the decision on embeddings are recorded. | P2 | M7 | own decision |

Search is keyword ranking. It is weak for synonyms and for an Arabic question over English documents. Report drafts (AI-08) do not use passages. A checked citation shows that the passage was sent, not that it supports the answer.

## 13. MCP server (after v1.0)

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| MCP-01 | The application provides a local MCP server that is off by default. | On a new install a client gets a refusal and no data. The settings screen shows the state, a notice that the client application may forward what it reads to its own AI provider, and the client configuration to copy. Turning the server off refuses the next call. | P2 | M8 | own decision |
| MCP-02 | The server offers only read-only tools: list shared studies, study details, measurements and search reference documents. | A real MCP client lists exactly these four tools. No tool writes, deletes, opens a file by path or returns an image. A document search result holds only an opaque document id (the same one the document list shows), page and passage text. Calling the tools leaves study data and source files unchanged. | P2 | M8 | own decision |
| MCP-03 | Only studies and reference documents the user marked as shared are visible. | No study or document is shared by default, and each has its own switch. An unshared or unknown study gives the same "not found" answer. Search returns passages of shared documents only. Sharing a document shows a notice that its full text can reach the client and must not contain patient information. After revoking, the next call no longer returns the study, its measurements or the document. | P2 | M8 | own decision |
| MCP-04 | Identifiers of study data are never returned, and documents are not named. | With marker strings in names, IDs, dates, UIDs, accession number, descriptions, institution, study file paths, measurement labels and document file names, titles and paths, no tool result or error contains any marker. Results hold only opaque ids, allowlisted fields and, for search, page and passage text. Passage text of a shared document is returned as written (residual risk). | P2 | M8 | own decision |
| MCP-05 | A local access log records every MCP call. | Each call records time, client name as declared by the client, tool, study ids and result, including refused calls. It holds no content and is readable in the app. | P2 | M8 | own decision |
| MCP-06 | The server cannot be reached from the network, by other local users or by web pages. | With the standard stdio transport no port is opened. If the HTTP fallback is used it listens on 127.0.0.1 only while the app runs, and requests without the token or with a foreign Origin or Host are refused. Access from another machine and from another local user account is refused; a check that needs a second machine or account is reported as "Not tested" when not run. | P2 | M8 | own decision |
| MCP-07 | The user can configure external MCP servers as a client and approve each tool call. | Before each call the dialog shows server, tool and exact arguments, and nothing runs without approval. Results are shown as untrusted data. Text in a tool description or result cannot grant permission or trigger another call. | P2 | I7 | own decision |

Data read over MCP does not pass the consent preview of AI-02. The share switch per study and per document (MCP-03), the identifier rules (MCP-04) and the notices are its controls. Residual risk: passage text of a shared document is returned as written and is not de-identified.

## 14. Settings, segmentation and network

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| SET-01 | The application has a preferences screen. | Changed preferences persist after restart and can be reset to defaults. | P0 | M2 | OHIF-observed |
| SET-02 | Keyboard shortcuts are editable, with a conflict check. | Assigning a used key names the conflicting action and does not save silently. Reset to defaults works. | P1 | M2 | OHIF-observed |
| SET-03 | The user can choose the interface language, including Arabic with right-to-left layout. | All interface text comes from the translation files, the Arabic layout mirrors, and images are not mirrored. | P2 | I6 | own decision |
| SEG-01 | The user can segment structures with a label map. | A brush and eraser create a labelled region whose volume matches a reference within 2%, and it persists. | P2 | I2 | OHIF-observed |
| NET-01 | The application can query and retrieve from DICOMweb or PACS servers. | Against a local test server, a study is found, retrieved and opened. No connection is made to an unconfigured server. | P2 | I4 | DICOM standard |

## 15. Non-functional requirements

| ID | Requirement | Acceptance criteria | Priority | Milestone | Basis |
|---|---|---|---|---|---|
| NFR-SEC-01 | The renderer is isolated from the system and every message to the main process is checked. | Automated checks show sandbox and context isolation on, Node integration off, strict CSP, navigation and new windows blocked. IPC rejects an unknown sender, a bad payload and an unknown ID. | P0 | M0 | own decision |
| NFR-SEC-02 | A malformed file cannot crash the application or freeze the interface. | Truncated and fuzzed files produce skip reasons or viewport errors. The window stays responsive and recovers if the renderer or indexer process dies. | P0 | M1 | own decision |
| NFR-PRIV-01 | The application sends nothing except to the configured AI provider after a user action, and there is no telemetry. The MCP server (after v1.0) only answers a local client after the user enables it and shares a study or document. | A network capture over a full test run shows zero requests with AI off, and no study data before consent. The only request without a consent dialog is the key test of AI-09. | P0 | M0 | own decision |
| NFR-PERF-01 | Indexing is fast. | 1,000 local files are indexed in under 10 s (Assumption until measured). | P0 | M1 | own decision |
| NFR-PERF-02 | An indexed series opens quickly. | The first image appears in under 1 s (Assumption until measured). | P0 | M2 | own decision |
| NFR-PERF-03 | Scrolling is smooth. | A cached slice change takes under 50 ms at the 95th percentile (Assumption until measured). | P0 | M2 | own decision |
| NFR-PERF-04 | MPR becomes usable quickly. | A 512x512x300 volume is usable in under 5 s (Assumption until measured). | P0 | M4 | own decision |
| NFR-PERF-05 | Import does not block the interface. | No main-thread block over 200 ms during import, in the main and renderer processes (Assumption until measured). | P0 | M1 | own decision |
| NFR-A11Y-01 | The interface is usable by keyboard and meets WCAG AA contrast. | Every action is reachable by keyboard with visible focus. Automated contrast and accessibility checks pass. Image manipulation by drag has a keyboard or menu alternative. | P0 | M6 | own decision |
| NFR-PLAT-01 | The application runs on Ubuntu 24.04 or later x64 and Windows 11 x64. | AppImage and deb install and start on Ubuntu; the NSIS installer does on Windows. Automated tests pass on both. | P0 | M6 | own decision |
| NFR-DATA-01 | Source files are never changed. | Checksums and modification times of all test files are identical before and after the full test run. | P0 | M1 | own decision |

Performance targets apply to the owner's machine (12 threads, 22 GB RAM, GTX 1650 Ti). GitHub Actions Windows runners can cover automated tests but not real GPU checks. A real Windows machine is not available locally yet.

## 16. Main workflows

### 16.1 Import

1. The user chooses Open files or Open folder, or drops items on the window.
2. The application lists the files and reads their headers, showing progress and a Cancel button.
3. Studies appear in the library as they are indexed.
4. The summary shows counts of added, updated and skipped files, with reasons.

Error paths:

- Not DICOM, truncated, or missing required identifiers: the file is skipped and listed.
- Unreadable file or folder (permissions): listed with the system reason, and the import continues.
- Duplicate SOP Instance UID: listed as a duplicate. If the old path is missing, the path is updated instead.
- Cancel: stops after the current batch and keeps what was indexed.
- Indexer process dies: the file it was reading is marked skipped, the indexer restarts, and the import continues.
- Database write fails (for example disk full): the import stops with a message, and committed batches remain.

### 16.2 Read a study

1. The user opens a study from the library.
2. Thumbnails appear and the first series is shown in the active viewport with default window values.
3. The user scrolls, windows, zooms, pans, changes layout, and optionally opens MPR or the tag browser.

Error paths:

- File missing or changed since indexing: the viewport says so and offers Relocate or re-import.
- Unsupported transfer syntax or decode failure: a message in that viewport names it; other viewports keep working.
- Series not suitable for a volume: MPR shows the cause and stays in the stack view.
- WebGL unavailable or context lost: a message explains it and offers to reload the viewer.

### 16.3 Measure

1. The user picks a tool and draws on the image.
2. The value appears on the image and in the Measurements tab, and is saved automatically.
3. The user renames, hides, deletes, jumps to or exports measurements.

Error paths:

- No pixel spacing: the result is in pixels and marked "uncalibrated".
- Region outside the image: statistics use only pixels inside it, or none are shown if it is fully outside.
- Save fails: a visible message says the measurement is not saved, and it stays on screen.
- CSV export cannot write: the reason is shown.

### 16.4 Ask AI

1. The user enables AI in settings and enters a key (first time only).
2. In the Assistant tab the user types a question about the current view.
3. The application prepares the image and text. If the guard of AI-04 applies, it warns, and the user can black out areas.
4. The consent dialog shows the exact image and text, the provider and the model.
5. The user confirms. The answer streams in, labelled.

Error paths:

- AI off or no key: the panel says what to do and nothing is sent.
- Consent refused: nothing is sent, and the typed question is kept.
- Offline, invalid key, rate limit, server error: a specific message with Retry (see AI-06). Retry shows the consent dialog again.
- Cancel during streaming: the partial answer is marked cancelled.
- Provider declines to answer or stops at the output limit: the message says so.

### 16.5 Draft a report

1. The user writes notes and picks which measurements to include.
2. The consent dialog shows the exact text to be sent.
3. The draft streams into an editor, labelled AI-generated.
4. The user edits it and marks it reviewed.
5. The user exports it as a text file.

Error paths:

- No notes and no measurements: drafting is disabled with an explanation.
- Request fails or is cancelled: the previous saved report is not overwritten.
- A report already exists: the user confirms before it is replaced.
- Export before review: disabled. Export cannot write: the reason is shown.

### 16.6 Use reference documents (after v1.0)

1. The user adds PDF, TXT or Markdown files after reading the notice.
2. The application extracts and indexes the text, with progress.
3. The user searches, or switches on "use references" for a question.
4. The consent dialog shows each passage. The user removes any and confirms.
5. The answer cites document and page, and a citation opens the passage.

Error paths:

- Broken, encrypted, scanned or oversized file: listed with the reason, others continue.
- Extraction process dies or exceeds its limits: the file is marked failed and the process restarts.
- Nothing relevant found: the app says so, and the user can send without passages or cancel.
- All passages removed: the preview shows that none will be sent.
- Cited document later removed or changed: the citation shows name and page and says the text is no longer available.

### 16.7 Share over MCP (after v1.0)

1. The user turns the server on and reads the forwarding notice.
2. The user marks studies and documents as shared, reading the notice for documents. The app shows the opaque id of each.
3. The user copies the client configuration into an MCP client.
4. The client calls the read-only tools, and each call is logged.
5. The user revokes a share or turns the server off.

Error paths:

- Server off: the client gets a clear refusal.
- Unshared or unknown study: "not found". No shared document: search returns nothing.
- Database missing, newer or older than the program: the server refuses and asks to start the application.
- Access log cannot be written: the call is refused.

## 17. Non-goals

Multi-agent delegation is out of scope (owner, 2026-12-26). The owner can reopen it.

Also not planned:

- Patient reports or other patient documents in retrieval (v1).
- Image similarity search.
- OCR of scanned PDFs.
- MCP tools that write, images over MCP, and remote MCP access.
- Diagnosis, detection or any clinical decision support.
- Medical device certification.
- Editing, anonymising in place or deleting source files.
- Automatic OCR of burned-in text in v1.
- User accounts, cloud sync, telemetry.
- macOS.
- A light theme in v1.
- Claims of parity with the original product.

Decided defaults, which the owner can change:

- MCP direction: the server comes first (M7), the client later (I7).
- Documents for retrieval: medical reference material only, not patient reports.

## 18. Open questions

1. AI in the baseline: Claude API first (own API key, requests cost money), a local model first, or no AI?
2. Product name.
3. Database encryption at rest in v1?
4. Will real patient data ever be used, and under which rules and country?
5. Is a Windows 11 machine with a GPU available, or is real GPU and install testing on Windows accepted as not done?
6. Should consent also be confirmed in a native dialog owned by the main process? It closes the risk of a compromised renderer confirming by itself and adds one click.
7. Should measurements appear on the image sent to the AI? As designed, only image pixels are sent, as windowed, zoomed, panned, rotated and inverted on screen.
8. Should Windows packages be code signed? This needs a certificate. Unsigned packages raise operating system warnings.
