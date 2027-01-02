# Changelog

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- Website: installation guides for Windows and Ubuntu, the user guide, AI assistance, privacy and safety, troubleshooting and developer pages. The roadmap, changelog, releases, licence and terms, security reporting and acknowledgements are pages of the site, no longer links to GitHub (#364 to #367).
- Website: the download page shows each installer's SHA-256 checksum, the release date and links to the notes and the installation guide.
- Website: the demo page has a player for the chapter videos, ready for when they are recorded: speed, previous and next, playing on by choice, a chapter search and links to a chapter and a moment.
- The script of the chapter videos, notes on how they are made, and the templates for their intro, outro, captions, highlights and the mark of a simulated answer.
- One command that makes every synthetic folder the videos need, one that starts the stand-in servers for their recording, and the checklist of the recording day on Windows.

### Changed

- The user guide says where each file is kept and who chooses the place.

### Fixed

- A server or proxy address that is not valid closed Basira without a word. A box now says which setting it is and what it expects, and never shows the value (#408).
- The website now shows a new release by itself: the run for a release starts the deployment on `dev`, which GitHub Pages does not drop (#406).
- The viewer uses one drawing context instead of seven, and keeps it from study to study. After a few studies the browser no longer runs out of contexts, and a further study opens a little faster (#414).
- The first image of a study no longer comes many seconds late: the viewer waited for the browser's cookie and session stores, which Basira does not use (#417).

## [0.1.0] - 2027-01-02

The first installable version of Basira, a viewer of CT, MR and X-ray studies for learning. It is not a medical device and not for diagnosis; use synthetic data only.

- Open a folder, a DICOMDIR, dropped files or the built-in synthetic sample studies.
- Series list with thumbnails, scrolling and looped playback; contrast, CT window presets, pan and zoom.
- Distance, angle and oval region with mean, standard deviation and area; undo and redo.
- AI analysis of an image, a series or a study, by a model in Ollama on this PC or by a cloud provider under your own key. Every AI text is marked unverified.
- Chat about the open study, and a summary that you can edit, export and print.
- Light and dark themes, keyboard shortcuts and a guided tour.
- Sign-in where an institute has set up its servers; finding the institute's studies is not built.

What was tried: one real local model (LFM3-VL 2B in Ollama) by hand with synthetic images, and how good its descriptions are was not judged. Cloud providers were tried against stand-ins only. Nothing was tried with real patient data.

Installers: a Windows wizard for the current user and a `.deb` package, both 64-bit x86, unsigned, without automatic updates. Removing Basira keeps its settings and saved keys.

### Security

- The list of series (modality, series description and number of images) can now leave the PC: "Let AI choose the series" sends it to the chosen cloud provider or to your own server. Descriptions are free text and can hold names; the panel shows the list and where it goes before it is sent (ADR 0025).
- The Custom provider can now be any server on the internet over https, so pictures, the typed context, the chat and summary input can leave this PC to a host the user typed. The panel then says so and names the host. Http stays limited to this PC and private networks (ADR 0024, which replaces ADR 0023).
- The key of the Custom provider is sent only to the origin it was saved for.
- New box in Settings, off by default: include the patient's name, ID and birth date in AI requests. While it is ticked they go with each analysis, chat question and summary, also to a cloud provider, and the panel says so.
- With a cloud provider chosen, the rendered pictures, the typed study context, the chat and, for a summary, the observations and measurements now leave the PC. No names, identifiers, dates, UIDs, paths or file names are sent (ADR 0020, which replaces ADR 0019).

### Fixed

- Print preview: Home or End was lost when it was pressed just as the smooth scroll of PageDown or PageUp arrived. Measured with real key presses, End was lost 15 of 15 times at that moment. The preview now scrolls to the top or the end itself.
- Settings: when a key could only be kept in memory and the stored keys could not be read again, Save and Cancel did nothing from then on. The window now says that the key is kept until Basira closes.
- Local models: when the browser could not be opened, the link to Ollama's download page did nothing. The window now says so and shows the address.
- A summary could begin with `<notes>` and end with `</notes>`: small models copy the marks that Basira puts around the text it sends. They are now left out of summaries, observations and chat answers, also while an answer is being written (#385).
- An image that never arrived left the viewer on "Loading image..." for good. After 30 seconds it is now asked for once more, with new decoding workers; after another 30 seconds the viewer says "This image cannot be shown." and other images can be opened. Why it happened on a CI machine is not known (#381).
- While a series was playing, a click with Measure, Angle or ROI could be lost: it neither paused nor set a point. In the same moment the drawings and the values under the pointer were gone, and Clear and Undo did nothing.
- With a cloud provider selected, which is the default, the Analyze commands, Ctrl+Enter and "Start analysis" looked as if they were not built. They now stay active, as in the original, and without a key say to configure it in Settings.
- The window shown while the sample studies, a folder or a DICOMDIR are read had words only. It now has a moving bar, as in the original.
- An analysis that failed because the model on this PC could not be used now has a Local models button beside the reason.
- After a click on the image and a key press, an amber focus ring appeared around the image.
- On GNOME the window could lose its icon after `pnpm dev` had last run from a folder that was since deleted.
- The desktop window could stay hidden on a machine without a GPU.
- A shortcut pressed just as the menu bar appeared could be lost.
- With a proxy set, the application could ask it for a connection to a spelling dictionary server at startup.

### Changed

- "About and terms" no longer marks its five texts as a draft: the owner approved them on 2027-01-02 (#401).
- The user guide lists every setting with its default and limits, and says when patient details leave this computer (#398).
- The README is a product page with an animation and new pictures made from the application by `pnpm --filter desktop capture`. The roadmap moved to `docs/planning/roadmap.md`, and the layout table to the development guide.
- The tooltips are drawn by the application, as in the original: the same dark box on Windows and Linux (light in the dark theme), also on keyboard focus.
- The main window says and does the same as the original in more places: "Ctrl+Return" in the Analyze menu, the hints of the series panel and the start page, and Clear, which is active without a drawing too.
- The README is a short project page; how the application behaves and how to work on it are in the new user and development guides.
- Plan: no rotate, flip, invert, rectangular region or point probe, as the recorded original has none (owner, 2026-12-29; #55 and #69 closed as not planned).
- An angle is now taken with the corner first and then one point on each arm, as the recorded tooltip says; before, the corner was the second click.
- A click with the Measure tool, with up to 3 pixels of movement, now sets the first point of a line, instead of nothing or a tiny line.
- Settings, Appearance: the note about the other ways to switch the theme uses the recorded words.
- The privacy sentence of the cloud providers now says what is sent to the chosen provider.
- Tests: helpers that several test files repeated are now in shared files (#306). No test was added, removed or renamed.
- CI runs the desktop end-to-end tests in two shards on each system, so that a job stays within its time limit.
- Plan: no study data goes to a cloud AI provider; AI uses a model on this PC or, later, the institute's server. The provider settings stay (ADR 0019, which replaces the sending part of ADR 0017).
- A CT image whose file gives no usable window now takes the default window of Settings (400/40) instead of one from its smallest to its largest value. Other modalities and colour images are unchanged.
- Plan: cloud AI providers are on by default until the owner turns them off, institute studies included (ADR 0017).
- The start page headline is now "Start by opening a study".
- The product is named Basira; it was named Baseerah before.
- The page's internal address is now `app://basira`, so the theme choice is reset once.
- The permanent notice uses the recorded reference application's words: "Non-Diagnostic Viewer — For Educational & Reference Use Only".
- Pull requests with a visible change show screenshots of the application, and the README shows the start page.
- Plan: parity with the recorded reference application, plus sign-in, comes first (epics R1 to R8); the right panel has four tabs.
- The README is rewritten and CI checks its layout table and commands.
- Design: a desktop client with an AI orchestrator on servers in an institute's data centre (on-site models only, read-only connectors, sign-in, audit). Requirements, architecture, plan, test plan, UI inventory, reference analysis and workflow describe it.
- Documents moved to `docs/` under lower-case names.
- Corrected: the original application does have official pages, which an earlier search missed. Claims about it are limited to published behaviour.

### Added

- "Powered by" with the logo of Smart Scientific Solutions (3S), at the end of the start page and in Help > "About and terms" > About, and at the top of the README. The logo opens the company's LinkedIn page in your browser (#400).
- Installers: a Windows wizard (for the current user, with a choice of folder and desktop shortcut) and a `.deb` package. Both are unsigned. Removing Basira keeps its settings and saved keys. The version is 0.1.0 (ADR 0026, ADR 0027).
- A website project in `website/`: home page with the application window and a slider through the sample chest CT, Demo and Download pages (they say so while there is no video or no release), three documentation pages with search, light and dark themes and a "Powered by" footer. It is published at <https://samyshaawat.github.io/basira/> from `dev`.
- Documents for the website: a list of every feature with how each was checked, by video chapter, and the sources of each page with the places where Basira keeps things.
- Sign-in with the institute's identity through the system browser, sign-out, and a lock after 15 minutes without input. It works where `BASIRA_ORCHESTRATOR_URL` and `BASIRA_IDENTITY_PROVIDER_URL` are both set; elsewhere the "Sign in" button says that no server is set up, and nothing is sent. Local studies and samples need no sign-in, and the lock keeps them. Tokens are held in memory only; sign-out and the lock empty Open recent and end the session at both servers. Nothing is ended at the servers when the application closes (#35).
- A licence: all rights reserved. Basira is not open source.
- The Custom provider takes an https address of any server and, optionally, an API key, with Test key and Remove key as for the other providers.
- "Enable AI auto-measurements (approximate)" in Settings works: with it on, the model is first asked what is visible and how large, and that answer goes with the usual request. The sizes are the model's own estimates, not measurements, and the observation says so (#338).
- The Custom provider: a model on a server of your own, for test, analysis, chat and summary.
- Let AI choose the series: the chosen model reads the list of series and suggests which to analyze, and Basira asks before an image is sent.
- Let AI choose the series and "Auto-analyze on open" work with every provider: Ollama, OpenAI, Gemini, Claude, OpenRouter and Custom.
- A print preview of the summary, with the page boxes of the PDF: fit width or page, zoom, portrait and landscape, page buttons and box, single, facing and all pages. Print... opens the system's print window with those pages. Every page carries the notice.
- Analysis, chat, summary and Test model work with OpenAI, Gemini, Claude and OpenRouter, streamed, with Stop, under your own API key. Without a key a "Provider Configuration" dialog says so (#320).
- A summary of the observations and your measurements, written by the chosen model: Create summary (Analyze menu, Ctrl+Shift+S) with Stop, a window to edit and preview it, and export as PDF, Word, HTML or plain text with a non-diagnostic notice on every page and, if wanted, the analyzed pictures. A summary that was not exported is asked about before it is lost. The "Summary" options of Settings now take effect.
- The Analysis settings take effect: "Auto-analyze on open" asks before anything is sent, "Delay between slides" pauses between two images, and "Use content-aware scoring" leaves empty-looking images of a quick sample out. The sample fields are greyed while "Use representative slices" is off. Slides per batch has no effect yet, and the tab says so.
- The bars beside the viewer can be dragged, or moved with Left, Right, Home and End, to set the widths of the series list and the AI panel. A double click puts the default width back. The viewer keeps at least 320 pixels, and the widths last until the application closes.
- A welcome dialog at start, also under Help > "Welcome and tutorial...": it offers the guided tour and the sample study. It stays away once "Don't show this again" is ticked or the tour has ended.
- A guided tour of the main screen: nine steps that keep one control bright and explain it, from the Tour button, Help > Interactive tour, F1 or "Take the guided tour" on the start page. With no study open it opens the synthetic samples first. It changes no study and sends nothing.
- Every model of each cloud provider can be chosen, also without a key: single and older versions, in groups beside the choices that follow the newest one.
- With a key, every model of the provider's list that reads images and writes text is offered, previews marked.
- The Model list for Ollama also shows every other installed model.
- Server sign-in and roles: the orchestrator accepts only access tokens of the configured identity provider and audience, lets each route be used by the roles it names (clinician, administrator, auditor), and has `GET /me` and `POST /session/end`. It now needs `ORCHESTRATOR_ISSUER` and `ORCHESTRATOR_AUDIENCE` to start. The test stack has a sign-in client and four synthetic users. The application cannot sign in yet.
- Help > "What's new" lists what works today, and Help > "About and terms" has Terms, Disclaimer, Privacy, Report an issue and About, with the version. The texts are a draft that the owner has not approved.
- The Chat tab: questions about the open study to a model on this PC. The answer shows as it is written, is marked unverified and can be stopped; Clear empties the conversation. The image on the screen goes with a question only when "Include the image on screen" is ticked. Nothing else of the study is sent, and nothing goes to a cloud provider. The question before unsaved work is lost now counts chat questions.
- Series analysis with a model on this PC: the Depth row (Fast, Balanced, Deep), the card "2. Choose what to analyze" (this image, a quick sample, every image, every series), optional study context, the Analyze menu with Ctrl+Enter and Ctrl+., progress with Stop, and the Observations tab with each image's text, marked unverified. Only the rendered pictures, a fixed prompt and the typed context go to Ollama at 127.0.0.1; no study data goes to a cloud provider. A note warns before pictures that may hold text drawn into them. The question before unsaved work is lost now covers observations and a running analysis, and is titled "Unsaved work".
- Sign-in wireframes (M1-1), approved by the owner on 2026-12-29: [docs/wireframes/M1-1-sign-in](docs/wireframes/M1-1-sign-in/README.md). No change to the application.
- Tooltips on Open, the theme button, the tools, the preset list, Fit, Clear, Play, Previous and Next, with the keys.
- The middle mouse button drags the image with any tool.
- The Measure tool also takes two clicks: the line follows the pointer between them.
- The Analyze panel beside the viewer: choose the provider (the cloud providers or Ollama) and the model, and "Test model". A model on this PC gets one short message with nothing of a study, its reply shows as it is written, and "Stop test" ends it. For a cloud provider it tests the stored key; no study data is sent to one. The button in the top bar names the chosen model, says "Needs key" without a stored key, and opens Settings. Observations, Chat and Summary are greyed until they are built.
- Ollama as a provider in Settings, and the Local models window: the state of Ollama on this PC, twelve listed models with download, progress and cancel, other installed models, and the choice of one. Models that Ollama runs in its cloud, or that cannot read images, are refused. No study data is sent yet.
- Before measurements are lost, a question: "Unsaved measurements", with their number, Cancel and "Discard and continue". It is asked before the study is closed, before another one is opened (before the file dialog or the reading), and before the application ends by Exit, Ctrl+Q, its window's close button or a normal quit. Cancel keeps everything. A shutdown or sign-out of Windows does not ask.
- Settings, with "Show advanced settings": the Analysis tab (analyze on open, representative slices, batch, delay, summary language with Arabic added, max tokens and the rest of the recorded options) and the Summary tab (measurements and key images). The values are checked and kept, and nothing uses them yet: AI analysis and summaries do not exist.
- Settings, Viewer tab: the "Show metadata overlay" box of the recorded reference, ticked by default and kept over a restart. Nothing is drawn over the image with it on or off, as recorded.
- Settings has a Custom models tab, shown with "Show advanced settings": add a model that is not in the lists by display name and ID, edit or remove it, and choose it as its provider's default. Nothing uses the chosen model yet.
- AI models keep themselves up to date: you choose a model, and the newest version that the provider lists for your key is used. New model families of a provider are offered under "Also offered by". For this the model list is requested with the stored key, about once a day when Settings is opened.
- The default OpenAI model is now GPT Astra, which costs more per token than Sol. A saved choice is kept.
- Settings has an AI providers tab, shown first: OpenAI, Gemini, Claude and OpenRouter, a default model for each, an API key kept encrypted by the operating system, and Test key, which sends that provider one request with the key and nothing of a study.
- Settings (File > Settings..., Ctrl+,): the Appearance tab (light or dark theme) and, with "Show advanced settings", the Viewer tab (default window width and level, playback speed from 1 to 60 images a second). Changes apply at Save and are kept over a restart; "Reset to defaults" fills the fields.
- Ctrl+Z undoes and Ctrl+Y or Ctrl+Shift+Z redoes a measurement, or Clear, on the image on the screen. Each image has its own history, kept in memory while the study is open.
- The line under the playback bar shows the column, row and value of the pixel under the pointer (HU only on CT whose file has rescale values; red, green and blue on colour images), and follows the picture while the pointer rests. It shows the last measurement when the pointer is beside the image, and a hint when there is none.
- The Angle tool (A, three clicks: arm end, corner, arm end) and the ROI tool (R, drag an oval from corner to corner) show their value on the image and below the playback bar. A region gives mean, standard deviation (population) and area of the pixels whose centre it holds, in HU only on CT whose file has rescale values; colour images have no region.
- The Measure tool (M) draws a distance line by pressing and dragging, with its value on the image and below the playback bar: mm from Pixel Spacing, "mm at detector" from Imager Pixel Spacing alone, or "px (uncalibrated)". Lines are kept in memory while the study is open, and Clear removes those of the image on the screen.
- The Select, Pan and Contrast tools, window presets (Image default and Auto from image, and on CT Soft tissue, Lung, Bone, Brain and Liver), zoom with Ctrl+wheel around the pointer and Fit, by mouse and keys (Esc, P, C, F, 1 to 5). A changed window shows as "Custom". Window, zoom and position stay while a series is scrolled or played and are reset for another series.
- Each series in the list has a thumbnail of its middle image, with that file's own window. It is made when the row comes into view, after the image the viewer is waiting for; a series that cannot be drawn shows a mark, with the reason as its tooltip.
- The images of a series can be moved through with the wheel, the Up, Down, Home and End keys, Previous, Next and the slider, and played with Play or Space at 10 images a second, in a loop. The image number, slider, window and picture are always those of the same image. After a study is opened the image has the keys, and Up and Down also move through the images from the slider.
- File > Open recent and the Open button's list open again one of the last 8 folders and discs of this session, by name only; "Clear list" and exit empty the list, and nothing of it is written to disk.
- The first image of the selected series is shown, fitted to the viewport with the aspect ratio of its pixel spacing and with the file's own window. A viewport that cannot show an image says why. The tool bar of the recorded screen is drawn.
- `nx serve basira` starts the desktop application. It and `pnpm dev` now also relaunch the application after a main process change and reload the window after a preload change.
- A "Keyboard shortcuts" list of the keys that work now (Ctrl+/, the Help menu or the start page link). The keys cannot be changed.
- A media set can be opened through its DICOMDIR file (File menu, Open list, start page card, Ctrl+Shift+O, or the file dropped on the window). References that are absent or leave the media folder are named in the list of skipped files and are not opened.
- "Open sample study" (menus, Open list, start page) opens three synthetic studies (chest CT, chest X-ray, brain MR) that are computed in memory and marked as samples; nothing is written to disk.
- A folder, or files and folders dropped on the window, can be opened for the session: DICOM files are found by their content, studies and series are listed, skipped files are named with the reason, and reading shows progress and can be cancelled. Close study and the start page with a way back work.
- Logo in the Windows taskbar and the Linux dock.
- The window has the menu bar, top bar, start page and status bar, with light and dark themes and Exit. Commands whose features do not exist yet are disabled.
- Evidence from a recorded session of the original application: what each frame and export shows, corrections and what was not demonstrated.
- Approved by the owner on 2026-12-26: recorded behaviour of the original and fixes to its weak points merged into the requirements, plan, stories and tests; ADR 0014 for local Ollama and optional cloud providers, which amends ADR 0008; ADR 0015 for the series list sent for the AI series choice, which amends ADR 0013.
- Parity table with one row per recorded feature.
- Desktop application skeleton: a blank window, with lint, type check, unit and end-to-end tests.
- Orchestrator skeleton: a health call and settings with a required signing key, with lint, type check and tests.
- Analysis of the original application from its published pages, with feature coverage and a capture script; planned screens and test rows for the features it added.
- Architecture decision records in `docs/adr`, with a rule to add or supersede one when the architecture changes.
- Reference analysis, UI inventory, requirements, architecture, implementation plan, test plan and delivery workflow.
- Synthetic CT phantom generator.
- Repository foundation: README, contributing and security guides, issue forms, pull request template and CI checks.
- CI for both applications on pull requests into `dev`, on Linux and Windows, with one `gate` check, and Dependabot updates for npm and uv.
- `pnpm gate`, `pnpm services:check` and `pnpm licenses:check`; a licence allow list for shipped dependencies; a check of the parity table's test evidence.
- End-to-end tests of the desktop window, navigation and permission refusals, the second launch and quitting.
- API contracts: the OpenAPI description and TypeScript types generated from the server, with a drift check.
- Process isolation and network lock in the desktop: the page is served by an `app:` protocol with a strict content security policy, its session reaches no server, main reaches only the two configured addresses, WebRTC and dictionary downloads are stopped, and IPC checks the sender and the payload. HTTPS supports a fixed proxy. Automatic discovery and proxy scripts are disabled.
- A server status call from the page through a typed preload, and the `BASIRA_ORCHESTRATOR_URL` and `BASIRA_IDENTITY_PROVIDER_URL` variables.
- A disposable, isolated Docker Compose stack for synthetic CT studies, OIDC discovery, vector queries and deterministic model responses. Linux CI runs its offline smoke test.
- Test-only Cornerstone spike for seven transfer syntaxes over the isolated desktop protocols. Desktop end-to-end tests now need the encoder cache described in the README.
