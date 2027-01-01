# Live test

The application is opened on a real screen and used with the real mouse and keyboard, not by test code inside the page. A small script moved the system's pointer and pressed the system's keys; each result was judged from pictures of the window. Synthetic data only. In the first three rounds and in the later Linux rounds a stand-in server on the same PC gave canned answers in place of Ollama and of a custom server. The Windows round with a real model used one. Nothing here says how good its answers are.

| Round | Date | Version | System |
|---|---|---|---|
| Linux 1 ([#344](https://github.com/SamyShaawat/basira/issues/344)) | 2027-01-01 | baa5d35 | Ubuntu, through XWayland |
| Linux 2 ([#344](https://github.com/SamyShaawat/basira/issues/344)) | 2027-01-01 | a9eab1a, short check at 0104315 | Ubuntu, XWayland and Wayland |
| Windows ([#345](https://github.com/SamyShaawat/basira/issues/345)) | 2027-01-01 | 1fcdf24 | Windows 11, 1920 x 1080 at 125 % |
| Windows, real model ([#344](https://github.com/SamyShaawat/basira/issues/344)) | 2027-01-01 | 484c467 | The same PC, graphics card with 4 GB |
| Linux 3 ([#344](https://github.com/SamyShaawat/basira/issues/344)) | 2027-01-01 | 4b3a640 | Ubuntu, XWayland, short check on Wayland |
| Linux 4 ([#344](https://github.com/SamyShaawat/basira/issues/344)) | 2027-01-01 | 4941b6e | Ubuntu, XWayland |

**Result: no fault found in the rounds with the stand-in; one with the real model, [#385](https://github.com/SamyShaawat/basira/issues/385), fixed since.** The details of the Linux rounds are in the comments of #344.

Linux 3 was done after the code was split into smaller parts. Seen with the real mouse: start page, sample studies, scrolling, play and pause, length, angle, oval region, undo and redo, pan, zoom, Fit, Clear, both themes, Ollama stand-in with a quick sample (6 requests, 6 observations), chat with the image, summary, print preview (4 pages), Settings and Local models opened, the warning before unsaved work is lost (right numbers, twice), the folder window of the system, quitting, theme and model kept after a restart. Round 4 covers what was not repeated here (export, DICOMDIR, dropping a folder, downloads, print window). No fault found in the application.

Linux 4 was done to cover what round 3 had left out, with the real mouse, synthetic files and a stand-in for Ollama. Seen: a DICOMDIR opened through the system's file window, with the file that it lists but that is missing named; analysis (2 images, 2 observations; patient and study name in none of the requests) and summary; PDF (2 A4 pages, notice on each) and Word export through the system's save window; the system's print window opened and cancelled, no print job and no message; a model download with progress, then "Installed"; a folder dropped from the file manager, after the question about 2 unsaved observations, with the skipped text file named; quitting with Ctrl+Q. Not done: printing on paper, a real model. No fault found in the application.

## Windows, by feature

The rows follow the [parity table](parity-table.md).

| Feature | What was done | Result |
|---|---|---|
| Main window, menus, Open button | Every menu opened | Works |
| Dividers | Both dragged, both reset with a double click | Works |
| Start page, and the way back | First start, and with a study open; Return to the open study was seen, not clicked | Works |
| Recent list | A folder reopened from it | Works |
| Sample studies | All three studies; fast switching between five series | Works |
| Folder picker | 12 images and one text file | Opens, names the skipped file |
| DICOMDIR picker | A set of 4 images | Works |
| Dropped folder | Dragged from Explorer | Works |
| Failed or empty open | An empty folder; a text file as DICOMDIR | A message each time; the open study stays |
| Series tree, image count, notice | Seen throughout; a study folded and unfolded | Works |
| Tool bar, tooltips, pointer values | Every tool; one tooltip | Works |
| Contrast, pan, zoom, Fit | Drag, middle button, Ctrl and wheel | Works |
| Presets | Lung | W 1500, L -600 |
| Scrolling | Wheel, Up, Down, End, Next, slider | Works |
| Play and pause | Also a click with Measure while playing, 3 times | Pauses and sets the point each time |
| Shortcuts list and keys | List opened; shortcuts used throughout | Works |
| Length, angle, oval region | One of each or more | Works |
| Clear, undo, redo | Undo of a drawing and of Clear | Works |
| Unsaved work | Before opening, with Ctrl+Q and with the window's X | Asks, with the right numbers |
| Themes | Both | Works |
| Provider and model, Test model | Ollama and Custom, against the stand-in | Works |
| Depth | Fast, Balanced and Deep | Works; at most 512, 1024 and 4096 tokens were asked for |
| Analysis choices, destination and count | This image, a quick sample, every image of a series (6) and every series of a study (13 images) | Works |
| AI chooses the series | Plan shown, approved, then stopped | Only the list is sent before the yes |
| Study context | Typed, then seen in the request | Works |
| Missing key | Ctrl+Enter without a key | The hint in the panel, and a message that names Settings |
| Local models | A download from the stand-in | Works |
| Progress, Stop, observations | Stopped once, finished once | The finished part stays |
| Chat | With the image; one answer stopped | Works |
| Summary, editor | Created; a line typed into the text | The line appears in the preview at once |
| Export | PDF, Word, HTML and text through the system's window | All four files checked; the PDF has 4 pages with the 6 images and the notice on each page. The Word file opens in Word 16 without a repair message: 4 pages, 6 pictures, the notice on each page, no page numbers |
| Print preview | Opened, then the system's print window | Cancelled there; nothing printed on paper |
| Provider settings and keys | A made-up key for the stand-in | Accepted; stored encrypted, not found as readable text in the files that could be read |
| Custom models | http to an internet address; an address on this PC | The first is refused with a reason, the second works |
| Patient details box | Off, then on | Off: no name in the requests. On: in the request for the description, and the panel says so |
| Analysis settings | Analyze on open; auto-measurements | Asks first and sends nothing after Not now; each image is sent twice. The other fields were seen, not changed |
| Viewer settings | Playback at 3 images a second; another default window | The speed is used. The samples bring their own window and keep it, as designed; a CT without one was not tried |
| Summary settings | Key images switched off | The summary window then says that no key images go into the export |
| Appearance | Theme and model after a restart | Kept |
| Tour, Welcome, What's new, About | All nine steps; each window opened | Works; the texts of About are still drafts |

![First start](../screenshots/T-2/start.png)
![Length, angle and oval region](../screenshots/T-2/viewer.png)
![Observations](../screenshots/T-2/observations.png)
![Print preview](../screenshots/T-2/print-preview.png)
![Dark theme, and the question before work is lost](../screenshots/T-2/dark.png)

## With a real model, on Windows

LFM3-VL 2B (1.5 GB) in Ollama, with the synthetic sample studies.

| What was done | Result |
|---|---|
| Test model | Works; 9.6 s, loading included |
| Quick sample of a CT series, 6 images | Finished within 30 s |
| Chat with the image on the screen | Works |
| Stop in the chat | The part that was written stays, marked "Stopped." |
| Let AI choose the series | Suggested the axial CT and left out the scout |
| Summary | Created, but between a stray `<notes>` and `</notes>` (#385). With the same words sent straight to the model: 20 of 20 answers. After the fix, tried once in the application: gone |

Whether the descriptions are right was not judged. Other models were not tried.

## Two open questions looked for on Windows

- **An image that stays on "Loading image..." ([#381](https://github.com/SamyShaawat/basira/issues/381)):** not seen. Right after a start in development mode the first image took a few seconds, then came.
- **An empty window after a start ([#383](https://github.com/SamyShaawat/basira/issues/383)):** not seen in 60 starts of the built application, four at a time, each with a new profile (median 0.9 s until the menu was there). The cause is still not known, so this does not prove that it cannot happen on Windows.

## Differences between Windows and Linux

- **Print window:** Windows 11 shows its own, which says "This app doesn't support print preview"; Basira's own preview comes before it. In development its title is "Electron - Print", because the program is electron.exe there. To be checked again with the installer.
- **Folder picker:** the one of Windows shows no files, so a folder of images looks empty in it. A typed path needs Enter twice, or Select Folder.
- **Starting it:** on Linux, Ubuntu needs a sandbox allowance (see the [development guide](../guide/development.md)); Windows needed nothing of that kind.

## Not done on either system

The real cloud providers and their keys, printing on paper, a second screen, a screen reader. A real model was tried on Windows only.
