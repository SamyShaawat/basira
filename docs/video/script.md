# Video script

<!-- Written by tools/video/script.py from tools/video/chapters. Edit those, then run it with --write. -->

The scenes of the chapter videos. Every chapter is its own video with an intro and an outro; the full
video is the scenes of all chapters in this order, between one intro and one outro. Between two chapters
it shows a title card of 2 s with the next chapter's number and title, without a logo, in the
design of the intro. Recorded on Windows 11 with synthetic data only. Seconds are planned, not measured.

In "Action" and "Must be visible", words in "double quotes" are the application's own; the check
finds each of them in its source. Words of Windows and the browser are in 'single quotes'.

## What the "Needs" column means

Every scene needs Windows 11 and the installed Basira.

- **internet**: an internet connection.
- **offline**: the network switched off.
- **ollama**: Ollama.
- **model**: a downloaded model.
- **second-model**: a small text-only model.
- **stand-in**: a stand-in server on the recording PC (its answers are marked "Simulated answer").
- **test-servers**: stand-in institute servers.
- **phantom**: the synthetic CT phantom (tools/phantom, made by make_data.ts).
- **faulty-data**: generated synthetic folders (tools/video/make_data.ts).
- **slow-file**: synthetic images so large that they take a moment to show.
- **two-installers**: a second installer with a higher version.
- **word-viewer**: a free program that opens DOCX.

The folders of the "Data" column are made by `node tools/video/make_data.ts`.

## Length

| Chapter | Video | Scenes | Length |
|---|---|---|---|
| 1 | [Install Basira](#1-install-basira) | 8 | 2:05 |
| 2 | [First start](#2-first-start) | 18 | 3:59 |
| 3 | [Open a study](#3-open-a-study) | 19 | 3:55 |
| 4 | [Look through a study](#4-look-through-a-study) | 17 | 3:11 |
| 5 | [Measure](#5-measure) | 12 | 2:23 |
| 6 | [AI on your PC](#6-ai-on-your-pc) | 13 | 2:56 |
| 7 | [AI from a provider](#7-ai-from-a-provider) | 17 | 3:24 |
| 8 | [Analyze images](#8-analyze-images) | 17 | 3:56 |
| 9 | [Chat about the study](#9-chat-about-the-study) | 7 | 1:42 |
| 10 | [Summary and export](#10-summary-and-export) | 17 | 3:43 |
| 11 | [Settings](#11-settings) | 15 | 3:04 |
| 12 | [Institute sign-in](#12-institute-sign-in) | 9 | 1:55 |
| 13 | [Privacy](#13-privacy) | 8 | 1:46 |
| 14 | [Update and remove](#14-update-and-remove) | 6 | 1:42 |

183 scenes. Chapter videos together: 39:41. Full video: 37:31.

## 1. Install Basira

**Intro:** "Install Basira". Download Basira and install it on Windows.

| # | Action | Labels | Caption | Must be visible | Data | Rows | s | Needs |
|---|---|---|---|---|---|---|---|---|
| 1 | In Edge, open the website and click the button to the "Download Basira" page. Rest the pointer on the Windows file. | Download Basira, The installer is not signed | Basira is free to download from its website. | The page with the version, the file, its size and "The installer is not signed". | Release 0.1.0 | INS-01 | 18 | internet |
| 2 | Click the Windows file. In the downloads list of the browser choose 'Show in folder'. |  | The installer is saved to your Downloads folder. | File Explorer with the installer selected. | Release 0.1.0 | INS-01 | 12 | internet |
| 3 | Double click the installer. In Windows' warning click 'More info', then 'Run anyway'. |  | The installer is not signed, so Windows asks before it runs. | The warning names an unknown publisher; the wizard opens. | Downloaded installer | INS-02 | 15 | internet |
| 4 | Read the first page of the wizard, scroll the terms, click 'I Agree'. |  | Read the terms, then agree to continue. | The folder page follows. | Downloaded installer | INS-03 | 14 |  |
| 5 | Click 'Browse', choose another folder, confirm, click 'Next'. |  | You can choose where Basira is installed. | The chosen folder stands in the field. | Downloaded installer | INS-04 | 14 |  |
| 6 | On the page 'Shortcuts' leave "Create a desktop shortcut" ticked and click 'Install'. | Create a desktop shortcut | Choose whether you want a desktop shortcut. | The progress bar runs. | Downloaded installer | INS-03, INS-05 | 12 |  |
| 7 | Leave the box to start Basira ticked and click 'Finish'. | Welcome to Basira | The last page starts Basira. | Basira opens with "Welcome to Basira". | Installed application | INS-03 | 12 |  |
| 8 | Close Basira. Show the desktop icon, then type Basira in the Start menu and open it. |  | Start it from the desktop or from the Start menu. | Both entries exist and Basira opens. | Installed application | INS-05 | 16 |  |

**Outro:** Shown: Downloading and installing Basira, and starting it for the first time. Next: First start.

**Not filmed:**

- INS-06: The Linux package. No Linux footage is used in the product videos; the guide page covers it.

## 2. First start

**Intro:** "First start". The welcome window, the guided tour and the sample study.

| # | Action | Labels | Caption | Must be visible | Data | Rows | s | Needs |
|---|---|---|---|---|---|---|---|---|
| 1 | Start Basira with a new profile and point at the title bar and at the notice. | Welcome to Basira | Basira is for learning. It is not for diagnosis. | The window "Welcome to Basira" over the start page. | New profile | FIRST-01, FIRST-04 | 8 |  |
| 2 | Tick "Don't show this again", click "Not now", close Basira and start it again. | Don't show this again, Not now, Start by opening a study | Tell the welcome window to stay away. | Basira starts on the start page: "Start by opening a study". | New profile | FIRST-05, FIRST-09 | 14 |  |
| 3 | Start a second copy from the Start menu while Basira is open. |  | Only one copy of Basira runs at a time. | The first window comes forward; no second window opens. | Installed application | FIRST-03 | 7 |  |
| 4 | Restore the window, drag its corner inwards as far as it goes, then maximize it. |  | The window has a smallest size, so nothing is cut off. | The window stops shrinking. | None | FIRST-02 | 9 |  |
| 5 | Open Help > "Welcome and tutorial...", untick "Don't show this again", click "Open the sample study". | Welcome and tutorial..., Don't show this again, Open the sample study | Bring the welcome window back, or open the sample study from it. | The synthetic sample studies open. | Sample studies | FIRST-06, FIRST-08 | 14 |  |
| 6 | Press Ctrl+W. Click "Take the guided tour" on the start page. | Take the guided tour | The guided tour shows the main screen in nine steps. | The card of step 1 over the dimmed window, with the samples opened. | Sample studies | FIRST-10, FIRST-16, FIRST-17 | 12 |  |
| 7 | Click "Next" through steps 2 to 5, pausing on each. | Next, Open your scans, Pick a series, Move through the images, Measure and adjust contrast | Open scans, pick a series, move through images, measure. | Each step keeps its control bright: "Open your scans", "Pick a series", "Move through the images", "Measure and adjust contrast". | Sample studies | FIRST-18, FIRST-19, FIRST-20, FIRST-21 | 18 |  |
| 8 | Click "Next" through steps 6 to 9 and click "Finish". | Next, Finish, Choose an AI model, Choose what to analyze, then start, Review, ask and summarize, Replay this tour any time | Choose a model, analyze, review, and replay the tour any time. | "Choose an AI model", "Choose what to analyze, then start", "Review, ask and summarize", "Replay this tour any time". | Sample studies | FIRST-22, FIRST-23, FIRST-24, FIRST-25 | 18 |  |
| 9 | Press F1, move with the Right and Left arrows and "Back", press Esc. Start it again with "Tour" and with Help > "Interactive tour", then "Skip tour". | Back, Tour, Interactive tour, Skip tour | Start the tour with F1, the Tour button or the Help menu. | The tour opens and closes; the window is as before. | Sample studies | FIRST-26, FIRST-27 | 16 |  |
| 10 | Press Alt+F, move with the arrows, Home and End, press Esc. Open View, Analyze and Help with the pointer. | File, View, Analyze, Help | Every command is in the menus. What cannot be used is greyed. | The entries of "File", "View", "Analyze" and "Help". | Sample studies | FIRST-12, FIRST-13 | 16 |  |
| 11 | Point along the top bar and the status bar; rest the pointer on "Fit", then reach "Play" with Tab. | Fit, Play, Loaded | Each button says what it does and which key does it. | Tooltips, the study's name in the top bar, "Loaded" and the notice in the status bar. | Sample studies | FIRST-14, FIRST-15, FIRST-36 | 15 |  |
| 12 | Open View > "Start page", then click "Return to the open study". | Start page, Return to the open study | Visit the start page and go back to your study. | The study shows as before. | Sample studies | FIRST-11 | 8 |  |
| 13 | Open Help > "What's new", scroll, close it. | What's new, What's new in Basira | What's new lists what works today. | "What's new in Basira" with the notice. | None | FIRST-28 | 9 |  |
| 14 | Open Help > "About and terms" and click the tabs "Terms", "Disclaimer", "Privacy", "Report an issue". | About and terms, Terms, Disclaimer, Privacy, Report an issue | Terms, disclaimer, privacy and how to report an issue. | The text of each tab; Report an issue gives no contact address yet. | None | FIRST-29, FIRST-30, FIRST-31, FIRST-32 | 18 |  |
| 15 | Click the tab "About" and point at the version and the logo. Click the logo. | About, Version | About shows the version and who Basira is powered by. | "Version" with 0.1.0; the company's page opens in the browser. | None | FIRST-33, FIRST-38 | 12 | internet |
| 16 | Close the study, scroll to the end of the start page and click the 3S logo. |  | The start page ends with Powered by and the 3S logo. | The same page opens in the browser. | None | FIRST-37 | 9 | internet |
| 17 | On the start page click "Keyboard shortcuts", close it; press Ctrl+/ and close it with Esc. | Keyboard shortcuts | All keys are listed in one place. | The list of keys. | None | FIRST-10, FIRST-34 | 10 |  |
| 18 | Open File > "Settings...", click "Reset to defaults", "Save", then File > "Exit". Start Basira again. | Settings..., Reset to defaults, Save, Exit, Welcome to Basira | Reset to defaults brings the welcome window back. | Basira closes, and "Welcome to Basira" shows at the next start. | Profile that hid the welcome window | FIRST-07, FIRST-35 | 14 |  |

**Outro:** Shown: The welcome window, the guided tour, the menus and the help of Basira. Next: Open a study.

## 3. Open a study

**Intro:** "Open a study". Open a folder, a DICOMDIR, dropped files or the sample studies.

| # | Action | Labels | Caption | Must be visible | Data | Rows | s | Needs |
|---|---|---|---|---|---|---|---|---|
| 1 | Click the card "Try the sample studies". Press Ctrl+W, then open the samples with File > "Open sample study", Help > "Open sample study", the "Open" button and "Open the sample study". | Try the sample studies, Open sample study, Open, Open the sample study | Synthetic sample studies are built in and open in five ways. | A chest CT, a chest X-ray and a brain MRI; the top bar says they are samples. | Sample studies | STUDY-01 | 20 |  |
| 2 | Close the study, open the samples again and click "Cancel" in "Sample studies". | Cancel, Sample studies | You can cancel while the samples are prepared. | The start page stays. | Sample studies | STUDY-02 | 6 |  |
| 3 | Press Ctrl+O and choose the phantom folder in the Windows folder window. |  | Open a folder. Subfolders are read too. | Two series of the synthetic CT are listed. | Phantom CT folder. Folder: Chest CT | STUDY-03 | 12 | phantom |
| 4 | Press Ctrl+Shift+O and choose the DICOMDIR file of the disc folder. |  | A DICOMDIR opens a CD, DVD or USB export. | The media set opens. | Synthetic disc folder. Folder: Disc with DICOMDIR | STUDY-04 | 12 | faulty-data |
| 5 | Drag a folder from File Explorer onto the window, then drag a DICOMDIR file. |  | Or drop folders, files or a DICOMDIR on the window. | Each opens. | Synthetic folders. Folder: Disc with DICOMDIR, Chest CT | STUDY-05 | 12 | faulty-data |
| 6 | Open a large folder and, while "Reading files" counts, click "Cancel". | Reading files, Cancel, files read | Reading shows its progress and can be cancelled. | The count of "files read", then the earlier study again. | Large synthetic folder. Folder: Large study | STUDY-06 | 10 | faulty-data |
| 7 | Open a folder that holds text files, a broken file, a doubled file and a link beside the images. Read the window. | Skipped files, Opened, Skipped | Skipped files are listed, each with the reason. | "Skipped files": "Opened" and "Skipped" counts and a reason per file. | Faulty folder. Folder: Folder with problem files | STUDY-07, STUDY-08 | 16 | faulty-data |
| 8 | Open a folder with more than 20,000 files. | Skipped files | One open examines at most 20,000 files. | "Skipped files" says that the rest were not examined. | Folder of over 20,000 files. Folder: Over 20000 files | STUDY-09 | 10 | faulty-data |
| 9 | Open a folder that holds only text files. | No DICOM Files | A folder without DICOM files is not opened. | "No DICOM Files"; the open study stays. | Folder of text files. Folder: Text files only | STUDY-10 | 8 | faulty-data |
| 10 | Open a damaged DICOMDIR. | Failed to load DICOMDIR file. It is not a DICOMDIR or it is damaged. | A damaged DICOMDIR gives an error. | "Failed to load DICOMDIR file. It is not a DICOMDIR or it is damaged." | Damaged DICOMDIR. Folder: Damaged DICOMDIR | STUDY-11 | 8 | faulty-data |
| 11 | Open a DICOMDIR that names a missing file and one outside its folder. | Skipped files | Missing files of a disc are named. | "Skipped files" names them; the rest opens. | Faulty media set. Folder: Disc with missing files | STUDY-12 | 10 | faulty-data |
| 12 | Open File > "Open recent" and pick the first folder. | Open recent | Open recent reopens a folder or disc, newest first. | The folder opens again. | Two synthetic folders. Folder: Chest CT, Disc with DICOMDIR | STUDY-14 | 10 | phantom, faulty-data |
| 13 | In File Explorer delete that folder, then pick it in "Open recent" again. Then click "Clear list". | Open recent, Clear list | A folder that is gone gives an error. Clear list empties it. | An error, the open study stays; then the list is empty. | Removed synthetic folder. Folder: Folder to delete | STUDY-15, STUDY-16 | 14 | faulty-data |
| 14 | Open the samples. Point at the series list: thumbnail, name, number of images. Click three series. |  | Series are grouped by study. Click one to view it. | The chosen series fills the viewer. | Sample studies | STUDY-21, STUDY-22 | 16 |  |
| 15 | Click a study heading to fold it, click it again. |  | Fold away the series of a study. | The series are hidden and shown again. | Sample studies | STUDY-23 | 7 |  |
| 16 | Open a study with an image that cannot be drawn and rest the pointer on its mark. |  | A thumbnail that cannot be drawn says why. | A mark with the reason in its tooltip. | Series with an unreadable image. Folder: Unreadable images | STUDY-24 | 8 | faulty-data |
| 17 | Drag the bar beside the series list and the bar beside the AI panel; Tab to a bar and press Left and Right; double click it. |  | Set the width of the panels. Double click to restore it. | The panels change; the image keeps its room. | Sample studies | STUDY-25, STUDY-26 | 14 |  |
| 18 | Draw a distance, press Ctrl+O and choose another folder. In "Unsaved work" click "Cancel", try again, click "Discard and continue". | Unsaved work, Cancel, Discard and continue | Basira asks before your measurements would be lost. | Cancel keeps all; the other button opens the new study. | Sample studies, then the phantom. Folder: Chest CT | STUDY-18, STUDY-19 | 16 | phantom |
| 19 | Draw a distance, press Ctrl+Q, click "Cancel". Then press Ctrl+W and click "Discard and continue". | Cancel, Discard and continue | It also asks before you quit. Ctrl+W closes the study. | The question, then the start page. | Phantom CT folder. Folder: Chest CT | STUDY-17, STUDY-20 | 14 | phantom |

**Outro:** Shown: Opening folders, discs, dropped files and samples, and moving between series. Next: Look through a study.

**Not filmed:**

- STUDY-13: Reading that stops unexpectedly. It needs the reading process to crash, which only the test can cause.

## 4. Look through a study

**Intro:** "Look through a study". Series and slices, playback, contrast, zoom and pan.

| # | Action | Labels | Caption | Must be visible | Data | Rows | s | Needs |
|---|---|---|---|---|---|---|---|---|
| 1 | Open the synthetic patterns folder and click through the series. |  | Grey values follow the file's own rescale and window. | Unsigned, signed and inverted images each look right. | Synthetic patterns. Folder: Test patterns | VIEW-01 | 10 | faulty-data |
| 2 | Open an image with unequal pixel spacing and resize the window. |  | Shapes keep their true proportion. | A circle stays a circle. | Image with unequal spacing. Folder: Unequal pixel spacing | VIEW-02 | 9 | faulty-data |
| 3 | Open the samples, choose the axial chest. Use the wheel, Up and Down, Home, End, "Previous", "Next" and the slider. | Previous, Next, Image | Move through the slices with wheel, keys or slider. | "Image" n of 12 changes and stops at both ends. | Sample CT | VIEW-03 | 18 |  |
| 4 | Click "Play", let it loop, click "Pause"; press Space twice. | Play, Pause | Play runs the slices in a loop. | About ten images a second. | Sample CT | VIEW-04 | 10 |  |
| 5 | Choose the chest X-ray. |  | A series of one image has nothing to play. | The playback controls have nothing to move. | Sample X-ray | VIEW-05 | 6 |  |
| 6 | On the CT hold Ctrl and turn the wheel over the nodule, in and out. |  | Hold Ctrl and turn the wheel to zoom. | The image grows around the pointer. | Sample CT | VIEW-06 | 9 |  |
| 7 | Press P and drag. Choose another tool and drag with the middle button. |  | Drag to pan. The middle button pans with any tool. | The image moves; the tool stays. | Sample CT | VIEW-07, VIEW-08 | 12 |  |
| 8 | Press F. |  | Fit puts zoom, position and contrast back. | The image fits the viewer again. | Sample CT | VIEW-09 | 6 |  |
| 9 | Press Esc ("Select") and move the pointer over lung, soft tissue and bone. | Select | See the position and value of the pixel under the pointer. | The line below the image changes with the pointer. | Sample CT | VIEW-10 | 12 |  |
| 10 | Open the synthetic colour image and point at it. |  | Colour images show three values. | Three values below the image. | Synthetic colour image. Folder: Colour image | VIEW-11 | 8 | faulty-data |
| 11 | Back on the CT press C and drag sideways, then up and down. | W, L, Custom | Drag to change window width and level. | "W" and "L" change in the playback bar; the preset shows "Custom". | Sample CT | VIEW-12, VIEW-17 | 12 |  |
| 12 | Choose "Soft tissue", "Lung", "Bone", "Brain" and "Liver" in the "Window preset" list, then press 1 to 5. | Soft tissue, Lung, Bone, Brain, Liver, Window preset | CT presets: soft tissue, lung, bone, brain and liver. | The contrast changes with each preset. | Sample CT | VIEW-13, VIEW-20 | 20 |  |
| 13 | Choose the MRI and open the preset list. Choose "Auto from image". | Auto from image, Image default | Other scans offer the file's window or an automatic one. | Only "Image default" and "Auto from image". | Sample MRI | VIEW-14, VIEW-15 | 12 |  |
| 14 | On the CT set Bone and zoom, scroll, then choose another series. |  | Your view is kept inside a series and reset for the next. | Kept while scrolling; fresh in the other series. | Sample CT | VIEW-16 | 12 |  |
| 15 | Point at the corners of the image. |  | No text is drawn over the image. | The image area holds the image only. | Sample CT | VIEW-21 | 6 |  |
| 16 | Open the very large synthetic images and step to the next image. | Loading image... | An image that takes time says that it is loading. | "Loading image..." | Very large synthetic images. Folder: Very large images | VIEW-18 | 8 | slow-file |
| 17 | Move to a broken image and on to the next. |  | A broken image says why; the next one shows. | A message in place of the image, then the next image. | Faulty synthetic series. Folder: Unreadable images | VIEW-19 | 9 | faulty-data |

**Outro:** Shown: Slices, playback, contrast, presets, zoom, pan and the pixel readout. Next: Measure.

## 5. Measure

**Intro:** "Measure". Distance, angle and oval region, with undo and redo.

| # | Action | Labels | Caption | Must be visible | Data | Rows | s | Needs |
|---|---|---|---|---|---|---|---|---|
| 1 | Open the synthetic square with known spacing, press M and click both ends of a side. |  | Measure a distance with two clicks. | A line with its length in mm, equal to the known size. | Synthetic image with known spacing. Folder: Square of 100 mm | MEAS-01 | 12 | faulty-data |
| 2 | On the sample CT click, move and click; then drag a second line across the nodule. |  | Click twice, or drag. Both draw a line. | Two lines with their lengths. | Sample CT | MEAS-02 | 12 |  |
| 3 | Open the image without pixel spacing and measure. | (uncalibrated) | Without pixel spacing the length is in pixels. | The length in px, marked "(uncalibrated)", never mm. | Image without spacing. Folder: No pixel spacing | MEAS-03 | 9 | faulty-data |
| 4 | Open the synthetic projection image and measure. | at detector | On an X-ray the length is the one at the detector. | The length in mm, marked "at detector". | Synthetic projection image. Folder: Projection image | MEAS-04 | 9 | faulty-data |
| 5 | On the sample CT press A, click the corner, then a point on each arm. |  | Measure an angle: the corner first, then both arms. | The angle in degrees. | Sample CT | MEAS-05 | 12 |  |
| 6 | Press R and drag an oval over the nodule, then over lung. |  | An oval region gives mean, standard deviation and area. | Mean, deviation and area beside each oval. | Sample CT | MEAS-06 | 16 |  |
| 7 | Open the colour image and drag with R. | ROI needs a greyscale image. | A region needs a greyscale image. | "ROI needs a greyscale image." | Synthetic colour image. Folder: Colour image | MEAS-07 | 8 | faulty-data |
| 8 | Back on the sample CT scroll one slice away and back. |  | A measurement belongs to its own image. | The drawings are gone on the other slice and back on theirs. | Sample CT | MEAS-08 | 9 |  |
| 9 | Zoom with Ctrl and the wheel, pan with the middle button, press F. |  | Measurements stay on the same points. | The lines follow the picture. | Sample CT | MEAS-09 | 12 |  |
| 10 | Press Ctrl+Z twice, Ctrl+Y once and Ctrl+Shift+Z once. |  | Undo with Ctrl+Z. Redo with Ctrl+Y or Ctrl+Shift+Z. | The drawings leave and return. | Sample CT | MEAS-11, MEAS-12, MEAS-13 | 14 |  |
| 11 | Click "Clear", then press Ctrl+Z. | Clear | Clear removes the drawings of this image. Undo brings them back. | All gone, then all back. | Sample CT | MEAS-10 | 10 |  |
| 12 | Press Ctrl+W and read "Unsaved work". | Unsaved work, Cancel, Discard and continue | Measurements are not saved: Basira asks before closing. | The question, with "Cancel" and "Discard and continue". | Sample CT |  | 8 |  |

**Outro:** Shown: Distance, angle and oval region, with clear, undo and redo. Next: AI on your PC.

## 6. AI on your PC

**Intro:** "AI on your PC". Download a model with Ollama and test it. Images stay on the PC.

| # | Action | Labels | Caption | Must be visible | Data | Rows | s | Needs |
|---|---|---|---|---|---|---|---|---|
| 1 | In Edge open ollama.com/download, download the Windows installer and run it. |  | Ollama is a free program that runs models on your PC. | Ollama runs; its icon is in the taskbar. | Ollama installer | LOCAL-01 | 20 | internet, ollama |
| 2 | Quit Ollama. In Basira open the samples, choose "Ollama" in "1. Choose an AI model" and open "Local models". | Ollama, 1. Choose an AI model, Local models, Ollama is not running at | If Ollama is not running, Basira says how to get it. | "Ollama is not running at" its address. | Sample studies | LOCAL-03 | 12 | ollama |
| 3 | Click "ollama.com/download" in that sentence. | ollama.com/download | The link opens the download page in your browser. | The browser shows the page. | None | LOCAL-04 | 8 | internet |
| 4 | Start Ollama and click "Refresh". | Refresh, Ollama is running at, Other installed models | Refresh, and Basira lists twelve recommended models. | "Ollama is running at", the twelve models and "Other installed models". | None | LOCAL-02 | 14 | ollama |
| 5 | Click "Download" at LFM3-VL 2B, close the window, open it again. | Download | Download a model. It is shown with size and time left. | A progress bar that went on while the window was closed. The long wait is cut, and a caption says so. | LFM3-VL 2B, 1.5 GB | LOCAL-05 | 22 | internet, ollama |
| 6 | Start a second download and click "Cancel". | Cancel, Download | Cancel stops a download. One runs at a time. | The other "Download" buttons are greyed, then usable again. | Qwen 3.5 2B | LOCAL-06 | 10 | internet, ollama |
| 7 | Start a download, switch the network off, wait, switch it on. | Download | A failed download says so, and you can try again. | A message at the model; "Download" works again. | Qwen 3.5 2B | LOCAL-07 | 10 | internet, ollama |
| 8 | Select a text-only model in "Other installed models" and click "Use selected". | Other installed models, Use selected | A model that cannot read images is not accepted. | A message says why. | A small text-only model | LOCAL-09 | 10 | ollama, second-model |
| 9 | With a stand-in for Ollama that lists a cloud model, click "Refresh". | Refresh, run in Ollama's cloud are left out | Models that run in Ollama's cloud are left out. | "run in Ollama's cloud are left out" | Stand-in Ollama | LOCAL-10 | 9 | stand-in |
| 10 | With the real Ollama click "Use" at LFM3-VL 2B, open Settings and click "Save". | Use, Save | Use a model. The panel and the top bar show it. | The model's name in the top bar and in the panel. | LFM3-VL 2B | LOCAL-08 | 14 | ollama, model |
| 11 | Point at the note under the model. | Runs on this PC with Ollama. Images stay on this computer. | With Ollama your images stay on this computer. | "Runs on this PC with Ollama. Images stay on this computer." | Sample studies | LOCAL-13 | 7 | ollama |
| 12 | Click "Test model"; click it again and click "Stop test". | Test model, Stop test | Test the model with a short question. Nothing of a study goes. | The answer is written and shows its time; the second test stops. | LFM3-VL 2B | LOCAL-11 | 16 | ollama, model |
| 13 | Quit Ollama and click "Test model". Start Ollama again. | Test model, Ollama does not answer. Start it, then try again. | If the model cannot be used, Basira says what to do. | "Ollama does not answer. Start it, then try again." | LFM3-VL 2B | LOCAL-12 | 12 | ollama, model |

**Outro:** Shown: Running a model on your own PC with Ollama: install, download, choose, test. Next: AI from a provider.

## 7. AI from a provider

**Intro:** "AI from a provider". Store your own API key. Images then go to the provider.

| # | Action | Labels | Caption | Must be visible | Data | Rows | s | Needs |
|---|---|---|---|---|---|---|---|---|
| 1 | Switch the network off. Open the samples. In "1. Choose an AI model" choose OpenAI, a model and a depth. | 1. Choose an AI model | Choose a provider, a model and how closely it looks. | Provider and model show in the top bar and in Settings. | Sample studies | CLOUD-01, CLOUD-02 | 14 | offline |
| 2 | Point at the note under the menus. | The images you analyze leave this PC and go to, under your own API key. | With a cloud provider, images leave this PC. | "The images you analyze leave this PC and go to" OpenAI "under your own API key." | Sample studies | CLOUD-03 | 9 | offline |
| 3 | Click "Start analysis" without a key. | Start analysis, Provider Configuration | Without a key nothing is sent. | "Provider Configuration": the key to add is named. | Sample studies | CLOUD-24 | 9 | offline |
| 4 | Open Settings, choose OpenAI, type a made-up key in "API key", click "Show" and "Hide". | API key, Show, Hide | Enter your own key. It is hidden unless you show it. | The typed text shows and hides. | Made-up demo key | CLOUD-04, CLOUD-09 | 12 | offline |
| 5 | Click "Test key". | Test key | Test key asks the provider. Here the network is off. | A message that there is no connection. | Made-up demo key | CLOUD-10, CLOUD-23 | 9 | offline |
| 6 | Click "Save", open Settings again. | Save, A key is stored. Type to replace it. | A saved key is never shown again. | "A key is stored. Type to replace it." | Made-up demo key | CLOUD-08 | 9 | offline |
| 7 | Exit Basira, start it again, open Settings. |  | The key is kept, encrypted by Windows. | The same line: a key is stored. | Made-up demo key | CLOUD-14 | 9 | offline |
| 8 | Type a key with an accented letter and click "Save". | Save, Use at most 512 characters, without accents or other special letters. | A key holds plain letters only. | "Use at most 512 characters, without accents or other special letters." | Bad demo key | CLOUD-12 | 8 | offline |
| 9 | Click "Remove key", then "Save". | Remove key, Save | Remove a key at any time. | The field is empty again. | Stored demo key | CLOUD-13 | 8 | offline |
| 10 | Choose Gemini, Claude and OpenRouter in turn and open "Default model:" for each. | Default model:, Always the newest, All versions | Gemini, Claude and OpenRouter work the same way. | Each has its own key field and model list, with "Always the newest" and "All versions". | None | CLOUD-05, CLOUD-06, CLOUD-07, CLOUD-16 | 20 | offline |
| 11 | In Settings tick "Show advanced settings", open "Custom models", click "Add custom model", fill "Display name", "Model ID" and "Provider", click "Add model". | Show advanced settings, Custom models, Add custom model, Display name, Model ID, Provider, Add model | Add a model that the lists do not hold. | The model is in the table and in the lists. | A made-up model ID | CLOUD-17 | 16 | offline |
| 12 | Click "Add custom model" again, enter an ID with a space, then the same ID as before. | Add custom model, Enter a model ID of 1 to 128 letters, This provider already has a custom model with this ID. | Wrong or doubled entries are refused. | "Enter a model ID of 1 to 128 letters" and "This provider already has a custom model with this ID." | Bad values | CLOUD-19 | 12 | offline |
| 13 | Edit the model, then remove it. | Save | Edit or remove your models. | The table changes; "Save" keeps it. | The custom model | CLOUD-18 | 10 | offline |
| 14 | Add a model of "Other endpoint" with an http address on the internet. | Other endpoint, Enter an https address | Over the internet only an https address is accepted. | "Enter an https address" at the field. | Made-up address | CLOUD-22 | 10 | offline |
| 15 | Enter the stand-in server's address on this PC instead, choose the model, click "Start analysis". | Start analysis | Or use a server of your own that speaks the OpenAI format. | The observation of the stand-in server, marked as simulated. | Stand-in server, model demo, sample studies | CLOUD-21 | 18 | stand-in |
| 16 | Let the stand-in refuse the key and click "Test key". | Test key, refused this key | A refused key gets a plain message. | "refused this key" | Stand-in server, a key with the word refused | CLOUD-23 | 9 | stand-in |
| 17 | Let the stand-in answer slowly, start an analysis and click "Stop". | Stop | Stop ends the request. | The run ends at once. | Stand-in server, model demo-slow | CLOUD-25 | 10 | stand-in |

**Outro:** Shown: Choosing a provider, keeping an API key safe, custom models and what happens when something fails. Next: Analyze images.

**Not filmed:**

- CLOUD-11: The message for a Claude key that covers a whole organization. It needs a real organization key from Anthropic.
- CLOUD-15: The note about a missing protected key store. It happens on Linux only, and no Linux footage is used.
- CLOUD-20: The message at 100 custom models. It needs 100 models entered by hand, and no script can prepare the installed application with them.

## 8. Analyze images

**Intro:** "Analyze images". One image, a sample, a series or a study, described one by one.

| # | Action | Labels | Caption | Must be visible | Data | Rows | s | Needs |
|---|---|---|---|---|---|---|---|---|
| 1 | Open the samples on the axial chest. Choose "This image" in "2. Choose what to analyze" and click "Start analysis". | This image, 2. Choose what to analyze, Start analysis, Observations | Start with one image. The answer is not checked. | One observation under "Observations". | Sample CT, LFM3-VL 2B | ANA-01 | 14 | ollama, model |
| 2 | Click the observation. | Informational note only (unverified): | Every AI text is marked as unverified. | The image number and "Informational note only (unverified):". | Finished run | ANA-16 | 12 | ollama, model |
| 3 | Choose "Quick sample of this series (recommended)" and click "Start analysis". | Quick sample of this series (recommended), Start analysis, images processed | A quick sample sends a few evenly spaced images. | "images processed" counts up; observations appear one by one. | Sample CT | ANA-02, ANA-11 | 18 | ollama, model |
| 4 | Choose "Every image in this series", start, then click "Stop" after a few images. | Every image in this series, Stop | Stop any time. Finished observations stay. | The run ends; the finished cards stay. | Sample CT | ANA-03, ANA-12 | 14 | ollama, model |
| 5 | Open Analyze > "Analyze every series in this study", then stop after a few images with Ctrl+. | Analyze every series in this study | Or send every series of the study. | The count covers all series; Ctrl+. stops. | Sample studies | ANA-04, ANA-12 | 14 | ollama, model |
| 6 | Press Ctrl+W, read the question, click "Cancel". | Cancel, Unsaved work | Observations are not saved: Basira asks before closing. | "Unsaved work"; the observations stay after Cancel. | Finished run | ANA-21 | 8 | ollama, model |
| 7 | Click "Add study context (optional)", type a short note, click "Save", press Ctrl+Enter. | Add study context (optional), Save, Study context added | Add a note for the model. Ctrl+Enter starts the analysis. | "Study context added" in the panel; the run starts. | Synthetic note | ANA-08, ANA-09 | 15 | ollama, model |
| 8 | Choose "Let AI choose the series" and click "Start analysis". Read "AI Planner" and click "Cancel". | Let AI choose the series, Start analysis, AI Planner, Cancel | The AI can suggest the series. You decide. | The suggested series; no image is sent after Cancel. | Sample studies | ANA-05, ANA-06 | 18 | ollama, model |
| 9 | Start it again and confirm the plan. |  | Images are sent only after your yes. | The suggested series are analyzed. | Sample studies | ANA-05 | 12 | ollama, model |
| 10 | With the stand-in server answer the plan with nonsense. | AI Planner | A plan that cannot be used analyzes nothing. | "AI Planner" says why. | Stand-in server, model demo-nonsense | ANA-07 | 9 | stand-in |
| 11 | In Settings > "Analysis" tick "Auto-analyze on open", save, open the phantom folder, click "Not now". | Analysis, Auto-analyze on open, Not now, Analyze this study? | Basira can ask to analyze as soon as a study opens. | "Analyze this study?"; nothing is sent. | Phantom CT. Folder: Chest CT | ANA-10 | 14 | ollama, model, phantom |
| 12 | In the tab set "Delay between slides (ms):" to 3000, save, run a quick sample. | Delay between slides (ms): | Set a pause between two images. | The count stands still between images. | Sample CT | ANA-20 | 12 | ollama, model |
| 13 | Tick "Use representative slices (fast)" and "Use content-aware scoring (skip air/background slices)", save, run a quick sample of the series with blank images. | Use representative slices (fast), Use content-aware scoring (skip air/background slices), Up to | Leave out images that look empty. | Fewer images are sent; "Up to" stands before the number. | Series with blank images. Folder: Series with blank images | ANA-19 | 14 | ollama, model, faulty-data |
| 14 | Tick "Enable AI auto-measurements (approximate)", save, analyze one image. | Enable AI auto-measurements (approximate), Approximate measurements | Sizes from the AI are estimates, not measurements. | The observation holds "Approximate measurements". | Sample CT | ANA-18 | 14 | ollama, model |
| 15 | Choose a cloud provider with a made-up key, open the image with burned-in text. Do not start. | Start analysis | Text drawn into a picture is sent with it. | A warning above "Start analysis". | Synthetic image with burned-in text. Folder: Burned-in text | ANA-17 | 10 | offline, faulty-data |
| 16 | Start a run and quit Ollama. | The analysis stopped. | If a run fails, Basira says why and keeps what is done. | "The analysis stopped." with the reason. | Sample CT | ANA-13 | 12 | ollama, model |
| 17 | With the stand-in server end one answer early and let another spend every token. | The answer was cut off., reached the token limit before it answered | An answer that was cut off says so. | "The answer was cut off." and "reached the token limit before it answered". | Stand-in server, models demo-cut and demo-no-answer | ANA-14, ANA-15 | 14 | stand-in |

**Outro:** Shown: One image, a quick sample, a series, a study, and what the model writes about them. Next: Chat about the study.

## 9. Chat about the study

**Intro:** "Chat about the study". Ask a question, with or without the image on the screen.

| # | Action | Labels | Caption | Must be visible | Data | Rows | s | Needs |
|---|---|---|---|---|---|---|---|---|
| 1 | Open the samples with the local model chosen and click the tab "Chat". | Chat, Chat with AI | Ask the chosen model about the study. | "Chat with AI" and the greeting. | Sample studies | CHAT-01 | 8 | ollama, model |
| 2 | Type a general question in "Ask a question about the images..." and press Enter. | Ask a question about the images... | Without the box ticked, the model sees no image. | The answer is written word by word. | A typed question | CHAT-02 | 18 | ollama, model |
| 3 | Tick "Include the image on screen" and ask what the image shows. | Include the image on screen | Tick the box to send the image on the screen. | A line says that one image will be sent; the answer is marked unverified. | Sample CT | CHAT-03 | 20 | ollama, model |
| 4 | Ask a long question and click "Stop". | Stop, Stopped. | Stop keeps what was written. | "Stopped." | A typed question | CHAT-04 | 12 | ollama, model |
| 5 | Start a quick sample on the Analyze tab, go to Chat and try to send. |  | One answer is written at a time. | A line says why to wait. | Sample CT | CHAT-07 | 12 | ollama, model |
| 6 | Quit Ollama and ask again. Start Ollama. |  | If an answer fails, your question is kept. | The reason under the question. | A typed question | CHAT-05 | 12 | ollama, model |
| 7 | Click "Clear". | Clear | Clear empties the chat. It also ends with the study. | The greeting again. | The conversation | CHAT-06 | 8 | ollama, model |

**Outro:** Shown: Asking a model about the study, with and without the image on the screen. Next: Summary and export.

## 10. Summary and export

**Intro:** "Summary and export". Draft a summary, edit it, export or print it.

| # | Action | Labels | Caption | Must be visible | Data | Rows | s | Needs |
|---|---|---|---|---|---|---|---|---|
| 1 | Open the samples and click the tab "Summary". | Summary, Analyze at least one image first. | A summary needs at least one observation. | "Analyze at least one image first." | Sample studies | SUM-02 | 7 |  |
| 2 | Draw one measurement, run a quick sample, then click "Create summary" and "Stop". | Create summary, Stop, Generating summary... | Stop a summary while it is written. | "Generating summary..." ends. | Sample CT, LFM3-VL 2B | SUM-03 | 14 | ollama, model |
| 3 | Press Ctrl+Shift+S. | Summary | The summary holds the observations and your measurements. | The window "Summary" with the notice and the measurements. | Finished run | SUM-01, SUM-13 | 16 | ollama, model |
| 4 | Type in "Summary text" and move the divider "Editor and preview". | Summary text, Editor and preview | Edit the text and check it in the preview. | The preview follows what you type. | The summary | SUM-05 | 14 |  |
| 5 | Click "Observations", then close the window and click "Open the summary". | Observations, Open the summary | Read every note, and open the summary again. | Each slide's note; your edits are still there. | The summary | SUM-06, SUM-07 | 14 |  |
| 6 | Close the window, click "Create summary" again, click "Cancel", then create and click "Replace". | Create summary, Cancel, Replace, Replace the summary? | Basira asks before your edits are replaced. | "Replace the summary?" | Edited summary | SUM-08 | 14 | ollama, model |
| 7 | Press Ctrl+W, read the question, click "Cancel". | Cancel, Unsaved work | A summary you have not exported is unsaved work. | "Unsaved work" | The summary | SUM-23 | 8 |  |
| 8 | Choose PDF in "Export as:", click "Export", save in Documents, open the file in Edge. | Export as:, Export, Export Complete | Export as PDF. | "Export Complete" with the path; every page has the notice. | The summary | SUM-09, SUM-14 | 18 |  |
| 9 | Export as Word (DOCX) and open the file. |  | Export as a Word document. | The document with the notice. | The summary | SUM-10 | 12 | word-viewer |
| 10 | Export as HTML and open the file. |  | Export as a web page. | The page with the notice. | The summary | SUM-11 | 10 |  |
| 11 | Export as Plain Text and open the file in Notepad. |  | Export as plain text, without pictures. | The text with the notice. | The summary | SUM-12 | 10 |  |
| 12 | Export again under the same name typed without its ending. |  | Basira asks before it replaces a file. | A question before the file is replaced. | Existing file | SUM-15 | 10 |  |
| 13 | Export into a folder you may not write. | Export Failed | A file that cannot be written is reported. | "Export Failed" with the reason. | Folder where writing is denied in its Windows permissions. Folder: No writing here | SUM-16 | 9 | faulty-data |
| 14 | Click "Print preview"; use "Next page", "Last page", "First page", "Previous page" and "Page number". | Print preview, Next page, Last page, First page, Previous page, Page number | See the pages before you print. | The window "Print preview" with pages as in the PDF. | A long summary | SUM-18 | 16 |  |
| 15 | Click "Fit width", "Fit page", "Zoom in", "Zoom out", then "Show facing pages", "Show overview of all pages", "Landscape", "Portrait". | Fit width, Fit page, Zoom in, Zoom out, Show facing pages, Show overview of all pages, Landscape, Portrait | Zoom, fit, and change the view and the paper. | The layout changes with each button. | A long summary | SUM-19, SUM-20 | 18 |  |
| 16 | Click "Print..." and choose 'Microsoft Print to PDF'. | Print... | Print opens the Windows print window. | The system print window with these pages. | A long summary | SUM-21 | 12 |  |
| 17 | With the stand-in server fail a summary. | The summary was not created. | A summary that fails says why. | "The summary was not created." | Stand-in server, model demo-fail | SUM-04 | 9 | stand-in |

**Outro:** Shown: Drafting a summary, editing it, exporting it to four formats and printing it. Next: Settings.

**Not filmed:**

- SUM-17: Export with a full disk. The disk would have to be filled; the test fakes the error.
- SUM-22: A failed print. It needs a printer that fails; the test fakes it.

## 11. Settings

**Intro:** "Settings". Theme, default window, playback speed, providers and keys.

| # | Action | Labels | Caption | Must be visible | Data | Rows | s | Needs |
|---|---|---|---|---|---|---|---|---|
| 1 | Press Ctrl+,. Close it, open it with File > "Settings...". | Settings..., Settings | Open Settings from the File menu or with Ctrl+comma. | The window "Settings". | Sample studies | SET-01 | 9 |  |
| 2 | Tick "Show advanced settings". | Show advanced settings, Custom models, Analysis, Viewer, Summary | Advanced settings add four tabs. | "Custom models", "Analysis", "Viewer" and "Summary" appear. | None | SET-02 | 8 |  |
| 3 | Open "Appearance", choose Dark for "Application theme:", save. Switch back with Ctrl+Shift+L, the View menu and the top bar. Restart. | Appearance, Application theme: | Choose the light or the dark theme. | The whole window changes and stays after a restart. | None | SET-15 | 18 |  |
| 4 | In "Viewer" type 2000 and 500 in "Default window width:" and "level:", save, open the CT file without a window. | Viewer, Default window width:, level: | Set the window for CT files that have none. | The image shows with that window. | CT file without a window. Folder: CT without a window | SET-11 | 14 | faulty-data |
| 5 | Set "Playback speed (images per second):" to 3, save, play; then to 30 and play. | Playback speed (images per second): | Set how fast Play runs. | Slow, then fast playback. | Sample CT | SET-13 | 16 |  |
| 6 | Tick and clear "Show metadata overlay" and save each time. | Show metadata overlay | This box has no effect: nothing is drawn over the image. | The image stays the same. | Sample CT | SET-12 | 9 |  |
| 7 | Change a value and click "Cancel"; change it again and press Esc. | Cancel | Nothing changes until you click Save. | The old value is back. | None | SET-03 | 10 |  |
| 8 | Type 0 in "Playback speed (images per second):" and click "Save". | Playback speed (images per second):, Save | A wrong number is refused where it stands. | A message at the field. | Bad value | SET-05 | 8 |  |
| 9 | In "AI providers" tick "Include the patient's name, ID and birth date in AI requests", save, point at the panel. | AI providers, Include the patient's name, ID and birth date in AI requests | Patient details are sent only if you tick this. It is off. | The panel says that the three are sent. | Synthetic patient data. Folder: Chest CT | SET-06 | 14 | phantom |
| 10 | Open "Analysis", tick "Auto-analyze on open", save, open a study, click "Not now". | Analysis, Auto-analyze on open, Not now, Analyze this study? | Ask to analyze every study you open. | "Analyze this study?" | Sample studies | SET-07 | 12 | ollama, model |
| 11 | Tick "Use representative slices (fast)" and set the percent, minimum and maximum. | Use representative slices (fast) | Set how many images a quick sample holds. | The number in the panel follows. | Sample CT | SET-08 | 14 |  |
| 12 | Point at "Slides per batch:". | Slides per batch: | Slides per batch is saved but has no effect yet. | The field with its value. | None | SET-09 | 6 |  |
| 13 | Choose French in "Summary language:" and set "Max tokens:", save, create a summary. | Summary language:, Max tokens: | Set the language and length of the model's answers. | The summary text of the model is in French. | Sample CT | SET-10 | 14 | ollama, model |
| 14 | Exit Basira, start it again and open Settings. |  | Your settings are kept after a restart. | The same values. | None | SET-14 | 10 |  |
| 15 | Click "Reset to defaults" and "Save". | Reset to defaults, Save | Reset to defaults. Custom models and keys are kept. | The default values and the light theme. | Changed settings | SET-04 | 10 |  |

**Outro:** Shown: Every tab of Settings and what each setting changes. Next: Institute sign-in.

## 12. Institute sign-in

**Intro:** "Institute sign-in". Sign in through the system browser, for institutes that run Basira's servers.

| # | Action | Labels | Caption | Must be visible | Data | Rows | s | Needs |
|---|---|---|---|---|---|---|---|---|
| 1 | Start Basira without server addresses, click "Sign in", read the window, click "Close". | Sign in, Close, None is set up on this computer. | Sign-in is only for institutes with their own servers. | "None is set up on this computer." Nothing is sent. | None | SIGN-01, SIGN-10 | 12 |  |
| 2 | Start Basira with both test addresses and open the start page. | Institute studies, Sign in | With a server set up, the start page offers institute studies. | The card "Institute studies" with "Sign in". | Test servers | SIGN-01 | 9 | test-servers |
| 3 | Click "Sign in"; in the dialog click "Open the browser again" and then "Cancel". | Sign in, Open the browser again, Cancel, Your browser has opened. | Sign-in happens in your browser, never inside Basira. | "Your browser has opened."; then the dialog closes. | Test servers | SIGN-03 | 12 | test-servers |
| 4 | Click "Sign in" and finish in the browser with the test account. | Sign in | Sign in with your institute's account. | Name and role in the top bar. | Test account | SIGN-02 | 16 | test-servers |
| 5 | Look at the card "Institute studies". | Institute studies, Study search is not built yet. | Searching the institute's studies is not built yet. | "Study search is not built yet." | Signed in |  | 7 | test-servers |
| 6 | Open a local study and measure. Leave Basira alone for 15 minutes. | Basira is locked | After 15 minutes without use, Basira locks itself. | "Basira is locked". The wait is cut, and a caption says so. | Sample studies | SIGN-06 | 14 | test-servers |
| 7 | Click "Work on without signing in". | Work on without signing in | Your local study and measurements are still there. | The study as before, signed out. | Sample studies | SIGN-07 | 9 | test-servers |
| 8 | Sign in again, open the name menu, click "Sign out" and confirm. | Sign out | Signing out closes the study and clears Open recent. | The start page; Open recent is empty. | Test account | SIGN-05 | 14 | test-servers |
| 9 | Click "Sign in" and leave the browser page open for five minutes. | Sign in, No answer came from the browser in time., Try again, Close | If no answer comes in five minutes, try again. | "No answer came from the browser in time." with "Try again" and "Close". | Test servers | SIGN-04 | 10 | test-servers |

**Outro:** Shown: Signing in to an institute server, signing out, and the lock after 15 minutes. Next: Privacy.

**Not filmed:**

- SIGN-08: A wrong server address stops the installed application before any window; on Windows nothing appears on the screen. Issue #408.

## 13. Privacy

**Intro:** "Privacy". What is kept, where it is kept and what leaves the PC.

| # | Action | Labels | Caption | Must be visible | Data | Rows | s | Needs |
|---|---|---|---|---|---|---|---|---|
| 1 | Show the start page, then a study: point at the notice in the bottom bar. |  | Basira is not a medical device and not for diagnosis. | The notice on every screen. | Sample studies | PRIV-01 | 10 |  |
| 2 | Open the Analyze tab and point at the disclaimer. | Educational use only. AI output can be wrong and is not a diagnosis. | AI output can be wrong. It is not a diagnosis. | "Educational use only. AI output can be wrong and is not a diagnosis." | Sample studies | PRIV-02 | 9 |  |
| 3 | Switch the network off and open the phantom folder. |  | Opening files needs no network and sends nothing. | The study opens as always. | Phantom CT. Folder: Chest CT | PRIV-03 | 12 | offline, phantom |
| 4 | Choose Ollama and point at its note; choose a cloud provider and point at its note. |  | A local model keeps images here. A cloud provider gets them. | The two notes under the menus. | Sample studies |  | 14 | offline |
| 5 | Open Settings, "AI providers", and point at the box for patient details. | AI providers, Include the patient's name, ID and birth date in AI requests | Name, ID and birth date are not sent unless you say so. | The box "Include the patient's name, ID and birth date in AI requests" is not ticked. | Synthetic patient data | PRIV-04 | 12 |  |
| 6 | In Chat point at "Include the image on screen". | Include the image on screen | Chat sends an image only when you tick the box. | The box is not ticked. | Sample studies |  | 7 |  |
| 7 | Open two folders, exit, start again and open "Open recent". | Open recent | Open recent is forgotten when Basira closes. | The list is empty; no path was written. | Synthetic folders. Folder: Chest CT, Folder with problem files | PRIV-06 | 14 | phantom, faulty-data |
| 8 | Open Help > "About and terms", tab "Disclaimer", then Help > "What's new". | About and terms, Disclaimer, What's new | Read what Basira is for, and its limits. | The disclaimer, and what works today. | None |  | 16 |  |

**Outro:** Shown: What stays on your PC, what can leave it, and what Basira does not do. Next: Update and remove.

**Not filmed:**

- PRIV-05: The page being cut off from the system and the network. It cannot be seen in the application; tests check it.
- PRIV-07: That samples write no file. An absence cannot be shown in a picture; a test checks it.

## 14. Update and remove

**Intro:** "Update and remove". Bring Basira up to date, or take it off the PC.

| # | Action | Labels | Caption | Must be visible | Data | Rows | s | Needs |
|---|---|---|---|---|---|---|---|---|
| 1 | Set the dark theme and store a made-up key. Exit Basira. |  | Note your settings before the update. | Dark theme; a key is stored. | Installed 0.1.0, made-up key |  | 10 | two-installers |
| 2 | Run the installer of the higher version over it and finish. |  | To update, run the newer installer. Close Basira first. | The wizard installs into the same folder. The caption names it a test build. | Test build with a higher version | UPD-01 | 20 | two-installers |
| 3 | Start Basira, open Settings and Help > "About and terms" > "About". | About and terms, About, Version | Your settings stay after the update. | Dark theme, the stored key and the new "Version". | Updated application | UPD-01 | 14 | two-installers |
| 4 | Open Windows Settings > Apps > 'Installed apps', find Basira, choose 'Uninstall', read the first page. |  | Remove Basira from Installed apps. | The page says which folder with your settings and keys stays. | Installed application | UPD-02 | 18 |  |
| 5 | Finish the uninstaller and show the Start menu and desktop. |  | The program and its shortcuts are removed. | No Basira entry and no icon. | Installed application | UPD-02 | 12 |  |
| 6 | In File Explorer type %APPDATA% in the address bar, open and delete the folder Basira. |  | Delete this folder to remove your settings and keys too. | The folder is gone. | User data folder | UPD-03 | 16 |  |

**Outro:** Shown: Updating Basira over the old version and removing it from Windows. This was the last chapter.
