# M5-15: What's new and About

Issue #207, first part. Covers APP-09 without the welcome dialog. Builds on [M1-7](M1-7-app-shell.md) and [M2-15](M2-15-settings.md).

The recorded screens are the design (owner, 2026-12-26): frame 46 of the reviewed recording and frames 124 to 128 of the second capture folder.

## Scope

In: Help > "What's new" and Help > "About and terms".

Out, for a second pull request after the tour (#190, [M5-12](M5-12-tour.md), which also added its line to What's new): the welcome dialog, "Welcome and tutorial...", and no greyed entry left in Help: [M5-15, welcome](M5-15-welcome.md).

## Contracts

No IPC, preload, API, database, MCP, CSP, settings or dependency change. The version is read from `apps/desktop/package.json` at build time.

## Behaviour

- "What's new" shows "What's new in Basira", ten lines about what works today, the non-diagnostic notice and "Close". A new feature adds its line with its own slice.
- "About and terms" has the tabs Terms, Disclaimer, Privacy, Report an issue and About. Left, Right, Home and End move between them. It opens on Terms.
- Every tab starts with "Draft text, not yet approved by the owner". The notice stays under all of them.
- The draft line was removed in #401, after the owner approved the texts on 2027-01-02.
- The text can be selected. A text higher than its box scrolls, also by the keyboard. "Close" does not move between tabs.
- There is no link, no address and nothing to agree to.
- Esc, "Close" and the x close either window, and the focus goes back to where it was.
- With a study open, the keys of the viewer and the menu shortcuts do nothing behind either window.

## Texts

The texts are ours, in `apps/desktop/src/renderer/Help.tsx`. **They are a draft: the owner has not approved them.** "Report an issue" has no contact address yet and says that the institute gives one.

## Differences from the recording

- The heading of What's new has no version number.
- Our own lists and texts; no name or address of the original's maker.
- No effective date and no "I Agree" in the terms.
- Our own dialog frame, without minimise and maximise.

## Test plan

`e2e/help.spec.ts`: the lines of What's new, with the unverified analysis and chat lines and no promise of an unbuilt feature; the notice; each way of closing; the words of each tab, the draft line, the version, no link or address, selection; the menu and the tabs by keyboard, with the focus given back; the viewer keys and menu shortcuts behind each window with a study open; both themes at 1440x900, 1024x700, 150 % and 200 % zoom, with contrast, fit, scrolling to the end and a still "Close".

Existing test changed: `shell.spec.ts`, "every menu lists its entries, and only what works is enabled": "What's new" and "About and terms" are now enabled.

## Results

Run on Linux on 2026-12-29, on top of M5-10 and [R7-1](R7-1-chat.md) (chat), with the chat in:

- Type check and lint pass. Unit tests: 277 passed, 1 skipped.
- `e2e/help.spec.ts`, each test five times: 25 passed.
- The whole end-to-end suite, in two shards: 397 passed (198 and 199), 1 skipped (a Windows-only test), none failed.
- README, link, parity, no-DICOM, secret and markdownlint checks pass.

The guard runs below were made before the chat was added and were not repeated after it.

Guards were broken one at a time, on a copy, and each of these 17 made a test of `help.spec.ts` fail: the arrow keys, wrapping at the ends, End, focus following the tab, one tab stop, one panel shown, the panel focusable, focus on the selected tab at open, the notice, the draft line, the version from `package.json`, the About panel scrolling, its height, the About width, What's new scrolling, and the dialog check before the viewer keys and before the menu shortcuts.

Three findings:

- The fit check missed a What's new higher than the window, because only the top was cut off. It now also checks that the title bar is inside the dialog.
- `user-select: text` in `help.css` did nothing: text in these dialogs can be selected without it. Removed.
- The tab stop on the What's new text did nothing: Chromium makes a scrolling box focusable itself. Removed.

## Screenshots

Our application with synthetic data, 1440x900: [What's new](../screenshots/M5-15/whats-new.png), [About and terms](../screenshots/M5-15/about.png), [Privacy, dark](../screenshots/M5-15/about-privacy-dark.png).

## Not tested

- Windows and a packaged application.
- A screen reader.
- Copying the selected text to the clipboard.

## Plan review

By the delegating session.

## Code review

By the delegating session, on the whole change: the privacy text about API keys was corrected; no open remark.
