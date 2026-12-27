# Parity table

Additions from the recorded session approved by the owner on 2026-12-26.

One row per feature seen in the recorded session of the original ([recorded-evidence.md](../analysis/recorded-evidence.md)). Each pull request that delivers a feature updates its row.

The [M0-5 network checks](../slices/M0-5-isolation.md) cover desktop isolation. The [M0-6 stack](../slices/M0-6-test-stack.md) supplies synthetic fixtures. The [M0-7 spike](../slices/M0-7-codecs.md) exercises codecs in tests only. The [M1-7 slice](../slices/M1-7-app-shell.md) delivers the window chrome, the start page without its actions, and the themes. The [M1-6 slice](../slices/M1-6-local-files.md) opens local folders and dropped files and lists their series. The [M1-11 slice](../slices/M1-11-samples.md) opens the synthetic sample studies. The [M1-12 slice](../slices/M1-12-dicomdir.md) opens a media set through its DICOMDIR. The [M1-14 slice](../slices/M1-14-recent.md) lists what was opened in the session. The [M2-1 slice](../slices/M2-1-viewport.md) shows the first image of a series, the [R3-1 slice](../slices/R3-1-scroll.md) moves through it and plays it, and the [R2-1 slice](../slices/R2-1-thumbnails.md) adds the thumbnails of the series. Status says what is delivered: done, partly or not done. Design says what the plan does with the feature: same, different by design or our design. Evidence names the planned test in [parity-test-plan.md](parity-test-plan.md); when a feature is delivered it also names the result or screenshot. A row that is done or partly names at least one test file, as a path from the repository root in backticks; CI checks that it exists.

| Feature | Frames | Requirement | Milestone | Status | Design | Evidence |
|---|---|---|---|---|---|---|
| Main window: menu bar, top bar, series, viewer, tabs, status bar | 1 | APP-06, APP-07 | M1, M2 | partly | same | PT-104, PT-105; `apps/desktop/e2e/shell.spec.ts` (menu, top and status bar), `apps/desktop/e2e/open.spec.ts` (series panel), `apps/desktop/e2e/viewer.spec.ts` (the images of a series, window and image number, playback bar; no tabs yet), `apps/desktop/e2e/dicomdir.spec.ts` (first image after a DICOMDIR) |
| Menus File, View, Analyze and Help | 2-5 | APP-06 | M1 | partly | same | PT-104; `apps/desktop/e2e/shell.spec.ts` (all entries), `apps/desktop/e2e/open.spec.ts` (open folder, close study, start page), `apps/desktop/e2e/samples.spec.ts` (open sample study), `apps/desktop/e2e/dicomdir.spec.ts` (open DICOMDIR), `apps/desktop/e2e/settings.spec.ts` (Settings); the other commands except theme, Settings, Keyboard shortcuts and Exit are disabled |
| Open button with its list | 83 | APP-06, IMP-01 | M1 | partly | same | PT-104; `apps/desktop/e2e/shell.spec.ts`, `apps/desktop/e2e/open.spec.ts`, `apps/desktop/e2e/samples.spec.ts`, `apps/desktop/e2e/dicomdir.spec.ts`, `apps/desktop/e2e/recent.spec.ts` (Open folder, DICOMDIR, sample study and recent work) |
| Start page: folder, DICOMDIR, samples, drop hint, shortcuts, notice | 84, 129, 130 | APP-03 | M1 | partly | different by design | PT-92; `apps/desktop/e2e/shell.spec.ts` (layout, headline and notice), `apps/desktop/e2e/open.spec.ts` (folder card and drop), `apps/desktop/e2e/samples.spec.ts` (sample button and card), `apps/desktop/e2e/dicomdir.spec.ts` (DICOMDIR card and drop hint), `apps/desktop/e2e/shell.spec.ts` (shortcuts link); the headline is "Start by opening a study", without the recorded "DICOM", owner 2026-12-26 |
| Start page while a study is open, with a way back | 84 | APP-03 | M1 | done | same | PT-109; `apps/desktop/e2e/open.spec.ts` |
| Recent list | 2, 83 | IMP-11 | M1 | done | our design | PT-108 without sign-out, which does not exist yet; `apps/desktop/e2e/recent.spec.ts`, `apps/desktop/test/recent.test.ts`; [screenshot](../screenshots/M1-14/recent.png) |
| Sample studies | 1, 127 | APP-04 | M1 | done | same | PT-93 passed; `apps/desktop/e2e/samples.spec.ts`, `apps/desktop/test/samples.test.ts`; [screenshot](../screenshots/M1-11/open.png). Showing the images is in the viewer rows |
| Folder picker and open folder | 123 | IMP-02 | M1 | partly | same | PT-01; `apps/desktop/e2e/open.spec.ts` (the native dialog is answered by the test and was not seen on a screen) |
| Message for a failed or empty open; the open study stays | 122, 124-126 | IMP-10 | M1 | done | different by design | PT-107; `apps/desktop/e2e/open.spec.ts` (folder), `apps/desktop/e2e/dicomdir.spec.ts` (DICOMDIR), `apps/desktop/e2e/recent.spec.ts` (drop and Open recent) |
| Series tree with thumbnail, modality and count | 1, 36, 42 | VIEW-11 | M2 | done | same | PT-19; `apps/desktop/e2e/open.spec.ts` (description, modality and count), `apps/desktop/e2e/viewer.spec.ts` (thumbnails); [screenshot](../screenshots/R2-1/thumbnails.png) |
| Image count and observation count in the status bar | 1, 103 | APP-07 | M2 | partly | same | PT-105; `apps/desktop/e2e/open.spec.ts` (images of the selected series; the observation count is always 0) |
| Persistent non-diagnostic notice | 1, 84 | APP-01 | M1 | partly | same | PT-38; `apps/desktop/e2e/shell.spec.ts` (on the start page; with a study and a dialog open, `apps/desktop/e2e/open.spec.ts` checks only that the status bar notice stays in view; later screens do not exist yet) |
| Tool bar with one active tool | 1, 20-24 | VIEW-18 | M2 | done | same | PT-110; `apps/desktop/e2e/tools.spec.ts` (Select, Pan, Contrast, presets and Fit; keys), `apps/desktop/e2e/measure.spec.ts` (Measure and Clear), `apps/desktop/e2e/regions.spec.ts` (Angle and ROI) |
| Pointer position and value line | 1, 23, 25, 29 | VIEW-17 | M2 | partly | same | PT-106; `apps/desktop/e2e/pointer.spec.ts`, `apps/desktop/test/measure.test.ts`; values are checked against the test's own calculation, not against the NumPy reference, which does not exist yet; [screenshot](../screenshots/M2-13/pointer.png) |
| Contrast drag | 23 | VIEW-02 | M2 | done | same | PT-111; `apps/desktop/e2e/tools.spec.ts` (four directions; the preset box then shows "Custom", where the recording keeps "Image default", VIEW-03) |
| Select as the default tool | 1, 29 | VIEW-02 | M2 | done | same | PT-111; `apps/desktop/e2e/tools.spec.ts` |
| Pan drag | 24 | VIEW-04 | M2 | done | same | PT-13; `apps/desktop/e2e/tools.spec.ts` |
| Zoom with Ctrl and wheel | 26 | VIEW-04 | M2 | done | same | PT-13; `apps/desktop/e2e/tools.spec.ts` |
| Fit restores view and contrast | 28 | VIEW-04, VIEW-18 | M2 | done | same | PT-110; `apps/desktop/e2e/tools.spec.ts` |
| Presets; CT list only for CT, "Custom" after a manual change | 6-12, 35-43, 132 | VIEW-03 | M2 | done | different by design | PT-112; `apps/desktop/e2e/tools.spec.ts` |
| Scrolling by wheel, keys, buttons and slider | 30-32 | VIEW-05 | M2 | done | same | PT-14; `apps/desktop/e2e/viewer.spec.ts` |
| Play and pause, looping at 10 images/s | 33, 34 | VIEW-10 | M2 | done | same | PT-113; `apps/desktop/e2e/viewer.spec.ts` (stacks at the default speed), `apps/desktop/e2e/settings.spec.ts` (a set speed) |
| Keyboard shortcuts list; keys from any focus | 45 | SET-02, VIEW-18 | M2 | partly | same | PT-37, PT-110; `apps/desktop/e2e/shell.spec.ts` (the list of the keys that work now, `docs/screenshots/R1-1/shortcuts.png`); keys cannot be changed, and the analysis keys do not exist yet; `apps/desktop/e2e/viewer.spec.ts` and `apps/desktop/e2e/tools.spec.ts` (the viewer keys), `apps/desktop/e2e/measure.spec.ts` (M), `apps/desktop/e2e/regions.spec.ts` (A and R) |
| Length | 20 | MEAS-01 | M3 | partly | same | PT-27; `apps/desktop/e2e/measure.spec.ts`, `apps/desktop/test/measure.test.ts`; no measurement list, so series and image are not listed; the value has a dark outline, which the recording lacks; [screenshot](../screenshots/M3-1/measure.png) |
| Angle | 21 | MEAS-02 | M3 | partly | same | PT-28; `apps/desktop/e2e/regions.spec.ts`, `apps/desktop/test/measure.test.ts`; how the original takes the points is not recorded, ours is three clicks; no measurement list; [screenshot](../screenshots/M3-8/angle-roi.png) |
| Oval region with mean, SD and area | 22 | MEAS-03 | M3 | partly | same | PT-28; `apps/desktop/e2e/regions.spec.ts`, `apps/desktop/test/measure.test.ts`; minimum and maximum are computed and not shown, as recorded; no measurement list; [screenshot](../screenshots/M3-8/angle-roi.png) |
| Clear removes drawings, also from later summaries | 27, 111 | MEAS-14 | M3 | partly | different by design | PT-115; `apps/desktop/e2e/measure.spec.ts` (the lines of the image on the screen), `apps/desktop/e2e/undo.spec.ts` (undo and redo, also of Clear), `apps/desktop/test/history.test.ts`; no measurement list, summary or export exists yet; Ctrl+Z, Ctrl+Y and their line in the shortcuts list are our addition, with no buttons |
| Question before unsaved work is lost | 121, 128, 129 | APP-08 | M3 | not done | different by design | PT-116 |
| Light and dark themes | 82, 131 | SET-04 | M2 | partly | same | PT-95; `apps/desktop/e2e/shell.spec.ts` (on the start page; `apps/desktop/e2e/open.spec.ts` checks contrast in both themes with a study and a dialog open; later screens do not exist yet) |
| Provider and model choice | 16, 17, 74-80 | ORC-12, ORC-16 | M5, I7 | not done | different by design | PT-97, PT-123 |
| Depth: Fast, Balanced, Deep | 18 | ORC-12 | M5 | not done | same | PT-97 |
| Destination and image count before start | 1, 74, 80 | ORC-11 | M5 | not done | same | PT-96 |
| Analysis choices | 19 | ORC-11 | M5 | not done | same | PT-119 |
| Let AI choose the series | 4, 19 | ORC-17 | M5 | not done | different by design | PT-124 |
| Optional study context | 48-50 | ORC-13 | M5 | not done | same | PT-98 |
| Test model | 86, 101 | ORC-12 | M5 | not done | same | PT-97 |
| Missing key and provider error messages | 85, 86 | ORC-06, ORC-16 | M5, I7 | not done | different by design | PT-54, PT-123 |
| Local models dialog | 88, 89, 100 | ORC-15 | M5 | not done | same | PT-122 |
| Analysis progress, Stop and finished observations | 102-104 | ORC-05, ORC-11 | M5 | not done | same | PT-96, PT-118 |
| Observation cards with full text | 56, 103, 105 | ORC-11 | M5 | not done | same | PT-96 |
| Chat with streaming and clear | 57, 106, 107 | ORC-01, ORC-09 | M5 | not done | same | PT-49, PT-57 |
| Include the image on screen in chat | 108 | ORC-01 | M5 | not done | same | PT-49 |
| Stop in chat (the original has none) | 106, 109 | ORC-05 | M5 | not done | different by design | PT-118 |
| Summary generation with Stop | 58, 110 | ORC-14, ORC-05 | M5 | not done | same | PT-99, PT-118 |
| Summary editor with preview and observations tab | 111-113, 120 | ORC-14 | M5 | not done | same | PT-99 |
| Export as PDF, Word, HTML and text | 114-118 | ORC-14 | M5 | not done | same | PT-99; the recorded exports contained no image although include key images was on |
| Print preview | 119 | ORC-14 | M5 | not done | same | PT-99 |
| Provider settings and API keys | 59-64 | ORC-16 | I7 | partly | different by design | PT-123; `apps/desktop/e2e/providers.spec.ts` (the four cloud providers, keys, the key test, and model lines that take the newest listed version, with further families), `apps/desktop/test/providers.test.ts`; Ollama and Custom are not shown, nothing is sent for analysis and there is no switch to turn providers off; [screenshot](../screenshots/R5-3/models.png) |
| Patient details in AI requests, off unless turned on | 59 | ORC-11, ORC-16 | M5, I7 | not done | different by design | PT-96, PT-123; the Settings window says that name, ID and birth date are never sent and has no box for it (ADR 0017); no AI request exists yet |
| Custom models | 66, 71, 72 | ORC-12 | M5 | partly | different by design | PT-120, which is about on-site models and is not run; `apps/desktop/e2e/providers.spec.ts`, `apps/desktop/test/settings.test.ts`; [screenshot](../screenshots/R5-2/custom-models.png). Any user can add a model, there is no Ollama yet, and no analysis uses a model yet |
| Analysis settings and summary language | 65, 67 | SET-06 | M5 | partly | same | PT-121, which needs an analysis and is not run; `apps/desktop/e2e/settings.spec.ts`, `apps/desktop/test/settings.test.ts`; [screenshot](../screenshots/M5-13/analysis.png). Stored and checked only: no analysis or summary uses them yet, and there are no administrator limits |
| AI auto-measurements option | 67 | - | - | partly | same | `apps/desktop/e2e/settings.spec.ts`, `apps/desktop/test/settings.test.ts`; the box is kept and has no effect, since the recording does not show what it does (issue #198) |
| Viewer settings | 68 | SET-05 | M2 | partly | same | PT-114; `apps/desktop/e2e/settings.spec.ts`, `apps/desktop/test/settings.test.ts` (default window, playback speed and the metadata overlay box, which draws nothing, as recorded; the default window applies to CT only); [screenshot](../screenshots/M2-4/viewer.png) |
| Summary settings | 69 | SET-06 | M5 | partly | same | PT-121, which needs a summary and is not run; `apps/desktop/e2e/settings.spec.ts`, `apps/desktop/test/settings.test.ts`; [screenshot](../screenshots/M5-13/summary.png). Stored only: no summary exists yet |
| Appearance setting | 70 | SET-01, SET-04 | M2 | done | same | PT-95; `apps/desktop/e2e/settings.spec.ts` (theme, kept over a restart; "Reset to defaults" is our addition); [screenshot](../screenshots/M2-15/appearance.png) |
| Guided tour, 9 steps | 90-99 | APP-05 | M5 | not done | same | PT-94 |
| Welcome dialog | 47 | APP-09 | M5 | not done | same | PT-117 |
| What's new | 46 | APP-09 | M5 | not done | same | PT-117 |
| About: terms, disclaimer, privacy, report a problem | 44, 51-55 | APP-09 | M5 | not done | same | PT-117 |
