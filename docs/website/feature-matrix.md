# Feature matrix

Every feature of Basira that a user can see, read from the code of this repository. It is the source for the guide pages of the website and for the demonstration videos, recorded on Windows 11. **Each chapter is its own video, with its own intro and outro.**

Labels in quotes are the ones in the application. "Guide page" names a page of the website by its title; "Download" is the download page.

## How to read it

| State | Meaning |
|---|---|
| working | Built and does what the row says |
| partial | Built, with a part that is missing or has no effect yet |
| experimental | Built, but what it produces is not validated |
| planned | Not built |

No feature is "simulated" or "disabled" as a whole. The sample study is synthetic data shown by the real application.

**Why AI features are experimental.** No answer of any model, local or cloud, has been checked for medical correctness. Basira shows what the model wrote, marks it as unverified, and is not a medical device. This covers analysis, approximate sizes, chat, summaries and every connection to a provider.

"Checked by" names the end-to-end test of `apps/desktop/e2e` that asserts the result (Playwright runs the real application, mostly on Linux, with fake AI servers), or says that it was seen in the application by hand-written script, or why it was not checked. For installing and removing it names a step of `.github/workflows/package.yml`, which runs on Windows Server and Ubuntu runners. Nothing here was checked for the videos on Windows 11 yet.

## Chapters

| Chapter | Video | Rows |
|---|---|---|
| [`install`](#install) | Download and install | 6 |
| [`first-start`](#first-start) | First start and help | 38 |
| [`studies`](#studies) | Opening and browsing studies | 26 |
| [`viewer`](#viewer) | Viewing images | 21 |
| [`measurements`](#measurements) | Measurements | 13 |
| [`local-ai`](#local-ai) | AI on this computer with Ollama | 13 |
| [`cloud-ai`](#cloud-ai) | Cloud AI and custom models | 25 |
| [`analysis`](#analysis) | Image analysis | 21 |
| [`chat`](#chat) | Study chat | 7 |
| [`summary-export`](#summary-export) | Summaries and exports | 23 |
| [`settings`](#settings) | Settings | 15 |
| [`sign-in`](#sign-in) | Institute sign-in | 10 |
| [`privacy`](#privacy) | Privacy and safety | 7 |
| [`update-remove`](#update-remove) | Update and remove | 3 |

## install

**Download and install.** Recorded: no. Time: none yet.

| ID | Feature | Where | State | Steps to show it | Data | Expected result | Guide page | Chapter | Checked by |
|---|---|---|---|---|---|---|---|---|---|
| INS-01 | Download the Windows installer | Download page, Releases page | working | Open the download page, download the installer | Release 0.1.0 | A file is downloaded | Download | install | `website/tests/data.spec.ts` shows the download page with sample release data; a download of the published file: not checked |
| INS-02 | Windows security warning for an unsigned installer | Windows | experimental | Run the downloaded installer | Installer | Windows may ask before it runs; the guide says how to check the file | Install on Windows | install | not seen yet. That the installer is unsigned: `package.yml`, job `windows`, step "Installer metadata" |
| INS-03 | Installer wizard: terms, folder, shortcut, progress, finish | Installer | experimental | Run the installer and go through each page | Installer | Basira is installed and can start from the last page | Install on Windows | install | not seen yet: the workflow installs silently, which shows no page |
| INS-04 | Choose the installation folder | Installer | working | Change the folder on the wizard page | Installer | Files go to the chosen folder | Install on Windows | install | `package.yml`, job `windows`, step "Install into a chosen folder" (folder given with `/D`); the wizard page: not seen yet |
| INS-05 | Start menu and desktop shortcuts | Installer | working | Tick or clear the desktop shortcut box, finish | Installer | Start menu entry, and a desktop shortcut unless cleared | Install on Windows | install | `package.yml`, job `windows`, steps "Install into a chosen folder" (both made) and "Install again over it" (a removed desktop shortcut stays removed); the box in the wizard: not seen yet |
| INS-06 | Linux package | Releases page | working | Open the package and install it | The package built by the workflow | Basira starts | Install on Ubuntu | install | `package.yml`, job `linux`, steps "Install" and "The installed application, with the AppArmor restriction on"; a graphical package installer: not seen yet |

Running Basira from the source code is a page for developers ("Building from source"), not a feature, and is in no video.

## first-start

**First start and help.** Recorded: no. Time: none yet.

| ID | Feature | Where | State | Steps to show it | Data | Expected result | Guide page | Chapter | Checked by |
|---|---|---|---|---|---|---|---|---|---|
| FIRST-01 | Window with title and notice | Main window | working | Start Basira | Fresh profile | Window "Basira" opens with "Non-Diagnostic Viewer — For Educational & Reference Use Only" | First start | first-start | `launch.spec.ts` "opens a locked-down window with the title and notice" |
| FIRST-02 | Window size and smallest size | Main window | working | Start Basira, shrink the window | Fresh profile | Opens at 1440 × 900; its smallest size is set to 1024 × 700 | Menus and keys | first-start | `launch.spec.ts` "shows the window at its size, with a minimum size" |
| FIRST-03 | One running copy only | Main window | working | Start Basira a second time | Running app | The second one exits; the first window comes forward | Menus and keys | first-start | `launch.spec.ts` "a second launch exits and brings the first window back" |
| FIRST-04 | Welcome window | "Welcome to Basira" | working | Start Basira with a fresh profile | Fresh profile | Buttons "Not now", "Open the sample study", "Start the tour" | First start | first-start | `welcome.spec.ts` "offers the tour at start, and Not now closes it until the next start"; `welcome.spec.ts` "opens the sample study without the tour, and keeps the box" |
| FIRST-05 | Welcome: "Don't show this again" | "Welcome to Basira" | working | Tick the box, close, restart | Fresh profile | The window does not come again | First start | first-start | `welcome.spec.ts` ""Don't show this again" is kept when ${way} closes it, and can be taken back" |
| FIRST-06 | Welcome: "Open the sample study" | "Welcome to Basira" | working | Click the button | Sample study | The samples open without the tour | First start | first-start | `welcome.spec.ts` "opens the sample study without the tour, and keeps the box" |
| FIRST-07 | Welcome comes back after "Reset to defaults" | Settings | working | Settings, "Reset to defaults", "Save", restart | Profile that hid the welcome | The welcome window shows again | First start | first-start | `welcome.spec.ts` "comes back after "Reset to defaults" in Settings" |
| FIRST-08 | Open the welcome window again | Help > "Welcome and tutorial..." | working | Choose the entry | None | The welcome window shows | First start | first-start | `welcome.spec.ts` "over an open study it takes the keys, and loses no measurement unasked" |
| FIRST-09 | Start page | Main window | working | Start Basira, close the welcome | None | Heading "Start by opening a study" with the ways to open | Menus and keys | first-start | `shell.spec.ts` "shows the start page" |
| FIRST-10 | Start page links: "Take the guided tour", "Keyboard shortcuts" | Start page | working | Click each link | None | The tour starts; the shortcuts list opens | First start | first-start | `tour.spec.ts` "starts from the Tour button, the menu, F1 and the start page, and gives the focus back"; `shell.spec.ts` "Keyboard shortcuts opens in three ways, closes in three, and gives the focus back" |
| FIRST-11 | "Return to the open study" | Start page | working | View > "Start page", then click the button | Sample study | The study shows again as before | Menus and keys | first-start | `open.spec.ts` "closes the study, and shows the start page and back" |
| FIRST-12 | Menus and their entries | Menu bar File, View, Analyze, Help | working | Open each menu | None | Only entries that can be used are enabled | Menus and keys | first-start | `shell.spec.ts` "every menu lists its entries, and only what works is enabled" |
| FIRST-13 | Menus by keyboard | Menu bar | working | Alt+F, arrows, Home, End, Esc | None | Menus open, move and close | Menus and keys | first-start | `shell.spec.ts` "works the menus from the keyboard" |
| FIRST-14 | Top bar | Top bar | working | Look at the top bar | Sample study | "Basira", "Open", the study's name, the model button, "Tour", the theme button | Menus and keys | first-start | `shell.spec.ts` "shows the start page"; `tooltips.spec.ts` "says on each control what it does and by which key, in both themes and while playing"; `samples.spec.ts` "each of the five entry points opens the samples" |
| FIRST-15 | Status bar | Bottom of the window | working | Open the samples | Sample study | A status such as "Loaded N images" and the notice | Menus and keys | first-start | `analysis.spec.ts` "shows the observations as recorded, and the image of the one chosen"; `shell.spec.ts` "keeps the notice in view and nothing cut off at both sizes and themes" |
| FIRST-16 | Interactive tour: nine steps | "Interactive tour" | working | Press F1 or "Tour", then "Next" to "Finish" | Sample study (opened by the tour) | Each step marks its control; a status says how to replay | First start | first-start | `tour.spec.ts` "opens the samples and walks nine steps, each on its control, then says how to replay" |
| FIRST-17 | Tour step 1 "Welcome to Basira" | Tour | working | Start the tour | Sample study | Step card "STEP 1 OF 9" | First start | first-start | `tour.spec.ts` "opens the samples and walks nine steps, each on its control, then says how to replay" |
| FIRST-18 | Tour step 2 "Open your scans" | Tour | working | "Next" | Sample study | The "Open" button is marked | First start | first-start | `tour.spec.ts` "opens the samples and walks nine steps, each on its control, then says how to replay" |
| FIRST-19 | Tour step 3 "Pick a series" | Tour | working | "Next" | Sample study | The series list is marked | First start | first-start | `tour.spec.ts` "opens the samples and walks nine steps, each on its control, then says how to replay" |
| FIRST-20 | Tour step 4 "Move through the images" | Tour | working | "Next" | Sample study | The image is marked | First start | first-start | `tour.spec.ts` "opens the samples and walks nine steps, each on its control, then says how to replay" |
| FIRST-21 | Tour step 5 "Measure and adjust contrast" | Tour | working | "Next" | Sample study | The image tools are marked | First start | first-start | `tour.spec.ts` "opens the samples and walks nine steps, each on its control, then says how to replay" |
| FIRST-22 | Tour step 6 "Choose an AI model" | Tour | working | "Next" | Sample study | The model card is marked | First start | first-start | `tour.spec.ts` "opens the samples and walks nine steps, each on its control, then says how to replay" |
| FIRST-23 | Tour step 7 "Choose what to analyze, then start" | Tour | working | "Next" | Sample study | The analysis card is marked | First start | first-start | `tour.spec.ts` "opens the samples and walks nine steps, each on its control, then says how to replay" |
| FIRST-24 | Tour step 8 "Review, ask and summarize" | Tour | working | "Next" | Sample study | The result tabs are marked | First start | first-start | `tour.spec.ts` "opens the samples and walks nine steps, each on its control, then says how to replay" |
| FIRST-25 | Tour step 9 "Replay this tour any time" | Tour | working | "Next", "Finish" | Sample study | The "Tour" button is marked; the tour ends | First start | first-start | `tour.spec.ts` "opens the samples and walks nine steps, each on its control, then says how to replay" |
| FIRST-26 | Tour: "Back", "Skip tour", arrows, Esc | Tour | working | Use the keys and buttons | Sample study | Steps move; Esc ends the tour; nothing else reacts | First start | first-start | `tour.spec.ts` "keeps the keyboard to itself: Esc skips, the arrows go back and on, the rest is inert"; `tour.spec.ts` "starts from the Tour button, the menu, F1 and the start page, and gives the focus back" |
| FIRST-27 | Tour starts from button, menu, F1 and start page | Tour | working | Start it each way | None | The tour opens; focus returns after it | First start | first-start | `tour.spec.ts` "starts from the Tour button, the menu, F1 and the start page, and gives the focus back" |
| FIRST-28 | "What's new" | Help > "What's new" | working | Choose the entry | None | "What's new in Basira": what works, and the notice | Changelog | first-start | `help.spec.ts` "What's new lists what works, with the notice, and Close, Esc and x close it" |
| FIRST-29 | "About and terms": Terms tab | Help | working | Choose the entry | None | The terms and the notice | Safe use and limits | first-start | `help.spec.ts` "About and terms has five tabs of our own words, each with the notice" |
| FIRST-30 | "About and terms": Disclaimer tab | Help | working | Click "Disclaimer" | None | The disclaimer and the notice | Safe use and limits | first-start | `help.spec.ts` "About and terms has five tabs of our own words, each with the notice" |
| FIRST-31 | "About and terms": Privacy tab | Help | working | Click "Privacy" | None | The privacy text | Files and storage | first-start | `help.spec.ts` "About and terms has five tabs of our own words, each with the notice" |
| FIRST-32 | "About and terms": Report an issue tab | Help | partial | Click "Report an issue" | None | The text; no contact address is given | Report a security problem | first-start | `help.spec.ts` "About and terms has five tabs of our own words, each with the notice" |
| FIRST-33 | "About and terms": About tab with version | Help | working | Click "About" | None | "Version" and its number | Releases | first-start | `help.spec.ts` "About and terms has five tabs of our own words, each with the notice" |
| FIRST-34 | Keyboard shortcuts list | Help, Ctrl+/ or start page | working | Open it | None | A list of keys that work; Esc, "Close" or × ("Close dialog") closes it | Menus and keys | first-start | `shell.spec.ts` "the shortcuts list names the keys that work, and no others"; `shell.spec.ts` "Keyboard shortcuts opens in three ways, closes in three, and gives the focus back" |
| FIRST-35 | Exit | File > "Exit", Ctrl+Q | working | Choose "Exit" | None | The application closes | Menus and keys | first-start | `shell.spec.ts` "File > Exit closes the app" |
| FIRST-36 | Tooltips | All buttons | working | Rest the pointer half a second or Tab to a button | None | A box says what it does and its key | Menus and keys | first-start | `tooltips.spec.ts` "says on each control what it does and by which key, in both themes and while playing"; `tooltips.spec.ts` "comes when the pointer has rested half a second, and stays while it is on it or the box"; `tooltips.spec.ts` "comes at once on keyboard focus, and not after a click" |
| FIRST-37 | "Powered by" and the 3S logo on the start page | Start page, at its end | working | Look below the cards, click the logo | None | The company's LinkedIn page opens in the browser; if it cannot, the address is shown | What is Basira? | first-start | `shell.spec.ts` "the start page ends with who it is powered by, and only the logo opens their page"; `shell.spec.ts` "says where to go when the browser cannot be opened for the logo" |
| FIRST-38 | "Powered by" and the 3S logo in About | Help > "About and terms" > "About" | working | Open the tab, click the logo | None | The same page opens | What is Basira? | first-start | `help.spec.ts` "About says who it is powered by under the version, and the logo opens their page" |

## studies

**Opening and browsing studies.** Recorded: no. Time: none yet.

| ID | Feature | Where | State | Steps to show it | Data | Expected result | Guide page | Chapter | Checked by |
|---|---|---|---|---|---|---|---|---|---|
| STUDY-01 | Open the sample study from five places | Start page (two), File, Help > "Open sample study", "Open" button | working | Use any of them | Sample study | Synthetic CT, X-ray and MRI open; the top bar says so | First start | studies | `samples.spec.ts` "each of the five entry points opens the samples" |
| STUDY-02 | Cancel while the samples are prepared | "Sample studies" window | working | Click "Cancel" | Sample study | The open study stays | Opening studies | studies | `samples.spec.ts` "Cancel while preparing keeps the open study, and the window answers" |
| STUDY-03 | Open a folder | Ctrl+O, File > "Open folder...", "Open" button, card "Open a folder" | working | Choose a folder | Synthetic DICOM folder | Series are listed; files are found by content | Opening studies | studies | `open.spec.ts` "opens a nested folder by content and lists its series" |
| STUDY-04 | Open a DICOMDIR | Ctrl+Shift+O, File > "Open DICOMDIR...", card "Open a DICOMDIR" | working | Choose the DICOMDIR file | Synthetic disc folder | The media set opens; no file is changed | Opening studies | studies | `dicomdir.spec.ts` "every entry point opens the media set, and changes no file" |
| STUDY-05 | Drag and drop a folder, files or a DICOMDIR | Main window | working | Drop them on the window | Synthetic DICOM folder | They open | Opening studies | studies | `open.spec.ts` "opens dropped folders and files and never navigates"; `dicomdir.spec.ts` "every entry point opens the media set, and changes no file" |
| STUDY-06 | Progress while reading, with "Cancel" | "Reading files" window | working | Open a large folder, click "Cancel" | Large synthetic folder | Count "N files read"; Cancel keeps the earlier study | Opening studies | studies | `open.spec.ts` "shows progress, and Cancel ends the reading" |
| STUDY-07 | Skipped files are listed with the reason | "Skipped files" window | working | Open a folder with other files in it | Folder with non-DICOM files | "Opened N files. Skipped M files." and the names | Troubleshooting | studies | `open.spec.ts` "lists skipped files by name, and keeps the dialog in hand" |
| STUDY-08 | Reasons for skipping a file | "Skipped files" window | working | Open a folder with broken, doubled and linked files | Faulty synthetic files (Linux for links) | Each file has its reason | Troubleshooting | studies | `open.spec.ts` "names why each file was skipped" |
| STUDY-09 | File limit of one open | "Skipped files" window | working | Open more files than the limit | Over 20,000 files | It says the rest were not examined | Safe use and limits | studies | `open.spec.ts` "says that the rest were not examined at the file limit" |
| STUDY-10 | Nothing to open | "No DICOM Files" window | working | Open a folder without DICOM | Folder of text files | A message says so; the open study stays | Troubleshooting | studies | `open.spec.ts` "says when there is nothing to open"; `open.spec.ts` "cancelled and failed opens keep the open study" |
| STUDY-11 | Damaged or wrong DICOMDIR | "Error" window | working | Open a damaged DICOMDIR | Damaged file | "Failed to load DICOMDIR file. It is not a DICOMDIR or it is damaged." The open study stays | Troubleshooting | studies | `dicomdir.spec.ts` "a damaged or wrong DICOMDIR is an error and keeps the open study" |
| STUDY-12 | Missing and outside references of a DICOMDIR | "Skipped files" window | working | Open a DICOMDIR with a missing file | Faulty media set | The file is named; nothing outside is read | Troubleshooting | studies | `dicomdir.spec.ts` "names absent and outside references, and never serves a file outside" |
| STUDY-13 | Reading stops unexpectedly | "Error" window | working | Cannot be shown by hand | Test only | "Reading the files stopped before it finished. Nothing was opened."; the app keeps working | Troubleshooting | studies | `open.spec.ts` "a crash of the reading process is a message, not a dead app" |
| STUDY-14 | Open recent | File > "Open recent", "Open" button | working | Open two folders, then pick one from the list | Two synthetic folders | The folder or disc opens again; newest first | Opening studies | studies | `recent.spec.ts` "lists folders and discs newest first by name, and opens one again" |
| STUDY-15 | "Clear list" | "Open recent" | working | Choose "Clear list" | Recent entries | The list is empty; it is also empty after a restart | Files and storage | studies | `recent.spec.ts` "Clear list empties the list, and so does a restart" |
| STUDY-16 | A recent folder that is gone | "Open recent" | working | Remove the folder, pick it | Removed folder | An error; the open study stays | Troubleshooting | studies | `recent.spec.ts` "a missing folder or disc, or a failed drop, keeps the open study" |
| STUDY-17 | Close study | File > "Close study", Ctrl+W | working | Choose it | Open study | The start page shows | Opening studies | studies | `open.spec.ts` "closes the study, and shows the start page and back" |
| STUDY-18 | Switch to another study | Any way of opening | working | Open a second study | Two synthetic folders | The first is replaced; window and pan reset, the tool stays | Opening studies | studies | `tools.spec.ts` "resets on return from the start page and for another study, and keeps the tool" |
| STUDY-19 | Unsaved work question | "Unsaved work" window | working | Measure, then open another study | Sample study | "Cancel" keeps everything; "Discard and continue" goes on | Opening studies | studies | `unsaved.spec.ts` "counts all images, and keeps everything at Cancel, Escape and the close button"; `unsaved.spec.ts` "asks before ${name}, only with measurements" |
| STUDY-20 | Question before quitting with unsaved work | "Unsaved work" window | working | Measure, then Ctrl+Q or close the window | Sample study | The app asks before it ends | Opening studies | studies | `unsaved.spec.ts` "asks at ${name}, and ends only after Discard" |
| STUDY-21 | Series list grouped by study | Left panel "Series" | working | Open a study | Sample study | Each series has a thumbnail, name and "MOD · N images" | View and measure | studies | `viewer.spec.ts` "shows the thumbnail of every series of the sample study, the CT mid-chest"; `samples.spec.ts` "each of the five entry points opens the samples" |
| STUDY-22 | Choose a series | Series list | working | Click a series | Sample study | It shows in the viewer | View and measure | studies | `viewer.spec.ts` "shows every series of the sample study, the axial chest first" |
| STUDY-23 | Fold a study's series away | Series list, study heading | working | Click the heading | Sample study | The series of that study are hidden and shown again | View and measure | studies | seen in the application, 2027-01-02 |
| STUDY-24 | Thumbnail that cannot be drawn | Series list | working | Open a series with an unreadable image | Faulty synthetic file | A mark, with the reason in its tooltip | Troubleshooting | studies | `viewer.spec.ts` "says why a thumbnail cannot be drawn, and draws the next one" |
| STUDY-25 | Width of the series list and the AI panel | Bars between the panels | working | Drag a bar, or Tab to it and press Left, Right | Sample study | The width changes; the viewer keeps at least 320 px | Opening studies | studies | `dividers.spec.ts` "both bars are dragged, and take no room from the recorded widths"; `dividers.spec.ts` "Left, Right, Home and End move a bar, and no image"; `dividers.spec.ts` "a panel stops at its limits, and leaves the viewer 320px" |
| STUDY-26 | Default width again | Bars between the panels | working | Double click a bar | Sample study | The default width returns | Opening studies | studies | `dividers.spec.ts` "a double click puts the default width back" |

## viewer

**Viewing images.** Recorded: no. Time: none yet.

| ID | Feature | Where | State | Steps to show it | Data | Expected result | Guide page | Chapter | Checked by |
|---|---|---|---|---|---|---|---|---|---|
| VIEW-01 | Image display from DICOM values | Viewer | working | Open images of several kinds | Synthetic patterns | Grey values follow the file's rescale and window | View and measure | viewer | `viewer.spec.ts` "shows the pattern unsigned, signed with rescale, inverted and without a window" |
| VIEW-02 | Aspect ratio from pixel spacing | Viewer | working | Open an image with unequal spacing, resize | Synthetic image | Shapes keep their true proportion | View and measure | viewer | `viewer.spec.ts` "keeps the aspect ratio of the pixel spacing, and fits again after a resize" |
| VIEW-03 | Next and previous image | Wheel, Up and Down, Home, End, buttons, slider | working | Move through a series | Sample CT | "Image n of N" changes and stops at both ends | View and measure | viewer | `viewer.spec.ts` "moves by wheel, keys, buttons and slider, and stops at both ends" |
| VIEW-04 | Play and pause | Playback bar, Space | working | Press "Play", then "Pause" | Sample CT | About ten images a second, looping | View and measure | viewer | `viewer.spec.ts` "plays at ten images a second, looping, and pauses by button and Space" |
| VIEW-05 | Series of one image | Playback bar | working | Open an X-ray series | Sample study | Nothing to move or play | View and measure | viewer | `viewer.spec.ts` "has nothing to move or play in a series of one image" |
| VIEW-06 | Zoom | Ctrl+wheel | working | Ctrl and wheel over the image | Sample study | Zoom in steps, around the pointer, within limits | View and measure | viewer | `tools.spec.ts` "zooms by 1.1 a notch around the pointer, within limits, and leaves the page alone" |
| VIEW-07 | Pan with the tool | "Pan", P | working | Drag on the image | Sample study | The image moves | View and measure | viewer | `tools.spec.ts` "pans by the distance of the drag, also when it is let go outside" |
| VIEW-08 | Pan with the middle button | Viewer | working | Drag with the middle button, any tool | Sample study | The image moves; the tool stays | View and measure | viewer | `middle.spec.ts` "pans with every tool, and changes neither the tool nor the drawings nor the window" |
| VIEW-09 | "Fit" | Tool bar, F | working | Zoom and pan, then press "Fit" | Sample study | The image fits again with its own contrast | View and measure | viewer | `tools.spec.ts` "keeps the aspect ratio of unequal spacing when zoomed and panned, and Fit restores all" |
| VIEW-10 | "Select" and the readout | Tool bar, Esc | working | Move the pointer over the image | Sample CT | Position and value below the image | View and measure | viewer | `pointer.spec.ts` "reads the pixel under the pointer with spacing ${String(spacing)}, fitted, zoomed and panned" |
| VIEW-11 | Readout of colour images | Below the image | working | Point at a colour image | Synthetic colour image | Three values | View and measure | viewer | `pointer.spec.ts` "reads the three values of a colour image stored as ${photometric}" |
| VIEW-12 | Contrast by drag | "Contrast", C | working | Drag sideways and up or down | Sample CT | "W" and "L" change; the preset shows "Custom" | View and measure | viewer | `tools.spec.ts` "drags the contrast in four directions, and shows Custom" |
| VIEW-13 | CT presets | "Window preset" list, keys 1 to 5 | working | Pick Soft tissue, Lung, Bone, Brain, Liver | Sample CT | The window takes the preset's values | View and measure | viewer | `tools.spec.ts` "applies each CT preset by list and by key, and the file window again" |
| VIEW-14 | Presets on other modalities | "Window preset" list | working | Open an MRI or X-ray series | Sample study | Only "Image default" and "Auto from image" | View and measure | viewer | `tools.spec.ts` "offers only Image default and Auto on ${modality}, where 1 to 5 do nothing" |
| VIEW-15 | "Auto from image" | "Window preset" list | working | Choose it | Synthetic image | The window comes from the image's values | View and measure | viewer | `tools.spec.ts` "takes the Auto window from the 1st to the 99th percentile of the image" |
| VIEW-16 | What is kept while you scroll | Viewer | working | Set window and zoom, scroll, change series | Sample study | Kept in the series; reset for another series | View and measure | viewer | `tools.spec.ts` "keeps window, pan and zoom while scrolling and playing, and resets for another series" |
| VIEW-17 | Window and width text | Playback bar | working | Change the contrast | Sample CT | "W n · L n" shows the current window | View and measure | viewer | `tools.spec.ts` "drags the contrast in four directions, and shows Custom" |
| VIEW-18 | Loading an image | Viewer | working | Open a slow series | Synthetic files | "Loading image..."; it tries again after 30 s | Troubleshooting | viewer | `viewer.spec.ts` "asks the worker again for an image it never answered"; `viewer.spec.ts` "asks for a file again that never came, and ignores the late answer" |
| VIEW-19 | Image that cannot be shown | Viewer | working | Move to a broken image, then on | Faulty synthetic series | A message says why; the next image shows | Troubleshooting | viewer | `viewer.spec.ts` "says why an image cannot be shown, and shows the next one" |
| VIEW-20 | Viewer tool keys | Keyboard | working | Press Esc, P, M, A, R, C | Sample study | The tool changes; a list field keeps its own letter keys | Menus and keys | viewer | `tools.spec.ts` "takes the tool keys from the image, the list, the slider, the preset list and buttons"; `regions.spec.ts` "keeps the three kinds together, the line below of the last, and Clear removes all" |
| VIEW-21 | No text drawn over the image | Viewer | working | Look at the image | Sample study | The image area holds no text; the overlay setting changes nothing in it | What leaves your computer | viewer | `settings.spec.ts` "draws no text on the image, with the metadata overlay on or off" |

## measurements

**Measurements.** Recorded: no. Time: none yet.

| ID | Feature | Where | State | Steps to show it | Data | Expected result | Guide page | Chapter | Checked by |
|---|---|---|---|---|---|---|---|---|---|
| MEAS-01 | Measure a distance | "Measure", M | working | Click two points | Synthetic image with known spacing | A line with its length in mm | View and measure | measurements | `measure.spec.ts` "measures a known length with ${name} spacing, fitted, zoomed and panned" |
| MEAS-02 | Draw a distance by clicks or by drag | "Measure" | working | Click, move, click | Sample CT | Both ways give a line | View and measure | measurements | `measure.spec.ts` "takes the second point of a line: not on the first, onto the image, or by a drag"; `measure.spec.ts` "measures a known length with ${name} spacing, fitted, zoomed and panned" |
| MEAS-03 | Image without pixel spacing | "Measure" | working | Measure on it | Synthetic image | "px (uncalibrated)", never mm | View and measure | measurements | `measure.spec.ts` "shows pixels marked uncalibrated without spacing, and nowhere mm" |
| MEAS-04 | Length at the detector | "Measure" | working | Measure on a projection image | Synthetic X-ray | "mm at detector" | View and measure | measurements | `measure.spec.ts` "marks lengths from Imager Pixel Spacing "at detector"" |
| MEAS-05 | Measure an angle | "Angle", A | working | Click the corner, then one point on each arm | Sample CT | The angle in degrees | View and measure | measurements | `regions.spec.ts` "measures an angle with spacing ${String(spacing)}, fitted and zoomed" |
| MEAS-06 | Oval region statistics | "ROI", R | working | Drag an oval | Sample CT | Mean, deviation and area | View and measure | measurements | `regions.spec.ts` "takes the statistics of an oval region: ${name}" |
| MEAS-07 | No region on colour images | "ROI" | working | Drag on a colour image | Synthetic colour image | "ROI needs a greyscale image." | View and measure | measurements | `regions.spec.ts` "takes no region of a colour image, and says why" |
| MEAS-08 | Drawings stay on their image | Viewer | working | Measure, scroll away and back | Sample CT | Shown only on its own image, while the study is open | View and measure | measurements | `measure.spec.ts` "shows a line only on its own image, and keeps it while the study is open" |
| MEAS-09 | Drawings follow zoom, pan and "Fit" | Viewer | working | Measure, then zoom and pan | Sample CT | The line stays on the same points | View and measure | measurements | `measure.spec.ts` "keeps each line on its image points through zoom, pan, resize and Fit" |
| MEAS-10 | "Clear" | Tool bar | working | Press "Clear" | Image with drawings | All drawings on this image are removed | View and measure | measurements | `regions.spec.ts` "keeps the three kinds together, the line below of the last, and Clear removes all" |
| MEAS-11 | Undo | Ctrl+Z | working | Measure, press Ctrl+Z | Sample CT | The last change is taken back; "Undone" is announced | View and measure | measurements | `undo.spec.ts` "undoes and redoes a measurement of ${name}" |
| MEAS-12 | Redo | Ctrl+Y | working | After undo press Ctrl+Y | Sample CT | The drawing is back; "Redone" is announced | View and measure | measurements | `undo.spec.ts` "steps back and forth through several changes and Clear" |
| MEAS-13 | Redo by Ctrl+Shift+Z | Keyboard | working | After undo press Ctrl+Shift+Z | Sample CT | The drawing is back | Menus and keys | measurements | `undo.spec.ts` "steps back and forth through several changes and Clear" |

## local-ai

**AI on this computer with Ollama.** Recorded: no. Time: none yet.

| ID | Feature | Where | State | Steps to show it | Data | Expected result | Guide page | Chapter | Checked by |
|---|---|---|---|---|---|---|---|---|---|
| LOCAL-01 | Install Ollama | ollama.com/download | working | Install and start Ollama | Ollama installer | Basira finds it at 127.0.0.1:11434 | Models on your PC | local-ai | not checked: outside Basira; tests use a fake Ollama |
| LOCAL-02 | "Local models" window ("Run a model on this PC with Ollama") | Link "Local models...", Settings | working | Open it | Ollama | Status, 12 recommended models, "Other installed models" | Models on your PC | local-ai | `local-models.spec.ts` "shows the window as recorded" |
| LOCAL-03 | Ollama not running | "Local models" window | working | Open it with Ollama stopped | None | It says so and how to get Ollama; "Refresh" tries again | Troubleshooting | local-ai | `local-models.spec.ts` "says that Ollama is not running when nothing answers"; `local-models.spec.ts` "says what it finds at the address" |
| LOCAL-04 | Download page in the browser | "Local models" window | working | Click "ollama.com/download" | None | The browser opens; if it cannot, the address is shown | Models on your PC | local-ai | `local-models.spec.ts` "says what it finds at the address"; `local-models.spec.ts` "says so when the browser cannot be opened" |
| LOCAL-05 | Download a model | "Local models" window | working | Click "Download" | Ollama, internet | Progress with size, speed and time left | Models on your PC | local-ai | `local-models.spec.ts` "downloads with its progress, which stays when the window is closed" |
| LOCAL-06 | Cancel a download | "Local models" window | working | Click "Cancel" | Ollama, internet | The download stops; one runs at a time | Models on your PC | local-ai | `local-models.spec.ts` "downloads one at a time, and Cancel stops it" |
| LOCAL-07 | Failed download | "Local models" window | working | Lose the connection during a download | Ollama | A message says so; "Download" can be used again | Troubleshooting | local-ai | `local-models.spec.ts` "says when a download fails" |
| LOCAL-08 | Use a model | "Use", "Use selected" | working | Click "Use", then "Save" in Settings | Installed model | The panel uses that model | Models on your PC | local-ai | `local-models.spec.ts` "keeps the chosen model with Save, and drops it with Cancel"; `model-test.spec.ts` "keeps one choice for the panel, the top bar and Settings" |
| LOCAL-09 | Check of a model before it is used | "Local models" window | working | Click "Use" on a model that cannot read images | Fake model | A message says why it is not used | Troubleshooting | local-ai | `local-models.spec.ts` "checks a model before it takes it" |
| LOCAL-10 | Models run in Ollama's cloud are left out | "Local models" window | working | Have such a model in Ollama | Fake or real Ollama | It is counted as left out and not offered | What leaves your computer | local-ai | `local-models.spec.ts` "leaves out the models that run in the cloud" |
| LOCAL-11 | Test a local model | "Test model" | working | Click "Test model", "Stop test" | Installed model | It answers with its time, or says why not | Troubleshooting | local-ai | `model-test.spec.ts` "shows the answer as it is written, and what it ends with"; `model-test.spec.ts` "says why a test failed" |
| LOCAL-12 | Local model errors and the way on | Panel, Chat, "Test model" | working | Use a model that is missing, or stop Ollama | No model installed or Ollama stopped | "NAME is not installed. Open Local models to download it." or "Ollama does not answer. Start it, then try again." | Troubleshooting | local-ai | `model-test.spec.ts` "says why a test failed" |
| LOCAL-13 | Privacy note of local AI | Analyze tab, card 1 | working | Choose Ollama | None | "Runs on this PC with Ollama. Images stay on this computer." | AI overview | local-ai | `model-test.spec.ts` "shows the panel beside a study and asks Ollama nothing" |

## cloud-ai

**Cloud AI and custom models.** Recorded: no. Time: none yet.

| ID | Feature | Where | State | Steps to show it | Data | Expected result | Guide page | Chapter | Checked by |
|---|---|---|---|---|---|---|---|---|---|
| CLOUD-01 | Choose provider, model and depth | Card "1. Choose an AI model", "API keys and models..." | working | Choose a provider and a model | None | The provider and model show in the top bar and Settings | AI overview | cloud-ai | `model-test.spec.ts` "keeps one choice for the panel, the top bar and Settings" |
| CLOUD-02 | "Depth": Fast, Balanced, Deep | Card 1 | working | Pick a depth, analyze | Sample study | The picture size and answer length change | Analysis | cloud-ai | `analysis.spec.ts` "bounds the picture and the answer by the depth, with square pixels and no enlarging" |
| CLOUD-03 | Where your data goes | Card 1 | working | Choose a cloud provider | None | A note says that images leave this PC, and to whom | AI overview | cloud-ai | `cloud.spec.ts` "analyzes and chats with ${name}, streamed, with nothing that identifies" |
| CLOUD-04 | OpenAI | Provider list, Settings | experimental | Choose it, add a key, analyze | Own API key, sample study | An answer from OpenAI | Cloud providers and your own server | cloud-ai | `cloud.spec.ts` "analyzes and chats with ${name}, streamed, with nothing that identifies" |
| CLOUD-05 | Gemini | Provider list, Settings | experimental | Same | Own API key, sample study | An answer from Gemini | Cloud providers and your own server | cloud-ai | `cloud.spec.ts` "analyzes and chats with ${name}, streamed, with nothing that identifies" |
| CLOUD-06 | Claude | Provider list, Settings | experimental | Same | Own API key, sample study | An answer from Claude | Cloud providers and your own server | cloud-ai | `cloud.spec.ts` "analyzes and chats with ${name}, streamed, with nothing that identifies" |
| CLOUD-07 | OpenRouter | Provider list, Settings | experimental | Same | Own API key, sample study | An answer through OpenRouter | Cloud providers and your own server | cloud-ai | `cloud.spec.ts` "analyzes and chats with ${name}, streamed, with nothing that identifies" |
| CLOUD-08 | Enter an API key | Settings, "AI providers", "Provider:", "API key" | working | Type the key, "Save" | Demo key | "A key is stored. Type to replace it."; the key is never shown again | Cloud providers and your own server | cloud-ai | `providers.spec.ts` "stores and removes keys at Save only"; `providers.spec.ts` "tests the typed key, or else the stored one, and shows only what is typed" |
| CLOUD-09 | "Show" and "Hide" the typed key | Settings | working | Click "Show" | Demo key | Only the typed text shows | Cloud providers and your own server | cloud-ai | `providers.spec.ts` "tests the typed key, or else the stored one, and shows only what is typed"; `providers.spec.ts` "shows the providers first, as recorded, and works by the keyboard" |
| CLOUD-10 | "Test key" | Settings | working | Click "Test key" | Demo key | "X accepted the key." or why not | Cloud providers and your own server | cloud-ai | `providers.spec.ts` "says in its own words what the answer was, and follows no redirect" |
| CLOUD-11 | Organization key for Claude | Settings | working | Test a key that covers a whole organization | Demo organization key | "This key covers a whole organization. Use a key made for one workspace." | Cloud providers and your own server | cloud-ai | `providers.spec.ts` "says in its own words what the answer was, and follows no redirect" |
| CLOUD-12 | Key with characters that cannot be sent | Settings | working | Type a key with an accent, "Save" | Bad demo key | "Use at most 512 characters, without accents or other special letters." | Cloud providers and your own server | cloud-ai | `providers.spec.ts` "makes no connection without a key" |
| CLOUD-13 | "Remove key" | Settings | working | Click "Remove key", "Save" | Stored key | The key is gone | Cloud providers and your own server | cloud-ai | `providers.spec.ts` "stores and removes keys at Save only" |
| CLOUD-14 | Keys are sealed on disk | Settings | working | Save a key, restart | Demo key | The key is still there and is not on disk as plain text | Cloud providers and your own server | cloud-ai | `providers.spec.ts` "keeps a key over a restart, sealed" |
| CLOUD-15 | No protected key store (Linux) | Settings | working | Save a key on such a system | Linux without a keyring | A message: the key is kept only until Basira closes | Cloud providers and your own server | cloud-ai | `providers.spec.ts` "writes no key without a protected store, and says so" |
| CLOUD-16 | Model lists follow the provider | "Default model:" | working | Save a key, open the list | Own API key | "Always the newest", "All versions", "Also offered by" | AI overview | cloud-ai | `providers.spec.ts` "uses the newest version of the chosen line, and keeps the choice"; `providers.spec.ts` "offers a new family, follows its versions and says when it has gone" |
| CLOUD-17 | Add a custom model | Settings, "Custom models" | working | "Add custom model", fill (see "Model ID examples"), "Add model" | Model ID | The model is offered in the lists | Cloud providers and your own server | cloud-ai | `providers.spec.ts` "adds a custom model in a second window, as recorded, by the keyboard alone" |
| CLOUD-18 | Edit or remove a custom model | "Custom models" tab | working | "Edit" (or "Edit NAME") or "Remove", "Save" | A custom model | The list changes | Cloud providers and your own server | cloud-ai | `providers.spec.ts` "gives a chosen custom model up only when it is removed or moved" |
| CLOUD-19 | Wrong entries in a custom model | Add window | working | Enter a bad ID or a duplicate | Bad values | A message at the field | Troubleshooting | cloud-ai | `providers.spec.ts` "refuses a wrong display name, model ID or duplicate at its field" |
| CLOUD-20 | At most 100 custom models | "Custom models" tab | working | Have 100 models | 100 custom models | "You can add at most 100 custom models." | Safe use and limits | cloud-ai | `providers.spec.ts` "stays readable and in a narrow window with 100 long custom models" |
| CLOUD-21 | Custom server ("Other endpoint") | Custom model window | experimental | Enter an https address, or http in your own network | Own server | Analysis, chat, summary and test use it | Cloud providers and your own server | cloud-ai | `custom.spec.ts` "analyzes, chats, summarizes and tests with a model of the own server" |
| CLOUD-22 | Address rules for a custom server | Custom model window | working | Enter an http address on the internet | Bad address | It is refused | Troubleshooting | cloud-ai | `custom.spec.ts` "takes https anywhere, and http only on this PC or in the own network" |
| CLOUD-23 | Cloud errors and the way on | Panel, Chat, Settings | working | Use a wrong key or no network | Wrong key | A plain message such as "X refused your API key. Check it in Settings." | Cloud providers and your own server | cloud-ai | `cloud.spec.ts` "says so for ${what}, once, and shows nothing of the provider's words"; `cloud.spec.ts` "says that there is no connection" |
| CLOUD-24 | Missing key | "Provider Configuration" window | working | Start an analysis without a key | Sample study | "Please configure your X API key in Settings." | Cloud providers and your own server | cloud-ai | `analysis.spec.ts` "says why at every command with a cloud provider without its key, and sends nothing" |
| CLOUD-25 | "Stop" closes the connection | Panel, Chat, test | working | Click "Stop" | Own API key | The request ends | What leaves your computer | cloud-ai | `cloud.spec.ts` "Stop closes the connection: of an analysis, a chat and a test" |

## analysis

**Image analysis.** Recorded: no. Time: none yet.

| ID | Feature | Where | State | Steps to show it | Data | Expected result | Guide page | Chapter | Checked by |
|---|---|---|---|---|---|---|---|---|---|
| ANA-01 | Analyze this image | Card 2, Analyze menu | experimental | Choose "This image", "Start analysis" | Sample study, a model | One observation | Analysis | analysis | `analysis.spec.ts` "takes each choice, and the numbers of Settings for the sample" |
| ANA-02 | Quick sample of this series | Card "2. Choose what to analyze", menu (recommended) | experimental | Start it | Sample CT, a model | A few spread images are analyzed one by one | Analysis | analysis | `analysis.spec.ts` "sends the sample one image at a time, with the fixed words and nothing else" |
| ANA-03 | Every image in this series | Card 2, menu | experimental | Start it | Sample series, a model | Every image of the series is sent, one at a time | Analysis | analysis | `analysis.spec.ts` "takes each choice, and the numbers of Settings for the sample" |
| ANA-04 | Every series in this study | Card 2, menu | experimental | Start it | Sample study, a model | All series are analyzed | Analysis | analysis | `analysis.spec.ts` "takes each choice, and the numbers of Settings for the sample" |
| ANA-05 | Let AI choose the series | Card 2, menu | experimental | Choose it, read "AI Planner", "Start analysis" | Sample study, a model | The suggested series are shown before images are sent | Analysis | analysis | `plan.spec.ts` "shows the list, sends only it, and sends images after the yes" |
| ANA-06 | Say no to the AI's plan | "AI Planner" window | working | Click "Cancel" or press Esc | Sample study, a model | No image is sent | Analysis | analysis | `plan.spec.ts` "sends no image after a no, and closes with Escape too" |
| ANA-07 | Plan that cannot be used | "AI Planner" window | working | Needs a model that answers wrongly | Fake model | It says why; nothing is analyzed | Analysis | analysis | `plan.spec.ts` "analyzes nothing after an answer with ${name}" |
| ANA-08 | "Add study context" | Card 2, Analyze menu "Add study context..." | working | Type in "Enter any additional context or notes for the AI (optional):", "Save", start | Synthetic note | The note goes with the request as data | Analysis | analysis | `analysis.spec.ts` "adds study context as recorded, and sends it as data" |
| ANA-09 | "Start analysis" by menu and Ctrl+Enter | Menu, card, keys | working | Press Ctrl+Enter | Sample study, a model | The run starts with the current choice | Menus and keys | analysis | `analysis.spec.ts` "starts from the menu with that choice, and by the keys with the current one" |
| ANA-10 | Question after opening a study | "Analyze this study?" | working | Open a study with "Auto-analyze on open" ticked | Sample study | "Not now" or "Start analysis"; nothing is sent before yes | Settings | analysis | `analysis.spec.ts` "asks after an open, and sends nothing before the yes" |
| ANA-11 | Progress of a run | Progress card, status bar | working | Start a run | Sample series | "N of M images processed" | Analysis | analysis | `analysis.spec.ts` "sends the sample one image at a time, with the fixed words and nothing else" |
| ANA-12 | "Stop" or Ctrl+. | Card, Analyze menu "Stop analysis" | working | Stop a run | Sample series | Finished observations stay | Analysis | analysis | `analysis.spec.ts` "keeps what is finished at Stop and drops the rest, in each phase" |
| ANA-13 | Run failure | Observations | working | Stop the model server during a run | A model | "The analysis stopped." with the reason | Troubleshooting | analysis | `analysis.spec.ts` "says why a run failed, and keeps what is finished" |
| ANA-14 | Token limit reached before an answer | Panel | working | Needs a model that spends all tokens | A model | "NAME reached the token limit before it answered. Raise \"Max tokens\" in Settings." | Troubleshooting | analysis | not checked: no test asserts it and the case was not produced |
| ANA-15 | An answer that was cut off | Observations, Chat | working | Needs a model that stops early | A model | "The answer was cut off." | AI overview | analysis | `analysis.spec.ts` "shows the observations as recorded, and the image of the one chosen"; `chat.spec.ts` "says why an answer failed, and keeps the question" |
| ANA-16 | Observations list | Tab "Observations (N)" | experimental | Click a card | Finished run | The image number and "Informational note only (unverified):" | Analysis | analysis | `analysis.spec.ts` "shows the observations as recorded, and the image of the one chosen" |
| ANA-17 | Warning for text drawn into images | Card 2 | working | Choose a cloud provider | Synthetic image with burned-in text flag | A warning that it is sent | What leaves your computer | analysis | `analysis.spec.ts` "warns before text in the pictures may be sent" |
| ANA-18 | Approximate sizes by the AI | Settings, "Enable AI auto-measurements (approximate)" | experimental | Tick it, analyze | Sample study, a model | Sizes marked as the model's estimates | AI overview | analysis | `estimates.spec.ts` "off, sends one request; on, two with the same picture, the first answer fenced" |
| ANA-19 | Skip empty-looking images | "Use content-aware scoring (skip air/background slices)", "Content score threshold:" | working | Tick it, run a quick sample | Synthetic series with blank images | Blank images are left out; if all are blank: "Every image of the sample looks empty. Lower the content score threshold in Settings." | Analysis | analysis | `analysis.spec.ts` "skips the images of a quick sample that look empty" |
| ANA-20 | Wait between images | Settings, "Delay between slides (ms):" | working | Set it, run | Sample series | A pause between images | Settings | analysis | `analysis.spec.ts` "pauses between two images, not before the first and not after the last" |
| ANA-21 | Warn before observations are lost | "Unsaved work" | working | Open another study after a run | Finished run | The app asks first | Opening studies | analysis | `analysis.spec.ts` "asks before observations or a run are lost" |

## chat

**Study chat.** Recorded: no. Time: none yet.

| ID | Feature | Where | State | Steps to show it | Data | Expected result | Guide page | Chapter | Checked by |
|---|---|---|---|---|---|---|---|---|---|
| CHAT-01 | Chat greeting and field | Tab "Chat" | experimental | Open the tab | Open study | "Chat with AI" and the greeting | Chat, summary and export | chat | `chat.spec.ts` "shows the tab as recorded, and asks Ollama nothing" |
| CHAT-02 | Ask a question | Chat | experimental | Type in "Ask a question about the images...", press Enter | A model | The answer appears as it is written | Chat, summary and export | chat | `chat.spec.ts` "asks, shows the answer as it is written, and sends the history" |
| CHAT-03 | "Include the image on screen" | Chat | experimental | Tick it, ask | Sample study, a model | The image goes with the last question | Chat, summary and export | chat | `chat.spec.ts` "sends the image on screen with the last question only, when ticked" |
| CHAT-04 | "Stop" an answer | Chat | working | Click "Stop" | A model | "Stopped."; what was written stays | Chat, summary and export | chat | `chat.spec.ts` "stops at each point, and keeps what is written" |
| CHAT-05 | Answer failure | Chat | working | Stop the model server, ask | None | The reason shows; the question is kept | Troubleshooting | chat | `chat.spec.ts` "says why an answer failed, and keeps the question" |
| CHAT-06 | "Clear" the chat | Chat | working | Click "Clear" | Some questions | The conversation is empty; it also ends with the study | Chat, summary and export | chat | `chat.spec.ts` "goes on elsewhere, counts as unsaved work and ends with Clear or its study" |
| CHAT-07 | One AI job at a time | Chat and Analyze | working | Ask during an analysis | Running analysis | A line says why to wait | Chat, summary and export | chat | `chat.spec.ts` "runs one answer at a time, and says why the others wait" |

## summary-export

**Summaries and exports.** Recorded: no. Time: none yet.

| ID | Feature | Where | State | Steps to show it | Data | Expected result | Guide page | Chapter | Checked by |
|---|---|---|---|---|---|---|---|---|---|
| SUM-01 | "Create summary" | Tab "Summary" ("Create an educational summary"), Ctrl+Shift+S, menu | experimental | Analyze, then click it | Finished run | A summary window opens with the notice | Chat, summary and export | summary-export | `summary.spec.ts` "sends the notes with slide numbers only, and appends measurements and disclaimer" |
| SUM-02 | Summary greyed until analyzed | Tab "Summary" | working | Open the tab before a run | Open study | "Analyze at least one image first." | Chat, summary and export | summary-export | `summary.spec.ts` "the tab is greyed as recorded until there is an observation, and asks Ollama nothing" |
| SUM-03 | "Stop" a summary | Summary card | working | Click "Stop" | A model | "Generating summary..." ends; the earlier summary stays | Chat, summary and export | summary-export | `summary.spec.ts` "shows the card while it writes, holds the other answers, and Stop keeps the earlier one" |
| SUM-04 | Summary failure | Summary tab | working | Use a failing model | Fake model | "The summary was not created." with the reason | Troubleshooting | summary-export | `summary.spec.ts` "says why when it fails or answers nothing, and keeps the earlier one" |
| SUM-05 | Edit and preview | "Summary" window | working | Type in "Summary text"; move "Editor and preview" | A summary | The preview follows what you type; the divider moves | Chat, summary and export | summary-export | `summary.spec.ts` "the window keeps edits, moves its divider and shows the observations" |
| SUM-06 | Observations tab of the window | "Summary" window | working | Click "Observations" ("All observations") | A summary | Each slide's full note | Chat, summary and export | summary-export | `summary.spec.ts` "the window keeps edits, moves its divider and shows the observations" |
| SUM-07 | "Open the summary" again | Summary tab | working | Close the window, click it | A summary | The same summary, with your edits | Chat, summary and export | summary-export | `summary.spec.ts` "the window keeps edits, moves its divider and shows the observations" |
| SUM-08 | Replace an edited summary | "Replace the summary?" | working | Edit, create again | Edited summary | "Cancel" keeps it; "Replace" makes a new one | Chat, summary and export | summary-export | `summary.spec.ts` "asks before a new summary replaces edits that were not exported" |
| SUM-09 | Export as PDF | "Export as:" PDF, "Export" | working | Choose a place in the save window | A summary | A PDF; each page with the notice and its number | Chat, summary and export | summary-export | `summary.spec.ts` "writes a PDF of A4 pages, each with the notice and its number" |
| SUM-10 | Export as Word (DOCX) | "Export as:" | working | Same | A summary | A Word file with the notice | Chat, summary and export | summary-export | `summary.spec.ts` "asks the system where to save and writes text, HTML and Word with the notice" |
| SUM-11 | Export as HTML | "Export as:" | working | Same | A summary | An HTML file with the notice | Chat, summary and export | summary-export | `summary.spec.ts` "asks the system where to save and writes text, HTML and Word with the notice" |
| SUM-12 | Export as Plain Text | "Export as:" | working | Same | A summary | A text file; no images | Chat, summary and export | summary-export | `summary.spec.ts` "asks the system where to save and writes text, HTML and Word with the notice" |
| SUM-13 | Measurements and key images in the summary | Settings, "Include measurements in summary", "Include key images in summary" | working | Tick the two boxes | Sample study with drawings | They are added to the summary and export | Chat, summary and export | summary-export | `summary.spec.ts` "sends the notes with slide numbers only, and appends measurements and disclaimer"; `summary.spec.ts` "asks the system where to save and writes text, HTML and Word with the notice"; `summary.spec.ts` "takes language, tokens and the two boxes from Settings, and cleared drawings are gone" |
| SUM-14 | "Export Complete" shows the path | Message window | working | Export | A summary | "Summary exported to:" and the path | Troubleshooting | summary-export | `summary.spec.ts` "asks the system where to save and writes text, HTML and Word with the notice" |
| SUM-15 | Replace an existing file | Save window, "Export Summary" | working | Save under a name without its ending that exists | A file with that name | It asks before replacing | Troubleshooting | summary-export | `summary.spec.ts` "asks before it replaces a file under a name that the save dialog did not see" |
| SUM-16 | Export failed | "Export Failed" | working | Save to a folder you may not write | Locked folder | The reason; no half file | Troubleshooting | summary-export | `summary.spec.ts` "says why a file could not be written, and writes no half file" |
| SUM-17 | Disk full during export | "Export Failed" | working | Export with no space left | Not made by hand; the test fakes the error | "The disk is full."; no half file | Troubleshooting | summary-export | `summary.spec.ts` "says why a file could not be written, and writes no half file" |
| SUM-18 | "Print preview": pages | Window "Print preview": "First page", "Previous page", "Page number", "Next page", "Last page" | working | Click "Print preview", move between pages | A summary | Pages as in the PDF | Chat, summary and export | summary-export | `print.spec.ts` "moves between the pages by its buttons, the page box and scrolling"; `print.spec.ts` "gives the system the pages of the preview, upright and landscape" |
| SUM-19 | Preview zoom and fit | Print preview | working | "Fit width", "Fit page", "Zoom out", "Zoom", "Zoom in" | A summary | The page size changes | Chat, summary and export | summary-export | `print.spec.ts` "zooms by tenths, by the list and to the width, and keeps the page" |
| SUM-20 | Preview views and orientation | Print preview | working | "Show single page", "Show facing pages", "Show overview of all pages", "Portrait", "Landscape" | A long summary | The layout changes | Chat, summary and export | summary-export | `print.spec.ts` "shows facing pages, an overview of all, and landscape pages" |
| SUM-21 | "Print..." | Print preview | working | Click it | A printer | The system print window opens with these pages | Chat, summary and export | summary-export | `print.spec.ts` "gives the system the pages of the preview, upright and landscape" |
| SUM-22 | Printing failed | "Print Failed" | working | Print with no working printer | Fake failure | "The summary could not be printed." in a "Print Failed" window | Troubleshooting | summary-export | `print.spec.ts` "asks one print window at a time, takes its Cancel, and says when printing failed" |
| SUM-23 | Unsaved summary warning | "Unsaved work" | working | Close the study before export | A summary | The app asks first | Chat, summary and export | summary-export | `summary.spec.ts` "is unsaved work until it is exported, again after an edit, and ends with the study" |

## settings

**Settings.** Recorded: no. Time: none yet.

| ID | Feature | Where | State | Steps to show it | Data | Expected result | Guide page | Chapter | Checked by |
|---|---|---|---|---|---|---|---|---|---|
| SET-01 | Open Settings | File > "Settings...", Ctrl+,, model button | working | Open it | None | Window "Settings" | Settings | settings | `settings.spec.ts` "opens by menu and key, with and without a study, and gives the focus back" |
| SET-02 | "Show advanced settings" | Settings | working | Tick it | None | Tabs "Custom models", "Analysis", "Viewer", "Summary" appear | Settings | settings | `settings.spec.ts` "shows the Viewer tab with advanced settings, and moves between tabs by the arrows" |
| SET-03 | "Save", "Cancel", Esc, × | Settings | working | Change a value, cancel | None | Nothing changes before "Save" | Settings | settings | `settings.spec.ts` "changes nothing before Save, and nothing at Cancel, Escape and the close button" |
| SET-04 | "Reset to defaults" | Settings | working | Click it, "Save" | Changed settings | Defaults return; custom models are kept | Settings | settings | `settings.spec.ts` "fills every field with the defaults, which still need Save"; `providers.spec.ts` "keeps custom models over a restart and a reset, and reads damaged ones as none" |
| SET-05 | Wrong values | Number fields | working | Type an out of range number, "Save" | Bad value | A message at the field | Settings | settings | `settings.spec.ts` "refuses an empty or out of range value at its field" |
| SET-06 | Patient's name, ID and birth date in AI requests | "AI providers", "Privacy" | working | Tick it, analyze | Synthetic patient data | Only then are the three sent; off by default | What leaves your computer | settings | `patient.spec.ts` "sends none of the three unless the box is ticked, and all three when it is" |
| SET-07 | "Auto-analyze on open" | "Analysis" tab | working | Tick, "Save", open a study | Sample study | The question "Analyze this study?" | Settings | settings | `analysis.spec.ts` "asks after an open, and sends nothing before the yes" |
| SET-08 | "Use representative slices (fast)" and its numbers | "Analysis" tab | working | Tick, set percent, min, max | Sample series | The sample size follows | Analysis | settings | `analysis.spec.ts` "takes each choice, and the numbers of Settings for the sample" |
| SET-09 | "Slides per batch:" | "Analysis" tab | partial | Change it | None | Saved; "has no effect yet" | Settings | settings | `settings.spec.ts` "greys the sample fields without representative slices, and keeps their values"; `settings.spec.ts` "keeps the Analysis and Summary values over a restart, and reads what is damaged or old" |
| SET-10 | "Summary language:" and "Max tokens:" | "Analysis" tab | working | Choose and save | A model | The request asks for that language and length | Settings | settings | `summary.spec.ts` "takes language, tokens and the two boxes from Settings, and cleared drawings are gone"; `settings.spec.ts` "keeps the Analysis and Summary values over a restart, and reads what is damaged or old" |
| SET-11 | "Default window width:" and "level:" | "Viewer" tab | working | Change, "Save" | CT file without a window | That window is used | View and measure | settings | `settings.spec.ts` "gives a CT image without a usable window the default one, also its thumbnail" |
| SET-12 | "Show metadata overlay" | "Viewer" tab | partial | Tick or clear it | None | Saved; draws nothing on the image | Settings | settings | `settings.spec.ts` "draws no text on the image, with the metadata overlay on or off"; `settings.spec.ts` "keeps the settings over a restart, and reads damaged storage as defaults" |
| SET-13 | "Playback speed (images per second):" | "Viewer" tab | working | Set it, "Save", play | Sample CT | Playback follows | View and measure | settings | `settings.spec.ts` "plays at ${speed} images a second when that is set" |
| SET-14 | Settings are kept after a restart | Settings | working | Save, restart | None | The same values | Files and storage | settings | `settings.spec.ts` "keeps the settings over a restart, and reads damaged storage as defaults" |
| SET-15 | Light and dark theme | "Appearance" ("Color theme", "Application theme:"), View menu, Ctrl+Shift+L, top bar | working | Switch | None | The whole window changes; kept after restart | Settings | settings | `shell.spec.ts` "changes the theme and keeps it after a restart" |

Settings described in other chapters, also shown in this video:

- "Provider:": CLOUD-01
- "Default model:": CLOUD-16; for Ollama, LOCAL-08
- "API key": CLOUD-08; "Show" and "Hide": CLOUD-09; "Test key": CLOUD-10; "Remove key": CLOUD-13
- Keys: messages and storage: CLOUD-11, CLOUD-12, CLOUD-14, CLOUD-15
- "Local models...": LOCAL-02
- Custom models: CLOUD-17 to CLOUD-22
- "Enable AI auto-measurements (approximate)": ANA-18
- "Use content-aware scoring (skip air/background slices)" and "Content score threshold:": ANA-19
- "Delay between slides (ms):": ANA-20
- "Include measurements in summary" and "Include key images in summary": SUM-13
- "Reset to defaults" brings the welcome window back: FIRST-07

## sign-in

**Institute sign-in.** Recorded: no. Time: none yet.

| ID | Feature | Where | State | Steps to show it | Data | Expected result | Guide page | Chapter | Checked by |
|---|---|---|---|---|---|---|---|---|---|
| SIGN-01 | "Sign in" button | Top bar, card "Institute studies" | working | Start with and without both server addresses | Test server for the card | The button always shows; the card only with both addresses | Signing in | sign-in | `sign-in.spec.ts` "follows the wireframe: words, focus, keys and where the focus returns"; `sign-in.spec.ts` "has the button, says that no server is set up, and sends nothing" |
| SIGN-02 | Sign in through the browser | "Sign in" window | working | Click "Sign in", finish in the browser | Test account | Name and role show in the top bar | Signing in | sign-in | `sign-in.spec.ts` "signs in with PKCE and a fresh password, and shows the name and role" |
| SIGN-03 | Open the browser again, or cancel | "Sign in" window | working | Use the two buttons | Test server | The same request opens again; "Cancel" stops | Signing in | sign-in | `sign-in.spec.ts` "opens the same request again, and says when no browser opens"; `sign-in.spec.ts` "ignores the browser once the wait was cancelled" |
| SIGN-04 | Sign-in refused or no answer | "Sign in" window | working | Wait 5 minutes in the browser step | Test server | The reason, "Try again", "Close" | Troubleshooting | sign-in | `sign-in.spec.ts` "stops waiting after five minutes"; `sign-in.spec.ts` "follows the wireframe: words, focus, keys and where the focus returns" |
| SIGN-05 | "Sign out" | Name menu | working | Choose it | Signed in | The study closes and the recent list is cleared | Files and storage | sign-in | `lock.spec.ts` "signs out: the study closes, the recent list goes, and the servers are told" |
| SIGN-06 | Lock after 15 minutes without use | "Basira is locked" | working | Wait 15 minutes | Signed in | Only the lock shows; "Sign in again" or "Work on without signing in" | Files and storage | sign-in | `lock.spec.ts` "locks after 15 minutes without use, not after 14"; `lock.spec.ts` "leaves nothing but the lock to see or to use" |
| SIGN-07 | Work on without signing in | Lock window | working | Choose it | Local study open | The local study shows again | Files and storage | sign-in | `lock.spec.ts` "keeps the local study for the way on without signing in" |
| SIGN-08 | Wrong server address at start | Start of the app | working | Set a server address that holds a user name and password | Bad variable | The app stops before a window and names the setting | Troubleshooting | sign-in | `server.spec.ts` "in ${name} stops the app before any window" |
| SIGN-09 | Search the institute's studies | Card "Institute studies" | planned | Sign in, look at the card | Signed in | "Study search is not built yet." | Roadmap | sign-in | `sign-in.spec.ts` "signs in with PKCE and a fresh password, and shows the name and role" |
| SIGN-10 | "Sign in" without an institute server | "Sign in" window | working | Click "Sign in" with no server set up | None | The window says that none is set up; nothing is sent | Signing in | sign-in | `sign-in.spec.ts` "has the button, says that no server is set up, and sends nothing" |

Recording this chapter needs the test servers, except SIGN-01 and SIGN-10, which show without them.

## privacy

**Privacy and safety.** Recorded: no. Time: none yet.

| ID | Feature | Where | State | Steps to show it | Data | Expected result | Guide page | Chapter | Checked by |
|---|---|---|---|---|---|---|---|---|---|
| PRIV-01 | Notice always in view | Bottom bar, start page | working | Look at any screen | None | The notice shows on the start page, at both window sizes and themes | Safe use and limits | privacy | `shell.spec.ts` "keeps the notice in view and nothing cut off at both sizes and themes" |
| PRIV-02 | AI disclaimer | Analyze tab | working | Open the panel | None | "Educational use only. AI output can be wrong and is not a diagnosis." | AI overview | privacy | `model-test.spec.ts` "shows the panel beside a study and asks Ollama nothing" |
| PRIV-03 | Opening local files sends nothing | Network | working | Open files | Synthetic folder | No connection is made | What leaves your computer | privacy | `open.spec.ts` "opening and reading files connects nowhere" |
| PRIV-04 | AI requests carry no identifiers by default | AI requests | working | Analyze with a cloud model | Synthetic patient data | No name, path, date or ID | What leaves your computer | privacy | `analysis.spec.ts` "sends no name, path, date or identifier of the study"; `cloud.spec.ts` "analyzes and chats with ${name}, streamed, with nothing that identifies" |
| PRIV-05 | The page is cut off from the system and the network | Security | working | Not visible in the app | Test only | The page has no Node and reaches no server | How Basira is built | privacy | `isolation.spec.ts` "SP-01: the page has no Node and reaches no server" |
| PRIV-06 | No recent path or name on disk | Disk | working | Use "Open recent", look at the profile | Synthetic folder | No path or name is written | Files and storage | privacy | `recent.spec.ts` "writes no path or name to disk, and gives the page no path" |
| PRIV-07 | Samples write no file | Disk | working | Open the samples | Sample study | No file is written | Safe use and limits | privacy | `samples.spec.ts` "writes no file of the samples and connects nowhere" |

## update-remove

**Update and remove.** Recorded: no. Time: none yet.

| ID | Feature | Where | State | Steps to show it | Data | Expected result | Guide page | Chapter | Checked by |
|---|---|---|---|---|---|---|---|---|---|
| UPD-01 | Update to a new version | Installer | working | Run a newer installer | Two releases | Settings and keys stay | Install on Windows | update-remove | `package.yml`, job `windows`, step "Install again over it": the same version over itself, a setting stays; keys, a newer version and Linux: not checked |
| UPD-02 | Uninstall | Windows "Installed apps" | working | Remove Basira | Installed app | The program is removed | Install on Windows | update-remove | `package.yml`, job `windows`, step "Uninstall" and job `linux`, step "Removal"; "Installed apps" and the uninstaller's page: not seen yet |
| UPD-03 | Delete your data after removal | User data folder | experimental | Delete the folder by hand | Installed app | Settings and keys are gone | Files and storage | update-remove | `package.yml`, job `windows`, step "Uninstall" shows that the folder stays; deleting it: not seen yet |
