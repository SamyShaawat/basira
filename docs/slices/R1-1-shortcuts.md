# R1-1: keyboard shortcuts list

Covers SET-02 in part: the list of default keys. Changing keys is not part of this slice. Issue #224.

The recorded screens are the design (owner, 2026-12-26). Frame 45 was used.

## Scope

In: the "Keyboard shortcuts" dialog, opened with Ctrl+/, from Help > Keyboard shortcuts and from the link on the start page, with a Close button.

Out: editing keys (SET-02), and the lines for keys that do nothing yet.

Later: the owner dropped editing keys on 2026-12-28 (#61): the list is fixed, as in the recorded original.

## Decisions

| Decision | Reason |
|---|---|
| The list holds only keys that work, in the recorded order and words | A listed key that does nothing would be wrong; each later slice adds its line |
| Ctrl+Q, "Exit the application", comes last | It is in the menus and is not in the recorded list |
| The list is one constant in `apps/desktop/src/renderer/Shortcuts.tsx` | One place to extend |
| A table with the key as the row header, in `<kbd>` | A screen reader reads the key with its action |
| The existing modal dialog is used | Focus, Escape, the close mark and no shortcuts while it is open already work |
| The list scrolls inside the dialog; Close stays in view | The recorded list is longer than ours today |

## Impact

- `Dialog` is exported from `Dialog.tsx`; its behaviour is unchanged.
- `StartPage` takes `onShortcuts`.
- `e2e/shell.spec.ts`: the menu entry and the start page link are now enabled, and Ctrl+/ left the list of dead shortcuts.
- No IPC, API, database or dependency change.

## Test plan and results

`e2e/shell.spec.ts`: each of the three ways with each way to close (Escape, Close, the close mark, Escape after a click on the list) and where the focus returns; with a study open, other shortcuts and Alt+F do nothing and the page is unchanged afterwards; the list against the enabled menu entries; contrast in both themes and scrolling at 1440x900 and 1024x700. The long list is made by copying rows in the page.

The tests were run before the code existed and failed.

Run on Linux on 2026-12-26, hidden under `xvfb-run`.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 165 tests |
| `pnpm e2e`, 3 workers, once | pass, 78 tests |
| markdownlint, links, README, parity and no-DICOM checks, `git diff --check` | pass |

Each guard was broken once, the tests of the menu, the start page and the dialog in `e2e/shell.spec.ts` were run, and the source was restored.

| Broken guard | Failing tests |
|---|---|
| No "dialog is open" check before shortcuts | `keeps the keyboard to itself...` (Ctrl+Q closed the app) |
| Menu entry without its command | `every menu lists its entries...` and the four dialog tests |
| Start page link without its command | `opens in three ways...` |
| A dead key in the list (Ctrl+,) | `names the keys that work...` |
| A working key left out (Ctrl+W) | `names the keys that work...` |
| The dialog not closed before it is removed | `opens in three ways...` (focus not returned) |
| Escape not handled | `opens in three ways...`, `keeps the keyboard to itself...`, `is readable in both themes...` |
| A paler text on the Close button | `is readable in both themes...` |
| No height limit on the list | `is readable in both themes...` |

Screenshot, with the sample study open: [Keyboard shortcuts, light 1440x900](../screenshots/R1-1/shortcuts.png). Compared with frame 45; dark was looked at and not kept.

## Differences from the recorded screen

- Six lines instead of 23: only keys that work.
- Ctrl+Q is added.
- The title bar has no window icon, minimise or maximise button, and the dialog cannot be moved.
- The window behind is dimmed by the dialog backdrop.

## Not tested

- Windows and CI, and a packaged application.
- A screen reader.
- Keyboard layouts other than the one of the test machine.

## Plan review

The plan was made by the session that delegated the task. No separate reviewer.

## Code review

The application code was read by the session that planned the task, not by the writer, and the window was compared with the recorded one. No defect found.
