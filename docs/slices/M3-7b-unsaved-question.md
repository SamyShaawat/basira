# M3-7b: a question before measurements are lost

Issue #205, its second half, part of R4. Covers APP-08 for measurements and PT-116 in part. Builds on [M3-7](M3-7-undo.md).

## Scope

In: the question "Unsaved measurements" before the study is closed, before another one is opened, and before the application ends.

Out: observations, chat, the summary and the idle lock, which do not exist yet. Saving measurements.

## Contracts

No IPC, preload, API, database, MCP, CSP or dependency change. The `exit` call that File > Exit and Ctrl+Q already use also ends the application after "Discard and continue".

## What exists and what changes

- `App.tsx`: closing the study and every way of opening one go through one guard. A `beforeunload` listener, present while there are measurements, keeps the window and asks.
- `Dialog.tsx`: the question, built on the existing dialog. The warning triangle is now shared with the other messages.
- `main/index.ts`: a window whose page stops answering during a close is destroyed. A window that keeps itself open to ask is restored, if minimised, and focused, as for a second start of the application. In development a signal ends the application at once.
- `e2e/app.ts`: closing the application at the end of a test lets the window go despite measurements.
- `e2e/measure.spec.ts`, `regions.spec.ts` and `undo.spec.ts`: where a test closes or replaces a study that has measurements, it now answers "Discard and continue" (`discard` in `e2e/drawing.ts`).

## Behaviour

The dialog has the title "Unsaved measurements", the text "This study has 3 measurements. They are not saved and will be lost." (or "This study has 1 measurement. It is not saved and will be lost.") and the buttons Cancel and "Discard and continue". Cancel has the focus. Escape and the close button of the dialog are Cancel.

It is asked, only when there is something to lose:

- before the study is closed: File > Close study and Ctrl+W;
- before another study is opened: a folder, a DICOMDIR, the sample studies, a recent entry or dropped files, from the menus, keys, Open button or start page. It is asked before the file dialog or the reading;
- before the application ends: File > Exit, Ctrl+Q, the window's close button and a normal quit.

What is counted: the finished measurements on all images of the open study, those that are there now. The undo history is not counted, so after Clear there may be nothing to ask. A half-finished drawing is not counted.

- There is one question at a time. While it is open, another action is dropped, not queued.
- Cancel keeps everything: study, image, tool and measurements, and the focus goes back to where it was.
- After "Discard and continue", an open that is cancelled or fails keeps the study and its measurements.
- While a reading runs, nothing else is opened. A close of the application is still asked for, over the progress window.
- If a reading that was running replaces the study while the question is open, the question goes away.
- The question lies over the Settings window.
- When the application is asked to end, a minimised window is restored and focused, so that the question is seen.
- A window whose page hangs or has crashed closes at the close button without a question.
- On Linux a signal to end asks once; a second signal ends the application.
- In development (with the dev server) a signal ends the application without asking, because electron-vite stops and restarts it that way.

## Test plan

`e2e/unsaved.spec.ts`, with files written by the test: each way to close or open, with and without measurements, Cancel and Discard; the count over images, undo and Clear; Cancel, Escape and the dialog's close button; a half-finished angle; a cancelled and a failed open after Discard; each way to end the application, with and without measurements; signals; a second action during the question; over Settings, also with the second window of the custom models open (what was typed and the focus stay), and over a reading; a reading that replaces the study; contrast in both themes; a minimised window, stubbed as in `e2e/launch.spec.ts`; a hung and a crashed page; a signal in development.

## Decisions

| Decision | Reason |
|---|---|
| Asked before the file dialog or the reading | The answer comes before any work on the new study |
| Every way of opening goes through `load` | One guard, so no way is missed |
| Ending the application is caught with `beforeunload` | Exit, Ctrl+Q, the close button and a quit all unload the page; no new IPC |
| Cancel is first and has the focus | It is the safe answer (APP-08) |
| Only what is there now is counted | An undone or cleared measurement is not on any image |
| A hung window is destroyed, only during a close | It cannot answer, and Electron would keep it open |
| No question for signals in development | A restart after a source change would wait for an answer |

## Differences from the recording

- The question is our addition: the recorder's notes say work is lost on close with no question.

## Not tested

- Windows and CI, and a packaged application.
- A shutdown or sign-out of Windows does not ask. This is from Electron's documentation, which says the quit events are not sent then; it was not run.
- The close button of a real window manager (the test calls `close()` on the window).
- A really minimised window under a window manager (the test stubs it).
- A screen reader.
- A full reload by the dev server, which must not ask.

## Results

Linux, 2026-12-27, on the slice branch, hidden under `xvfb-run`.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 238 tests, 1 skipped |
| `pnpm contracts:check`, `pnpm licenses:check` | pass |
| markdownlint on all documents, links, README, parity and no-DICOM checks, `git diff --check` | pass |
| `e2e/unsaved.spec.ts`, `--repeat-each=5 --workers=4` | pass, 200 of 200, before the minimised window was restored |
| `pnpm e2e --workers=4`, first run | 274 passed, 3 failed, 1 skipped (see below) |
| `pnpm e2e --workers=4`, after the three tests answer the question | pass, 277 tests, 1 skipped |
| With the restore of a minimised window: `pnpm lint`, `typecheck`, `test` (238, 1 skipped), markdownlint, links, `git diff --check` | pass |
| `e2e/unsaved.spec.ts` and `launch.spec.ts`, `--repeat-each=5 --workers=4` | pass, 225 of 225 |
| `pnpm e2e --workers=4`, final code | pass, 278 tests, 1 skipped |

The failed tests were one each in `measure.spec.ts`, `regions.spec.ts` and `undo.spec.ts`. They closed or replaced a study with measurements and expected it at once; the question now comes first, as intended.

### First CI run, pull request 284

Seen:

- Linux: 290 passed, 1 failed. "closes a window whose page has crashed" passed its 30 seconds while waiting for `render-process-gone`; the page had logged "Crashing because hung".
- Windows: 284 passed, 2 failed, 7 skipped. Two tests of `measure.spec.ts` still had no window text under the image 5 seconds after opening. CI kept nothing else of them.

Changed:

- The crash test ends the page's process with `process.kill(..., 'SIGKILL')` instead of `forcefullyCrashRenderer()`.
- CI keeps `apps/desktop/test-results` of a failed desktop job for 7 days.

Measured locally, time from the call to `render-process-gone`, on 12 cores:

| Way | 10 runs, idle | 8 runs, 48 busy processes |
|---|---|---|
| `forcefullyCrashRenderer()` | 117 to 165 ms | 171 to 221 ms |
| `SIGKILL` | 5 to 8 ms | 25 to 108 ms |

The old way did not hang here. That the runner's core dump handler held the process is a guess.

No code of the application handles a crashed page: Electron closes such a window without asking it. With the close handlers of `main/index.ts` removed, the test still passed. It fails only if the application keeps such a window open.

The cause of the Windows failures was not found. The branch does not change `Viewer.tsx` or `viewport.ts`, without measurements an open starts as before, and the change in `e2e/app.ts` acts only when a test ends. The text stays empty while the first image is being read, and also if reading it failed, which the kept page would now show. A slow runner is a guess. Locally `measure.spec.ts` did not fail: 70 of 70 with `--repeat-each=5 --workers=8`, and 42 of 42 with `--repeat-each=3 --workers=8` beside 24 busy processes. The 5 second wait was not raised.

After these changes, with `dev` merged: lint, typecheck, markdownlint, links and `git diff --check` pass; `e2e/unsaved.spec.ts` five times over with 4 workers, 205 of 205. The full end-to-end run and the new workflow step were not run again here.

### After merging the custom models (R5-2)

`dev` at 02c6a1f was merged; `CHANGELOG.md` and `README.md` had conflicts, and both sides are kept. The test over Settings now also asks over "Add custom model", with Cancel and with Escape.

| Check | Result |
|---|---|
| lint, typecheck, `pnpm test` (249, 1 skipped), `contracts:check`, `licenses:check` | pass |
| links, README, parity, no-DICOM, markdownlint, `git diff --check` | pass |
| The whole e2e suite, two shards of 4 workers at once, first run | 298 passed, 1 failed, 1 skipped |
| The same, second run, same code | pass, 299 tests, 1 skipped |

The failed test was "takes a list that arrives late without touching what the user does" in `providers.spec.ts` (from R5-3): the model list did not report itself open within 5 seconds. Run alone ten times with 4 workers it passed 10 of 10. That load or another window's pointer closed the list is a guess.

The new part of the test was seen to fail when Cancel was made to close Settings while the second window was open.

After merging the overlay setting (M2-4): lint, typecheck, `pnpm test` (250, 1 skipped), links, README, parity, markdownlint and `git diff --check` pass; `settings.spec.ts` and `unsaved.spec.ts`, 58 of 58. The full e2e suite was left to CI.

![The question over the sample CT with three measurements](../screenshots/M3-7b/question.png)

Each guard was broken once, the matching tests of `e2e/unsaved.spec.ts` were run, a test failed, and the source was restored. The first 14 rows are from an earlier run, on the same sources except for the later restore of a minimised window.

| Broken guard | Failing test |
|---|---|
| An open not guarded | before Ctrl+O, File > Open recent, a drop |
| Asked also while a reading runs | progress of a reading |
| Close study not guarded | before Ctrl+W, File > Close study |
| The unload not prevented | at File > Exit, at the close button |
| Discard does not let the close through | at File > Exit, at the close button |
| Discard of an open lets the next close through | cancelled or failed open |
| Only one image counted; the history counted | count over all images |
| A second question replaces the first | one question |
| The question not withdrawn | reading replaced the study |
| Cancel and Escape discard; Cancel not first | count over all images |
| A hung page not ended | page hangs |
| A cancelled close still counts as closing | stops answering after Cancel |
| No signal handler in development | signal in development |
| A minimised window not restored | minimised window |
| The listener holds the window with nothing to lose | ends at once at each way to quit |
| Asked also with nothing to lose | before Ctrl+W |

## Plan review

By the delegating session.

## Code review

Read by the session that planned the task. One change after it: a minimised window is restored, so that the question is seen.
