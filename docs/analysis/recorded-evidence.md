# Recorded session: evidence

Date: 2026-12-26

This document lists what 133 screenshots and four exports of the original application show.
They were recorded on Windows 11 on 2026-12-26, with the application's built-in synthetic samples only.
The screenshots, the exports and the recorded spec stay outside this repository. Nothing was decompiled.

Frames 100-111 and 128 and the exports hold simulated AI text from a local stand-in server. They show
layout and flow only and are no evidence of AI quality.

In the Kind column:

- **visible**: a control, text or state is on screen; what it does is not shown.
- **demonstrated**: the frame shows the result of an action, or the behaviour itself.
- **simulated**: the AI text comes from the stand-in server.
- **uncertain**: the frame alone does not settle the point.

"Spec section" and "spec" refer to the sections of the recorded spec.

## Frames

### Main window, tools and navigation (1-35)

| Frame | Screen | What it proves | Kind | Spec section |
| --- | --- | --- | --- | --- |
| 1 | Main window, start state | Title "AI DICOM Reader - Educational research tool"; menus File/View/Analyze/Help; top bar Open (dropdown arrow), "Sample study · synthetic CT, X-ray and MRI", "Needs key · GPT-6.2 Sol", Tour, Dark mode. Series tree: 3 studies (CT chest, Chest X-ray, MRI brain) with Scout 1, Axial 12 (selected), Chest PA 1, Chest lateral 1, Axial T2 6. Toolbar Select (active), Pan, Measure, Angle, ROI, Contrast, preset "Image default", Fit, Clear. Play, Previous greyed, slider, Next, W 1700 · L -200, Image 1 of 12. Hint line under it; status "Loaded 12 images", "Observations: 0", red notice. Tabs Analyze/Observations/Chat/Summary; Provider OpenAI, Model "GPT-6.2 Sol (recommended)", Depth Balanced, key warning box, "API keys and models...", "Test model", scope Quick sample, "Add study context (optional)", Start analysis, "6 images will be sent to OpenAI." | visible | 1 |
| 2 | File menu | Open folder... Ctrl+O; Open DICOMDIR... Ctrl+Shift+O; Open sample study; Open recent (greyed, submenu arrow); Close study Ctrl+W; Settings... Ctrl+,; Exit Ctrl+Q; three separators. Bottom line shows "x 438, y 510 · value -941.0 HU" | visible | 2 |
| 3 | View menu | Dark mode Ctrl+Shift+L; Start page | visible | 2 |
| 4 | Analyze menu | Start analysis Ctrl+Return; Analyze this image / a quick sample of this series / every image in this series / every series in this study; Let AI choose the series...; Stop analysis Ctrl+. (greyed); Add study context...; Create summary Ctrl+Shift+S (greyed) | visible | 2 |
| 5 | Help menu | Interactive tour F1; Welcome and tutorial...; What's new; Open sample study; Keyboard shortcuts Ctrl+/; separator; About and terms | visible | 2 |
| 6 | Preset dropdown (CT) | Six entries: Image default (highlighted), Soft tissue, Lung, Bone, Brain, Auto from image | visible | 4 |
| 7 | Preset applied | Soft tissue: W 400 · L 40, image redrawn | demonstrated | 4 |
| 8 | Preset applied | Lung: W 1500 · L -600 | demonstrated | 4 |
| 9 | Preset applied | Bone: W 2000 · L 300 | demonstrated | 4 |
| 10 | Preset applied | Brain: W 80 · L 40 | demonstrated | 4 |
| 11 | Preset applied | Auto from image: W 2107 · L 29 on image 1; closed box clips the label's last letter | demonstrated | 4 |
| 12 | Preset, further step | Still Auto from image, W 2107 · L 29 (recorder stepped again; list apparently does not wrap) | demonstrated, uncertain | 4 |
| 13 | Preset, further step | Unchanged from 12 | demonstrated, uncertain | 4 |
| 14 | Preset, further step | Unchanged from 12 | demonstrated, uncertain | 4 |
| 15 | Preset, further step | Unchanged from 12 | demonstrated, uncertain | 4 |
| 16 | Provider dropdown | OpenAI (selected), Gemini, Claude, OpenRouter, Ollama, Custom. Preset is back to Image default, W 1700 · L -200 (how it was reset is not shown) | visible | 5 |
| 17 | Model dropdown (OpenAI) | 12 entries: GPT-6.2 Sol (recommended), 6.2 Astra (most capable), 6.1 Terra (fast), 6 Luna (lowest cost), 6.1 Sol, 6 Astra, 6 Sol, 5.6 Sol, 5.6 Terra, 5.6 Luna, 5.5, 4.1 | visible | 5 |
| 18 | Depth dropdown | Fast, Balanced (selected), Deep | visible | 5 |
| 19 | Scope dropdown | This image; Quick sample of this series (recommended, selected); Every image in this series; Every series in this study; Let AI choose the series | visible | 5 |
| 20 | Measure tool | Measure active; yellow line labelled "187.5 mm" on image; bottom line "Distance: 187.5 mm"; "Observations: 0" unchanged | demonstrated | 4 |
| 21 | Angle tool | Angle active; two yellow arms, label "87.7 deg"; bottom line "Angle: 87.7 degrees"; earlier distance stays | demonstrated | 4 |
| 22 | ROI tool | ROI active; green oval; image label "Mean -783.3 ± 215.3 · 2022 mm²"; bottom line "ROI mean -783.3 HU (SD 215.3), area 2022 mm²" | demonstrated | 4 |
| 23 | Contrast drag | Contrast active; W 1848 · L -237 (changed from 1700/-200); preset box still reads "Image default"; drawings stay; readout "x 336, y 93 · value -1020.0 HU" | demonstrated | 4 |
| 24 | Pan drag | Pan active; image and all drawings shifted together (right and down); W 1860 · L -240 | demonstrated | 4 |
| 25 | Wheel up at first image | Still Image 1 of 12, view unchanged from 24; readout "x 192, y 165 · value 30.0 HU" | demonstrated, uncertain | 4 |
| 26 | Ctrl+wheel up | Image and drawings enlarged by about 1.1x (distance line about 301 px to 331 px); measurement value unchanged; still image 1 | demonstrated | 4 |
| 27 | Clear | All three drawings gone; Clear has focus outline; zoom, pan and W 1860 · L -240 kept; Pan still active | demonstrated | 4 |
| 28 | Fit | Image refitted and centred, W 1700 · L -200 restored; Fit has focus outline; Pan still active; bottom line back to hint text | demonstrated | 4 |
| 29 | Right click on image | No menu visible; Select is now the active tool (cause of the switch from Pan not shown); readout "x 256, y 213 · value -955.0 HU" | visible, uncertain | 4 |
| 30 | Wheel down | Image 2 of 12; Previous now enabled; slider moved; W/L unchanged | demonstrated | 4 |
| 31 | End key | Image 12 of 12; Next greyed; slider at right end | demonstrated | 4 |
| 32 | Slider drag | Image 6 of 12; both Previous and Next enabled | demonstrated | 4 |
| 33 | Cine playing | Play button now reads "Pause"; Image 4 of 12 (after 6, consistent with looping); Previous/Next still enabled | demonstrated | 4 |
| 34 | Cine stopped | Button reads "Play" again; Image 6 of 12 | demonstrated | 4 |
| 35 | Preset dropdown again | Same six entries on image 6 of 12, Image default highlighted, W 1700 · L -200 | visible | 4 |

### Series, dialogs and settings (36-71)

| Frame | Screen | What it proves | Kind | Spec section |
| --- | --- | --- | --- | --- |
| 36 | Main window, CT "Scout" series | Scout selected (CT, 1 image); W 4096, L 2048; "Image default"; Image 1 of 1; Play, Previous, Next greyed; Select active; status "Loaded 1 images", "Observations: 0"; Analyze: OpenAI / GPT-6.2 Sol (recommended) / Balanced, inline missing-key warning, "Quick sample of this series (recommended)", "1 image will be sent to OpenAI." | demonstrated | 1, 4, 5 |
| 37 | Scout, preset list open | Six presets: Image default (highlighted), Soft tissue, Lung, Bone, Brain, Auto from image | visible | 4 |
| 38 | Chest PA | DX, 1 image; W 4096, L 2048; Image default; playback buttons greyed | demonstrated | 4 |
| 39 | Chest PA, preset list | Same six presets on DX | visible | 4 |
| 40 | Chest lateral | DX, 1 image; W 4096, L 2048; playback buttons greyed | demonstrated | 4 |
| 41 | Chest lateral, preset list | Same six presets | visible | 4 |
| 42 | MRI Axial T2 | MR, 6 images; W 3060, L 1530; Image 1 of 6; Play and Next enabled, Previous greyed; "Loaded 6 images"; "6 images will be sent to OpenAI." | demonstrated | 4, 5 |
| 43 | Axial T2, preset list | Same six presets on MR | visible | 4 |
| 44 | About and terms, Terms tab | Tabs Terms, Disclaimer, Privacy, Report an issue, About; Close button; scrollable terms with an effective date of 2026-11-25 covering non-diagnostic use, AI limits and user responsibility (wording refers to an "I Agree" click; no such button here). Behind: CT axial W 1700, L -200, 12 images, 6 to be sent | visible | 9 |
| 45 | Keyboard shortcuts dialog | Ctrl+O = Open a folder; Ctrl+Shift+O = Open a DICOMDIR; Ctrl+W = Close the study; Mouse wheel, Up, Down = Previous or next image; Home, End = First or last image; Ctrl + mouse wheel = Zoom in or out; F = Fit the image to the window; Esc = Select tool; P = Pan the image; R = Measure an oval region (ROI); Space = Play or pause the images; M = Measure a distance; A = Measure an angle; C = Drag to adjust contrast; Ctrl+Enter = Start the analysis; Ctrl+. = Stop the analysis; Ctrl+Shift+S = Create a summary; Ctrl+, = Settings; Ctrl+Shift+L = Switch light or dark mode; F1 = Interactive tour; Ctrl+/ = Keyboard shortcuts. Close button | visible | 2, 4, 9 |
| 46 | What's new | Bulleted release notes (menus, start page, recent studies, drag and drop; one Analyze panel; newer models; streaming with Stop; in-app local model download and Test model; viewer features; keys in Windows Credential Manager, patient names/IDs not sent, chat sends image only on request; synthetic samples and tour). Close button | visible | 9 |
| 47 | Welcome dialog | Picture of three scans; offer of a guided tour of about two minutes, replay via Help or F1; "Don't show this again" unchecked; Not now, Open the sample study, Start the tour | visible | 9 |
| 48 | Study context dialog | Prompt for optional context/notes for the AI; empty multiline box; Cancel, Save | visible | 5 |
| 49 | Study context, typed | Box holds "Sample context note" | demonstrated | 5 |
| 50 | Main window after save | Link now reads "Study context added · Edit" (was "Add study context (optional)"); CT axial image 1 of 12, W 1700, L -200; "6 images will be sent to OpenAI." | demonstrated | 5 |
| 51 | About: Terms | Same content as frame 44; study context link still in "added" state | demonstrated | 9 |
| 52 | About: Disclaimer | Warning heading; not a medical device; AI output may be wrong, incomplete or based on a subset of images; list of prohibited uses; verify with professionals | demonstrated | 9 |
| 53 | About: Privacy | Summary: images processed locally, sent to chosen AI providers on analysis; user duties (compliance, de-identification, key care); vendor says it collects nothing; link to a full policy | demonstrated | 9 |
| 54 | About: Report an issue | How to report a wrong AI observation (study, series, slide numbers, screenshot); developer contact address and mail link shown (not transcribed) | demonstrated | 9 |
| 55 | About: About | Short purpose statement, not a medical device, developer credit and support address (not transcribed); no version number shown | demonstrated | 9 |
| 56 | Observations tab, empty | Tab label "Observations" with no count; "AI Observations", "0 observations"; detail box placeholder "Click on an observation to see details..." | demonstrated | 1, 5 |
| 57 | Chat tab, empty | "Chat with AI", Clear button, assistant greeting; "Include the image on screen" unchecked; input "Ask a question about the images..."; Send looks enabled with no API key | visible | 6 |
| 58 | Summary tab, empty | "Create an educational summary" with explanation (observations plus measurements; editable; export PDF, Word, HTML, text); Create summary greyed; "Analyze at least one image first." | visible | 7 |
| 59 | Settings, AI providers, OpenAI | Tabs AI providers, Appearance; Provider OpenAI; API key empty ("Enter your API key"), Show, Test key; default GPT-6.2 Sol (recommended), ID gpt-6.2-sol; privacy box unchecked, note that sex, age and study context are still sent and keys are kept in Windows Credential Manager; "Show advanced settings" unchecked; Cancel, Save | visible | 8 |
| 60 | Settings, Gemini | Default Gemini 3.6 Flash (recommended), ID gemini-3.6-flash; same fields; main Analyze panel still OpenAI | demonstrated | 8 |
| 61 | Settings, Claude | Default Claude Sonnet 5.5 (recommended), ID claude-sonnet-5-5 | demonstrated | 8 |
| 62 | Settings, OpenRouter | Default GPT-6.2 Sol (OpenRouter), ID openai/gpt-6.2-sol | demonstrated | 8 |
| 63 | Settings, Ollama | Field "API key or base URL (optional)", placeholder says blank means local Ollama or enter a host URL on port 11434; Show, Test key; default Qwen 3.5 2B (2.7 GB), ID qwen3.5:2b | demonstrated | 8 |
| 64 | Settings, Custom | API key field still shown; default model empty; Model ID "No model selected" | demonstrated | 5, 8 |
| 65 | Settings, advanced on | Box checked; tabs AI providers, Custom models, Analysis, Viewer, Summary, Appearance | demonstrated | 8 |
| 66 | Settings, Custom models tab | frames.csv says "Settings Appearance", but the frame shows Custom models: help text (OpenRouter full path, Ollama tag), empty table Display name / Model ID / Provider / Actions, "Add custom model" | visible | 8 |
| 67 | Settings, Analysis | Auto-analyze on open off; Enable AI auto-measurements (approximate) off; Use representative slices (fast) off; percent 10%; min 6; max 30; content-aware scoring off and greyed; threshold 0.15; slides per batch 10; delay between slides 500 ms; summary language English; max tokens 4096 | visible | 8 |
| 68 | Settings, Viewer | Default window width 400 (field focused); level 40; Show metadata overlay on; playback speed 10 images/s | visible | 8, 11 |
| 69 | Settings, Summary | Include measurements in summary on; Include key images in summary on | visible | 8 |
| 70 | Settings, Appearance | Color theme group; Application theme: Light; note that View > Dark mode or the top bar button also switch | visible | 8 |
| 71 | Add custom model dialog | frames.csv says "Custom model row added", but no row is shown: empty Display name and Model ID (placeholders), Provider OpenAI, model ID examples for five providers, Cancel, Add model | visible | 8 |

### Providers, themes, start page and tour (72-99)

| Frame | Screen | What it proves | Kind | Spec section |
| --- | --- | --- | --- | --- |
| 72 | Settings, Custom models tab (modal over main) | Dialog "Settings" with tabs AI providers, Custom models (selected), Analysis, Viewer, Summary, Appearance; hint on full model path for OpenRouter and local tag for Ollama; empty table Display name / Model ID / Provider / Actions; "Add custom model", "Show advanced settings" ticked, Cancel, Save. Analyze panel behind: OpenAI, GPT-6.2 Sol (recommended), Balanced, "Study context added · Edit". frames.csv label (provider OpenAI) refers only to the panel behind | visible | 8 |
| 73 | Settings, Custom models tab | Same view as 72; label says stray click, nothing changed | visible | 8 |
| 74 | Main, Analyze, Gemini | Badge "Needs key · Gemini 3.6 Flash"; model "Gemini 3.6 Flash (recommended)"; Depth Balanced; amber note to add Google Gemini key; links "API keys and models...", "Test model"; "6 images will be sent to Google Gemini."; Start analysis enabled; Previous greyed on image 1 of 12; W 1700 L -200 | demonstrated | 5 |
| 75 | Gemini model dropdown | 13 entries in order: 3.6 Flash (recommended), 4 Neon (most capable), 4 Hydrogen, 4 Carbon, 4 Argon, Omni 1.2 Flash, 3.8 Flash, 3.7 Flash, 3.5 Flash, 3.5 Flash-Lite (fastest), 3.1 Pro (Preview), 2.5 Pro, 2.5 Flash | visible | 5 |
| 76 | Main, Analyze, Claude | Badge "Needs key · Claude Sonnet 5.5"; "Claude Sonnet 5.5 (recommended)"; note to add Anthropic Claude key; "6 images will be sent to Anthropic Claude." | demonstrated | 5 |
| 77 | Claude model dropdown | 9 entries: Sonnet 5.5 (recommended), Haiku 5.5 (lowest cost), Opus 5.5, Fable 5.2 (most capable), Opus 5, Sonnet 5, Opus 4.8, Sonnet 4.6, Haiku 4.5 | visible | 5 |
| 78 | Main, Analyze, OpenRouter | Badge "Needs key · GPT-6.2 Sol"; model "GPT-6.2 Sol (OpenRouter)"; OpenRouter key note; "6 images will be sent to OpenRouter." | demonstrated | 5 |
| 79 | OpenRouter model dropdown | 18 entries, each suffixed "(OpenRouter)": GPT-6.2 Sol, 6.2 Astra, 6.2 Sol Pro, Claude Sonnet 5.5, Opus 5.5, Fable 5.2, Haiku 5.5, Gemini 4 Neon, 4 Hydrogen, 3.6 Flash, Grok 4.7, Qwen 4 Max, Qwen 3.8 Flash, Kimi K3.1 Pro, Mistral Large 4, GLM 5.3 Flash, DeepSeek V4.1 Flash, Llama 4 Maverick | visible | 5 |
| 80 | Main, Analyze, Ollama | Badge "Qwen 3.5 2B" (no "Needs key"); model "Qwen 3.5 2B (2.7 GB)"; neutral note that it runs on this PC and images stay local; third link "Local models..."; "6 images will be sent to Ollama on this PC." | demonstrated | 5 |
| 81 | Ollama model dropdown | 12 entries: Qwen 3.5 2B 2.7 GB, LFM3-VL 2B 1.5 GB (smallest), Qwen 3.5 4B 3.3, Gemma 4 E2B 4.6, Ministral 3 8B 6.0, Gemma 4 E4B 6.6, Qwen 3.5 9B 6.6, Nemotron 3.5 Bolt E4B 7.9, Gemma 4 12B 8.0, Qwen 3.8 27B 17.7 (graphics card), Qwen3-VL 8B 6.2, Llama 3.2 Vision 11B 7.8 | visible | 5 |
| 82 | Main, dark theme | Same layout in dark colours; top button now reads "Light mode"; OpenAI selected, amber key note restyled; image unchanged | demonstrated (how it was switched is not shown) | 1 |
| 83 | Main, Open dropdown | Open folder... Ctrl+O, Open DICOMDIR... Ctrl+Shift+O, Open sample study, separator, Open recent (greyed, submenu arrow) | visible | 2 |
| 84 | Start page | Menu and top bar remain; series, viewer and right panel are replaced. Banner "Open a DICOM study to get started" with "Take the guided tour", "Open the sample study"; "Return to the open study"; "Start" cards Open a folder (subfolders included), Open a DICOMDIR, Try the sample studies; drag-and-drop hint; Keyboard shortcuts link; non-diagnostic notice; status bar kept | demonstrated (trigger not shown) | 3 |
| 85 | "Provider Configuration" dialog | Warning icon, "Please configure your openai API key in Settings.", OK; OpenAI selected behind | demonstrated (Start analysis click not shown, per label) | 5, 10 |
| 86 | Analyze after Test model, no key | Amber note box now reads "The test failed: Please configure your openai API key in Settings."; Test model link underlined; no dialog | demonstrated | 5 |
| 87 | Analyze, Custom | Badge and Model box "No models configured"; note that images go to the endpoint saved with the custom model; "6 images will be sent to your custom endpoint."; Start analysis still looks enabled; no Local models link | demonstrated | 5 |
| 88 | "Local models" dialog, checking | Heading "Run a model on this PC with Ollama"; intro (local, no key, one-time download); status "Checking Ollama..."; cards Qwen 3.5 2B 2.7 GB, LFM3-VL 2B 1.5 GB, Qwen 3.5 4B 3.3 GB with advice text and enabled Download; scroll bar; empty "Other installed models" list; Refresh, Use selected, Close | demonstrated (dialog opened) | 5 |
| 89 | "Local models", Ollama missing | Status says Ollama is not running at `http://127.0.0.1:11434`, gives ollama.com/download link and says to start it and click Refresh; Download buttons greyed; Refresh, Use selected, Close still look enabled | demonstrated | 5 |
| 90 | Tour step 1 of 9 | Dimmed window, centred card with picture, "Welcome to AI DICOM Reader", step dots, Skip tour, Back greyed, Next; no highlight | demonstrated | 9 |
| 91 | Tour step 2 | "Open your scans"; highlights the Open button; folder art; text covers folder, DICOMDIR, sample, recent, drag and drop; Back enabled | demonstrated | 9 |
| 92 | Tour step 3 | "Pick a series"; highlights the whole Series panel | demonstrated | 9 |
| 93 | Tour step 4 | "Move through the images"; highlights the image viewport; mentions wheel, slider, Up/Down, Ctrl+scroll zoom, F to fit | demonstrated | 9 |
| 94 | Tour step 5 | "Measure and adjust contrast"; highlights the tool bar; covers Measure (mm from pixel spacing), ROI, Pan, presets; suggests the small nodule in the right lung on CT image 5 | demonstrated | 9 |
| 95 | Tour step 6 | "Choose an AI model"; highlights card 1 of Analyze | demonstrated | 9 |
| 96 | Tour step 7 | "Choose what to analyze, then start"; highlights card 2 including Start analysis; mentions image count and Stop | demonstrated | 9 |
| 97 | Tour step 8 | "Review, ask and summarize"; highlights the tab strip Analyze / Observations / Chat / Summary | demonstrated | 9 |
| 98 | Tour step 9 | "Replay this tour any time" (F1 or Help > Interactive tour); highlights the Tour button; bottom-left link is "Close", primary button "Finish" | demonstrated | 9 |
| 99 | Main after tour | Overlay gone; status bar "Tour finished. Replay it any time from Help or with F1." (which button ended it is not shown) | demonstrated | 9 |

### Analysis, chat, summary and errors (100-133)

| Frame | Screen | What it proves | Kind | Spec section |
| --- | --- | --- | --- | --- |
| 100 | Local models dialog over main window | Title "Local models", heading "Run a model on this PC with Ollama"; status "Ollama is running at `http://127.0.0.1:11434`. 1 model(s) installed."; cards Qwen 3.5 2B 2.7 GB (Installed + Use), LFM3-VL 2B 1.5 GB and Qwen 3.5 4B 3.3 GB (Download, enabled), each with a one-line hardware note; empty "Other installed models" list; Refresh, Use selected, Close. Behind: model button "Qwen 3.5 2B", Provider Ollama, link "Study context added · Edit", "6 images will be sent to Ollama on this PC." | visible | 5 |
| 101 | Analyze tab, test result | The note box under Depth now reports that the model works, the time (2.2 s) and a truncated reply ending "...". Links API keys and models..., Test model, Local models... . CT image 1 of 12, W 1700 L -200 | demonstrated, simulated | 5 |
| 102 | Analysis running | Progress card above the tabs: "0 of 6 images processed", "Writing (143 characters) · 0 s", bar, red Stop. Observations tab selected, "0 observations", detail placeholder "Click on an observation to see details...". Status bar "0 of 6 images processed" | demonstrated, simulated | 5 |
| 103 | Observations after stop | Progress card gone; tab "Observations (1)", header "1 observations", card "Slide 1" with preview starting with the unverified-note prefix; status "Analysis cancelled", "Observations: 1" | demonstrated, simulated | 5 |
| 104 | Observations, run finished | Status "Analysis finished"; still one card "Slide 1" and count 1. The frame does not show which scope was run | demonstrated, simulated, uncertain (scope) | 5 |
| 105 | Observation detail | Card highlighted; lower box shows the full text with a scrollbar | demonstrated, simulated | 5 |
| 106 | Chat, answer streaming | "Chat with AI", Clear, greeting bubble, user bubble "You", partial "AI Assistant" bubble with no unverified prefix yet; "Include the image on screen" unchecked; input placeholder "Ask a question about the images..."; Send not greyed; status "AI responding..." | demonstrated, simulated | 6 |
| 107 | Chat, answer complete | Answer now begins with "Informational note only (unverified):"; status "Ready" | demonstrated, simulated | 6 |
| 108 | Chat with image | "Include the image on screen" checked; second question and the start of its answer; chat has a scrollbar; status "Ready". The frame does not show what was sent | demonstrated, simulated | 6 |
| 109 | Chat, long answer streaming | Third question, partial answer, status "AI responding..."; no Stop control; Send not greyed. The recorder label says "stopped mid-answer" but no stop is shown | visible, simulated, uncertain | 6 |
| 110 | Summary being written | Progress card "Generating summary..." with indeterminate bar and Stop; Summary tab text "Create an educational summary"; "Create summary" greyed with hint "Analyze at least one image first." although "Observations (1)"; status "Generating summary..." | demonstrated, simulated | 7 |
| 111 | Summary window | Title "Summary"; tabs Summary, Observations; amber non-diagnostic line saying a disclaimer is added to every exported page; editable text (note, AI text, MANUAL MEASUREMENTS with distance 187.50 mm, angle 87.71 deg, roi -783.33 HU, EDUCATIONAL DISCLAIMER) above formatted preview; "Export as: PDF", Export, Print preview, Close. Behind: Create summary enabled | demonstrated, simulated | 7 |
| 112 | Summary window | Same content as 111; the recorder label "export options" adds nothing visible (list is closed) | visible | 7 |
| 113 | Summary window, edited | "EDITED BY HAND - " typed at the start of the editor (focus border) and already shown in the preview | demonstrated | 7 |
| 114 | Export format list | PDF (highlighted), Word (DOCX), HTML, Plain Text | visible | 7 |
| 115 | Export Complete (PDF) | Info dialog "Summary exported to:" + full path ending summary-0.pdf, OK | demonstrated | 7 |
| 116 | Export Complete (DOCX) | Same dialog, summary-1.docx; format box "Word (DOCX)" | demonstrated | 7 |
| 117 | Export Complete (HTML) | Same dialog, summary-2.html; format box "HTML" | demonstrated | 7 |
| 118 | Export Complete (TXT) | Same dialog, summary-3.txt; format box "Plain Text" | demonstrated | 7 |
| 119 | Print Preview | Toolbar: fit width, fit page (selected), zoom 41.2% list, zoom out/in, portrait (selected)/landscape, first/previous (greyed), page box 1 "/ 1", next/last (greyed), single (selected)/facing/overview; narrow empty box at the far right, no readable print button. Page: summary text, no title, non-diagnostic footer, no page number | demonstrated (preview opens) | 7 |
| 120 | Summary window, Observations tab | "OBSERVATIONS SUMMARY", ruled line, "Slide 1:" with the full note, dashed separator; Export row and Print preview remain | demonstrated, simulated content in view | 7 |
| 121 | Main window after closing summary | Summary window gone, no prompt on screen; Summary tab with Create summary enabled; status "Ready" | demonstrated, uncertain (a transient prompt cannot be excluded) | 7, 10 |
| 122 | DICOMDIR load error | Dialog "Error": "Failed to load DICOMDIR file.", OK. Already "No study open", empty series tree, "No images", "W - · L -", Play/Previous/Next greyed, Observations: 0, Create summary greyed. Status "Loading DICOMDIR: `<path>`" (holds a user name) | demonstrated | 10 |
| 123 | Folder picker | Native dialog titled "Select DICOM Folder", folder field "empty", Select Folder, Cancel; parts of the dialog are blacked out in the capture | visible | 2, 10 |
| 124 | Empty viewer | "Open a study to view images" in the image area; "No study open"; tool buttons, preset list, Fit and Clear not greyed; playback greyed; status "Ready" | demonstrated | 10, 1 |
| 125 | Empty folder result | Dialog "No DICOM Files": "No DICOM files were found in the selected folder.", OK. Status "Scanning folder: `<path>`" (holds a user name) | demonstrated | 10 |
| 126 | Text-only folder result | Same dialog and message; status "Scanning folder: `<path>`" (holds a user name) | demonstrated | 10 |
| 127 | Sample study loaded, series tree focused | Light theme, button "Dark mode"; status "Loaded 12 images"; series tree has a focus border; Observations 0; Create summary greyed. The keypress in the recorder label cannot be seen | visible, uncertain | 2, 4 |
| 128 | Measurement plus observation | Yellow line labelled 187.5 mm; line under playback "Distance: 187.5 mm"; "Observations (1)", status "Analysis finished". The closing itself is not shown | demonstrated, simulated | 4, 10 |
| 129 | Start page | Menu and top bar ("No study open", "Needs key · GPT-6.2 Sol", Tour, Dark mode); banner "Open a DICOM study to get started" with Take the guided tour, Open the sample study; "Start" cards Open a folder, Open a DICOMDIR, Try the sample studies; drag-and-drop hint; Keyboard shortcuts link; notice; no "Return to the open study"; status "Ready" | visible | 3 |
| 130 | Start page, settled | Identical to 129 | visible | 3 |
| 131 | Dark theme | Dark colours throughout; top button now "Light mode"; Provider OpenAI, amber box asking to add the OpenAI API key in Settings; links API keys and models..., Test model (no Local models...); "Add study context (optional)"; "6 images will be sent to OpenAI."; footer note on educational use; readout "x 256, y 213 · value -955.0 HU"; status "Loaded 12 images" | demonstrated (dark theme), uncertain (key press not visible) | 2, 5 |
| 132 | MR, Auto from image | Axial T2 selected, image 1 of 6, preset "Auto from image" (text slightly clipped), W 2529 L 1264; status "Loaded 6 images" | demonstrated | 4 |
| 133 | Start page after close | Start page, "No study open", no "Return to the open study", Observations: 0, status "Ready". The keypress is not visible | demonstrated, uncertain (trigger) | 2, 3 |

## Exports

| File | Structure | Differences from the other formats |
| --- | --- | --- |
| summary-0.pdf | 1 US Letter page (ReportLab). Title "Imaging Summary" (left, bold), edited note + AI text, MANUAL MEASUREMENTS (APPROXIMATE) with 3 lines (distance, angle, ROI mean), EDUCATIONAL DISCLAIMER with terms URL. Footer: red rule and non-diagnostic notice, "Page 1". No images | Only one with a page number. The warning symbol renders as two black squares. Notice is a page footer (sample has one page, so repetition is not proven) |
| summary-1.docx | Title style "Imaging Summary" (centred), then the same text as plain paragraphs; only the title is styled. Non-diagnostic notice in the default section footer (word/footer1.xml). No inline images (the docProps thumbnail is package metadata) | Notice repeats on every page by construction (one default footer, no first-page or even-page variant). No page number. Warning symbol kept as a character |
| summary-2.html | h1 "Imaging Summary", whole body in one pre block, then a red bordered legal-footer box. Measurements and disclaimer present. No images | On screen the notice appears once at the end; print CSS fixes it to the page bottom so it should repeat on printed pages (not tested) |
| summary-3.txt | No title. Notice block at the top, then note, measurements, disclaimer, then the notice block again | Only one with no title and with the notice twice (start and end). No pages, no images |

All four have the same body order (note and AI text, measurements, disclaimer), include the hand edit and measurements, contain no images, and show no study name, patient field, date or model name. The only headings are the title (not in TXT) and the two upper-case text lines.

## Corrections to the recorded spec

These are the points where the frames disagree with the recorded spec or with the recorder's frame labels.

- The right tab reads "Observations", without a count, when there are none, and "Observations (n)"
  otherwise (frames 1, 56, 103).
- With a cloud provider and no key, a key warning takes the place of the destination note. The
  destination is named in the line under Start (frames 1, 74-78).
- Default models are labelled "(recommended)", not "(default)" (frames 17, 75, 77).
- The chat input and Send have no visible disabled state while an answer streams (frames 106, 109).
  Whether clicks are ignored is not shown.
- Frames 72-73 show Settings > Custom models, not the Analyze tab.
- Three labels in `frames.csv` do not match their frames: 66 shows Custom models, not Appearance; 71 shows
  an empty Add dialog with no row added; 109 is still streaming, with no stop shown.
- Closing the application with unsaved work is not shown in any frame (frames 128-130). The claim rests on
  the recorder's notes.

## Details the recorded spec leaves out

| Area | Frames | Detail |
| --- | --- | --- |
| Main window | 1 | Window title is "AI DICOM Reader - Educational research tool". |
| Main window | 1 | The series panel has the hint "Click a series to show it in the viewer."; study rows show name, patient name and date. |
| Main window | 1, 23-27, 36 | Before hovering, the line under playback asks the user to point at the image; the position and value readout also updates under Contrast and Pan. |
| Main window | 36 | Status reads "Loaded 1 images" (wrong plural). |
| Main window | 80, 87, 89, 100 | The model button shows only the model name for Ollama, even when Ollama is not running, and "No models configured" for Custom. |
| Menus | 2 | Exit has the shortcut Ctrl+Q. |
| Menus | 4 | Stop analysis and Create summary are greyed when idle with no observations; two entries end in an ellipsis. |
| Viewer | 20-22 | Results are also drawn on the image in a short form (for example "87.7 deg"). |
| Viewer | 23 | The preset box keeps reading "Image default" after a manual contrast change. |
| Viewer | 26 | A 3-notch Ctrl+wheel event enlarged the image by only about 1.1x; drawings scale with the image. |
| Viewer | 27 | Clear keeps zoom, pan and contrast. |
| Viewer | 30-34 | Previous is greyed on the first image and Next on the last; Play reads "Pause" while playing. |
| Viewer | 36, 38, 40 | With a one-image series, Play, Previous and Next are greyed. |
| Viewer | 45 | The shortcut list names only mouse wheel, Up, Down, Home and End for navigation, not Left/Right or PgUp/PgDn. |
| Analyze tab | 1 | The scope box has explanatory text; context is a link; a second educational-use disclaimer sits below the card. |
| Analyze tab | 36, 74-87 | Balanced depth is selected for every provider seen; the default scope is Quick sample, described as evenly spaced images including first, middle and last. |
| Analyze tab | 36, 87 | Start analysis looks enabled with no key and with no custom model (the result of clicking with no model is not shown). |
| Analyze tab | 74-87, 131 | The image count line also names the destination (for example "Ollama on this PC" or "your custom endpoint"). |
| Analyze tab | 48-50, 72 | Study context opens a dialog with a multiline box, Cancel and Save; once saved, the link reads "Study context added · Edit". |
| Analyze tab | 85 | The missing-key message is a dialog titled "Provider Configuration", with a warning icon and OK. |
| Analyze tab | 86 | A failed Test model writes the failure into the note box, with no dialog. |
| Models | 17, 75, 77, 79, 81 | Labels carry suffixes such as "(most capable)", "(fast)", "(lowest cost)", "(fastest)", "(Preview)", "(OpenRouter)", "(smallest)" and "graphics card". |
| Models | 62, 63 | OpenRouter and Ollama also have a default model: GPT-6.2 Sol (OpenRouter) and Qwen 3.5 2B (2.7 GB). |
| Models | 81 | The Ollama list order is Qwen 2B, LFM3-VL, Qwen 4B, Gemma E2B, Ministral, Gemma E4B, Qwen 9B, Nemotron, Gemma 12B, Qwen 3.8 27B, Qwen3-VL, Llama. |
| Local models | 88, 89 | Download buttons are enabled while the status is "Checking Ollama..." and grey out once the check fails. |
| Local models | 89 | The not-running message gives the server address, a download link and says to click Refresh. |
| Analysis run | 103, 104 | Uncertain: the count stays 1 after the next run finishes, which suggests a new run replaces earlier observations. |
| Chat | 57 | Header "Chat with AI"; Send looks enabled with no API key. |
| Chat | 106, 107 | Status reads "AI responding..." then "Ready"; the unverified-note prefix appears only on the finished answer. |
| Summary | 58 | "Analyze at least one image first." sits under an explanatory paragraph. |
| Summary | 110 | While a summary is generating, Create summary is greyed (with that same hint, although an observation exists) and a "Generating summary..." card with Stop appears. |
| Summary | 111 | The window has its own amber non-diagnostic line; the preview turns the dash-underlined measurements line into a large heading. |
| Summary | 119 | The print preview page has no title or page number, unlike the PDF; no readable print button, only a narrow empty box at the right of the toolbar. |
| Summary | 120 | The Observations tab is plain text: "OBSERVATIONS SUMMARY", "Slide n:" entries and separators. |
| Exports | 111 | None of the four exports contains an image, although including key images is on by default. |
| Exports | - | Title "Imaging Summary" (not in TXT); the notice is a footer in PDF and DOCX, a closing box in HTML, top and bottom in TXT; only the PDF has a page number. |
| Exports | - | In the PDF, the warning symbol before the disclaimer heading renders as two black squares (a defect). |
| Settings | 59 | A note says sex, age and study context are still sent when the privacy box is unchecked. |
| Settings | 67 | Content-aware scoring is greyed while representative slices are off; the threshold field does not look greyed. |
| Settings | 71 | The Add model dialog has Display name, Model ID, Provider (default OpenAI), an examples box, Cancel and Add model. |
| Settings | 72 | Settings has Cancel and Save buttons. |
| Help and tour | 47 | The welcome dialog has a picture, offers a two-minute tour and has Not now, Open the sample study and Start the tour. |
| Help and tour | 90, 98 | Back is greyed on the first step; the last step replaces "Skip tour" with "Close". |
| Help and tour | 99 | The status bar shows a message after the tour ends. |
| Start page | 84 | The start page hides the series, viewer and right panels; menu, top bar and status bar stay. |
| Errors | 122, 124 | The DICOMDIR error dialog is titled "Error"; the app stays in the three-panel layout with "Open a study to view images"; tool buttons are not greyed. |
| Errors | 123, 125, 126 | The folder picker is titled "Select DICOM Folder" and the empty result "No DICOM Files"; while the dialog is up the status bar shows the full path. |

## Second capture folder

A second capture folder of the same session holds 332 screenshots and a list of controls with some
tooltips. It was sampled on 2026-12-26 and not reviewed frame by frame.

Its tooltips, read on 2026-12-28:

| Frame | Control | Tooltip |
|---|---|---|
| 16 | Open | Open a folder, a DICOMDIR, the sample study or a recent study |
| 18, 19 | Tour | Take the interactive tour (F1) |
| 20, 21 | Dark mode | Switch to the dark appearance (Ctrl+Shift+L) |
| 22 | Select | Inspect positions and pixel values (Esc) |
| 23 | Pan | Drag to move the image. The middle mouse button also pans (P) |
| 24, 25 | Measure | Click two points to measure a distance (M) |
| 26 | Angle | Click the corner first, then one point on each arm (A) |
| 27-29 | ROI | Drag an oval to see the mean value and area inside it (R) |
| 30, 31 | Contrast | Drag sideways for contrast and up or down for brightness (C) |
| 32 | Preset list | Contrast preset |
| 35 | Fit | Fit the image to the window and restore its contrast (F) |
| 37 | Play | Play the images as a movie (Space) |
| 40 | Next | Next image (Down arrow or mouse wheel) |

Frame 17 has the tooltip of the model button. The tooltips tell how Measure and Angle take their
points; no screenshot shows a measurement being made.

Frames 1 and 205 show a pale bar, about 6 px wide, on each side of the viewer. That the bars drag is
inferred from their look: no frame shows a drag or another width.

## Recapture

Recorded on Windows 11 on 2026-12-30 with made-up scans and one small vision model on the same PC.
Clicks were sent to the window, not made with a real mouse. The pictures stay outside this repository.
"No effect" means that none was seen in these tries.

| Area | What was seen |
|---|---|
| Settings without effect | Playback speed (30 saved: still about 9 images per second, also after a restart). Auto-analyze on open (five opens, one after a restart: no question, no run). Representative slices and content-aware scoring (1, 6, 12 and 37 images as before, announced and sent). Include measurements in summary off (they stay in the text). Include key images on (no picture in HTML, Word or PDF). |
| Summary language | With Spanish saved the summary was English. The application or the small model: not known. The list has English, Spanish, French, German, Chinese and Japanese. |
| AI auto-measurements | Nothing is drawn and nothing is added to the Summary tab. One run took 40 s instead of about 20 s, and the observation quoted sizes "per the reported key finding". That a first request asks for sizes is a guess. The sizes were wrong. |
| Every series | One count over all series ("0 of 37 images processed"); the series on screen does not change. |
| Stop | "Analysis cancelled". Finished observations stay, but Create summary stays greyed. |
| Let AI choose the series | "AI planning series selection..." with Stop. Twice the model named series that do not exist: "The model chose series that are not in this study, so nothing was analyzed." The window that asks for approval was not seen. |
| While an analysis runs | Opening a study is refused: "Stop the current analysis before opening or closing a study." Closing the application asks nothing. |
| Summary | A failed request opens the window with the error as its text, followed by the measurements and the disclaimer. Closing the window after an edit asks nothing. |
| Print preview | Fit width, fit page, zoom, portrait, landscape, page buttons and box, single, facing and overview. It opens at fit page; Esc closes it. The buttons behind the right edge were not pressed. |
| Exports | Suggested name `imaging_summary`; then "Export Complete" with the path. |
| Chat | Enter sends. "Thinking...", then the answer; the input and Send are locked, there is no Stop, tabs and series can be changed. "Include the image on screen" starts off. Clear asks nothing. |
| Local models | Progress with size, speed and time left; Cancel says "Download paused. Download again to continue where it stopped." |
| After a restart | The recent list and the chosen model are kept, no study is opened and no Welcome window comes. |
| Dividers | Both bars drag. A double click does nothing. |
| Small window | 1298 x 897 pixels at 125 % is the smallest; the tool bar then has a ">>" button. |
| Right-click and double click | No menu anywhere tried, observations included. A double click on a series selects it. |
| Middle button | It pans. |
| Custom models | The provider list says "Other endpoint", which adds the field "API endpoint:". A saved model has Delete, which asks nothing, and no Edit. |

The owner decided on 2026-12-30 that the settings without effect in the original do work in Basira.

## Not demonstrated

The [recapture](#recapture) has since shown some of these.

From section 12 of the recorded spec:

- Real AI answers from any provider.
- Test key.
- Model download progress.
- Drag and drop.
- Open recent.
- "Every series" and "Let AI choose".
- The effect of Depth, study context and most settings.
- A changed playback speed.
- Ctrl+. and Ctrl+Shift+S.
- Enter to send a chat message.
- The effect of the middle button: the tooltip of Pan says that it pans.
- A real DICOMDIR and real patient files.

Not found in the session:

- Multi-image layout.
- Toolbar overflow menu.
- Image rotate, flip or invert.
- Image export.
- MPR screen.
- Metadata or tag screen.
- A right-click menu on the image (none appears in frame 29).

Missing in the second capture folder too, as far as sampled:

- Progress while opening a large folder. A small one shows "Loading DICOM" with a moving bar (frame 310; see R1-11).
- A saved custom model and its row actions.
- Key images in an export (the setting is on but no export has any).
- A print button in the print preview.
- Small window sizes.
