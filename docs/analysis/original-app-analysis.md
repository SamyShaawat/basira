# Original application: published and recorded behaviour

Status: approved by the owner on 2026-12-26. Milestone M0 may start.

Proposed 2026-12-26, waiting for the owner: what was added from the recorded session (rows 51 onward, their counts and the requirements marked "proposed").

Date: 2026-12-26

This describes "AI DICOM Reader" by Bytesweavers as its vendor publishes it and as a recorded session shows it. It is the feature list we match first, with our own code, name and design.

## Sources and method

| Source | What it gave |
|---|---|
| [Microsoft Store listing](https://apps.microsoft.com/detail/9NXS0T26ZDN5) | Description and nine screenshots, viewed in a browser |
| [Vendor product page](https://bytesweavers.tech/ai-dicom-reader/) | Feature list and intended audience |
| Recorded session on Windows 11 ([recorded-evidence.md](recorded-evidence.md)) | 133 frames and four exports, made with the built-in synthetic samples |

Statements about the original have one of two labels. **Verified (published)**: shown or stated by the vendor, not tested by us; this covers rows 1 to 50 and the screens below. **Verified (recorded)**: seen in the recorded session; this covers rows 51 onward. Anything else is **Unknown**.

Limits:

- We did not run the product. It was recorded in a separate session on a Windows PC.
- Nothing was unpacked or decompiled.
- AI answers in the recording came from a stand-in server with placeholder text. They show the interface, not any model.
- No image or text from the sources is copied into this repository. The sketches below are our own.
- A screenshot or frame shows one state. What it does not show is not known from it.
- The vendor page claims multiplanar reconstruction and metadata extraction; neither a screenshot nor the recording shows either.
- The recording also differs from the published description: no Stop button in chat (frames 106 to 109) and no toolbar overflow menu was found.

## Product facts

| Fact | Value |
|---|---|
| Publisher | Bytesweavers |
| System | Windows 10 build 17763 or later; 4 GB RAM, 6 GB recommended; about 1.3 GB |
| Price | 11.99 USD, one-time |
| Intended use | Education, research and reference; not for diagnosis |

## Screens

The sketches show arrangement only. They are not to scale and are not our design.

### 1. Start page

```text
+--------------------------------------------------+
| banner        [guided tour]  [sample study]      |
| [ open folder ]  [ open DICOMDIR ]  [ samples ]  |
| drag-and-drop hint        keyboard shortcuts     |
| non-diagnostic notice                            |
+--------------------------------------------------+
```

Opens a folder with its subfolders, a DICOMDIR or a sample study. A folder can be dropped on the window.

### 2. Main window and viewer

```text
+-------------------------------------------------------------+
| File View Analyze Help                                      |
| name  [Open v]   study title       model  [Tour] [theme]    |
+-----------+----------------------------------+--------------+
| Series    | tools, preset list, more         | Analyze      |
| study     |                                  | Observations |
|  [thumb]  |            one image             | Chat         |
|  [thumb]  |                                  | Summary      |
|           | play prev [---slider---] next    | (tabs)       |
|           | window/level     image n of N    |              |
|           | pointer position, value, result  |              |
+-----------+----------------------------------+--------------+
| images loaded, observations        non-diagnostic notice    |
+-------------------------------------------------------------+
```

- The series panel is a tree of studies (description, patient, date) with series rows (thumbnail, description, modality, image count).
- Tools: select, pan, measure, angle, region, contrast, a preset list and an overflow menu.
- Measurements are drawn on the image, in mm; an oval region gives mean, standard deviation and area.
- There is a light and a dark theme.

### 3. Analyze tab

```text
| 1. provider, model, depth (Fast, Balanced, Deep)
|    where the data goes; keys, models, test, local models
| 2. what to analyse   [quick sample]
|    study context (optional)
|    N images, destination          [Start]
```

The default analyses evenly spaced images of the series, including the first, middle and last. Providers are OpenAI, Google, Anthropic, OpenRouter and local Ollama. Patient name, ID and birth date are left out of requests unless turned on.

### 4. Observations tab

One card per analysed image, with its detail below after a click. Each card starts with a note that it is unverified, and is linked to its image. The tab shows the count.

### 5. Chat tab

Messages with streaming, stop and clear, and a tick box to include the image on screen.

### 6. Summary tab and dialog

```text
| [Summary] [Observations]
| editable text      | formatted preview
| warning
| [PDF] [Word] [HTML] [Text]  [print preview]
```

The summary includes measurements. Every page carries a notice.

### 7. Local models dialog

State of the local model service; a model list with size and advice; download with progress, speed, time left and cancel; use the selected model; refresh.

### 8. Guided tour

Nine steps that highlight real controls, with back, next and skip. It can be replayed from Help or with F1.

## Main workflows

| Workflow | Steps |
|---|---|
| Open and view | Open a folder, DICOMDIR or sample; pick a series; scroll, window, zoom, pan |
| Measure | Pick length, angle or region; draw; read the value on the image |
| Analyse | Pick provider, model and depth; choose images and context; check the count and destination; start; read observations and jump to images |
| Ask | Type in the chat, with or without the current image; stop or clear |
| Report | Open the summary; edit; preview; export or print |

## Feature table

"In plan" says whether our requirements had the feature before the published description was found (**before**) or gained it because of it (**added**). "Same" means the same function with our own design. "Not covered" means no requirement of ours describes it. A requirement on an Unknown row is our nearest one, not a match. For rows 51 onward, "before" means an existing requirement already had the feature, and "added" means one was added or changed because of the recording (proposed).

| # | Feature | Evidence | Requirement | Milestone | In plan | Class |
|---|---|---|---|---|---|---|
| 1 | Start page | Store | APP-03 | M1 | added | Same |
| 2 | Open a folder including subfolders | Store | IMP-02 | M1 | before | Same |
| 3 | Open files from the Open button | Store | IMP-01 | M1 | before | Same |
| 4 | Drag and drop | Store | IMP-03 | M1 | before | Same |
| 5 | Open a DICOMDIR | Store | IMP-08 | M1 | before | Same |
| 6 | Bundled synthetic sample studies (CT, MR, X-ray) | Store | APP-04 | M1 | added | Same |
| 7 | Keyboard shortcuts reachable from the start page | Store | APP-03, SET-02 | M2 | before | Same |
| 8 | Permanent non-diagnostic notice | Store, vendor page | APP-01 | M1 | before | Same |
| 9 | Menu bar with File, View, Analyze and Help | Store | APP-06 | M1 | added | Same |
| 10 | Current model shown in the top bar | Store | ORC-12 | M5 | added | Same |
| 11 | Light and dark theme | Store | SET-04 | M2 | added | Same |
| 12 | Loaded image and observation counts in the status bar | Store | APP-07 | M2 | added | Same |
| 13 | Series tree by study, with thumbnail, description, modality and count | Store | VIEW-11, STU-05 | M2 | before | Same |
| 14 | Zoom and pan | Store, vendor page | VIEW-04 | M2 | before | Same |
| 15 | Window/level by dragging, with values shown | Store, vendor page | VIEW-02, VIEW-08 | M2 | before | Same |
| 16 | Presets: soft tissue, lung, bone, brain | Store, vendor page | VIEW-03 | M2 | before | Same |
| 17 | Previous, next, slider and image number | Store | VIEW-05 | M2 | before | Same |
| 18 | Cine playback | Store | VIEW-10 | M2 | before | Same |
| 19 | Compressed JPEG, JPEG 2000, JPEG-LS and RLE | Store | VIEW-01 | M2 | before | Same |
| 20 | Live line with pointer position and pixel value | Store | VIEW-17 | M2 | added | Same |
| 21 | Length in mm | Store, vendor page | MEAS-01 | M3 | before | Same |
| 22 | Angle | Store, vendor page | MEAS-02 | M3 | before | Same |
| 23 | Oval region with mean, SD and area | Store, vendor page | MEAS-03 | M3 | before | Same |
| 24 | Multiplanar reconstruction (screen not shown) | Vendor page | MPR-01 | M4 | before | Same |
| 25 | DICOM metadata extraction (screen not shown) | Vendor page | VIEW-12 | M2 | before | Same |
| 26 | Choice of AI provider (cloud or local) | Store, vendor page | ORC-10 | M5 | before | Different by design |
| 27 | Choice of model | Store | ORC-12 | M5 | added | Different by design |
| 28 | API keys, stored in Windows Credential Manager | Store | ORC-10, AUTH-01 | M5 | before | Different by design |
| 29 | Local model download and management by the user | Store | ORC-10, ORC-12 | M5 | before | Different by design |
| 30 | Analysis depth: Fast, Balanced, Deep | Store | ORC-12 | M5 | added | Same |
| 31 | Test the model connection | Store | ORC-12 | M5 | added | Same |
| 32 | Choose what to analyse; evenly spaced sample by default | Store | ORC-11 | M5 | added | Same |
| 33 | Optional study context typed by the user | Store | ORC-13 | M5 | added | Same |
| 34 | Number of images shown before the analysis starts | Store | ORC-11 | M5 | added | Same |
| 35 | Destination of the data shown before the analysis starts | Store | ORC-10 | M5 | before | Different by design |
| 36 | Patient name, ID and birth date left out of AI requests unless turned on | Store | ORC-11 | M5 | before | Different by design |
| 37 | Observations per image, marked unverified, linked to the image | Store | ORC-11, ORC-08 | M5 | added | Same |
| 38 | Chat with streaming and stop | Store | ORC-01, ORC-05 | M5 | before | Same |
| 39 | Clear the chat | Store | ORC-09 | M5 | before | Different by design |
| 40 | Tick box to include the image on screen | Store | ORC-01 | M5 | added | Same |
| 41 | AI analysis and chat on a locally opened folder, DICOMDIR or sample study | Store, vendor page | ORC-11, ORC-01 | M5 | added | Same |
| 42 | Where that AI processing happens: a cloud service or a model on this PC | Store, vendor page | ORC-10 | M5 | before | Different by design |
| 43 | Editable summary with formatted preview | Store | ORC-14 | M5 | added | Same |
| 44 | Measurements included in the summary | Store | ORC-14 | M5 | added | Same |
| 45 | Export as PDF, Word, HTML and text | Store, vendor page | ORC-14 | M5 | added | Same |
| 46 | Print preview | Store | ORC-14 | M5 | added | Same |
| 47 | Notice on every exported page | Store | ORC-14 | M5 | added | Same |
| 48 | Guided tour of 9 steps with skip and replay (Help or F1) | Store | APP-05 | M5 | added | Same |
| 49 | Viewing works offline | Store, vendor page | IMP-01 | M1 | before | Different by design |
| 50 | Runs on Windows 10 (build 17763) or later | Store | NFR-PLAT-01 | M10 | before | Different by design |
| 51 | Contents of the preferences screen | Recording, frames 59-71 | SET-01, SET-05, SET-06 | M2, M5 | added | Different by design |
| 52 | All menu items | Recording, frames 2-5, 83 | APP-06 | M1 | before | Same |
| 53 | List of keyboard shortcuts | Recording, frame 45 | SET-02, VIEW-18 | M2 | added | Same |
| 54 | Full preset values | Recording, frames 6-12, 132 | VIEW-03 | M2 | added | Different by design |
| 55 | Analysis choices: this image, quick sample, every image, every series | Recording, frame 19 | ORC-11 | M5 | added | Same |
| 56 | Multiplanar reconstruction screen | Not found in the recording | MPR-01 | M4 | - | Unknown |
| 57 | Metadata screen | Recording, frame 68: only an overlay setting, no overlay visible | VIEW-12 | M2 | - | Unknown |
| 58 | Error states | Recording, frames 85, 86, 122-126 | IMP-10, ORC-06 | M1, M5 | added | Different by design |
| 59 | Whether sessions are saved | Recording, recorder's notes: work is lost on close with no question; no frame shows the close | APP-08 | M3 | added | Different by design |
| 60 | Recent list | Recording, frames 2, 46, 83: never seen enabled | IMP-11 | M1 | added | Different by design |
| 61 | Models added by the user (custom models) | Recording, frames 66, 71, 72 | ORC-12 | M5 | added | Different by design |
| 62 | Analysis settings | Recording, frame 67 | SET-06 | M5 | added | Same |
| 63 | Summary language | Recording, frame 67 | SET-06 | M5 | added | Same |
| 64 | Welcome dialog, What's new and About | Recording, frames 44, 46, 47, 50-55 | APP-09 | M5 | added | Same |
| 65 | A failed open closes the open study | Recording, frames 122, 124 | IMP-10 | M1 | added | Different by design |
| 66 | Clear removes drawings; cleared values stay in the summary | Recording, frames 27, 111 | MEAS-14 | M3 | added | Different by design |
| 67 | AI auto-measurements option (off; effect not demonstrated) | Recording, frame 67 | - | - | - | Unknown |
| 68 | Let AI choose the series (effect not demonstrated) | Recording, frames 4, 19 | - | - | - | Unknown |
| 69 | Start page while a study is open, with a way back | Recording, frames 3, 84 | APP-03 | M1 | added | Same |

## Coverage

| Count | Published (rows 1-50) | Recorded (rows 51-69) |
|---|---|---|
| Features listed | 50 | 19 |
| Covered by a requirement | 50 of 50 | 15 of 19 |
| Of those, already in our plan before | 28 | 1 |
| Of those, added or changed | 22 | 14 |
| Of those, different by design | 10 | 8 |
| Unknown | 0 | 4 |

Covered means a requirement exists. Nothing is built yet, so nothing is matched in software.

## Why some things differ

- No cloud service: provider choice and API keys are replaced by the institute's own models, enabled by an administrator.
- AI on a locally opened folder, DICOMDIR or sample study is the same function with a different destination: only selected rendered images go to the institute's on-site server, not to a cloud service or a model on the PC. Count and destination are shown first, nothing is kept after the answer, the conversation and summary last for the session, and no patient reference or source tools are used.
- Summary export works as in the original, with a notice on every page. An administrator setting can also require a clinician's approval; it is on by default outside synthetic-data mode.
- The application is used inside an institute, so users sign in and study data stays in its systems.
- It runs on Windows 11 and Ubuntu.
- Proposed 2026-12-26, waiting for the owner: a failed open keeps the open study, unsaved work gets a question, cleared drawings leave the summary, and chat can be stopped. ORC-15, ORC-16 and [ADR 0014](../adr/0014-local-ollama-and-optional-cloud-providers.md) would change rows 26 to 29 and 42.
- After the original's feature set come study search in the institute's systems and the orchestrator functions (retrieval and MCP tools).

## Unknown, and how to settle it

The steps still open need a Windows PC.

Rules:

- Use **only the built-in synthetic samples** and synthetic files. Never open a real patient's images, and enter no patient or institute information.
- Follow the product's licence. Keep screenshots and notes outside the repository unless the licence allows publishing them.
- Enter no real cloud API key, and never show one in a screenshot.
- Describe behaviour in your own words.

| Step | Area | Do | Record | Result |
|---|---|---|---|---|
| 1 | Open | Drag and drop files and a folder; open a folder, then use Open recent; open a DICOMDIR made from synthetic data | What opens and what it replaces | |
| 2 | MPR and metadata | Look for both, and for a toolbar overflow menu | Where they are, or that they do not exist | |
| 3 | Keys and mouse | Middle-button drag, Enter in chat, Ctrl+. and Ctrl+Shift+S, change the playback speed | Effect of each | |
| 4 | Local model | Download a model with Ollama; try Test key with a made-up key | Progress, cancel, messages | |
| 5 | Analysis | With a real local model: every series, Let AI choose, each depth, study context, auto-measurements on | What is sent and shown | |
| 6 | Saving | Measure, close the application and reopen it | Whether it asks and what remains | |
| 7 | Small window | Set the window to 1024x700 | What hides, wraps or scrolls | |
