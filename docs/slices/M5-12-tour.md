# M5-12: guided tour

Issue #190. Covers APP-05 and PT-94. Builds on [M1-7](M1-7-app-shell.md), [M1-11](M1-11-samples.md), [M5-10](M5-10-series-analysis.md) and [R7-1](R7-1-chat.md).

The recorded screens are the design (owner, 2026-12-26): frames 90-99 of the recorded session, and the tour's frames of the recording of 2026-12-26.

## Scope

In: the nine steps and their card; the Tour button and its tooltip, Help > Interactive tour, F1 and "Take the guided tour"; F1 in the shortcuts list; the status message at the end; the stored mark that the tour was seen; the tour's line in What's new.

Out: the welcome dialog (#207). It will call the tour with `startTour()` and read the setting `toured`.

## Contracts

- Settings: the new field `toured`, set when the tour ends by Finish, Close, Skip tour or Esc.
- No IPC, CSP, dependency or network change.

## Behaviour

- **Start.** With no study open the synthetic samples are opened first; a cancelled or failed open starts no tour. With a study open the tour runs over it, also when it is started from the start page, which comes back at the end. It does not start during an open, and no key reaches the page while a dialog is open, so F1 starts none over What's new or About.
- **Steps.** Welcome to Basira; Open your scans; Pick a series; Move through the images; Measure and adjust contrast; Choose an AI model; Choose what to analyze, then start; Review, ask and summarize; Replay this tour any time.
- **Card.** Beside its control: right, left, below or above, else the lower right corner; never outside the window. It follows the window and the control. A card of the Analyze panel is scrolled into sight, and the ring holds only what of it shows.
- **Modal.** A native modal dialog. Focus starts on Next; Tab goes round the card's buttons, which the dialog does by itself; Left and Right go back and on; Esc skips, also after a click on the card's text or the dimmed area. Dropped files are not taken.
- **Chat.** Its typed text, its image box and its conversation stay, and no key or click reaches it, so nothing is sent. An answer that is being written goes on and arrives, also while the tour shows another tab.
- **Nothing changes.** Tool, image, tab, window and measurements stay. The Analyze tab is shown from step 6 and the earlier tab returns at the end. A playing series stops, as under every dialog.
- **End.** The status bar says "Tour finished. Replay it any time from Help or with F1." until the next status, and the focus returns, also to a control of the panel that the tour had taken away. A button of the start page that is gone gives it to the image.
- **Zoomed, low window.** Below 500 px of height the picture of the card is small. A long status is cut short with "..." so that the notice stays in view.

## Differences from the recording

- Our own drawings and words.
- The texts say what Basira does: only a model on this PC gets images, a cloud provider is sent nothing, Chat answers are unverified, Summary is not ready, and nothing is said about cost. Step 1 also names a question in Chat as a way to send.
- Over a study of the user, the texts do not speak of the samples or of the nodule.

## Test plan

`e2e/tour.spec.ts` walks the nine steps and compares title, text, ring and card with the real controls; the four ways to start; the keyboard; an open study of files with a measurement, tool, image and tab; the status message and the stored mark; no start from a dialog, during an open or after a cancelled open; dropped files; the keys after a click on the card's text or the dimmed area; both themes at 1440x900, 1024x700 and 150 % zoom, a resize and the contrast; the chat under the tour, with an answer that ends during it and one that ends after it. It runs with the fake Ollama and no request reaches it.

`test/settings.test.ts`: the stored mark.

## Results

Linux, hidden under `xvfb-run`, 2026-12-29, after the merges of the chat and the help windows.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 277 tests, 1 skipped |
| `tour.spec.ts`, `chat.spec.ts` and `shell.spec.ts`, `--repeat-each=5 --workers=8` | pass, 240 runs |
| All e2e files, after one build, in two shards at the same time with 4 workers each | pass, 407 tests, 1 skipped (Windows only) |
| markdownlint, link, README, parity, secret and no-DICOM checks, `git diff --check` | pass |

One earlier five-fold run of the same three files, before the help windows were merged, had 12 failures (menu, tour start and chat tests). Their messages and traces were not kept, so **their cause is not known**. The system log shows Electron processes crashing (`trap int3`) at 22:57:46 and 22:57:51, during that run, and none during the later five-fold runs; the swap was full a few minutes later. Why they crashed was not found. No test, wait or retry was changed because of it.

Existing tests changed, each because the behaviour was meant to change: `shell.spec.ts`, `samples.spec.ts` and `tooltips.spec.ts`, where the tour's buttons, menu entry, F1 and tooltip now work. The locators and fake-answer helpers of `chat.spec.ts` that the tour's chat test also uses moved to `e2e/chatting.ts`, `e2e/ollama.ts` and `e2e/app.ts`. `help.spec.ts` now expects the tour's line in What's new and presses F1 behind each help window.

Each guard was broken alone, a test was seen to fail, and the source was not changed: the breaks were made in copies.

| Broken guard | Failing test (`tour.spec.ts` unless named) |
|---|---|
| No start during an open; a cancelled open starts none | does not start from a dialog or during an open |
| No dropped files under the tour | takes no dropped files while it runs |
| Analyze tab for steps 6 and 7; the earlier tab put back | leaves tool, image, tab and measurements as they were |
| Start page put back | starts from the Tour button, the menu, F1 and the start page |
| Focus put back | walks nine steps; starts from the Tour button |
| Focus back to a control of the panel that was taken away | leaves the chat as it was |
| The stored mark is written and read back | remembers that it was seen; `test/settings.test.ts` |
| The message is gone with the next status | says it has ended until the next status |
| F1 in the shortcuts list | `shell.spec.ts`, the shortcuts list |
| F1 does nothing behind a help window | `help.spec.ts`, the keys behind the windows |
| Esc skips; Left goes back | keeps the keyboard to itself; keeps the keys after a click |
| Keys heard from the whole dialog, not only the card | keeps the keys after a click |
| The native cancel is prevented | keeps the keys after a click (a lost focus) |
| Back greyed but focusable | walks nine steps; keeps the keyboard to itself |
| Modal: the rest is inert | keeps the keyboard to itself |
| Card inside the window and beside its control; control scrolled into sight; a tall card from its title; ring cut to what shows; follows the window | walks nine steps; stays inside the window |
| A long status may shrink, and is cut with "..." | stays inside the window |
| The hidden line for screen readers stays out of the page's scrolling | never moves the window, also where the first card of the panel is taller |

Two breaks were not caught because the code had no effect, and both pieces were removed: a Tab loop of our own (the modal dialog goes round its buttons by itself) and `flex: none` on the status bar's notice and count (text on one line does not shrink).

## Failure in CI and its fix

On pull request #324 (Ubuntu 24.04, shard 2 of 2) "stays inside the window" failed: after a round the menu bar stood at y = -23.33 instead of 0. The application's content had been scrolled out of the window and stayed there.

Cause: the line of the Analyze panel that only a screen reader hears (`.announce`) was `position: absolute` with no positioned ancestor. It did not scroll or clip with the panel, so below the window it made the page itself scrollable, and `scrollIntoView` scrolled it. Here the line ends 17 px above the window's edge at 150 % zoom; in CI it ended lower. That other fonts there make card 1 taller is an inference: it was not measured on the CI machine.

Proof: with card 1 made taller by a style, the page could be scrolled by 47 px and bringing card 2 into sight moved the menu bar to -47 px. Fix: the line is `position: fixed`, which never adds to what scrolls. The new test makes card 1 taller and asserts that the page has nothing to scroll; without the fix it fails (47 px). The other absolutely positioned elements each have a positioned ancestor that does not scroll.

| Check after the fix | Result |
|---|---|
| "stays inside the window" and "never moves the window", `--repeat-each=20 --workers=8` | pass, 40 runs |
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 277 tests, 1 skipped |
| `tour`, `chat`, `shell` and `help` specs, once | pass, 54 tests |
| After the merge of `dev` at e507c54: `pnpm lint`, `pnpm typecheck` | pass |
| After that merge: `pnpm test` | pass, 277 tests, 1 skipped |
| After that merge: all e2e files, after one build, in two shards at the same time with 4 workers each | pass, 411 tests, 1 skipped (Windows only) |

This does not explain the 12 earlier failures: they included tests that neither zoom nor start the tour, and came with crashed processes.

## Screenshots

Our application with the synthetic samples, 1440x900: [step 1](../screenshots/M5-12/step-1.png), [step 8](../screenshots/M5-12/step-8.png), [step 5](../screenshots/M5-12/step-5.png), [step 7](../screenshots/M5-12/step-7.png) and [step 6, dark](../screenshots/M5-12/dark-step-6.png). Step 7 at [1024x700](../screenshots/M5-12/small-step-7.png) and at [150 % zoom](../screenshots/M5-12/zoom-step-7.png). They were taken before [R6-4](R6-4-analyze-commands.md) was merged: where they show "Start analysis" greyed with a cloud provider, it is now active.

## Not tested

- Windows, a packaged application and a screen reader: that the steps are read out was checked only by the attributes.
- At 150 % zoom of the smallest window the card covers part of the control at some steps, most of the image area at step 4.

## Plan review

By the delegating session.

## Code review

By the delegating session, on the whole change. Its remarks (a real drop under the tour, the steps of the Analyze tab in the table, the keys after a click on the card) are done; no open remark.
