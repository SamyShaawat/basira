# W-4. Installers

Issues #355 to #359. Choices: [ADR 0026](../adr/0026-packaging.md), [ADR 0027](../adr/0027-versions-tags-releases.md).

Plan review: Done with the brief.

Code review: Configuration, NSIS include, workflows, scripts and tests were read in full on 2027-01-02. Found: a menu category that called Basira medical software, and missing licence texts of the codec libraries; both corrected.

## Scope

- In: packaged application, Windows wizard, `.deb`, licence texts, tests of the packaged application, package and release workflows.
- Out: signing, auto-update, AppImage, user installation guides with screenshots, publishing a release.

## What changed

- `electron-builder.yml`, `packaging/` (NSIS include, licence texts, release check) in `apps/desktop`.
- Main and the indexer now bundle their dependencies (`externalizeDeps: false`), so the application ships no `node_modules`.
- Version 0.1.0.
- The owner's terms (`TERMS.txt`): the wizard's licence page, installed on both systems, and the start of the release notes. The 0.1.0 section of the CHANGELOG begins with a summary, and the notes take only that.
- `.github/workflows/package.yml` (called by CI, part of `gate`) and `release.yml`.

No screen of the application changed. The owner's brief (Windows installer) and issue #357 ask for the Windows wizard's new page, "Shortcuts", with the box "Create a desktop shortcut", and for the text on what stays, on the uninstaller's first page. The owner still sees both on a real Windows.

## Tests

- `packaged/app.spec.ts`, against the packaged application: start without development tools, sample study, version, sandbox (Linux), compressed images (worker and WASM from the archive), a setting kept, fuses, archive contents, licence files and the terms, no paths of the build computer.
- `test/packaging.test.ts`: licence texts of packages and of WASM libraries, tag, pre-release, release notes.
- `package.yml`: installation, update, removal.

## Results

On Ubuntu 26.04, 2027-01-02, on the unpacked Linux application:

- `package:test`: 5 passed.
- On the Windows application folder, cross-built here: the fuse and contents tests, 2 passed. The application was not started.
- Unit tests: 446 passed, 1 skipped. Lint and type check passed.
- Both halves of `installer.nsh` compile with warnings as errors (a stand-in replaced wine; the installer made that way does not work).
- `desktop-file-validate` accepted the desktop entry of the `.deb`.
- Sizes: `.deb` 99 MB, installed 284 MB, `app.asar` 9.2 MB.

Guards broken once, each seen failing: `runAsNode` on, source maps in the archive, WASM left out of the archive, a home folder path in a packaged file, a missing licence reason, a wrong tag, a setting not set before its check, a WASM file with no libraries listed, a missing library licence text, `TERMS.txt` left out of the application.

The unpacked application starts here with the sandbox because this shell already runs under an AppArmor profile that allows user namespaces. That says nothing about the profile of the `.deb`; CI proves that.

## First run on GitHub

Pull request 403: `package / linux` and `package / windows` passed.

- Linux: the `.deb` installed, its desktop entry was valid, the installed application passed `package:test` with the AppArmor restriction on, did not start without the profile, and was removed completely.
- Windows: a silent installation into a chosen folder for the current user, Start menu and desktop shortcuts, `package:test` on the installed application, an installation over it that kept a setting and left a removed desktop shortcut removed, and removal that kept the user data folder.

A silent installation shows no wizard pages.

## Not run

- `release.yml` has never run: the draft release is unproven.
- The wizard's pages, the shortcut box, the uninstaller's text and the SmartScreen warning: no test drives them. They need a person on Windows.
- `.deb` installation through a graphical package installer.

## Licence texts

Each file in `apps/desktop/packaging/licences/` starts with its version and source. The libraries compiled into the shipped WASM files, as built by [cornerstonejs/codecs](https://github.com/cornerstonejs/codecs) (versions read from the sources at the submodule commits of the published packages):

| WASM file | Libraries |
|---|---|
| CharLS | CharLS 2.4.4 |
| OpenJPEG | OpenJPEG 2.5.4 |
| OpenJPH | OpenJPH 0.31.0 |
| libjpeg-turbo | libjpeg-turbo 2.1.5 |
| JPEG XL | libjxl 0.11.1, Highway 1.2.0, Brotli 1.0.9, skcms (commit 42030a77) |
| All five | Emscripten 3.1.74 runtime and its musl |

Established from the repository's sources and build files, not from the binaries: only CharLS shows its version in its WASM file. That the published files were built with Emscripten 3.1.74 is read from the release workflow of that repository. LLVM's runtime libraries are also linked in; their licence exception asks for no notice with binaries.

The codec packages use forks under `cornerstonejs/` for CharLS, OpenJPEG, OpenJPH and libjpeg-turbo; the texts are from those commits. No npm package is left without a text.

## Found on the way

- `analysis.spec.ts` waited for the clock to show "0 s", which a slow runner misses (`desktop (windows, 1)` on pull request 403). It now reads the seconds and compares them with the time passed; the same for "1 s" in another test.
- The list of licences is every production dependency, which is more than Vite builds in.
