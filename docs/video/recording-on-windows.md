# Recording day on Windows

What the recording PC needs for the scenes of [the video script](script.md), and what to do there. Nothing
here has been tried on Windows yet: see [What is not known](#what-is-not-known-until-tried-on-windows).

## 1. Install

| What | Version | From |
|---|---|---|
| Windows 11, screen 1920 x 1080 | | |
| Basira | 0.1.0, the installer | the download page of the website (the install chapter films this) |
| Node.js | 24 (LTS) | <https://nodejs.org/en/download> |
| uv | 0.10.12 | in PowerShell: `irm https://astral.sh/uv/0.10.12/install.ps1 \| iex` |
| The project's files | `dev` | on the project's GitHub page: **Code**, **Download ZIP**, then extract |
| LibreOffice, or another free program that opens DOCX | any | <https://www.libreoffice.org/download> |

No `pnpm install` is needed. uv fetches Python 3.12, numpy 2.5.5 and pydicom 3.0.2 by itself the first time,
so that first run needs the internet.

## 2. A clean desktop

- Make a separate Windows user for the recording, with a neutral name. It has no private files, mail,
  browser history or bookmarks.
- Screen 1920 x 1080, scale 100 %.
- Turn notifications off (**Do not disturb**), and close every other program.
- Empty the desktop and the taskbar of anything private.

## 3. Models (local AI chapters)

Record the local AI chapter **before** downloading anything: its scenes film Ollama's installation and the
downloads.

| Model | Size | How |
|---|---|---|
| LFM3-VL 2B | 1.5 GB | Basira, **Local models**, **Download** |
| Qwen 3.5 2B | 2.7 GB | Basira, **Local models**, **Download** |
| smollm2:135m (text only, for one scene) | 271 MB | `ollama pull smollm2:135m` |

## 4. The two commands

In PowerShell, in the extracted project folder.

**Make the data** (once; about 480 MB in some 35,000 files):

```powershell
node tools/video/make_data.ts C:\BasiraVideo
```

The folder must be new, empty or made by this command, and outside the project. Its folders are the ones the
"Data" column of the script names.

**Start the stand-in servers** (for the scenes that need a stand-in or test servers):

```powershell
node tools/video/stand-ins.ts
```

It prints the model server's address, the model IDs and the variables to set before starting Basira for the
sign-in chapter. Add `--ollama` for the one scene with a cloud model in Ollama, after quitting the real
Ollama from its tray icon. **Ctrl+C** stops everything. The servers listen on this PC only, their answers say
that they are simulated, and they need no real key or account. In the sign-in scenes the browser shows one
page with one button.

Windows may ask whether Node.js may use the network: the servers need no access from outside, so
**Cancel** is enough.

Before the scene "writing is denied", and after it:

```powershell
icacls "C:\BasiraVideo\No writing here" /deny "${env:USERNAME}:(W)"
icacls "C:\BasiraVideo\No writing here" /remove:d "$env:USERNAME"
```

## 5. Back to the starting state

1. Close Basira and stop the stand-ins.
2. Delete `%APPDATA%\Basira` for a new profile (settings, keys, recent list).
3. After the scene that deletes a folder: `node tools/video/make_data.ts C:\BasiraVideo to-delete`.
4. Close the PowerShell window that holds the sign-in variables.

## Encoding target of the published videos

The website serves the videos from GitHub Pages, which allows 1 GB for the whole site. All videos together
stay under 800 MB: about 1.3 Mbit/s on average for the chapters and the full video.

- Files for each chapter: `<id>.mp4`, `<id>.vtt` and a poster picture.
- H.264, `yuv420p`, constant quality with a highest rate, and the index at the start:
  `ffmpeg -i edit.mp4 -c:v libx264 -crf 23 -maxrate 1300k -bufsize 2600k -pix_fmt yuv420p -movflags +faststart <id>.mp4`
- Check on the first real recording that the small text stays readable, and add up the sizes. The numbers are a
  start, not tried.

## What is not known until tried on Windows

- Whether the two commands and the sizes behave as on Linux, and how long the data takes (12 s on Linux;
  Windows' virus scanner can make it much longer).
- Whether **Large study** reads slowly enough to click **Cancel** (3 s on Linux) and whether
  **Very large images** shows "Loading image..." long enough to be seen (about 1.5 s on Linux). If not, the
  numbers in `tools/video/make_data.ts` are raised.
- Whether the linked folder in **Folder with problem files** is reported as a link (it is a junction).
- Whether the `icacls` line makes the export fail.
- The higher-version installer for the update scenes is not made by these commands.

## The tool that moves the mouse and records: the way to try first

Not written and not tried.

- **Finding the controls** without a debugging port (the installed Electron is locked against that): Windows UI
  Automation, the interface screen readers use. Chromium has provided it natively since version 138, and Basira
  runs on a newer one. Start Basira with `--force-renderer-accessibility` so that the page is exposed, find a
  control by its role and name (the script quotes the names), take its rectangle, and move the real mouse there.
  Python with `pywinauto` (`uia` backend) does both.
- **Capturing the screen** at 30 frames a second: FFmpeg's `ddagrab` source (Desktop Duplication, draws the
  mouse pointer):
  `ffmpeg -filter_complex ddagrab=framerate=30,hwdownload,format=bgra -c:v libx264 -crf 18 scene.mp4`
- Sources: [Chrome's note on UI Automation](https://developer.chrome.com/blog/windows-uia-support-update),
  [Electron and accessibility](https://www.electronjs.org/docs/latest/tutorial/accessibility),
  [FFmpeg ddagrab](https://ffmpeg.org/ffmpeg-filters.html#ddagrab).
