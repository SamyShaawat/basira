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
| A shortcut is the Latin letter or `,` `.` `/` that the layout types, else the physical key (`shortcut.ts`) | AZERTY keeps its own letters, and Arabic and other non-Latin layouts still work |
| A press with Alt never runs a shortcut; a held key acts once | AltGr arrives as Ctrl+Alt on Windows |
| An open menu closes when the window loses focus | It does not stay over a window that is not in use |
| Banner drawings are our own inline SVG; longer sentences are our own words | Clean room |

## Impact

- IPC contract: new channel `app:exit`; the bridge gains `exit()`. The one test that lists the bridge (`e2e/isolation.spec.ts`) is updated.
- Tests that look for "Not for diagnostic use" (`launch`, `isolation`, `lockdown`) are unchanged: the phrase is on the page once.
- R1-2 later changed the notice text; see [R1-2](R1-2-notice.md).
- No API, database or MCP change, no new dependency. CSP, sandbox and the network lock are unchanged.

## Test plan and results

`e2e/shell.spec.ts` covers the entries and states of every menu and of the Open list, keyboard use, one open menu, shortcuts of disabled commands, the theme (three ways, restart, bad stored value, set before the body exists), Exit by menu and Ctrl+Q, refusal of `app:exit` with a payload and from another origin, the notice and cut-off elements at 1440x900 and 1024x700 in both themes, and contrast of 4.5:1, computed from the styles, for all text except the greyed menu entries. That includes the disabled controls of the page that look enabled. Text over the banner drawing is measured against the banner colour, not the drawing. It also covers the Alt, held-key, focus, separator, blur and banner-fade cases of the code review. `test/shortcut.test.ts` covers keyboard layouts and AltGr with synthetic key values; no real layout was switched. The blur event is dispatched by the test, because there is no window manager under `xvfb-run`.

Run on Linux on 2026-12-26, hidden under `xvfb-run`.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 102 tests |
| `pnpm e2e` | pass, 43 tests |
| markdownlint, links, README and parity checks | pass |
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
| Alt reaches the shortcuts | Unit; press with Alt |
| AltGr opens a menu | Unit |
| Only the physical key is read | Unit |
| No physical fallback for punctuation | Unit |
| Punctuation keeps Shift | Unit |
| Key repeat not ignored | Held shortcut |
| Focus not returned after a shortcut | Shortcut in an open menu |
| A separator takes the focus | Separator or padding |
| No close on blur | Window loses focus |
| No fade on the banner drawing | Banner drawing |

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

No separate plan review was done before code. The design was the recorded screens.

## Code review

An independent review of the branch confirmed these findings.

| Finding | Decision | Reason |
|---|---|---|
| Ctrl+Alt+Q, which AltGr can send, closed the application | Fixed | A press with Alt may only open a menu |
| Shortcuts followed the physical key, so Ctrl+A closed it on AZERTY | Fixed | The typed Latin character comes first |
| Ctrl+, Ctrl+. and Ctrl+/ never matched their entries | Fixed | Matching is in `shortcut.ts`, with unit tests |
| A click on a separator or padding left the menu deaf to keys | Fixed | The menu keeps the focus on mousedown |
| A shortcut in an open menu lost the focus | Fixed | It returns to the menu's button |
| A held shortcut flashed the theme | Fixed | Repeats are ignored |
| At 1024x700 the drawing had a hard edge at the text | Fixed | The whole drawing fades in from the left; screenshots looked at |
| A menu stayed open when the window lost focus | Fixed | It closes on blur |
| Notice and themes were marked done in the parity table | Fixed | Now partly |
