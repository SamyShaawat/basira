# 0026. Installers and what stays after removal

- Date: 2027-01-02
- Status: proposed
- Deciders: project owner

## Context

Users must install Basira without Node, pnpm or a terminal, on Windows and on Debian-based Linux. The application stores settings and API keys, so removing it needs a rule for them. There is no signing certificate.

## Decision

electron-builder makes a per-user NSIS installer for Windows and a `.deb` for Linux, both x64 and unsigned, with no auto-update. Removal keeps the user's data folder (`%APPDATA%\Basira`, `~/.config/Basira`).

- The application is an asar holding `out/` and `package.json` only. Main and the indexer bundle what they import, so no `node_modules` is shipped.
- Fuses turn off `RunAsNode`, `NODE_OPTIONS`, the inspect switches and the extra rights of `file://`, and load code from the asar only, with its integrity checked where the system supports it (not Linux).
- The sandbox stays on. The `.deb` installs electron-builder's AppArmor profile, which Ubuntu 24.04 and later need.
- Windows installs for the current user without administrator rights. The wizard asks for the folder and for the desktop shortcut; `packaging/installer.nsh` adds that question.
- The owner's terms for users, `TERMS.txt`, are the wizard's licence page and are installed with the application; on Linux they are also the package's copyright file.
- Electron's and Chromium's licence files the texts of the shipped npm packages and those of the libraries compiled into their WASM files are installed with the application. Packaging fails on a package without a text or a stated reason, on a WASM file with no libraries listed, and on a missing text.

## Alternatives Considered

### Electron Forge

- Pros: Maintained by the Electron project.
- Cons: Its Windows maker (Squirrel) offers no wizard and no choice of folder.
- Why not: Both are required.

### AppImage

- Pros: Runs without installation.
- Cons: No menu entry and no AppArmor profile, so the sandbox fails on Ubuntu 24.04.
- Why not: It would need the sandbox turned off.

### Removal deletes the data folder

- Pros: Nothing is left.
- Cons: An update or a reinstallation would lose settings and keys.
- Why not: The loss cannot be undone; deleting a folder by hand can be done at any time.

### Cookie encryption fuse

- Pros: Cookies on disk are sealed.
- Cons: Basira keeps no cookie on disk to seal, and on Linux it meets the keyring.
- Why not: Nothing to gain.

## Consequences

### Positive

- Nothing to install besides Basira.
- The tests run against the packaged application, and CI installs and removes both installers.

### Negative

- Windows SmartScreen warns about an unsigned installer, and the publisher is unknown.
- Each version is installed by hand.
- The settings, and the keys sealed by the system, stay until the user deletes the folder.

### Risks

- A `.deb` shows no terms before it is installed; they are read afterwards.
- Anyone who can start the application with their own switches can open Chromium's debugging port. It is the same in development, and such a person can already read the user's files.
