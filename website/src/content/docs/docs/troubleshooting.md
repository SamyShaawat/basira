---
title: Troubleshooting
description: Downloading, installing, starting, opening studies, AI and export.
---

## Download

- **No button for your system:** Basira is made for Windows 11 and for Ubuntu and other Debian-based systems, 64-bit. There is no version for macOS or phones.
- **A doubt about the file:** compare its SHA-256 value with the one on the [Download page](site:download/). If they differ, delete the file and download it again.

## Installation

- **"Windows protected your PC":** the installer is not signed. See [Install on Windows](site:docs/install-windows/#if-windows-warns-you).
- **Nothing on Ubuntu installs the `.deb`** (for advanced users): open a terminal in the folder with the file and run `sudo apt install ./Basira-*-linux-amd64.deb`. To remove it: `sudo apt remove basira`.

## Starting

- **Ubuntu, nothing happens or a sandbox error:** install the `.deb` package, which sets up what the sandbox needs. Do not start Basira with `--no-sandbox`.

## Opening studies

- **"Skipped files":** the list says why each file was left out. The others are open.
- **"Failed to load DICOMDIR file":** the file is not a DICOMDIR or is damaged. Try File > Open folder on the same disc.
- **A large folder:** one opening looks at no more than 20,000 files; open a smaller folder.
- **"This image cannot be shown.":** that image's data could not be decoded or did not arrive. Other images still open.

## Display

- **The image moved or is too large:** press F to fit it.
- **Too dark or too bright:** use "Auto from image", or the CT presets 1 to 5.
- **A side panel takes too much room:** double-click its bar to put the default width back.
- **A setting is missing:** tick "Show advanced settings".

## Models on your PC

- **"Ollama does not answer. Start it, then try again.":** start Ollama, then choose "Refresh" in Local models.
- **"... is not installed. Open Local models to download it.":** download the model there.
- **Slow answers:** choose a smaller model, the depth "Fast" or a sample instead of every image.

## Cloud providers

- **"Please configure your ... API key in Settings.":** save a key under Settings > AI providers.
- **"... refused your API key. Check it in Settings.":** test the key with "Test key"; make a new one at the provider if needed.
- **A model is missing from the list:** open Settings, so that the list is read again, or add its ID under Custom models.

## Export and printing

- **"The disk is full."** or **"The file could not be written.":** choose another folder or free some space.
- **"The summary could not be printed. Check the printer and try again.":** check the printer, or export to PDF and print that.

## More

Common questions are answered on the [home page](site:#questions).
