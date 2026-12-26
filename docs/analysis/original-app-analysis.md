# Original application: published behaviour

Status: approved by the owner on 2026-12-26. Milestone M0 may start.

Date: 2026-12-26

This describes "AI DICOM Reader" 1.1 by Bytesweavers as its vendor publishes it. It is the feature list we match first, with our own code, name and design.

## Sources and method

| Source | What it gave |
|---|---|
| [Microsoft Store listing](https://apps.microsoft.com/detail/9NXS0T26ZDN5) | Description and nine screenshots, viewed in a browser |
| [Vendor product page](https://bytesweavers.tech/ai-dicom-reader/) | Feature list and intended audience |

Every statement about the original here is **Verified (published)**: shown or stated by the vendor, not tested by us. Anything else is **Unknown**.

Limits:

- The product was never run.
- The local copy was not run, unpacked or decompiled; see [reference-analysis.md](reference-analysis.md).
- No image or text from the sources is copied into this repository. The sketches below are our own.
- A screenshot shows one state. What happens on a click, on an error or with other data is not known from it.
- The vendor page claims multiplanar reconstruction and metadata extraction; no screenshot shows either.

## Product facts

| Fact | Value |
|---|---|
| Publisher and version | Bytesweavers, 1.1 |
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

"In plan" says whether our requirements had the feature before the published description was found (**before**) or gained it because of it (**added**). "Same" means the same function with our own design. "Not covered" means no requirement of ours describes it. A requirement on an Unknown row is our nearest one, not a match.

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
| 51 | Contents of the preferences screen | - | SET-01 | M2 | - | Unknown |
| 52 | All menu items | - | APP-06 | M1 | - | Unknown |
| 53 | List of keyboard shortcuts | - | SET-02 | M2 | - | Unknown |
| 54 | Full preset values | - | VIEW-03 | M2 | - | Unknown |
| 55 | Analysis choices beyond the default | - | ORC-11 | M5 | - | Unknown |
| 56 | Multiplanar reconstruction screen | - | MPR-01 | M4 | - | Unknown |
| 57 | Metadata screen | - | VIEW-12 | M2 | - | Unknown |
| 58 | Error states | - | - | - | - | Unknown |
| 59 | Whether sessions are saved | - | - | - | - | Unknown |

## Coverage

| Count | Number |
|---|---|
| Features listed | 59 |
| Published features | 50 |
| Published and covered by a requirement | 50 of 50 |
| Of those, already in our plan before | 28 |
| Of those, added now | 22 |
| Of those, different by design | 10 |
| Published and not covered | 0 |
| Unknown (not published) | 9 |

Covered means a requirement exists. Nothing is built yet, so nothing is matched in software.

## Why some things differ

- No cloud service: provider choice and API keys are replaced by the institute's own models, enabled by an administrator.
- AI on a locally opened folder, DICOMDIR or sample study is the same function with a different destination: only selected rendered images go to the institute's on-site server, not to a cloud service or a model on the PC. Count and destination are shown first, nothing is kept after the answer, the conversation and summary last for the session, and no patient reference or source tools are used.
- Summary export works as in the original, with a notice on every page. An administrator setting can also require a clinician's approval; it is on by default outside synthetic-data mode.
- The application is used inside an institute, so users sign in and study data stays in its systems.
- It runs on Windows 11 and Ubuntu.
- After the original's feature set come study search in the institute's systems and the orchestrator functions (retrieval and MCP tools).

## Unknown, and how to settle it

A licensed copy bought from the Microsoft Store, on a Windows 10 or 11 PC, would settle these. The local copy on disk is not used.

Rules:

- Use **only the built-in synthetic samples** and the two made-up items of step 1. Never open a real patient's images, and enter no patient or institute information.
- Follow the product's licence. Keep screenshots and notes outside the repository unless the licence allows publishing them.
- Enter no cloud API key, and never show one in a screenshot.
- Describe behaviour in your own words.

For each step take a screenshot, fill in "Result", and note anything that differs from this document or has no row in the feature table.

| Step | Area | Do | Record | Result |
|---|---|---|---|---|
| 1 | Setup | Install from the Microsoft Store on a Windows 10 or 11 PC. Make an empty folder and a text file renamed to `wrong.dcm`. | Version, Windows version, window size, install size | |
| 2 | Start page | Open the application and do nothing else | Every card, button, link and notice, in your own words | |
| 3 | Sample study | Open each built-in sample | Samples offered, series, modality, image counts, loading indicator | |
| 4 | Menus | Open File, View, Analyze and Help; open every submenu | Every item, its order, shortcut and when it is greyed out | |
| 5 | Open | Use the Open button and its drop-down; open a sample folder, a DICOMDIR if a sample provides one, and drag and drop | Choices, dialogs, what replaces or adds to the open study | |
| 6 | Series tree | Expand, collapse, click, double-click and right-click studies and series | Fields shown, selection look, context menu | |
| 7 | Tools | Use Select, Pan, Measure, Angle, ROI and Contrast in turn | Mouse buttons, cursor, what is drawn, units and decimals | |
| 8 | Overflow tools | Open the toolbar overflow and use every entry | Name and effect of each tool | |
| 9 | Edit measurements | Select, move, resize and delete a measurement; try undo | What is possible and by which action | |
| 10 | Mouse and wheel | Wheel, right drag, middle drag, also with Ctrl and Shift | Effect of each | |
| 11 | Presets | Choose every preset | Name, window and level shown for each | |
| 12 | Playback | Play, pause, previous, next, drag the slider | Speed, looping, image number text | |
| 13 | Readout | Move over the image and finish a region | Format of position, value and result | |
| 14 | Keyboard | Open the shortcuts list; try each key | Key and action | |
| 15 | Dialogs | Open every dialog from menus and buttons, including About | Title, controls, defaults, buttons | |
| 16 | Preferences | Open settings. Do not type or show any API key; cover key fields in screenshots | Every setting with its default | |
| 17 | Theme | Switch light and dark, restart | What changes and whether it is kept | |
| 18 | MPR and metadata | Find and open both, if present | Layout, controls, how to leave, fields shown | |
| 19 | Wrong file | Open `wrong.dcm` | What happens and the message, summarised | |
| 20 | Empty folder | Open the empty folder | What happens and the message, summarised | |
| 21 | No model | Start an analysis before choosing a model | Message and what stays enabled | |
| 22 | Local model | Install a local model from the models dialog (needs Ollama and a download). Enter no cloud API key. | Model list, advice, progress, cancel, select, test | |
| 23 | Analysis | Run on a sample with the local model at each depth and each choice of what to analyse; cancel one run | Choices, image count, destination notice, progress, observation cards, jump to image | |
| 24 | Chat | Ask with and without the image on screen; stop; clear | Streaming, buttons, what clear removes | |
| 25 | Summary | Open, edit, preview | Sections, default text, warnings, whether measurements appear | |
| 26 | Each export | Export PDF, Word, HTML and text; open print preview | File names, layout, notice on each page, differences between formats | |
| 27 | Saving | Close and reopen the application and the same sample | Which measurements, observations, chat and summary remain | |
| 28 | Tour | Run all nine steps; use back and skip; replay from Help and F1 | Control highlighted and point made at each step | |
| 29 | Small window | Set the window to 1024x700 | What hides, wraps or scrolls | |
