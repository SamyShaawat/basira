<!-- markdownlint-disable MD033 MD041 -->
<p align="center"><img src="apps/desktop/resources/icon.png" alt="Basira logo" width="96"></p>

<h1 align="center">Basira</h1>

<p align="center">A desktop viewer for CT, MR and X-ray studies that can ask an AI model to describe them, for learning. Basira is Arabic for "insight".</p>

<p align="center">
  <img src="https://img.shields.io/badge/platforms-Windows%20%7C%20Linux-blue" alt="Platforms: Windows and Linux"> <img src="https://img.shields.io/badge/Electron-45-47848f" alt="Electron 45"> <img src="https://img.shields.io/badge/TypeScript-6.0-3178c6" alt="TypeScript 6.0">
</p>

<p align="center">
  <a href="#features">Features</a> · <a href="#ai-providers-and-privacy">Privacy</a> · <a href="#quick-start">Quick start</a> ·
  <a href="docs/guide/user-guide.md">User guide</a> · <a href="docs/guide/development.md">Development</a> · <a href="docs/planning/roadmap.md">Roadmap</a>
</p>

<p align="center"><img src="docs/screenshots/readme/demo.gif" width="840" alt="Animation: the sample chest CT is opened, scrolled and measured, a model describes six slices, and a summary is made"></p>

<p align="center">Powered by <a href="https://www.linkedin.com/company/smart-scientific-solutions-3s/"><img src="apps/desktop/src/renderer/3s-logo.webp" width="48" height="48" alt="Smart Scientific Solutions (3S) on LinkedIn"></a></p>
<!-- markdownlint-enable MD033 MD041 -->

> [!IMPORTANT]
> **Non-Diagnostic Viewer — For Educational & Reference Use Only**
>
> Basira is not a medical device. Use synthetic data only.

## What it does

Basira is for students and others who learn to read medical images. You open a study, look through it and measure it. A model on your PC, or a cloud model under your own key, can describe what it sees, answer questions and draft a summary. Its text is marked unverified and is not a diagnosis.

It has been tried by hand with one real model on a PC (LFM3-VL 2B in Ollama) and synthetic images; how good the descriptions are was not judged. It has not been tried with a real cloud provider or with real patient data. The tests use fake providers and synthetic studies.

## Features

**Open**

- A folder, a DICOMDIR, dropped files or the built-in synthetic sample studies (chest CT, chest X-ray, brain MR).
- Progress with Cancel, a list of skipped files, and Open recent for the session.

**View**

- Series list with thumbnails, scrolling and looped playback.
- Contrast drag, CT window presets, Auto from image, pan, zoom and Fit.
- Pixel position and value under the pointer, and resizable side panels.

**Measure**

- Distance, angle and oval region with mean, standard deviation and area.
- Clear, undo and redo, and a question before unsaved work is lost.

**Institute sign-in** (for institutes that run their own Basira servers)

- The "Sign in" button is always there; without servers set up it only says so.
- Sign in through the system browser, sign out, and a lock after 15 minutes away that keeps your local study. Finding the institute's studies is not built yet.

**AI analysis**

- One image, a quick sample, a series or a whole study, with progress and Stop.
- Let the model choose the series; you approve its plan first.
- Depth levels, optional study context, a pause between images, and leaving out empty-looking images.
- An optional question to analyze when a study opens.
- Optional AI auto-measurements: approximate sizes asked of the model, marked as estimates.
- Download, choose and test Ollama models inside the application.

**Chat and summary**

- Chat about the open study; the image on screen goes along only when you tick the box.
- A summary of the observations and your measurements, which you can edit.
- Export as PDF, Word, HTML or text, print preview and printing, with a non-diagnostic notice on every page.

**Settings and help**

- Light and dark themes, default window, playback speed and the keyboard shortcuts.
- Provider keys with a key test, model lists that follow the providers, and your own model IDs.
- A guided tour of the main screen, a welcome dialog, What's new, and About and terms.

| | |
|---|---|
| ![Chest CT with a distance, an angle and an oval region measured](docs/screenshots/readme/measure.png) | ![Six AI observations listed beside the CT slice, one of them opened](docs/screenshots/readme/observations.png) |
| Viewer with measurements | AI observations, one per image |
| ![Print preview of a summary on four pages with the analyzed images](docs/screenshots/readme/print-preview.png) | ![Chat in the dark theme with a question and an answer about the slice](docs/screenshots/readme/chat-dark.png) |
| Print preview of the summary | Chat, dark theme |
| ![Settings with the OpenAI provider, its key field, model list and privacy box](docs/screenshots/readme/settings.png) | ![Start page with the guided tour, the sample study and the ways to open files](docs/screenshots/readme/start.png) |
| Provider settings | Start page |

The AI answers in these pictures are canned text from a test model. The [user guide](docs/guide/user-guide.md) describes how each feature behaves.

## AI providers and privacy

| Provider | Where the images go | Needs a key |
|---|---|---|
| Ollama | They stay on this PC | No |
| OpenAI | To OpenAI | Yes |
| Google Gemini | To Google | Yes |
| Anthropic Claude | To Anthropic | Yes |
| OpenRouter | To OpenRouter and a model host it picks, asked not to collect data | Yes |
| Custom server | To your server: any https address, or http on this PC or in your private network | Optional |

- A provider gets the pictures you analyze or attach, the context you type, your chat and, for a summary, the observations and measurements.
- When the AI chooses the series, the chosen provider also gets the list of series: modality, description and number of images. Descriptions are free text and can hold names.
- Identifiers, dates, file names and paths are not sent. The patient's name, ID and birth date go only while you tick their box in Settings. Text drawn into a picture is part of the picture.
- Nothing of a study is sent until you start an analysis, ask in Chat or create a summary.
- API keys are encrypted by the operating system. On Linux without a password manager they last only until the application closes.

Details are in the [decision records](docs/adr/README.md).

## Quick start

Download Basira from the [download page](https://samyshaawat.github.io/basira/download/) or the [Releases page](https://github.com/SamyShaawat/basira/releases): a Windows installer and a `.deb` package, both 64-bit. The installers are not signed, so Windows warns about an unknown publisher; the download page says how to check your file. [TERMS.txt](TERMS.txt) allows use for education and reference.

Install Basira, start it and choose **Open the sample study**.

### Run from source

For developers. You need Git, Node 24 or newer and pnpm 10.28.2.

```bash
git clone https://github.com/SamyShaawat/basira.git
cd basira
npm install -g nx@24.2.1   # once
pnpm install               # also downloads Electron
nx serve basira
```

Without the global install, `npx nx serve basira` works too. If Electron does not start on Ubuntu, see [Ubuntu](docs/guide/development.md#ubuntu). The [development guide](docs/guide/development.md#packaging) says how the installers are built.

## How it is built

```mermaid
flowchart LR
  subgraph PC["This PC"]
    PAGE["Sandboxed page"] <--> MAIN["Main process"]
    MAIN --> IDX["Indexer: reads files"]
    MAIN -->|"pictures and words"| OL["Ollama"]
  end
  MAIN -->|"pictures and words, with your key"| CLOUD["Chosen cloud provider"]
  MAIN -->|"pictures and words"| OWN["Your own server"]
  MAIN -.-> ORC["Institute server"]
  classDef planned stroke-dasharray: 5 5
  class ORC planned
```

- The page is sandboxed, with context isolation and no Node.
- Only the main process holds keys and talks to providers.
- A separate process reads the files, and main accepts a call only from its own page with the expected arguments.
- End-to-end tests drive the real application, on Windows and Linux in CI.
- Design choices are written down as [decision records](docs/adr/README.md). See also the [system architecture](docs/architecture/system-architecture.md).

## Project status

The viewer and the AI features above work today with synthetic data. There are no clinical features.

- Next: finding and opening the institute's studies after sign-in, which the application does not do yet.
- Later: multiplanar reconstruction, guideline retrieval, report search and drafts, and a pilot with real data after the institute's approval.
- Dashed parts of the diagram are planned. The [roadmap](docs/planning/roadmap.md) has every step and its state.

## Documentation, contributing, security and licence

- [Documentation index](docs/README.md), [user guide](docs/guide/user-guide.md), [development guide](docs/guide/development.md) and [changelog](CHANGELOG.md).
- [CONTRIBUTING.md](CONTRIBUTING.md) for changes, [SECURITY.md](SECURITY.md) to report a security or data problem.
- [LICENSE](LICENSE): all rights reserved. Basira is not open source; nobody may use, copy or change it without written permission, except that the installers come with [terms](TERMS.txt) that allow use for education and reference. Third-party parts keep their own licences.
