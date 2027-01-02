# Development guide

The rules for changes are in [CONTRIBUTING.md](../../CONTRIBUTING.md) and the [delivery workflow](../process/workflow.md).

## Requirements

- Node 24 or newer and pnpm 10.28.2.
- [uv](https://docs.astral.sh/uv/) for desktop end-to-end tests, the server and the contracts.

## Repository layout

| Path | Content |
|---|---|
| `apps/desktop/` | Desktop application |
| [`services/orchestrator/`](../../services/orchestrator/README.md) | Server (skeleton) |
| `packages/contracts/` | OpenAPI description and the TypeScript types generated from it |
| `website/` | Website: Home, Demo, Download and documentation |
| `docs/` | Guides, analysis, requirements, architecture, plan, tests, workflow and screenshots |
| [`deploy/test-stack/`](../../deploy/test-stack/) | Offline synthetic test stack and instructions |
| `tools/phantom/` | Generator of synthetic CT test data |
| `tools/ci/` | Scripts run by CI |
| `.github/` | CI workflow, issue forms and pull request template |

## Run

From the project root:

```bash
pnpm install     # also downloads Electron
nx serve basira  # run, applying code changes
pnpm dev         # the same
```

`nx serve basira` needs `npm install -g nx@24.2.1` once. `npx nx serve basira` and `pnpm dev` work without it.

Code changes show without a restart:

- Interface changes update in place.
- Preload changes reload the window.
- Main process changes relaunch the application, which closes the open study.
- After dependencies change, stop it, run `pnpm install` and start it again.

## Linux launcher files

On Linux, the application started this way also writes two things, so that the dock and the overview show the logo:

- `~/.local/share/applications/io.github.samyshaawat.Basira.desktop`
- a copy of the logo in `~/.local/share/io.github.samyshaawat.Basira/`

Both are under `XDG_DATA_HOME` if it is set. Delete that file and that folder to remove them. A launcher file that Basira did not write is left alone.

## Ubuntu

Electron started from source can stop with a sandbox error, because Ubuntu restricts unprivileged user namespaces. The fix is an AppArmor profile or a setuid `chrome-sandbox`, set up by the machine's administrator. The installed `.deb` package brings its own profile. Do not use `--no-sandbox`.

## Environment variables

The desktop reads two optional variables. Each is an `https` address, or `http` on `127.0.0.1`, `localhost` or `[::1]`, without a user name or password. Anything else, and an `HTTPS_PROXY` that is not valid, stops the application with a box that names the variable, never its value.

| Variable | Server |
|---|---|
| `BASIRA_ORCHESTRATOR_URL` | The orchestrator |
| `BASIRA_IDENTITY_PROVIDER_URL` | The identity provider's issuer, for Keycloak `https://<host>/realms/<realm>` |

Sign-in works only when both are set; otherwise "Sign in" says that no server is set up. The identity provider needs a public client `basira-desktop` with the authorization code flow, PKCE S256 and the redirect address `http://127.0.0.1/*`.

## Proxy

The desktop disables proxy discovery and scripts.

- For HTTPS, set `HTTPS_PROXY` (or `https_proxy`) to one HTTP or HTTPS proxy address without credentials.
- An empty value selects direct connections.
- When unset, Windows uses the current user's manual Internet Settings proxy for HTTPS. Linux uses direct connections.
- Loopback stays direct.
- System bypass lists and proxy authentication are not supported.

See [ADR 0016](../adr/0016-fixed-desktop-proxy.md).

## Checks

From the project root:

```bash
pnpm lint
pnpm typecheck
pnpm test            # unit tests
pnpm build
pnpm e2e             # builds, then runs the end-to-end tests in the app
pnpm contracts:check # the API description matches the server
pnpm services:check  # server lint, format, types and tests
pnpm licenses:check  # licences of shipped dependencies
pnpm gate            # all of these
```

The scripts in `tools/ci` need Python 3.12 or newer and Git.

The desktop lint uses type information. In `src`, `test` and `e2e` a function has at most 120 lines (without
blank lines and comments), a cyclomatic complexity of 20 and a nesting of 4.

## Foundations in place

- The desktop window is isolated, and it can call the server's health check.
- A [synthetic test stack](../../deploy/test-stack/) runs in Docker.
- A codec test renders seven synthetic transfer syntaxes.
- The performance baseline waits until after R1 to R8.

## End-to-end tests

Cache the test-only encoders once, before `pnpm e2e` or `pnpm gate`:

```bash
uv run --python 3.12 --no-project --with-requirements tools/phantom/codec-requirements.txt python -c "import imagecodecs, numpy, pydicom"
```

The tests drive the built application with Playwright and use fakes for every server. On Linux, this runs them on a hidden screen, as CI does:

```bash
env -u WAYLAND_DISPLAY XDG_SESSION_TYPE=x11 xvfb-run -a --server-args="-screen 0 1920x1080x24" pnpm e2e
```

## README pictures

The pictures and the animation of the README come from the real application, with the synthetic sample studies and the fake Ollama of the tests. The model's answers are canned text. After a visible change, take them again (ffmpeg and openssl are needed; on Linux, add the hidden screen above):

```bash
pnpm --filter desktop capture
```

The script is `apps/desktop/e2e/readme.capture.ts`, and `pnpm e2e` does not run it. It writes `docs/screenshots/readme/`.

## Packaging

The installers are made by electron-builder, configured in `apps/desktop/electron-builder.yml`. The choices are in [ADR 0026](../adr/0026-packaging.md).

```bash
pnpm --filter desktop package       # build, licence texts, installer of this system, in apps/desktop/release/
pnpm --filter desktop package:test  # tests of the packaged application
```

Linux gives `Basira-<version>-linux-amd64.deb`, Windows `Basira-<version>-windows-x64.exe`. Each is built on its own system. The first run downloads Electron and the packaging tools.

The tests start `release/linux-unpacked` or `release/win-unpacked`, or the executable in `BASIRA_APP`, such as an installed one. They need uv with the cached encoders (see [End-to-end tests](#end-to-end-tests)); on Linux add the hidden screen. On Ubuntu with restricted user namespaces an unpacked build has no AppArmor profile and may not start; do not use `--no-sandbox`.

The [package workflow](../../.github/workflows/package.yml) installs both installers on throwaway runners, tests the installed application, and removes it. It runs for every pull request.

Notes on the installers:

- Neither is signed. Windows SmartScreen shows "Windows protected your PC" for the installer; "More info", then "Run anyway" starts it.
- Removal keeps `%APPDATA%\Basira` or `~/.config/Basira`, which hold settings and saved keys.
- On a computer where `pnpm dev` ran, its launcher file hides the installed application from the application grid. Delete it (see [Linux launcher files](#linux-launcher-files)).
- A silent Windows installation is `Basira-<version>-windows-x64.exe /S /D=C:\a folder`, with `/D` last and without quotes.

## Release

Publishing needs the owner's OK each time. See [ADR 0027](../adr/0027-versions-tags-releases.md).

1. In a pull request, set the version in `apps/desktop/package.json` and move the `Unreleased` notes of the CHANGELOG under `## [<version>] - <date>`. Begin that section with a short summary: the release notes are `TERMS.txt`, the unsigned warning and the text before the first `###`.
2. After the merge, run the [release workflow](../../.github/workflows/release.yml) by hand as a dry run: it builds and checks, and creates no release.
3. Tag that commit of `dev` as `v<version>` and push the tag. The workflow makes a draft release with the installers and `SHA256SUMS.txt`.
4. The owner checks the draft and publishes it.

## Website

From the project root. The site is served under `/basira/`.

```bash
pnpm --filter website dev        # http://localhost:4321/basira/
pnpm --filter website build      # into website/dist/
pnpm --filter website typecheck
pnpm --filter website exec playwright install chromium  # once
pnpm --filter website test:site  # builds, then tests the built site
```

Astro puts `dev` in the background when it finds that an agent runs it; `ASTRO_DEV_BACKGROUND=1` keeps it in front.

A release and the videos are data in `website/src/data/`: `release.json` is `null` until there is a release, and each chapter of `chapters.json` has `video: null` until it is recorded, as has `full-video.json` for the full video. A video is `{ "src", "poster", "captions", "seconds", "bytes" }`, the first three being paths of the site; a part left out stops the build. `website/tests/data/` shows the shape of all three. The tests make their sample videos with FFmpeg, which must be installed.

The documentation pages take their text from files of the repository, see [page sources](../website/page-sources.md). `astro dev` does not watch those files: restart it after changing one.

The pictures in `website/src/assets/app/` come from the real application. After a visible change, take them again (ffmpeg is needed; on Linux, add the hidden screen above):

```bash
pnpm --filter desktop capture:website
```

### Publishing

`.github/workflows/pages.yml` publishes the site from `dev`, and again when a release is published: the release's own run only starts the workflow on `dev`. It writes `release.json` from the releases on GitHub, which must carry the two installers and `SHA256SUMS.txt` with their checksums. See [the slice notes](../slices/W-16-deployment.md) for the settings the repository needs.

## Videos

The scenes of the chapter videos are data in `tools/video/chapters`, and [the script](../video/script.md) is made
from them. After a change to them, to the [feature matrix](../website/feature-matrix.md) or to a label of the
application:

```bash
python3 tools/video/script.py --write
python3 tools/video/test_script.py
```

The templates in `tools/video/compositions` are rendered with HyperFrames, into a folder outside the repository.
This needs FFmpeg and the website's packages (`pnpm install`); the first run downloads the pinned CLI and its
browser. `python3 tools/video/render.py --help` lists the commands, for example:

```bash
python3 tools/video/render.py /tmp/videos title measurements
```

Rendered files are not committed.

A scene that needs synthetic data names its folders in `sets`; the ids are in `tools/video/sets.json`. The
folders and the stand-in servers of the recording are made and started with Node 24, without `pnpm install`
(`uv` for the CT phantom):

```bash
node tools/video/make_data.ts /tmp/basira-video
node tools/video/stand-ins.ts
```

[Recording on Windows](../video/recording-on-windows.md) is the checklist of the recording day.

## Contracts

```bash
pnpm contracts:generate  # after an API change
pnpm contracts:check     # fails if packages/contracts differs from the server
```

## Server

In `services/orchestrator`. Settings and how to run it are in [its README](../../services/orchestrator/README.md).

```bash
uv sync --locked
uv run ruff check
uv run ruff check ../../tools ../../deploy  # Python outside the server, rules in ruff.toml
uv run ruff format --check
uv run mypy
uv run pytest
```

## Synthetic test data

From the project root, into a new directory outside the repository:

```bash
uv run --no-project --with pydicom --with numpy python tools/phantom/make_phantom.py <OUT>
```

Geometry and ground truth are in [the phantom notes](../../tools/phantom/README.md). Never commit DICOM files, generated ones included.

## CI

CI runs on pull requests into `dev` only. Its `gate` check must pass before a merge. See [Gates](../process/workflow.md#gates-definition-of-done).
