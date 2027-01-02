---
title: Install on Windows
description: Download, install, update and remove Basira on Windows, without a terminal.
---

## What you need

- A PC with Windows 11, 64-bit.
- No administrator rights: Basira installs for your user only.
- Nothing else to open, view and measure. AI needs [Ollama and a model](site:docs/local-ai/), or [your own key for a provider](site:docs/cloud-ai/).

## Download

1. Open the [Download page](site:download/).
2. Under Windows, choose the file ending in `.exe`.
3. Let your browser save it, usually in your Downloads folder.

<!-- PICTURE from real Windows: the download in the browser -->

## If Windows warns you

The installer is not signed, so Windows does not know who made it and can show "Windows protected your PC". Choose "More info", then "Run anyway". Do this only for a file that you took from the Download page or the project's releases. The Download page says how to check the file's SHA-256 value first.

<!-- PICTURE from real Windows: the SmartScreen warning, before and after "More info" -->

## Install

1. Open File Explorer, go to Downloads and double-click the file.
2. **Terms:** read them and accept to go on.
3. **Folder:** keep the folder that is offered, or choose another.
4. **Shortcuts:** Basira is added to the Start menu. Tick or clear "Create a desktop shortcut".
5. Let it copy the files, then finish.
6. Start Basira from the Start menu or the desktop.

<!-- PICTURE from real Windows: the terms page -->
<!-- PICTURE from real Windows: the folder page -->
<!-- PICTURE from real Windows: the shortcut page -->
<!-- PICTURE from real Windows: the last page -->

Then follow [First start](site:docs/first-start/).

## Update

Basira does not update itself. Download the newer installer and run it: it installs over the one you have. Your settings and saved keys stay.

## Remove

1. Open Windows Settings, then Apps, then Installed apps.
2. Find Basira and choose Uninstall.

Your settings and saved API keys stay in `%APPDATA%\Basira`. Delete that folder too if you want them removed: paste `%APPDATA%` into the address bar of File Explorer, and delete the folder `Basira`.

<!-- PICTURE from real Windows: Installed apps, and the first page of the uninstaller -->
