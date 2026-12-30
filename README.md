<!-- markdownlint-disable MD033 MD041 -->
<p align="center"><img src="apps/desktop/resources/icon.png" alt="Basira logo" width="96"></p>

<h1 align="center">Basira</h1>

<p align="center">A desktop viewer for CT, MR and X-ray studies on Windows and Linux. Basira is Arabic for "insight".</p>

<p align="center">
  <a href="#features">Features</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="docs/guide/user-guide.md">User guide</a> ·
  <a href="docs/guide/development.md">Development</a> ·
  <a href="#roadmap">Roadmap</a> ·
  <a href="https://github.com/users/SamyShaawat/projects/5">Board</a>
</p>
<!-- markdownlint-enable MD033 MD041 -->

> [!IMPORTANT]
> **Non-Diagnostic Viewer — For Educational & Reference Use Only**
>
> Basira is not a medical device. Use synthetic data only until milestone M10 is complete and the institute has approved real patient data.

![Basira with a synthetic chest CT open and the Analyze panel ready to send a quick sample to a model on this PC](docs/screenshots/M5-10/main-window.png)

| Measurements (taken before the Analyze panel was added) | Dark theme, testing a local model |
|---|---|
| ![A distance line, an angle and an oval region with its mean, standard deviation and area on a synthetic chest CT](docs/screenshots/M3-8/angle-roi.png) | ![The dark theme with the Analyze panel showing a reply being written by a test model](docs/screenshots/R6-1/panel-dark-testing.png) |
| **Local models** | **Question before work is lost** |
| ![The Local models window with Ollama running, listed models to download and an installed model](docs/screenshots/M5-14/local-models-light.png) | ![The question asking whether three unsaved measurements may be discarded](docs/screenshots/M3-7b/question.png) |

## Features

**Open**

- Open a folder, a DICOMDIR, dropped files or the built-in synthetic sample studies.
- Progress with Cancel, a list of skipped files, and the folders and discs of the session under Open recent.
- A guided tour of the main screen in nine steps, from the Tour button, Help, F1 or the start page.

**View**

- Series list with thumbnails; images with the window of their file.
- Scrolling and looped playback.
- Contrast drag, CT window presets, Auto from image, pan, zoom and Fit.
- Pixel position and value under the pointer.
- Side panels resized with the bars beside the image, by mouse or keys.

**Measure**

- Distance, angle and oval region with mean, standard deviation and area.
- Clear, undo and redo, and a question before measurements, observations or a summary are lost.

**AI**

- Download, choose and test a model that runs on this PC with [Ollama](https://ollama.com).
- Or use OpenAI, Gemini, Claude or OpenRouter with your own API key: the pictures and your words then go to that provider.
- The chosen model describes one image, a quick sample, a series or a study, one image at a time.
- Optional study context, progress and Stop. Each observation is marked unverified.
- Optional: a question to analyze after an open, a pause between images, and leaving out empty-looking images of a sample.
- Chat with the chosen model about the open study. The image on screen goes along only when you tick the box.
- Summary of the observations and your measurements, to edit and export as PDF, Word, HTML or text, with a non-diagnostic notice on every page.
- For education only. Tried only with a fake Ollama and fake providers so far.

**Settings**

- Light and dark themes, default window, playback speed and a list of the keyboard shortcuts.
- Cloud provider keys, key test, a list of every model to choose from and your own model IDs.

**Help**

- A welcome dialog at start that offers the guided tour and the sample study.
- What's new, and About and terms (terms, disclaimer, privacy, how to report an issue; draft texts).

The [user guide](docs/guide/user-guide.md) describes how each feature behaves.

## Privacy

- Opened studies are not saved. With a model on this PC, nothing of them leaves this computer.
- With a cloud provider and your API key, the pictures you analyze or attach, the context you type, your chat and, for a summary, the observations and your measurements go to that provider ([ADR 0020](docs/adr/0020-cloud-providers-receive-study-images.md)). No names, identifiers, dates or file names are sent, unless you tick the box for the patient's name, ID and birth date in Settings ([ADR 0022](docs/adr/0022-patient-details-when-ticked.md)); text drawn into a picture is part of it.
- For local AI, Basira asks Ollama at `127.0.0.1:11434` only, when you use Local models, a list of local models, Test model, an analysis, a summary or the chat.
- Nothing is sent until you start an analysis, create a summary, send a question or press Test model. Test model sends nothing of a study.
- A stored key is also used for the key test you start and for the model list. Each holds the key and nothing of a study.
- When you download a model, Ollama fetches it from the internet.
- Stored API keys are encrypted by the operating system. On Linux without a password manager, they are kept only until the application closes.

## Quick start

You need Node 24 or newer and pnpm 10.28.2. From the project root:

```bash
pnpm install   # also downloads Electron
pnpm dev       # or: nx serve basira
```

To try it without files, choose **Open the sample study** on the start page. If Electron does not start on Ubuntu, see [Ubuntu](docs/guide/development.md#ubuntu).

## Roadmap

The first goal is every screen and feature of a recorded reference application, plus sign-in (R1 to R8, and sign-in from M1). The table is in build order, and there are no clinical features yet.

| Step | State | In short |
|---|---|---|
| M0 Foundations | In progress | Desktop isolation, contracts, CI and test stack. Performance baseline waits until after R8 |
| R1 Window and start page | In progress | Window, menus, start page, themes, resizable side panels. Commands without a feature are disabled |
| R2 Open studies | In progress | Folder, DICOMDIR, samples, drop and recent |
| R3 Viewer | In progress | Scrolling, playback, contrast, zoom, pan and pointer values |
| R4 Measurements on the image | In progress | Distance, angle and oval region |
| R5 Settings | In progress | Providers, custom models, viewer and theme. Custom provider for near servers only; administrator limits not built |
| R6 AI analysis | In progress | Analysis with a local or cloud model, with Stop; tried only with fakes. AI series choice with a local model only, auto-measurements not built |
| R7 Chat and summary | In progress | Chat and summary with a local or cloud model, export, print preview and printing included; tried only with fakes and no real printer |
| R8 Tour and help | In progress | Guided tour, welcome dialog, What's new and About and terms, whose texts are drafts |
| M1 Sign-in and study access | In progress | The server checks sign-in and roles; the application cannot sign in yet. Study search and audit not built |
| M2 2D viewer | Planned | The rest of the institute 2D viewer |
| M3 Measurements | Planned | Saved measurements, list and export |
| M4 Multiplanar reconstruction | Planned | Axial, sagittal and coronal planes |
| M5 Orchestrator core | Planned | AI analysis, chat and summary with on-site or local models |
| M6 Guideline retrieval | Planned | Search of guidelines with citations |
| M7 Reports and studies search | Planned | Search of reports and earlier studies |
| M8 Report drafts | Planned | Cited report drafts |
| M9 Image AI models | Planned | Image models on the institute's server |
| M10 Hardening and pilot readiness | Planned | Offline installation and readiness for a pilot |

Release v1.0 is M0 to M5 and is for synthetic data only. Real patient data needs M10 and the institute's approval. The [implementation plan](docs/planning/implementation-plan.md) has the details.

## Architecture

Basira is a desktop application that will join servers in a national institute's data centre, with AI models there or on this PC. The institute's data stays in its systems, and the developers have no access to it. Dashed parts are planned.

```mermaid
flowchart LR
  subgraph PC["This PC"]
    PAGE["Sandboxed page"] <--> MAIN["Main process"]
    MAIN --> IDX["Indexer: reads local files"]
    MAIN --> OL["Ollama"]
  end
  MAIN -->|"with your key: analysis, chat, key test, model list"| CLOUD["Cloud AI providers"]
  MAIN -.-> ORC["Orchestrator"]
  ORC -.-> SYS["Institute systems"]
  classDef planned stroke-dasharray: 5 5
  class ORC,SYS planned
```

See [system architecture](docs/architecture/system-architecture.md).

## Repository layout

| Path | Content |
|---|---|
| `apps/desktop/` | Desktop application |
| [`services/orchestrator/`](services/orchestrator/README.md) | Server (skeleton) |
| `packages/contracts/` | OpenAPI description and the TypeScript types generated from it |
| `docs/` | Guides, analysis, requirements, architecture, plan, tests, workflow and screenshots |
| [`deploy/test-stack/`](docs/slices/M0-6-test-stack.md) | Offline synthetic test stack and instructions |
| `tools/phantom/` | Generator of synthetic CT test data |
| `tools/ci/` | Scripts run by CI |
| `.github/` | CI workflow, issue forms and pull request template |

## Development

Commands from the project root. The [development guide](docs/guide/development.md) has the requirements and details.

```bash
pnpm dev                 # run, applying code changes
pnpm lint
pnpm typecheck
pnpm test                # unit tests
pnpm build
pnpm e2e                 # end-to-end tests in the app
pnpm contracts:generate  # after an API change
pnpm contracts:check
pnpm services:check      # server lint, format, types and tests
pnpm licenses:check      # licences of shipped dependencies
pnpm gate                # all gates
```

## Documentation

- [User guide](docs/guide/user-guide.md) and [development guide](docs/guide/development.md)
- [Documentation index](docs/README.md), [implementation plan](docs/planning/implementation-plan.md) and [changelog](CHANGELOG.md)

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md) and, to report a security or data problem, [SECURITY.md](SECURITY.md).

## Licence

No licence has been granted; all rights reserved.
