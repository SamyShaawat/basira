# R1-6: Icon on the window in the GNOME overview

## Scope

In: the floating application icon under the window preview in the GNOME overview, with `pnpm dev`.

Out: installers and packaged builds, and the generic icon during the first seconds of a first run (below).

No screen changes, so there is no wireframe. No API, IPC, database or MCP change and no new dependency. No parity table row is about the icon.

## Cause

The launcher from [R1-3](R1-3-logo.md) had `Icon=` pointing into the checkout that last ran `pnpm dev`. In a hidden GNOME Shell 50.1 session:

- GNOME Shell reloads launcher files about 5 seconds after a change. A window that opens before that gets the entry the shell already had.
- The window keeps that old entry for as long as it is open, also after the reload.
- If the folder of the old entry was deleted meanwhile, the icon of that entry is a missing file. The overview preview and the dock item were empty and the shell logged `Could not load a pixbuf from icon theme`, the message also seen on the machine where the fault was reported.

On the reported machine the dock still showed the logo. That was not reproduced, also not with the Ubuntu dock. A picture loaded before the folder was deleted could explain it, which is a guess.

## Decisions

| Decision | Reason |
|---|---|
| The app copies the logo to `$XDG_DATA_HOME/io.github.samyshaawat.Basira/icon.png` and `Icon=` names the copy | The path is the same for every checkout and outlives it, so an entry the shell already has keeps a working icon |
| The copy is written only when its bytes differ | No needless writes |
| A launcher without our first line stays, and then nothing is copied | The R1-3 rule: a file the user made is not touched |
| An unwritable folder gives one warning | The app still starts |
| No delay before the window opens | Waiting about 5 seconds at each rewrite would only help the first run |
| The `\s` escape of a leading space is removed | `Icon=` is now an absolute path and cannot start with a space |

## Results

Run on Linux (Ubuntu) on 2026-12-26.

Hidden headless GNOME Shell 50.1 on Wayland, with its own D-Bus session, temporary `HOME` and XDG folders, and a throwaway extension that opens the overview, reads the icon of each preview and takes a picture. The overview was opened 1 to 2 seconds after the window, and again about 7 and 13 seconds later.

| State before `pnpm dev` | Icon before the change | Icon after the change |
|---|---|---|
| Launcher already correct | Logo | Logo |
| No launcher (first run) | Generic icon at first, then logo | Same |
| Launcher of another folder that exists | Logo, from that folder | Logo, from the copy |
| Launcher of a folder deleted after the shell read it | None, for as long as the window is open | Logo |

One more run: a launcher written before this change whose folder was deleted still gives no icon for the first window, and the logo after the application is restarted.

- Unit: `test/launcher.test.ts`, 9 tests. New or changed: the copy and its refresh, an equal copy not rewritten, no copy beside a foreign launcher, `Icon=` naming the copy.
- End to end: `e2e/logo.spec.ts` checks that `Icon=` names the copy and that the copy equals `resources/icon.png`.
- Each new guard was broken once and a test failed, then it was restored: `Icon=` naming the checkout, no copy, a copy never refreshed, a copy always rewritten, a copy made before the launcher check, and an error from an unwritable folder.

![The GNOME overview of a hidden session: the Basira window with the logo floating at its bottom edge, and the dash with the logo marked as running](../screenshots/R1-6/overview.png)

Not tested:

- The owner's own GNOME session and real screen.
- A change of the logo while the shell is running: the shell may show the old picture until the next login.
- Windows, other Linux desktops, a real X11 session and packaged builds.

On a first run, or after the folder named in `Exec=` was deleted and the user logged in again, the overview shows a generic icon if it is opened within about 5 seconds of the window. Opening it again shows the logo.

## Reviews

The change was read by the session that planned the task, not by the writer, and the overview picture was looked at. No defect found.
