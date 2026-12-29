# UI inventory

Status: approved by the owner on 2026-12-26. Milestone M0 may start.
Date: 2026-12-26

This inventory describes the benchmark, **OHIF Viewer v3.14.0** (MIT), not the original "AI DICOM Reader", whose published screens are in [original-app-analysis.md](original-app-analysis.md). Capture setup: [docs/reference/ohif/README.md](../reference/ohif/README.md). All data shown is synthetic.

## Evidence levels

| Label | Meaning |
|---|---|
| **Verified (screenshot)** | Visible in the image shown. This is the default for Purpose, Controls and States. |
| **Verified (measured)** | Measured in the running page |
| **Verified (session)** | Observed during the scripted session, not visible in the image |
| **Approx.** | Estimated by eye from the screenshot, not measured |
| **Unknown** | Not observed |

Viewport is 1440x900 unless stated.

## Screens

### 01 Local load

![Local load](../reference/ohif/01-local-load.png)

| Item | Description |
|---|---|
| Purpose | Choose local DICOM files |
| Controls | Drop zone; "Load files"; "Load folders" |
| Content | OHIF logo and name; "Drag and drop your DICOM files & folders here to load them locally."; note that data stays in the browser and is never uploaded |
| Dimensions | Approx.: dashed box 450x382, centred; each button 112x28 |
| States | Idle only. Drag-over state: Unknown |
| Behaviour | Selecting files leads to the study list (Verified, session) |
| Evidence | Verified (screenshot) |

### 02 After file selection

![400 ms after selection](../reference/ohif/02-loading.png)

| Item | Description |
|---|---|
| Purpose | Intended to capture the loading state, taken 400 ms after file selection |
| Content | The finished study list with 160 instances. The file is byte-identical to 03. |
| States | No spinner or progress indicator is visible. The loading state is **Unknown**. |
| Evidence | Verified (screenshot) |

### 03 Study list, nothing selected

![Study list](../reference/ohif/03-after-load.png)

| Item | Description |
|---|---|
| Purpose | List loaded studies |
| Controls | Header: title "Study List", pager "1-1 of 1" with previous and next, "View" menu, settings, side panel toggle. Columns Patient, Study Date, Modalities, Description, Accession, instance count, each with a sort control. Filters: text boxes, Start and End date pickers, "Reset". Banner button "Confirm and hide". |
| Content | One row: PHANTOM, SYNTHETIC; 01-Jan-2026 12:00 PM; CT; SYNTHETIC CHEST; ACC-TEST; 160. Right panel "Select a study" and "Launch workflow" with no buttons. Banner "OHIF Viewer is for investigational use only" with a "Learn more" link. |
| Dimensions | Approx.: table 1070 wide at x=20; right panel 313 wide at x=1115; row 36 high; banner 1296x85, overlapping the bottom of the table |
| States | Nothing selected; sorted by Study Date descending |
| Behaviour | The invalid 161st file is not mentioned anywhere (Verified, session) |
| Evidence | Verified (screenshot) |

### 04 Study selected

![Study selected](../reference/ohif/04-study-expanded.png)

| Item | Description |
|---|---|
| Purpose | Preview a study and open it |
| Controls | Row action menu (three dots) on the selected row; "Basic Viewer" and "Segmentation" buttons; copy icon in the series list; information icon |
| Content | Right panel: patient name and ID TEST-0001, study description, series list "CT AXIAL SOFT 3.0 80" and "CT AXIAL SHARP 3.0 80" |
| States | Selected row is highlighted and the patient name turns to the highlight colour |
| Behaviour | A workflow button opens the viewer in that mode (Verified, session). Contents of the row menu: Unknown |
| Evidence | Verified (screenshot) |

### 05 Viewer

![Viewer](../reference/ohif/05-viewer.png)

| Item | Description |
|---|---|
| Purpose | Read one series |
| Controls | Header: back arrow, logo; toolbar: Length (with dropdown), Zoom, Pan, 3D Rotate, Window Level, Capture, Change layout, Crosshairs, Reset View (with dropdown); undo, redo, "Patient" menu, settings. Left panel "Studies": collapse, settings icon, list and thumbnail toggle, study card, two series thumbnails. Viewport: orientation button, overlay button, window level button, slice slider. Right rail: expand, segmentation, measurements. |
| Overlay text | Top left date and series description; bottom left "W: 400 L: 40"; bottom right "I: 80 (1/80)"; "A" at the top and "R" at the left |
| Dimensions (measured) | Header 48 high; toolbar buttons 40x40, 4 px gap, 8 px radius, centred; left panel 282 wide; study card 282x56; thumbnails 135x170, two per row; viewport 1115x842 at x=287, y=51; right rail about 38 wide |
| States | Window Level active and filled; undo and redo dimmed; 3D Rotate dimmed; active viewport and active thumbnail outlined or filled |
| Behaviour | Wheel and arrow keys scroll slices (Verified, session) |
| Evidence | Verified (screenshot, measured) |

### 06 Measure menu

![Measure menu](../reference/ohif/06-measure-menu.png)

| Item | Description |
|---|---|
| Purpose | Choose a measurement or annotation tool |
| Controls | Length, Bidirectional, Annotation, Ellipse, Rectangle, Circle, Freehand ROI, Spline ROI, Livewire tool; each with an icon |
| Dimensions | Approx.: 137x297, rows 32 high, anchored under the dropdown arrow |
| States | Open; no item marked as active |
| Evidence | Verified (screenshot) |

### 07 More tools menu

![More tools](../reference/ohif/07-more-tools.png)

| Item | Description |
|---|---|
| Purpose | Secondary tools, opened from the arrow beside Reset View |
| Controls | Reset View, Rotate Right, Flip Horizontal, Image Slice Sync, Reference Lines, Image Overlay, Stack Scroll, Invert, Probe, Cine, Angle, Cobb Angle, Zoom-in, Calibration, DICOM Tag Browser, Magnify Probe, Ultrasound Directional, Window Level Region, Segment Label Display, Volume Cropping |
| Dimensions | Approx.: 194x650, rows 32 high |
| States | Reference Lines and Image Overlay are drawn in the primary colour (**Assumption**: this means switched on). Ultrasound Directional, Segment Label Display and Volume Cropping are greyed out (they do not apply). |
| Evidence | Verified (screenshot) |

### 08 Layout menu

![Layout menu](../reference/ohif/08-layout-menu.png)

| Item | Description |
|---|---|
| Purpose | Change the viewport grid |
| Controls | "Common": four presets (1x1, 1x2, 2x2, 2x3). "Advanced": MPR, 3D four up, 3D main, Axial Primary, 3D only, 3D primary, Frame View. "Custom": grid picker, 4 columns by 3 rows, "Hover to select rows and columns, Click to apply". |
| Dimensions | Approx.: 313x345 |
| States | Layout button shows a pressed background |
| Evidence | Verified (screenshot) |

### 09 Orientation menu

![Orientation menu](../reference/ohif/09-orientation.png)

| Item | Description |
|---|---|
| Purpose | Choose the plane of the viewport |
| Controls | Axial, Sagittal, Coronal, Acquisition; separator; Reformat |
| Dimensions | Approx.: 130x170 |
| States | Check mark on Acquisition |
| Behaviour | Results of choosing another plane from this menu: Unknown |
| Evidence | Verified (screenshot) |

### 10 Data overlay menu

![Data overlay](../reference/ohif/10-data-overlay.png)

| Item | Description |
|---|---|
| Purpose | Add layers to the viewport |
| Controls | "+ Foreground", "+ Segmentation", series select showing "AXIAL SOFT 3.0" |
| Dimensions | Approx.: 275x80 |
| States | "+ Segmentation" is dimmed. The menu covers the top left overlay text. |
| Evidence | Verified (screenshot) |

### 11 Window/level menu

![Window level menu](../reference/ohif/11-wl-menu.png)

| Item | Description |
|---|---|
| Purpose | Display options for the viewport |
| Controls | "Display Color bar" switch; "Color LUT" submenu; "Modality Window Presets" submenu |
| Dimensions | Approx.: 288x108 |
| States | Color bar switch off. The menu covers the W/L text. |
| Evidence | Verified (screenshot) |

### 12 Settings menu

![Settings menu](../reference/ohif/12-settings-menu.png)

| Item | Description |
|---|---|
| Purpose | Application information and preferences |
| Controls | About, Preferences |
| Dimensions | Approx.: 128x80, at the top right |
| States | Open. About dialog: not opened, Unknown |
| Evidence | Verified (screenshot) |

### 13 Right panel, no measurements

![Right panel](../reference/ohif/13-right-panel.png)

| Item | Description |
|---|---|
| Purpose | Measurement list |
| Controls | Collapse arrow; two icon tabs (segmentation, measurements); section header "Measurements (0)" with a collapse chevron |
| Content | "No tracked measurements" |
| Dimensions | Approx.: panel 280 wide; viewport shrinks to about 868 wide and the image is scaled down to fit |
| States | Empty; measurements tab active |
| Evidence | Verified (screenshot) |

### 14 Length measurement

![Length](../reference/ohif/14-length.png)

| Item | Description |
|---|---|
| Purpose | A measurement drawn and listed |
| Controls | Prompt "Track measurements for this series?" with "No", "No, do not ask again", "Yes". Panel actions "CSV", "Save", "Delete". Row with visibility icon and action menu. |
| Content | Green dashed line with "72.7 mm" in the viewport; panel header with date and study description; "Measurements (1)"; row 1 "(empty)", "72.7 mm", "S: 1 I: 80" |
| Dimensions | Approx.: prompt bar 856x73 across the top of the viewport |
| States | Length tool active (Window Level no longer filled); undo enabled, redo dimmed |
| Behaviour | The right panel opened by itself after drawing (Verified, session). The value 72.7 mm was not checked for accuracy. |
| Evidence | Verified (screenshot, session) |

### 15 MPR

![MPR](../reference/ohif/15-mpr.png)

| Item | Description |
|---|---|
| Purpose | Axial, sagittal and coronal planes side by side |
| Controls | Slice slider per viewport; orientation and overlay buttons on the active viewport only |
| Content | Axial "I: 41 (41/80)"; sagittal and coronal "129/256"; letters A/R, H/A, H/R; same date and series text in all three |
| Dimensions | Approx.: three viewports of about 370x842 |
| States | Axial viewport active (outlined) |
| Behaviour | Three canvases existed 257 ms after the click; canvas creation only, software WebGL (Verified, session) |
| Evidence | Verified (screenshot, session) |

### 16 Crosshairs

![Crosshairs](../reference/ohif/16-crosshairs.png)

| Item | Description |
|---|---|
| Purpose | Link a point across the three planes |
| Controls | Crosshairs toolbar button |
| Content | Coloured reference lines with a gap at the centre; a coloured dot per viewport: red (axial), yellow (sagittal), green (coronal) |
| States | Crosshairs button shows a check badge on a dark fill. Window Level stays filled. |
| Behaviour | Dragging the lines: Unknown |
| Evidence | Verified (screenshot) |

### 17 3D four up

![3D four up](../reference/ohif/17-3d-four-up.png)

| Item | Description |
|---|---|
| Purpose | Three planes plus volume rendering |
| Content | 2x2 grid: axial top left, volume top right, coronal bottom left, sagittal bottom right. The volume appears as a uniform red block with an orientation cube marked "A". |
| Dimensions | Approx.: each viewport 557x421 |
| States | Crosshairs on; axial active; the 3D viewport has no overlay text |
| Behaviour | Rotating the volume and choosing a volume preset: Unknown |
| Evidence | Verified (screenshot) |

### 18 Window/level presets

![Presets](../reference/ohif/18-wl-presets.png)

| Item | Description |
|---|---|
| Purpose | Apply a CT window preset |
| Controls | "Back to Display Options"; "Preview in viewport" switch; five presets |
| Content (W / L) | Soft tissue 400 / 40; Lung 1500 / -600; Liver 150 / 90; Bone 2500 / 480; Brain 80 / 40 |
| Dimensions | Approx.: 288x279 |
| States | Preview switch off |
| Evidence | Verified (screenshot) |

### 19 DICOM tag browser

![Tag browser](../reference/ohif/19-tag-browser.png)

| Item | Description |
|---|---|
| Purpose | Read the metadata of an instance |
| Controls | Series select; "Instance Number (1 of 80)" slider; "Search metadata" box; close |
| Content | Table with columns Tag, VR, Keyword, Value |
| Dimensions | Approx.: dialog 768x700, centred; rows 41 high; long values wrap |
| States | Modal with dimmed background; row hover highlight |
| Behaviour | Search results, sequences and private tags: Unknown |
| Evidence | Verified (screenshot) |

### 20 Preferences

![Preferences](../reference/ohif/20-preferences.png)

| Item | Description |
|---|---|
| Purpose | Language and hotkeys |
| Controls | "Language" select ("English (US)"); one key box per hotkey; "Modifier Keys" (Crosshairs: Left Click + Shift); "Reset to Defaults", "Cancel", "Save"; close |
| Dimensions | Approx.: dialog 896x808; hotkeys in three columns; key boxes 64x28 |
| States | Modal. Long key names are cut off inside the boxes ("Right Ar", "Page U"). |
| Behaviour | Conflict handling while editing: Unknown |
| Evidence | Verified (screenshot) |

### 21 Capture dialog

![Capture](../reference/ohif/21-capture.png)

| Item | Description |
|---|---|
| Purpose | Export the current view as an image |
| Controls | File name (default "image"), format select (JPG), Width and Height (512), "Include annotations" and "Include warning message" switches, "Cancel", "Copy Image", "Save Image" |
| Content | Preview with "Not For Diagnostic Use" |
| Dimensions | Approx.: dialog 896x616 |
| States | Both switches on; file name focused and selected |
| Behaviour | The saved file was not inspected (Unknown) |
| Evidence | Verified (screenshot) |

### 22 Segmentation mode

![Segmentation](../reference/ohif/22-segmentation.png)

| Item | Description |
|---|---|
| Purpose | Second mode, for label maps |
| Controls | Toolbar: Window Level, Pan, Zoom, 3D Rotate, Capture, Change layout, Crosshairs, Reset View (no Length, different order). Right panel: two icon tabs; "Label map tools" with a row of icon buttons; "Label map segmentations" with "Add segmentation". |
| Content | Two viewports: AXIAL SOFT 3.0 and AXIAL SHARP 3.0 |
| Dimensions | Approx.: viewports 433x842 each; right panel 280 wide |
| States | Label map tool icons dimmed while no segmentation exists |
| Behaviour | Tool names (for example Labelmap Assist, Brush, Eraser, Threshold) are not shown as text in the image (Verified, session) |
| Evidence | Verified (screenshot) |

### 23 Small window, 1024x700

![Small window](../reference/ohif/23-small-window.png)

| Item | Description |
|---|---|
| Purpose | Behaviour at a small size. Captured in **segmentation mode**, not the basic viewer. |
| Content | Both side panels keep their width; the two viewports shrink to about 225 wide; series text is cut with an ellipsis ("AXIAL SOFT...") |
| States | Panels do not collapse by themselves; the toolbar fits without wrapping |
| Evidence | Verified (screenshot) |

### 24 Only an invalid file

![Invalid file only](../reference/ohif/24-only-invalid-file.png)

| Item | Description |
|---|---|
| Purpose | Result of loading one invalid file |
| Content | Study list, pager "0-0 of 0", "No studies available" |
| States | Empty. No error message on screen. |
| Behaviour | The error "Invalid DICOM file, expected header is missing" appears only in the browser console (Verified, session) |
| Evidence | Verified (screenshot, session) |

## Component list

| Component | Seen in |
|---|---|
| Drop zone | 01 |
| Data table with sort, filters, date pickers, pager | 03, 04, 24 |
| Dismissible banner | 03, 04, 24 |
| Study preview panel with series list | 04 |
| Toolbar with icon buttons and split dropdown | 05, 22 |
| Dropdown menu (icon and label, disabled and toggled items) | 06, 07, 09, 12 |
| Popover with switches and submenus | 10, 11, 18 |
| Layout picker with hover grid | 08 |
| Series panel: study card, thumbnails, list/grid toggle | 05 |
| Viewport with overlay text, orientation letters, slice slider | 05, 15 |
| Collapsible side panel with icon tabs and sections | 13, 14, 22 |
| Inline prompt bar | 14 |
| Measurement row with number badge, visibility, menu | 14 |
| Modal dialog | 19, 20, 21 |
| Select, text input, number input, switch, slider, buttons | 19, 20, 21 |

## Colour and type tokens as observed

Computed styles of the benchmark (Verified, session). They are recorded for analysis. Our product uses its own tokens.

| Token | Value |
|---|---|
| Body background | black |
| Primary | hsl(214 98% 60%) |
| Highlight | hsl(191 74% 63%) |
| Card | hsl(234 64% 10%) |
| Popover | hsl(219 90% 15%) |
| Muted text | hsl(200 46% 65%) |
| Radius | 0.5rem |
| Font | Inter |
| Control text size | 13 px |

## Hotkeys

Default values as shown in Preferences (Verified, screenshot 20).

| Action | Key | Action | Key |
|---|---|---|---|
| Zoom | Z | Zoom In | + |
| Zoom Out | - | Zoom to Fit | = |
| Rotate Right | R | Rotate Left | L |
| Flip Horizontally | H | Flip Vertically | V |
| Cine | C | Invert | I |
| Next Image Viewport | Right Arrow | Previous Image Viewport | Left Arrow |
| Previous Series | Page Up | Next Series | Page Down |
| Next Stage | . | Previous Stage | , |
| Next Image | Down Arrow | Previous Image | Up Arrow |
| First Image | Home | Last Image | End |
| Reset | Space | Cancel | Esc |
| W/L Preset 1 to 5 | 1 to 5 | Delete Annotation | Backspace |
| Accept Preview | Enter | Undo | Ctrl+Z |
| Redo | Ctrl+Y | Interpolate Scroll | N |
| Increase Brush Size | ] | Decrease Brush Size | [ |
| Eraser | E | Brush | B |
| Add New Segment | A | Crosshairs (modifier) | Shift + left click |

The full names of the arrow, Page and Backspace keys are cut off in the screenshot and were read in the session.

## Loading, empty and error states

| State | Observed |
|---|---|
| Loading of local files | Unknown: the capture at 400 ms already shows the finished list |
| Loading of a viewport | Unknown (the config has `showLoadingIndicator: true`) |
| Empty, no study selected | "Select a study" (03) |
| Empty library | "No studies available" (24) |
| Empty measurements | "No tracked measurements" (13) |
| Error, some files invalid | No message (04) |
| Error, all files invalid | Empty list, error only in the console (24) |
| Disabled controls | Dimmed (05, 07, 10, 22) |

## Small-window behaviour

At 1024x700 (segmentation mode): side panels keep their width, viewports shrink, overlay text is cut with an ellipsis. The basic viewer and the study list at this size, and anything smaller, are Unknown.

## Transitions

Not measured. Animation and transition timing are Unknown.

## What our UI does

A proposal for approval. Our UI is its own design: the same functional zones as common viewers, our own tokens, our own icons (Lucide, ISC licence, to be confirmed), and no OHIF logo or name. Light and dark theme (SET-04). WCAG AA contrast, full keyboard use, visible focus.

Owner decision (2026-12-26): for what the recorded reference screens show, those screens are the approved design ([reference parity](../planning/implementation-plan.md#reference-parity-first)). Screens that are not recorded, and anything that differs, still need wireframes.

### Zone sizes of the viewer at 1440x900

| Zone | Ours | Benchmark |
|---|---|---|
| Header | 48 high | 48 high (measured) |
| Left panel (series tree) | 280 wide, collapsible | 282 wide (measured) |
| Right panel | 340 wide, collapsible, four tabs: Analyze, Observations, Chat, Summary | about 280 wide open, about 38 collapsed |
| Viewport grid | Fills the rest (820x852 with both panels open, before any gaps) | 1115x842 with the right panel collapsed (measured) |
| Minimum window | 1024x700 | Not defined by observation |

There is no Info tab: image information is in the playback bar and the tag browser. The right panel has the reference's four tabs; a separate Measurements tab is left out for now by the owner's decision.

Proposal, subject to wireframe approval: below 1200 px window width only one side panel is open at a time, and opening one collapses the other. At 1024x700 the grid is then 684 wide with the right panel open (1024 - 340) or 744 wide with the left panel open (1024 - 280), before gaps.

### Mapping of the viewer to the benchmark

Class: **Same** (same function, even if it looks different), **Different** (behaviour intentionally differs, "Different by design"), **-** (not observed in the benchmark, nothing to compare), **After** (improvement after M10). Classes match [parity-test-plan.md](../testing/parity-test-plan.md).

| Benchmark zone | Ours | Class | Requirements |
|---|---|---|---|
| Drop zone page | Open local files or a folder, or drop them, for the session only | Same | IMP-01 to IMP-04 |
| Silent skipping | Summary with skipped files and reasons | Different | IMP-05 |
| Study list of loaded files | Search of the institute's imaging system | Different | STU-01 |
| Sorting and filters | Sorting and filtering of results | Same | STU-02 |
| Study preview panel | Series preview | Same | STU-05 |
| Dismissible investigational banner | Persistent "Non-Diagnostic Viewer — For Educational & Reference Use Only" statement on every screen | Different | APP-01 |
| Toolbar | Window/level, zoom, pan, fit, reset, presets (rotate, flip and invert dropped by the owner, 2026-12-29). Select is the default tool; other preset values | Same | VIEW-02 to VIEW-04, VIEW-06, VIEW-07 |
| Series panel | Thumbnails | Same | VIEW-11 |
| Viewport, slider | Stack rendering, wheel, keys, slider; no text overlay or orientation letters (VIEW-08, dropped by the owner) | Same | VIEW-05 |
| Layout menu | Grid layouts up to 3x3 | Same | VIEW-09 |
| Cine | Cine | Same | VIEW-10 |
| Tag browser | Tag browser with search | Same | VIEW-12 |
| Capture dialog | Export image; the "Non-Diagnostic Viewer — For Educational & Reference Use Only" mark cannot be switched off | Different | VIEW-13 |
| MPR and crosshairs | Three planes; crosshairs | Same | MPR-01, MPR-02 |
| Measure menu | Angle, ellipse; bidirectional and arrow note (rectangle and probe dropped by the owner, 2026-12-29) | Same | MEAS-02 to MEAS-06 |
| Length with a tracking prompt | Length, listed without a tracking prompt | Different | MEAS-01 |
| Measurement panel | List with jump, rename, hide, delete; CSV; undo and redo | Same | MEAS-07, MEAS-09, MEAS-10 |
| Not observed | Loading progress; compressed syntaxes; all grayscale variants; multi-frame; message when a volume cannot be built; measurements kept on the server; "uncalibrated" and "at detector" values; DICOMDIR | - | IMP-08, STU-03, VIEW-01, VIEW-16, VIEW-15, MPR-03, MEAS-08, MEAS-11, MEAS-13 |
| Preferences | Preferences; fixed keyboard shortcuts (editing dropped by the owner) | Different | SET-01, SET-02 |
| Reference lines, sync | Reference lines and sync | After (I1) | VIEW-14 |
| 3D volume layouts | 3D volume rendering | After (I1) | MPR-04 |
| Segmentation mode | Manual segmentation | After (I2) | SEG-01 |
| Not in the benchmark setup | Classic DICOM and database connectors; SR export; zip archives | After (I3, I4, I6) | SRC-05, MEAS-12, IMP-09 |
| Language select | Other interface languages including right-to-left Arabic | After (I5) | SET-03 |

Benchmark tools with no requirement of ours (Cobb angle, circle, freehand, spline, livewire, calibration, magnify, window level region, color LUT, color bar) are not planned. In the functional benchmark they would be recorded as Missing if the owner counts them.

### Planned screens without an OHIF equivalent

All are **proposals**, subject to wireframe approval. Nothing like them was observed in the benchmark. Several answer a screen of the [original application](original-app-analysis.md); the design is our own. Placement is to be fixed in the wireframes.

Additions from the recorded session approved by the owner on 2026-12-26.

| Screen or control | Content (proposal) | Requirements | Milestone |
|---|---|---|---|
| Start page | Study search; open a folder, files or a DICOMDIR; sample studies; drop hint; shortcuts; start the tour; non-diagnostic notice | APP-03, APP-04, IMP-08 | M1 |
| Sign-in and lock screen | One button that opens the system browser; failed or cancelled message; idle lock that shows no patient data; sign-out | AUTH-01, AUTH-03 | M1 |
| Study search | Search by patient, date, modality, accession; results with sort, filter and limit notice; series preview; "open local files" | STU-01, STU-02, STU-05, IMP-01 to IMP-03 | M1 |
| Source states | Which system is unavailable or slow, with retry; loading progress | STU-03, STU-04 | M1 |
| Local file summary | Opened and skipped files with reasons; progress and cancel; note that image AI is not available for local files, and that the assistant sends only selected rendered images to the on-site server | IMP-05, IMP-06 | M1 |
| Series tree | Studies with description, patient and date; series with thumbnail, description, modality and image count | VIEW-11, STU-05 | M2 |
| Theme switch | Light or dark, kept in preferences | SET-04 | M2 |
| Analyze tab | On-site model and effort level, connection test; what to analyse, evenly spaced sample by default; optional study context; image count and destination before start; burned-in text warning; progress and cancel; also for local studies and samples | ORC-11, ORC-12, ORC-13 | M5 |
| Observations tab | One card per image, marked unverified, jumps to the image; count in the tab | ORC-11, ORC-08 | M5 |
| Summary tab | Editable text from observations and measurements; preview; export as PDF, DOCX, HTML, text; print preview; notice on every page; clinician approval before export when the administrator setting requires it | ORC-14 | M5 |
| Guided tour | Highlights real controls; back, next, skip; replay from Help | APP-05 | M5 |
| Chat tab | Bound to one patient, shown by name, or to a local study for the session without patient reference or source tools; tick box to include the image on screen; streaming and cancel; AI label and model name; history; errors and limits | ORC-01, ORC-05, ORC-06, ORC-08, ORC-09 | M5 |
| Context-used panel | In the Chat tab, for each answer: passages, measurements, images, tool calls and results | ORC-04 | M5 |
| Approval card | Action and its arguments; approve or reject | ORC-07 | M5 |
| Guideline administration | Publish, versions, withdraw, rejected files with reason; administrators only | RAG-01, RAG-02 | M6 |
| Citations in an answer | Document, version and page; opens the page; unmatched or withdrawn marked; "nothing relevant found" | RAG-04, RAG-05 | M6 |
| Earlier studies, reports and comparison | Lists with source links; quoted text; measurement comparison table with warnings | FND-01, FND-02, FND-04 | M7 |
| Patient match notice | Why nothing is shown from the other source: missing, conflicting or ambiguous match | SRC-06 | M7 |
| Draft editor | Chosen inputs; cited and flagged statements; edit, approve, export; versions | DRF-01 to DRF-05 | M8 |
| Image AI job panel | Approved models with purpose, version and limits; run, progress, cancel, failure; overlay show and hide | IAI-01 to IAI-04 | M9 |
| Model administration | Enable or disable; attach evaluation report; administrators only | IAI-05, IAI-06 | M9 |
| Auditor view | Filter by user, patient reference, action, date; export; no patient data beyond references | AUD-02, AUD-03 | M10 |
| Shadow-use marking | AI output marked as not for care while the mode is on; export inside the institute | OPS-06 | M10 |
| Tool bar | One active tool; Select, Pan, Contrast, preset list, Fit; from M3 Measure, Angle, ROI, Clear | VIEW-18 | M2 |
| Open recent | Local folders and media of this session, in File and the Open button | IMP-11 | M1 |
| Failed open | Message with the reason; the open study stays | IMP-10 | M1 |
| Unsaved-work question | What would be lost; Cancel is the default | APP-08 | M3 |
| Viewer settings | Default window, overlay on or off, playback speed | SET-05 | M2 |
| Analysis and summary settings | Analyse on open, Quick sample numbers, answer length, language, measurements and key images | SET-06 | M5 |
| Local models dialog | Service state; models with size and advice; download with progress and cancel; use; refresh | ORC-15 | M5 |
| Welcome dialog | Short offer of the tour and sample study; do not show again | APP-09 | M5 |
| What's new | Changes of this version, from Help | APP-09 | M5 |
| About | Terms, disclaimer, privacy, how to report a problem | APP-09 | M5 |
| AI series choice | What is sent (modality, description, image count), names warning for local studies, chosen series and count, yes or no | ORC-17 | M5 |
