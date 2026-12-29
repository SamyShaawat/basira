# Basira

Basira (Arabic for "insight") is a desktop viewer for medical scans (CT, MR and X-ray) on Windows and Linux. Today it opens studies from this computer and shows their images, with scrolling, playback, contrast presets, zoom, pan and measurements of distance, angle and oval region, and it has a local AI model, run by Ollama on this PC, describe the images of a series one by one, for education only; chat and summaries come next.

Non-Diagnostic Viewer — For Educational & Reference Use Only

## What it is

A desktop application for Windows and Linux, joined to servers in a national institute's data centre, where an AI orchestrator queries the institute's own systems with models that run there by default, or with a model on the user's own PC (planned). No study data goes to a cloud AI provider. The institute's data stays in those systems, and the developers have no access to it.

## Run it

You need Node 24 or newer and pnpm 10.28.2. From the project root:

```bash
pnpm install   # also downloads Electron
nx serve basira
```

`nx serve basira` needs `npm install -g nx` once; `npx nx serve basira` or `pnpm dev` work without it. Code changes then show without a restart: interface changes update in place, preload changes reload the window, and main process changes relaunch it, which closes the open study. After dependencies change, stop it, run `pnpm install` and start it again.

On Linux the app started this way also writes `~/.local/share/applications/io.github.samyshaawat.Basira.desktop` and a copy of the logo in `~/.local/share/io.github.samyshaawat.Basira/` (both under `XDG_DATA_HOME` if set) so that the dock and the overview show the logo; delete that file and that folder to remove them.

![Basira in the light theme with the synthetic sample studies open: the series of a chest CT, a chest X-ray and a brain MR on the left, each with a small picture of its middle image, an axial CT image of the chest in the middle, a tool bar and a playback bar, on the right the Analyze panel with the provider Ollama, the model Qwen 3.5 2B and the depth Balanced, under it the second card with Quick sample of this series, the link Add study context, the button Start analysis and the line that 6 images will be sent to Ollama on this PC, and a status bar with the non-diagnostic notice](docs/screenshots/M5-10/main-window.png)

Today the application can open a folder (File > Open folder, Ctrl+O), a media set through its DICOMDIR (Ctrl+Shift+O) or files and folders dropped on the window, and the built-in synthetic sample studies, list their studies and series, each series with a thumbnail of its middle image, and show the images of the selected series, each with its file's own window; a CT image whose file has none takes the default window, 400/40 unless changed. The wheel, the Up, Down, Home and End keys, Previous, Next and the slider move through them, and Play or Space plays them in a loop, at 10 images a second unless changed. The Contrast tool changes window and level by dragging; CT has the presets Soft tissue, Lung, Bone, Brain and Liver (keys 1 to 5), and every image has Auto from image. Pan moves the image, Ctrl+wheel zooms around the pointer and Fit puts window, zoom and position back. The Measure tool (M) draws distance lines, in millimetres when the file gives the pixel spacing, marked "at detector" or "uncalibrated" otherwise; The Angle tool (A) takes three clicks, and ROI (R) draws an oval and gives the mean, standard deviation and area of its pixels, in HU on CT with rescale values. Measurements last while the study is open and Clear removes those of the image on the screen; Ctrl+Z undoes and Ctrl+Y redoes a measurement or Clear on that image. Before the study is closed, another is opened or the application ends, it asks whether the measurements and observations may be discarded. The line under the image shows the pixel position and value under the pointer. Settings (Ctrl+,) holds the AI provider. With Ollama on this PC, the Local models window shows whether Ollama runs and what is installed, downloads one of twelve listed models with progress and cancel, and chooses a model after checking that it runs on this PC and reads images; Ollama fetches the download from the internet, and study data goes to it only when you start an analysis. Beside an open study the Analyze panel chooses the provider and model; Test model sends a model on this PC one short message with nothing of the study and shows the reply as it is written, with Stop, and for a cloud provider it only tests the stored key. Start analysis, the Analyze menu or Ctrl+Enter sends a model on this PC the rendered pictures of the chosen images one at a time, with a fixed request for a description and the study context you may type: this image, a quick sample of the series (the default), every image of the series or every series of the study, at the depth Fast, Balanced or Deep. No DICOM file, name, identifier or path is sent, and nothing is sent to a cloud provider; before pictures that may hold text drawn into them a note says so. The progress shows with Stop, each image gives an observation marked unverified in the Observations tab, and choosing one shows its full text and its image; observations last while the study is open. The button in the top bar names the model and opens Settings. For a cloud provider (OpenAI, Gemini, Claude or OpenRouter) it holds its default model and an API key that you can test (the newest version of the chosen model that the provider lists for your key is used, and new model families are offered). Settings also holds the light or dark theme and, with the advanced settings shown, your own models by their ID, the default window, the playback speed, the recorded "Show metadata overlay" box (nothing is drawn over the image, on or off) and the options for analysis and summaries (Analysis and Summary tabs), of which an analysis uses the representative slices and max tokens and the rest is kept for later; all settings are kept on this computer, the API keys encrypted by the operating system (on Linux without a password manager only until the application closes). A folder or disc of this session can be opened again (Open recent). It has the menus, the start page, the status bar, light and dark themes and a list of the keyboard shortcuts that work (Ctrl+/). Nothing opened is saved: Basira asks Ollama, at 127.0.0.1:11434, only when you use the Local models window, Test model or an analysis, and the only requests to a cloud provider are the key test you start (in Settings or with Test model) and, for a provider with a stored key, its model list (when Settings is opened and the list is a day old, or after you save a key); each holds the key and nothing of a study. If Electron does not start on Ubuntu, see the [skeleton notes](docs/slices/M0-1-desktop-skeleton.md#linux-sandbox).

## Status

No clinical features yet.

The first goal is every screen and feature of a recorded reference application, plus sign-in (R1 to R8, and sign-in from M1). The table is in build order.

| Step | State | What works |
|---|---|---|
| M0 Foundations | In progress | Isolated desktop window, server health call, API contracts and CI for both applications. The synthetic test stack runs in Docker. Seven synthetic transfer syntaxes render in the codec test. The performance baseline waits until after R1 to R8 |
| R1 Window and start page | In progress | Menus, top bar, start page, status bar, light and dark themes, the keyboard shortcuts list and Exit. Commands whose features do not exist yet are disabled |
| R2 Open studies from this computer | In progress | Open a folder, a DICOMDIR or the synthetic sample studies, or drop files, progress with Cancel, the list of skipped files, the series list with thumbnails, and the folders and discs of the session under Open recent |
| R3 Viewer | In progress | The images of a series, fitted, with the file's window, scrolling by wheel, keys, buttons and slider, and playback at the speed set (10 images a second by default), the Select, Pan and Contrast tools, window presets, zoom and Fit, and the position and value under the pointer |
| R4 Measurements on the image | In progress | Distance, angle and oval region, Clear, undo and redo, and a question before work is lost. Rectangle and probe are not built |
| R5 Settings | In progress | The Settings window with the AI providers tab (four cloud providers, models that keep themselves up to date, stored API keys and a key test), the Custom models tab (your own models by display name and ID, offered as defaults), the Analysis and Summary tabs (stored and checked; an analysis uses the representative slices and max tokens), the Viewer tab (default window, playback speed, the metadata overlay box, which draws nothing, as recorded) the Appearance tab (theme) and Ollama with the Local models window, all kept over a restart, with Reset to defaults. A custom provider and administrator limits are not built |
| R6 AI analysis | In progress | The Analyze panel beside the viewer: provider, model and depth, Test model, and the analysis of a series or study by a model on this PC, with study context, progress, Stop and observations. Tried only with a fake Ollama. Letting AI choose the series and auto-measurements are not built |
| R7 Chat and summary | Planned | |
| R8 Tour and help | Planned | |

After R1 to R8, the institute work that is left:

| Milestone | State |
|---|---|
| M1 Sign-in and study access | Planned |
| M2 2D viewer | Planned |
| M3 Measurements | Planned |
| M4 Multiplanar reconstruction | Planned |
| M5 Orchestrator core | Planned |
| M6 Guideline retrieval | Planned |
| M7 Reports and studies search | Planned |
| M8 Report drafts | Planned |
| M9 Image AI models | Planned |
| M10 Hardening and pilot readiness | Planned |

Release v1.0 is M0 to M5 and is for synthetic data only. Real patient data needs M10 and the institute's approval.

## Planned capabilities

- Sign in with the institute's identity, find and open studies, or open local files for the session.
- A 2D viewer, measurements and multiplanar reconstruction (MPR).
- AI analysis of a series and chat about the open patient, with on-site models or a model on this PC.
- A summary that you edit and export.
- Search of guidelines, reports and earlier studies, cited report drafts and image AI models.
- Audit of access and AI actions, and offline installation.
- Settings for cloud AI providers: a key can be stored and tested and the model list is read with it. Nothing of a study is sent to a provider; one can be selected, but no analysis, chat or summary runs with it ([ADR 0019](docs/adr/0019-no-study-data-to-ai-providers.md)).

The [implementation plan](docs/planning/implementation-plan.md) has the details.

## Repository layout

| Path | Content |
|---|---|
| `apps/desktop/` | Desktop application |
| [`services/orchestrator/`](services/orchestrator/README.md) | Server (skeleton) |
| `packages/contracts/` | OpenAPI description and the TypeScript types generated from it |
| `docs/` | Analysis, requirements, architecture, plan, test plan, workflow and benchmark screenshots |
| [`deploy/test-stack/`](docs/slices/M0-6-test-stack.md) | Offline synthetic test stack and instructions |
| `tools/phantom/` | Generator of synthetic CT test data |
| `tools/ci/` | Scripts run by CI |
| `.github/` | CI workflow, issue forms and pull request template |

## Develop

Needs Node 24 or newer, pnpm 10.28.2 and, for desktop end-to-end tests, the server and the contracts, [uv](https://docs.astral.sh/uv/).

Desktop application, from the project root:

```bash
pnpm install     # see Run it
# Cache test-only encoders before pnpm e2e or pnpm gate
uv run --python 3.12 --no-project --with-requirements tools/phantom/codec-requirements.txt python -c "import imagecodecs, numpy, pydicom"
nx serve basira  # run, applying code changes; see Run it
pnpm dev         # the same
pnpm lint
pnpm typecheck
pnpm test        # unit tests
pnpm build
pnpm e2e         # builds, then runs the end-to-end tests in the app
```

The desktop reads two optional variables. Each is an `https` address, or `http` on `127.0.0.1`, `localhost` or `[::1]`, without a user name or password; anything else stops the app.

| Variable | Server |
|---|---|
| `BASIRA_ORCHESTRATOR_URL` | The orchestrator |
| `BASIRA_IDENTITY_PROVIDER_URL` | The identity provider (allowed, not used yet) |

The desktop disables proxy discovery and scripts. For HTTPS, set `HTTPS_PROXY` (or `https_proxy`) to one HTTP or HTTPS proxy address without credentials. An empty value selects direct connections. When unset, Windows uses the current user's manual Internet Settings proxy for HTTPS. Linux uses direct connections. Loopback stays direct. System bypass lists and proxy authentication are unsupported. See [ADR 0016](docs/adr/0016-fixed-desktop-proxy.md).

API contracts, from the project root:

```bash
pnpm contracts:generate  # after an API change
pnpm contracts:check     # fails if packages/contracts differs from the server
```

Server, in `services/orchestrator` (settings and how to run it are in [its README](services/orchestrator/README.md)):

```bash
uv sync --locked
uv run ruff check
uv run ruff format --check
uv run mypy
uv run pytest
```

All gates of both applications, from the project root:

```bash
pnpm gate            # everything below and the tests above
pnpm services:check  # server lint, format, types and tests
pnpm licenses:check  # licences of shipped dependencies
```

CI runs on pull requests into `dev` only.

## Synthetic test data

From the project root, into a new directory outside the repository:

```bash
uv run --no-project --with pydicom --with numpy python tools/phantom/make_phantom.py <OUT>
```

Geometry and ground truth are in [tools/phantom/README.md](tools/phantom/README.md). Never commit DICOM files, generated ones included.

## Links

- [Implementation plan](docs/planning/implementation-plan.md)
- [Documentation index](docs/README.md) and [changelog](CHANGELOG.md)
- [Contributing](CONTRIBUTING.md)
- [Security](SECURITY.md): how to report a security or data problem
- [Project board](https://github.com/users/SamyShaawat/projects/5)

## Licence

No licence has been granted; all rights reserved.
