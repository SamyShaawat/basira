# M1-7: window chrome and start page

Covers APP-01, APP-06 and SET-04, and APP-03 in part.

The owner approved the recorded screens as the design on 2026-12-26.

## Scope

In: the menu bar with File, View, Analyze and Help, the top bar with the Open list, the start page without a study, the status bar, light and dark themes, Exit, and end-to-end tests.

Out: the viewer and its panels, opening files, sample studies, settings, dialogs, the guided tour and sign-in.

## Decisions

| Decision | Reason |
|---|---|
| The menu bar is part of the page; the native menu stays absent | Same look on Linux and Windows, and M0-4 keeps the default menu away |
| A command whose feature does not exist is shown and disabled, and its shortcut does nothing | The menus are complete from the start and promise nothing |
| Working commands: Dark mode or Light mode, and Exit. Start page is disabled until a study can be open | Only these do something now |
| Disabled controls of the start page and top bar look as on the recorded screens; disabled menu entries are grey | The recorded look, and readable text |
| The theme is in `localStorage`; only `light` and `dark` are accepted, else light | No file or IPC is needed |
| `public/theme-init.js`, a script in `<head>`, sets the theme | It runs before the first paint. The policy allows no inline script |
| Exit is IPC `app:exit`, without arguments, checked like every channel; main closes the windows | The normal quit path runs |
| Sizes are the recorded pixels divided by 1.25 | The screens were recorded at 125% scaling |
| Muted text is `#627289`, not the recorded `#64748b` | The recorded colour is 4.43:1 on the page |
| Shortcuts read the physical key | They work with any keyboard layout |
| Banner drawings are our own inline SVG; longer sentences are our own words | Clean room |

## Impact

- IPC contract: new channel `app:exit`; the bridge gains `exit()`. The one test that lists the bridge (`e2e/isolation.spec.ts`) is updated.
- Tests that look for "Not for diagnostic use" (`launch`, `isolation`, `lockdown`) are unchanged: the phrase is on the page once.
- No API, database or MCP change, no new dependency. CSP, sandbox and the network lock are unchanged.

## Test plan and results

`e2e/shell.spec.ts` covers the entries and states of every menu and of the Open list, keyboard use, one open menu, shortcuts of disabled commands, the theme (three ways, restart, bad stored value, set before the body exists), Exit by menu and Ctrl+Q, refusal of `app:exit` with a payload and from another origin, the notice and cut-off elements at 1440x900 and 1024x700 in both themes, and text contrast of 4.5:1 computed from the styles. There is no new pure logic, so no unit test.

Run on Linux on 2026-12-26, hidden under `xvfb-run`.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 86 tests |
| `pnpm e2e` | pass, 37 tests |
| Screenshots at 1440x900, 1024x700 and at 125% scaling beside the recorded screens | looked at by hand |

Each guard was broken once, its test failed, and the file was restored.

| Fault put in | Test that failed |
|---|---|
| A disabled entry given a command | Menu entries |
| Esc does not return focus | Keyboard use |
| A disabled entry activates | Keyboard use |
| A menu opened by mouse focuses an entry | Click outside |
| No close on a click outside | Click outside |
| A shortcut runs a disabled command | Shortcuts of disabled commands |
| Theme not stored | Restart |
| Stored value not checked | Restart |
| Theme applied after parsing | Restart |
| Tour enabled | Start page |
| Exit without a command | Exit by menu and by Ctrl+Q |
| `app:exit` accepts a payload | Exit refusal |
| No sender origin check | Exit refusal |
| Page wider than the window | Notice and cut-off elements |
| Notice phrase removed | Notice and cut-off elements |
| Recorded muted colour | Contrast |

## Differences from the recorded screens

- The product name, the sentences and the three banner drawings are ours; the drawings are much simpler than the recorded pictures.
- Without Segoe UI, Linux uses its own `system-ui` font, so text widths differ slightly.
- The model button says "No AI model".
- Commands that do not work yet are grey in the menus.
- The shortcut reads Ctrl+Enter where the recording shows Ctrl+Return.

## Not tested

- Windows and CI, a packaged application, and `pnpm dev`.
- A screen reader.
- Storage that throws.
- The native window background before the page loads stays white in the dark theme.

## Plan review

Pending

## Code review

Pending
