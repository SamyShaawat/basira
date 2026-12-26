# R1-3: Logo in the Windows taskbar and the Linux dock

The product is now named Basira; other text in the repository is renamed on its own branch.

## Scope

In: our own logo on the window, the Windows taskbar and the Linux dock, also with `pnpm dev`.

Out: installers and packaged builds, a logo inside the page (the recorded top bar shows the name only) and a favicon.

No screen changes, so there is no wireframe. No API, IPC, database or MCP change and no new dependency. No parity table row is about the icon.

## Decisions

| Decision | Reason |
|---|---|
| `apps/desktop/resources/` holds the SVG sources, `icon.png` (512 px) and `icon.ico` (16, 24, 32, 48, 64, 128, 256 px) | `build/` is ignored by git |
| `pnpm --filter desktop icons` rebuilds both with Electron's Chromium in a hidden window (`resources/make-icons.mjs`); on a machine without a screen run it under `xvfb-run` | ImageMagick drew the gradient black; no new dependency |
| Sizes 16, 24 and 32 come from `icon-small.svg`: taller eye, larger iris and lungs, no spine | The full drawing was thin and muddy there |
| The id is `io.github.samyshaawat.Basira`: `desktopName` in `package.json`, the launcher file name and the Windows AppUserModelID | One identity on both systems |
| `BrowserWindow` `icon`: the `.ico` on Windows, else the PNG scaled to 128 px | On X11 under `xvfb-run`, 256 and 512 px left `_NET_WM_ICON` empty; 128 px works |
| The app writes `$XDG_DATA_HOME/applications/io.github.samyshaawat.Basira.desktop` itself, only on Linux, with the dev server and without `CI` | Wayland ignores the window icon. The app knows its own paths, so no second script is needed, and each `pnpm dev` refreshes them. Tests run the built files, so they write nothing |
| `NoDisplay=true`, `Exec` set to this Electron and this folder | GNOME Shell still matches the entry (checked below); it would start without the dev server, so it is kept out of the app grid |
| The first line marks the file as ours; a file without it is never changed | A file the user made stays |
| An unwritable folder gives one warning | The app still starts |

## For the installers (later)

- Ship `resources/icon.png` and `icon.ico` with the app: the built main file reads `../../resources/`.
- Windows: the installer's shortcut needs the same AppUserModelID, and the executable its own icon.
- Linux: install `io.github.samyshaawat.Basira.desktop` (visible, with `StartupWMClass`) and the icons.
- A development launcher left in the user's folder takes precedence over an installed one of the same name and would hide it from the app grid. Delete it, or have the packaged app delete a marked file.

## Results

Run on Linux (Ubuntu) on 2026-12-26.

- Unit: `test/launcher.test.ts`, 7 tests: content and refresh, unchanged file not rewritten, foreign file kept, unwritable folder, quoting and escaping, relative `XDG_DATA_HOME`, `desktopName`. Those that compare paths or permissions are skipped on Windows.
- End to end: `e2e/logo.spec.ts`, under X11: the built app finds the icons and takes the desktop name, `WM_CLASS` and `_NET_WM_ICON` of the window (needs `xprop`, else skipped), a development run writes a file that `desktop-file-validate` accepts (when installed), and a development run in `CI` or a built run writes none.
- Each guard was broken once and a test failed, then it was restored: rewrite of an unchanged file, overwrite of a foreign file, error from an unwritable folder, the three escapes, relative `XDG_DATA_HOME`, desktop name, window icon, the scaling to 128 px, the icon path, and the three conditions on writing.
- By hand: `pnpm dev` in a headless GNOME Shell 50.1 on Wayland with the Ubuntu dock, its own D-Bus session and temporary `HOME` and XDG folders. The shell matched the window to the launcher and the dock showed the logo, also on a first run where the file did not exist before. Without the file (`CI=1`) the shell reported an unnamed `window:1` app with no icon.

![The Ubuntu dock in a headless GNOME session with the Basira logo marked as running, next to the application window](../screenshots/R1-3/dock.png)

![The logo at 16 to 256 px on a light and a dark background](../screenshots/R1-3/logo.png)

Not tested:

- The owner's own GNOME session and real screen.
- Windows: no Windows machine was used. The window icon and AppUserModelID are expected to put the logo on the taskbar in development too; nothing reads the taskbar in a test.
- Other Linux desktops, a real X11 session and packaged builds.

## Reviews

Plan review and code review are not recorded yet.
