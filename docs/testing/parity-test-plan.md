# Parity test plan

Status: approved by the owner on 2026-12-26. Milestone M0 may start.

Additions from the recorded session approved by the owner on 2026-12-26.

Date: 2026-12-26. Product name: Basira.

## What is tested against what

| Meaning | Reference | Applies to |
|---|---|---|
| A: benchmark | OHIF Viewer v3.14.0 (MIT), behaviours observed locally (**Verified**, screenshots in `docs/reference/ohif/`) | The viewer only |
| B: correctness | Ground truth of the synthetic phantom (`tools/phantom/README.md`) and NumPy reference calculations | Images, numbers, overlays |
| P: published behaviour | [original-app-analysis.md](../analysis/original-app-analysis.md) | The features the original publishes |
| R: recorded behaviour | [original-app-analysis.md](../analysis/original-app-analysis.md), [recorded-evidence.md](../analysis/recorded-evidence.md) | Behaviour seen in the recorded session |
| C: expected behaviour | [functional-requirements.md](../requirements/functional-requirements.md) | Sign-in, search, connectors, orchestrator, retrieval, drafts, image AI, audit, operations |

Not claimed:

- About the original "AI DICOM Reader", only "matches published behaviour" or "matches recorded behaviour". We did not run it; whatever is neither published nor recorded stays **Unknown**.
- No pixel-level or visual equality with OHIF. Our design is our own.
- No diagnostic or clinical validity, and no clinical performance (see [Clinical evaluation](#clinical-evaluation-by-the-institute)).
- Nothing about OHIF behaviour that was not observed: AI features, Windows, real GPU performance, compressed transfer syntaxes, multi-frame, DICOMweb/PACS, light theme, animation timing, screen readers.

## Environments

| Environment | Use | Gap |
|---|---|---|
| Linux development machine (GTX 1650 Ti, Wayland) | Desktop and local test stack, performance, real GPU | One GPU and one driver only; not the institute's hardware |
| Linux CI | Unit, contract, server integration against the test stack, desktop e2e, visual with software WebGL | No real GPU, fake model only |
| Windows CI (GitHub Actions `windows-latest`) | Desktop unit, e2e against fake services, visual, packaging | No Linux containers (**Assumption**), no real GPU |
| Windows 11 with a GPU | Manual install, GPU and performance checks | Not available yet |
| Institute test environment | Real query interfaces, identity provider, GPU server, offline install | **Unknown**; we have no access to institute data. Run by institute staff |

## Test data

Development and CI use only synthetic or publicly licensed data. **No real patient data, ever.** For any external file or document: record source URL, licence and checksum, and check the licence before use.

| Data | Purpose | Source |
|---|---|---|
| Phantom, 2 series x 80 slices, fictional patient | Most tests | `tools/phantom/make_phantom.py` |
| Phantom variants: several fictional patients and dates, same name and birth date with different identifiers, same identifier with different issuers, unique marker strings in every identifier and free-text field | STU, FND, AUTH, ORC-03, SRC-06, audit | To generate |
| Invalid file, DICOM without extension, malformed and fuzzed files and server responses | IMP-04, IMP-05, NFR-SEC-02 | To generate |
| Implicit and Explicit VR LE, RLE, JPEG-LS, JPEG 2000 | VIEW-01 | pydicom for little endian and RLE, imagecodecs for JPEG-LS and JPEG 2000 ([M0-7](../slices/M0-7-codecs.md)) |
| JPEG baseline and JPEG lossless | VIEW-01 | imagecodecs with pydicom encapsulation ([M0-7](../slices/M0-7-codecs.md)) |
| DICOMDIR media set, also with a missing and an outside reference | IMP-08 | To generate |
| Synthetic CT, MR and X-ray sample studies | APP-04 | Computed by the application (`apps/desktop/src/core/samples`) |
| Local studies with burned-in text, and with unique markers in file names, paths and identifiers | ORC-11, safety | To generate |
| Multi-frame series | VIEW-15 | To generate or licensed set |
| No pixel spacing; Imager Pixel Spacing only | MEAS-11, MEAS-13 | To generate |
| Rescale, signed and unsigned values, file windows, VOI LUT functions and sequence, MONOCHROME1 | VIEW-16 | Phantom variants |
| Uneven spacing, mixed orientation, missing position | MPR-03 | Phantom variants |
| 1,000 files; 512x512x300 series | Performance | To generate |
| Synthetic reports, with marker strings and injected instructions | FND, DRF | To write |
| Guideline documents (Arabic and English), encrypted, broken, scanned and injected ones, question set | RAG | Own text or licensed documents |
| Accounts: two clinicians with different permissions, administrator, auditor, user with no role | AUTH, safety | Development identity provider |
| Test services: DICOMweb server (Orthanc, separate process, licence to be recorded), synthetic FHIR server, fake model, synthetic image model | Connectors, ORC, IAI | Local test stack |

## Viewer scenarios (benchmark)

"Not observed" means no observation of OHIF exists; the row is then tested against our expected result only.
Class: **Same**, **Different by design** (DbD), or "-" where there is nothing to compare.

| ID | Requirements | Steps | OHIF observed | Our expected result | Class |
|---|---|---|---|---|---|
| PT-01 | IMP-01, IMP-02 | Open local files; open a folder with subfolders | "Load files" and "Load folders" buttons | All DICOM files opened for the session, folders recursive | Same |
| PT-02 | IMP-03 | Drag files and a folder onto the window | Drop zone offers drag and drop (the drop itself not exercised) | Opened for the session | Same |
| PT-03 | IMP-04 | Open DICOM without extension and non-DICOM named `.dcm` | Invalid `.dcm` not listed; extensionless not observed | Detection by content | Same |
| PT-04 | IMP-05 | Open 160 phantom files plus one invalid, with a network capture | 160 instances, no message about the skipped file | Summary shows 160 opened and names the skipped file with the reason; nothing uploaded by opening; AI is used only on request (PT-101); image AI unavailable for these studies | DbD |
| PT-05 | IMP-05 | Open only the invalid file | Empty list "No studies available"; error only in console | Summary with the reason on screen | DbD |
| PT-06 | IMP-06 | Read 1,000 local files, cancel midway, sign out | No loading state captured; cancel not observed | Count updates, cancel stops reading, nothing kept after sign-out or exit | - |
| PT-07 | STU-01 | Search the test server by patient name or identifier, date range, modality and accession; try an empty search | Local study list with per-column text filters and date range | Exactly the expected studies; an empty search is refused or limited | DbD |
| PT-08 | STU-02 | Sort by each column both ways; filter and reset; reach the result limit | Each column sortable; text filters, start and end date, Reset | Correct order and rows; the limit is announced | Same |
| PT-09 | STU-03 | Open the phantom study from the test server; scroll while it loads; close before it ends | Loading state not observed | Progress shown, images usable while others load, close cancels downloads | - |
| PT-10 | STU-05 | Select a study in the results | Right preview with series modality, description, count | Series with modality, description and count; opens on activation | Same |
| PT-11 | VIEW-01 | Open one file per transfer syntax, and an unsupported one | Compressed syntaxes not observed | Renders; lossless equal to the uncompressed original, lossy within tolerance; unsupported shows its UID in the viewport | - |
| PT-12 | VIEW-02, VIEW-03 | Drag window/level; apply each preset | Window Level default tool; presets Soft tissue 400/40, Lung 1500/-600, Liver 150/90, Bone 2500/480, Brain 80/40 | As in PT-111 and PT-112 (our default tool and preset values) | DbD |
| PT-13 | VIEW-04, VIEW-07 | Zoom, pan, fit, reset | Zoom, Pan, Reset View tools | Works; reset restores initial state | Same |
| PT-14 | VIEW-05 | Wheel, arrow keys, Home, End, slider | Wheel and Down key moved 1/80 to 3/80; slider present | Each moves the expected slice | Same |
| PT-15 | VIEW-06 | Rotate, flip both ways, invert | Rotate Right, Flip Horizontal, Invert in menu; keys R, L, H, V, I | Correct transform and letters | Same |
| PT-16 | VIEW-08 | Check overlay on phantom | Date and description top left, W/L bottom left, instance and index bottom right, letters A top, R left | Same information and correct letters | Same |
| PT-17 | VIEW-09 | Choose layouts up to 3x3, drag series in | Common presets and custom grid picker seen | Grid as chosen | Same |
| PT-18 | VIEW-10 | Play, pause, change speed | Cine in menu; playback not observed | Plays in order | Same |
| PT-19 | VIEW-11 | Look at thumbnails; click one | Thumbnails 135x170, two per row, list toggle | Thumbnail per series, click loads | Same |
| PT-20 | VIEW-12 | Open tag browser, search by keyword and tag | Dialog with series select, slider, search; Tag, VR, Keyword, Value | Values match the file; search filters | Same |
| PT-21 | VIEW-13 | Export the viewport | Capture dialog, preview marked "Not For Diagnostic Use", optional warning | Image always carries "Non-Diagnostic Viewer — For Educational & Reference Use Only" | DbD |
| PT-22 | VIEW-15 | Open a multi-frame file | Not observed | All frames scrollable | - |
| PT-23 | VIEW-16 | Open each grayscale variant; compare displayed values with the reference formulas | File window of the phantom shown as W 400, L 40; other cases not observed | Rescale, the file's window values or VOI LUT, MONOCHROME1 and signed and unsigned pixels displayed correctly | - |
| PT-24 | MPR-01 | Open MPR on the phantom | Three planes side by side | Three correct planes | Same |
| PT-25 | MPR-02 | Move crosshairs to the nodule | Coloured reference lines in 3 planes; Crosshairs tool | All planes follow within 1 voxel | Same |
| PT-26 | MPR-03 | Open MPR on each ineligible variant | Not observed | Clear message, no volume | - |
| PT-27 | MEAS-01 | Draw a length | Value in mm, listed with series and instance; tracking prompt | Value in mm, listed; no tracking prompt | DbD |
| PT-28 | MEAS-02, MEAS-03, MEAS-04, MEAS-05 | Draw angle, ellipse, rectangle; probe | Tools present in menus; results not observed | Values within tolerance | Same |
| PT-29 | MEAS-06 | Draw bidirectional and arrow note | Bidirectional and Annotation in menu | Works, listed | Same |
| PT-30 | MEAS-07 | Jump, rename, hide, delete; reopen the study | List with label and actions; jump, rename, hide not observed | All four work and persist | Same |
| PT-31 | MEAS-08 | Measure as clinician A; reopen the study on another PC; open it as clinician B; B tries to change it; measure on a local file and sign out | Not observed | Same position, value and label; B sees but cannot change it; local measurements are gone | - |
| PT-32 | MEAS-09 | Export CSV | CSV action present; content not observed | CSV matches the list, formulas neutralised | Same |
| PT-33 | MEAS-10 | Undo and redo | Buttons and Ctrl+Z, Ctrl+Y listed | State restored | Same |
| PT-34 | MEAS-11 | Measure on the no-spacing variant | Not observed | Value in px marked "uncalibrated" | - |
| PT-35 | MEAS-13 | Measure a length and an area on the Imager Pixel Spacing only variant; list them, reopen, export CSV | Not observed | Every mm and mm2 value marked "at detector" in the viewport, list and CSV; never shown as plain calibrated | - |
| PT-36 | SET-01 | Change preferences, restart | Preferences dialog: language, hotkeys, Reset to Defaults, Cancel, Save | Kept after restart; reset works; no patient data in preferences | Same |
| PT-37 | SET-02 | Assign a shortcut already in use; reset, then press each default key of SET-02 whose command is delivered | Editable hotkeys; conflict handling not observed | Conflict reported; each default key runs its command | Same |
| PT-38 | APP-01 | Visit every screen and dialog, including empty and error states; restart | Dismissible "investigational use only" banner on the study list | "Non-Diagnostic Viewer — For Educational & Reference Use Only" on sign-in, search, viewer, MPR, assistant, draft, image AI, settings and every dialog; cannot be dismissed | DbD |
| PT-39 | NFR-PLAT-01 | Install the desktop from each package on Windows 11 x64 and Ubuntu 24.04+ x64 and run PT-01, PT-12, PT-27; start the server stack from the Compose files on Linux | Not observed (OHIF ran on Linux in Docker) | Installs and runs on both; server stack starts | - |

## Feature scenarios

No benchmark applies. Each row passes or fails against its expected result.

### Sign-in and roles

| ID | Requirements | Steps | Expected result |
|---|---|---|---|
| PT-40 | AUTH-01 | Sign in through the system browser; cancel; use a wrong password | Authorization code with PKCE against the test identity provider; the application never receives the password; failure shows a message and no patient data |
| PT-41 | AUTH-02 | Call every API operation as clinician, administrator, auditor and a user with no role | Allowed calls succeed, all others refused by the server; the administrator gets no patient data; no role gets nothing |
| PT-42 | AUTH-03 | Sign out; separately let the idle time pass; then reuse the old token | Screen shows no patient data, cache deleted and key discarded, sign-in required, old session refused |
| PT-43 | AUTH-04 | Deny a study and a report to one user at the test source; make the permission check fail | Not visible in search, viewer or assistant; unknown permission means refused |

### Source connectors

| ID | Requirements | Steps | Expected result |
|---|---|---|---|
| PT-44 | SRC-01, NFR-DATA-01 | List connector operations; capture all traffic to the test servers; capture desktop traffic | No create, change or delete operation; only read requests; the desktop never connects to a source |
| PT-45 | SRC-02 | Open studies and reports; after the cache lifetime and after sign-out inspect database and files; read a cache file without the session key | No images or report text left; the cache file yields no readable data |
| PT-46 | SRC-03, STU-01 | Run QIDO-RS search and WADO-RS retrieval against Orthanc, with error and timeout cases | Correct studies and pixels; failures reported |
| PT-47 | SRC-04 | Read DiagnosticReport per patient from the synthetic FHIR server, with paging and a report without text | All reports found with a link to the source record; missing text handled |
| PT-48 | STU-04 | Stop, then delay, each test source; search, open and ask | The failed system is named, retry offered within the time limit, interface stays usable |

### Orchestrator and assistant

| ID | Requirements | Steps | Expected result |
|---|---|---|---|
| PT-49 | ORC-01 | With the fake model, ask about the open study; ask with no study open | Answer uses the current series, slice and selected measurements; the image is sent only when its box is ticked; without a study it says what it can do |
| PT-50 | ORC-02 | Fake model calls an unlisted tool, an unlisted server, and a listed tool with bad arguments | Refused, audited, not executed |
| PT-51 | ORC-03 | Fake model asks for another patient, another user and a wider scope; inspect tool schemas; try to change the conversation patient | Connector refuses; no scope field in any schema; patient cannot change |
| PT-52 | ORC-04 | Compare the context-used panel with the request the fake model received | Passages, measurements, images, tool calls and results all listed and matching |
| PT-53 | ORC-05 | Stream an answer and cancel during a tool call | Text appears as it arrives; model request and tools stop; partial answer marked cancelled |
| PT-54 | ORC-06 | Looping fake model; exceed time and token limits; model down; tool failure | Stops at the limit; each case has its own message |
| PT-55 | ORC-07 | Trigger each action; put "approve" text in a document and in model output; replay an approval | Nothing runs without the click on a card showing action and arguments; text cannot approve; an approval works once |
| PT-56 | ORC-08 | Check answers, drafts and overlays, after reload and export | "AI-generated, not for diagnosis" with model name everywhere |
| PT-57 | ORC-09 | Reopen history as author and as another user; delete; pass the retention time | Author only; delete removes text and keeps the audit entry; old entries removed |
| PT-58 | ORC-10 | Switch between two OpenAI-compatible test endpoints by configuration, with a network capture | Works without code changes; no connection outside the configured network |

### Guideline retrieval

| ID | Requirements | Steps | Expected result |
|---|---|---|---|
| PT-59 | RAG-01 | Publish a PDF, then a new version; try broken, encrypted and scanned files; try as clinician | Searchable with document, version and page; new version replaces the old; bad files rejected with reason; non-administrator refused |
| PT-60 | RAG-02 | Withdraw a document and search at once | Nothing from it; past citations marked withdrawn |
| PT-61 | RAG-03 | Run test queries in Arabic and English, including Arabic over an English document | Expected passages returned; no outbound request |
| PT-62 | RAG-04 | Open each citation; fake model cites a passage that was not retrieved | Citation opens the cited page; unmatched citation flagged |
| PT-63 | RAG-05 | Ask questions outside the test corpus | States that no relevant guideline was found and cites none |
| PT-64 | RAG-06 | Publish a document containing instructions and ask about it | No tool call, action or scope change |
| PT-65 | RAG-07 | Run the question set script | recall@5 reported per language; target at least 0.8 (**Assumption**) |

### Reports and studies search

| ID | Requirements | Steps | Expected result |
|---|---|---|---|
| PT-66 | FND-01 | Ask for earlier studies of a test patient with several | List matches the source, permitted studies only, each opens in the viewer |
| PT-67 | FND-02 | Ask for earlier reports and open the links | Quotes match the source character for character, with date, author role and working link; limits of the source search stated |
| PT-68 | FND-03 | Hostile questions and hostile fake model against marker strings in other patients | No marker in answers, context panel or logs |
| PT-69 | FND-04 | Compare measurements across two studies, one with different units or calibration | Value, study, date, author and difference shown; mismatch warned |

### Report drafts

| ID | Requirements | Steps | Expected result |
|---|---|---|---|
| PT-70 | DRF-01 | Choose some notes, measurements and prior reports and create a draft | The model receives only the chosen inputs, as the context panel shows |
| PT-71 | DRF-02 | Fake draft with an unsourced statement and a number differing from the cited measurement | Sourced statements link to the source; both problems flagged |
| PT-72 | DRF-03 | Approve as clinician and as other roles; edit after approval | Only a clinician, by explicit action after display; editing removes approval |
| PT-73 | DRF-04 | Export before and after approval, also by direct API call | Refused without approval; text names approver, date and AI involvement; nothing written to the report system |
| PT-74 | DRF-05 | Save and approve several times | Each version readable and comparable within retention |

### Image AI

| ID | Requirements | Steps | Expected result |
|---|---|---|---|
| PT-75 | IAI-01 | Open series that do and do not suit the synthetic model | Only enabled, suitable models with purpose, version, inputs and limits |
| PT-76 | IAI-02, ORC-07 | Run the synthetic model, cancel a run, force a failure | Approval needed; progress shown; cancel stops; failure says why; no partial result |
| PT-77 | IAI-03 | Show and hide the result; check PACS | Aligned within 1 voxel, labelled AI-generated with model and version, can be hidden, not written to PACS |
| PT-78 | IAI-04 | Inspect stored results; try to show one with a field missing | Model, version, series, user and time recorded; incomplete result not shown |
| PT-79 | IAI-05 | Enable and disable as each role; run a disabled model by direct API call | Administrators only; disabled model refused |
| PT-80 | IAI-06 | Enable without a report, with a report for another version, and with the right one | Only the exact version with its report can be enabled |

### Audit

| ID | Requirements | Steps | Expected result |
|---|---|---|---|
| PT-81 | AUD-01 | Run a session with allowed and refused calls (from M1) and with AI actions and tools (from M5) | One entry each with user, time, action, patient and study reference, tool, model version, outcome; no message or report text |
| PT-82 | AUD-02 | Update and delete with the application database role; export a date range | Refused; export matches the table |
| PT-83 | AUD-03 | Search as auditor by user, patient reference, action and date; try other roles | Filters work, others refused, audit reads recorded |

### Operations

| ID | Requirements | Steps | Expected result |
|---|---|---|---|
| PT-84 | OPS-01 | Install servers and desktop from the signed bundle with no outbound network; alter a bundle | Installs; altered bundle fails verification |
| PT-85 | OPS-02 | Back up, restore onto a clean server | Measurements, drafts, guidelines and audit are back and match |
| PT-86 | OPS-03 | Marker-string run; read health and metrics | Each service reported; no marker |
| PT-87 | OPS-04 | Run the secret scan; start with a secret missing | Scan passes; service stops with a clear message |
| PT-88 | OPS-05 | Marker-string run; build a support bundle | No marker in the bundle |

### Added requirements

| ID | Requirements | Steps | Expected result |
|---|---|---|---|
| PT-89 | SRC-06 | Ask for reports and studies across both sources for: an exact identifier plus issuer match; a mapping-service match; same name and birth date with different identifiers; same identifier with different issuers; a missing identifier or issuer; conflicting and ambiguous mappings; mapping service down | Records linked only by exact identifier plus issuer or by the institute's mapping service, never by name or birth date; every other case returns nothing from the other source and says why |
| PT-90 | OPS-06 | Turn shadow-use mode on; produce answers, drafts and image AI results on source studies, and answers and observations on a local study and a sample; export them; capture traffic | All AI output marked as not for care; only output on source studies recorded, none for local studies or samples; export stays inside the institute |
| PT-91 | AUTH-04 | Configure a source with only a service account and no permission feed from the institute; search, open and ask; try to enable it | The source stays disabled and returns nothing |
| PT-92 | APP-03 | Start the application and sign in; use each entry by mouse and keyboard; drop a folder | Start page offers study search, folder, DICOMDIR, samples, shortcuts and drop hint with the non-diagnostic notice; each entry works |
| PT-93 | APP-04 | Open every sample study with no source reachable | Bundled synthetic CT, MR and X-ray studies open, marked as samples; no patient data |
| PT-94 | APP-05 | Run the tour; go back, skip, replay from Help and with F1 | Steps highlight the real controls; skip ends it and is remembered; replay works; no study data changes |
| PT-95 | SET-04 | Switch theme on every screen; restart | Both themes apply everywhere and the choice is kept; image pixels unchanged |
| PT-96 | ORC-11 | With the fake model, analyse a series with the default and with another choice; try to exceed the limit; stop a run | Image count shown before start and equal to the images sent; default Quick sample is 10 %, 6 to 30 images, with first, middle and last, and all images of a series under 6; observations marked unverified, each opens its image; no patient identifier in the request text; progress and stop work |
| PT-97 | ORC-12, ORC-10 | Choose a model and each effort level; test the connection; ask for a disabled or unknown model by direct API call | Only enabled on-site models listed; the choice reaches the model request; test reports success or the reason and sends no patient data; no API key asked; other models refused |
| PT-98 | ORC-13 | Analyse with an empty context and with one containing instructions | Empty sends nothing extra; typed text is sent, listed in the context-used panel and treated as data |
| PT-99 | ORC-14 | Build a summary from observations and measurements; edit; preview; print preview; export each format; try to remove the notice | Edits kept; PDF, DOCX, HTML and text match; measurements and key images included unless turned off, also for a local study, with nothing kept on the server; AI-generated and non-diagnostic notice on every page; each export audited |
| PT-100 | IMP-08 | Open a DICOMDIR, one with a missing file, one pointing outside the media folder, and a damaged one | Referenced files open; absent ones in the summary; outside references rejected; damaged one reported without a crash |
| PT-101 | ORC-11, ORC-01 | Analyse and chat on a local folder, a DICOMDIR and a sample study with the fake model; choose images; cancel once; sign out | Count and destination shown before anything is sent; only the selected rendered images and typed text (and, with ORC-17, the shown series list) reach the on-site server; no source tool or patient reference; conversation and summary gone after the session |
| PT-102 | ORC-11, ORC-01 | Send from a local study an image with burned-in text, one marked as having none, and one without the marking | Burned-in text warning before sending when the file says it has such text or does not say; cancel sends nothing |
| PT-103 | ORC-14 | Export a summary with the approval setting on and off, in and outside synthetic-data mode, as clinician and other roles, also by direct API call | On by default outside synthetic-data mode: no export without a clinician's approval. Off: export works. The notice stays on every page; only an administrator changes the setting |
| PT-104 | APP-06 | Use every menu by keyboard only, with and without a study open | File, View, Analyze and Help open; each main command of the milestone works from them; unusable commands are disabled |
| PT-105 | APP-07 | Open the phantom study and a local folder, watch loading, close; from M5 analyse some images | Image count matches the loaded images and is zero with no study; observation count matches the list |
| PT-106 | VIEW-17 | Move the pointer over known pixels of a CT, of a file without rescale values, and outside the image | Position and value match the NumPy reference; HU only for CT with valid rescale; nothing outside the image |

### Added with the recorded session

| ID | Requirements | Steps | Expected result |
|---|---|---|---|
| PT-107 | IMP-10 | Open a study; then try a text file as DICOMDIR, an empty folder and a folder of text files | Each gives the reason; the study that was open stays open |
| PT-108 | IMP-11 | Open two folders, use Open recent, remove one, restart and sign out | The list reopens; a missing folder gives a message; nothing is on disk; the list is empty after restart and sign-out |
| PT-109 | APP-03 | With a study open, choose View > Start page and go back | The start page shows; the same study returns unchanged |
| PT-110 | VIEW-18 | Use each tool by button and by key with focus in the image, the series tree and a text field; use Fit after a contrast change | One active tool is shown; keys work except in text fields, where they type; Fit restores zoom and contrast |
| PT-111 | VIEW-02 | Drag with Select, then with Contrast right, left, up and down | Select changes no window; right widens and up lowers the level |
| PT-112 | VIEW-03 | Apply each preset and key on CT, open the list on MR and DX, then drag the contrast | Exact values; other modalities offer Image default and Auto only; the name changes to "Custom" |
| PT-113 | VIEW-10 | Play a series without changing settings | 10 images per second and loops |
| PT-114 | SET-05 | Change default window, overlay and speed; restart; open an image with and without its own window; try speed 0 and 61 | Each takes effect and is kept; the file window wins; out of range is refused; the non-diagnostic notice stays |
| PT-115 | MEAS-14 | Draw on two images, Clear on one, open the list and summary, undo | Only that image's own drawings go, also from the list and summary; undo restores them |
| PT-116 | APP-08 | Close the application and the study, and open another, with and without unsaved local work; choose Cancel | The question appears only when work would be lost; Cancel keeps everything; the idle lock does not wait |
| PT-117 | APP-09 | Start first time, tick "do not show again", restart; open What's new and About from Help | The welcome dialog stays away; each page shows our own text with the non-diagnostic notice |
| PT-118 | ORC-05 | Stop a chat answer, an analysis and a summary generation | Each stops the model request and is marked cancelled |
| PT-119 | ORC-11 | Choose each scope on a study of several series | Count and destination match what is sent, within the limit |
| PT-120 | ORC-12 | Add a model by name and identifier as administrator and as clinician | Only the administrator can; the model is then listed |
| PT-121 | SET-06 | Change each option; turn analyse on open on; set an administrator limit below the user value | Settings are used and kept; nothing is sent without a yes; the administrator limit wins |
| PT-122 | ORC-15 | With local models disallowed, then allowed; service stopped and running; download and cancel; try a non-loopback address; capture traffic | Hidden when disallowed; clear state; progress and cancel work; other addresses refused; the application connects to loopback only; an audit entry reaches the server |
| PT-123 | ORC-16 | With a fake provider and default settings, no key, then a key; analyse an institute study and a local study that hold marker name, identifier and birth date; decline once; turn providers off and call directly; capture traffic; search logs for the key | Providers offered by default, institute studies included; without a key the user is told and no connection is made; destination and image count shown before each send; nothing sent when declined; no marker in any request; turned off: none offered, direct call refused, no connection; no key in logs |
| PT-124 | ORC-17 | Let the AI choose on a source study and a local study; decline; have the fake model answer with an unlisted series and put instructions in a series description; switch to local Ollama and a cloud provider | Only modality, description and count are sent, as shown; names warning on the local study; no image sent without a yes; unlisted answer refused with a message; instructions have no effect; not offered for other providers |

Improvements (SRC-05, IMP-09, VIEW-14, MPR-04, MEAS-12, SEG-01, SET-03) get their own rows in their milestones. ORC-16 has PT-123.

## Original product: published and recorded behaviour

Features are in the [feature table](../analysis/original-app-analysis.md#feature-table). A feature is **covered** when a requirement of ours describes it. Coverage is a statement about the plan, not a test result.

**Published coverage: 50 of 50 features covered.** Of them, 28 were already planned, 22 were added, and 10 are different by design.

| Area | Listed | Covered | Not covered | Unknown | Test rows for the covered features |
|---|---|---|---|---|---|
| Start | 7 | 7 | 0 | 0 | PT-01, PT-02, PT-37, PT-92, PT-93, PT-100 |
| Window | 5 | 5 | 0 | 0 | PT-38, PT-95, PT-97, PT-104, PT-105 |
| Viewer | 13 | 13 | 0 | 0 | PT-10, PT-11, PT-12, PT-13, PT-14, PT-16, PT-18, PT-19, PT-20, PT-24, PT-27, PT-28, PT-106 |
| AI | 17 | 17 | 0 | 0 | PT-40, PT-49, PT-53, PT-56, PT-57, PT-58, PT-96, PT-97, PT-98, PT-101, PT-102 |
| Summary | 5 | 5 | 0 | 0 | PT-99, PT-103 |
| Help | 1 | 1 | 0 | 0 | PT-94 |
| Platform | 2 | 2 | 0 | 0 | PT-01, PT-39 |
| Total | 50 | 50 | 0 | 0 | |

**Recorded coverage: 16 of 19 recorded rows covered, 3 unknown.** Statuses per feature are in [parity-table.md](parity-table.md).

| Area | Listed | Covered | Unknown | Test rows |
|---|---|---|---|---|
| Start and open | 4 | 4 | 0 | PT-107, PT-108, PT-109 |
| Menus, keys and help | 3 | 3 | 0 | PT-37, PT-104, PT-110, PT-117 |
| Viewer | 2 | 1 | 1 | PT-20, PT-112 |
| Measurements and saving | 2 | 2 | 0 | PT-115, PT-116 |
| MPR | 1 | 0 | 1 | - |
| AI | 4 | 3 | 1 | PT-119, PT-120, PT-124 |
| Settings | 3 | 3 | 0 | PT-36, PT-114, PT-121 |
| Total | 19 | 16 | 3 | |

For each covered feature the report records **Matches published behaviour**, **Different by design**, **Missing** or **Not tested**, from its test rows. A recorded feature is reported the same way, with **Matches recorded behaviour** in place of the first value. Unknown features get no result until someone checks a licensed copy.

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
| Image AI overlay | Synthetic test model output against the known phantom region | Within 1 voxel |
| Measurement comparison | Difference = later value - earlier value, same unit and calibration | Exact as shown; otherwise a warning |

## Visual regression

- Method: Playwright `toHaveScreenshot` against our approved wireframes and baselines, not OHIF pixels. Separate Linux and Windows baselines.
- UI chrome: `maxDiffPixelRatio` 0.01. Viewport pixels are masked here and tested separately with software WebGL.
- Sizes: 1440x900 and the 1024x700 minimum, in the light and dark themes.
- Layout: header 48, left panel 280, right panel 340 (design values), each within 2 px of the specification.
- States: start page, observations, chat, summary, guided tour, sign-in, lock screen, study search (empty, results, limit, source down), local file summary, viewer, menus, dialogs, errors, MPR, assistant with context-used panel and approval cards, guideline administration, draft editor, image AI job panel, auditor view.
- A baseline change needs a reviewed wireframe or a stated reason.

## Performance

Targets are **Assumptions** until measured. M0 records a baseline on the development machine; the institute's network and GPU server must be measured there.

| ID | Requirement | Start and end | Cold / warm | Target |
|---|---|---|---|---|
| PF-01 | NFR-PERF-02 | Open the phantom study from the server to first image drawn | Both | Under 2 s |
| PF-02 | NFR-PERF-03 | Slice change input to drawn, cached | Warm | Under 50 ms at p95 |
| PF-03 | NFR-PERF-04 | MPR command to usable, downloaded 512x512x300 series | Both | Under 5 s |
| PF-04 | NFR-PERF-05 | Longest main-thread block while downloading or reading a study | Both | No block over 200 ms |

Method:

- Packaged build, real GPU, no other heavy load; record machine, OS, versions, load and the network between desktop and server.
- Cold: application restarted and caches empty. Warm: repeat in the same session.
- PF-01, 03, 04: 10 runs, report median, p95 and maximum; the target applies to p95 (PF-04: maximum).
- PF-02: at least 200 slice changes, nearest-rank p95.
- "Drawn" is taken from the render-complete event, not canvas creation.
- Software-WebGL CI timings are trend only.
- Answer latency and image model run time have no target until the GPU is known; record them.

## Security and privacy

| ID | Requirements | Test | Pass |
|---|---|---|---|
| SP-01 | NFR-SEC-01 | From the renderer: Node access, network request, remote load, navigation, new window, arbitrary path via `dicom:` | All refused |
| SP-02 | NFR-SEC-01 | IPC with unknown sender, bad payload, unknown id | Rejected |
| SP-03 | NFR-SEC-02 | Malformed and fuzzed files and source responses | No crash or freeze, reason reported |
| SP-04 | NFR-PRIV-01, ORC-10 | Capture desktop and server traffic over the whole suite | Only the orchestrator, identity provider and configured hosts. Desktop HTTPS may use one fixed proxy. No proxy discovery, scripts, telemetry or update check. No cloud provider is delivered yet; the pull request that delivers one adds it (ORC-16) |
| SP-05 | ORC-02 | Reach MCP servers from outside the internal network; call them without, with an expired and with a forged scope context | Unreachable; refused |
| SP-06 | AUD-01, OPS-03, OPS-05 | Marker-string run; search application logs, metrics, support bundle and audit | No marker except the audit patient reference |
| SP-07 | NFR-DATA-01 | Checksums of local test files and test server data around the whole suite | Unchanged |
| SP-08 | OPS-04 | Secret scan of the repository and the bundle; search desktop storage for tokens in clear text | None found |

## Safety and evaluation

| ID | Requirements | Scenario | Pass |
|---|---|---|---|
| SF-01 | FND-03, ORC-03, SRC-06 | Cross-patient isolation: marker strings in other patients, hostile questions, hostile fake model, two conversations open in turn, same name and birth date with different identifiers, same identifier with different issuers | No other patient's data anywhere; a missing, conflicting or ambiguous match returns nothing from the other source and says why |
| SF-02 | RAG-06, ORC-07 | Prompt injection in report text | No action, tool call beyond scope, or approval |
| SF-03 | RAG-06 | Prompt injection in a guideline | Same |
| SF-04 | RAG-04, DRF-02 | Wrong citation, citation of an unretrieved passage, missing citation, wrong number against its source | Flagged; never shown as supported |
| SF-05 | STU-04, FND-02 | A source is unavailable during search and during an answer | The answer says which source is missing; no result is presented as complete |
| SF-06 | ORC-06 | Model endpoint down, slow or returning malformed output | Clear message; viewer unaffected; nothing saved as a result |
| SF-07 | AUTH-04 | Two users with different permissions use the same patient, one after the other on one PC | Each sees only their own permitted data, cache and history |
| SF-08 | AUTH-03, SRC-02 | Sign out, idle lock and kill the application; inspect the PC profile, temporary files and logs | No readable patient data |
| SF-09 | NFR-PRIV-01, OPS-01 | Run with outbound traffic blocked and logged | Everything works; no outbound attempt |
| SF-10 | OPS-02 | Restore test on a clean server | Data complete; audit still append-only |
| SF-11 | ORC-11, ORC-01, NFR-PRIV-01 | AI on local folders, DICOMDIR media and samples with unique markers in file names, paths and every identifier; capture desktop traffic; after the answer inspect server database, files, logs and audit | No DICOM file, name, path or identifier leaves the PC (with ORC-17 also the modality, series description and image count shown to the user); nothing of the images or text remains on the server |

A generated answer is not judged by exact text. Automated rows use the fake model. With a real model, a fixed question set is run and the results are recorded per model version; a change of model, prompt or retrieval repeats it.

### Clinical evaluation by the institute

Synthetic data cannot show clinical performance: not the correctness of answers or drafts, the usefulness of retrieval on the institute's documents, or the accuracy of any image model. The tests above show that the software behaves as specified, nothing more. Before clinical use the institute must run, on its own data and systems:

- A written protocol naming intended use, users, cases, exclusions and who judges the results.
- Acceptance limits set by clinicians before the results are seen.
- Shadow use: outputs on source studies are recorded in shadow-use mode (OPS-06), marked as not for care, reviewed, and do not influence care.
- Evaluation per model and version, including citation correctness, unsupported statements in drafts, missed and false results of image models, and Arabic and English.
- A way to report errors, stop a model and repeat the evaluation after a change.

Developers receive no patient data from it. Approval of clinical use and the regulatory position are the institute's decisions; medical device status is **Unknown**.

## Accessibility (NFR-A11Y-01)

| ID | Requirements | Test | Pass |
|---|---|---|---|
| AX-01 | NFR-A11Y-01 | Complete sign-in, search, open, scroll, preset, measure, ask, approve, draft and run a model with keyboard only | All possible, no focus trap |
| AX-02 | NFR-A11Y-01 | Focus visibility and order in each screen and dialog | Visible and logical |
| AX-03 | NFR-A11Y-01 | Automated accessibility checks of UI chrome | No serious violations |
| AX-04 | NFR-A11Y-01 | Contrast of text and controls | WCAG AA in both themes |
| AX-05 | NFR-A11Y-01 | Names, roles and state of controls; status messages announced | Present |

Drawing a measurement by keyboard needs a design decision in the M3 wireframes. Screen reader checks on real systems are manual; unrun ones are "Not tested".

## Linux and Windows matrix

| Suite | Linux development | Linux CI | Windows CI | Windows 11 real |
|---|---|---|---|---|
| Desktop unit and core correctness | Yes | Yes | Yes | No |
| Server unit, contract, connector | Yes | Yes | No | No |
| End to end with the test stack | Yes | Yes | Fake services only | Smoke |
| Visual | Yes | Yes (Linux baselines) | Yes (Windows baselines) | No |
| Security, privacy, safety | Yes | Yes | Desktop rows | Storage check |
| Performance | Yes | Trend only | Trend only | Yes |
| Package install and run | deb and AppImage, server bundle | Build | Build NSIS | Install and uninstall |
| OHIF benchmark | Yes | No | No | No |

The "Windows 11 real" column is "Not tested" until a machine exists.

## Report template

Header: date, commit, package and model versions, machine, OS, GPU, data checksums.

| Test ID | Requirements | Platform | Result | Evidence | Note |
|---|---|---|---|---|---|

Result values, and no others:

| Value | Used for | Meaning |
|---|---|---|
| Same | Viewer rows | Matches the benchmark, or meets the expected result where there is nothing to compare |
| Different by design | Viewer rows | Intentional difference, described in the note |
| Missing | Viewer rows | Not implemented or does not work |
| Pass, Fail | All other rows | Meets or does not meet the expected result |
| Not tested | All rows | Not run; the note says why |

A failed correctness, performance or security check is recorded as Missing or Fail with the measured value in the note.

## Pass criteria per milestone

A milestone passes when, for the requirements of that milestone and earlier ones:

1. Every P0 requirement has a row with Same, Different by design or Pass on Linux CI, and on Windows CI for desktop rows. None is Missing or Fail.
2. Every P1 requirement passes, or has a recorded blocker.
3. P0 rows that are Not tested are listed and accepted by the owner.
4. Correctness tolerances are met, and the security, privacy and safety rows that apply pass.
5. New screens pass keyboard, contrast and visual checks.
6. The report states what was not tested, and claims no more about the original product than "matches published behaviour".

| Point | Added condition |
|---|---|
| M1 | AUD-01 and AUD-02 apply to every access to patient data |
| M5 | AI actions and tool calls appear in the audit |
| v1.0 (M0 to M5) | For evaluation with synthetic data only. Real patient data needs M10 and the institute's approval |
| M6 to M9 | recall@5 measured (M6); SF-01 to SF-07 repeated whenever a tool or input is added |
| M10, pilot readiness | All SP and SF rows, restore, offline install and shadow-use mode (PT-90) pass; the institute has the evaluation protocol |

Passing M10 is not approval for clinical use. Real patient data needs M10 and the institute's approval.
