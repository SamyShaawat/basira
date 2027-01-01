# Q-7: test gaps

Issue #312, part of #305.

## Scope

Every behaviour and error path has a test that fails when it breaks, or a written reason why it cannot be tested. Also: two tests that failed in CI (#392, #393), no window of the system from a hidden run, and one row of the live test.

## Faults found and fixed in the application

| Fault | Fix | Test |
|---|---|---|
| Settings: when a key could only be kept in memory and the keys could not be read again, Save and Cancel did nothing from then on | The failure is caught and the window says that the key is kept until Basira closes | `providers.spec.ts` |
| Local models: when the browser could not be opened, the link did nothing | The window says so and shows the address | `local-models.spec.ts` |
| Print preview: Home or End pressed as a PageDown or PageUp ended its smooth scroll was lost | The preview scrolls to the top or the end itself | `print.spec.ts` |

## The two CI failures

| Failure | Cause | Fix |
|---|---|---|
| `unsaved.spec.ts`, #392: "Target page, context or browser has been closed" at Discard | The application ended, as it should, before Playwright's click had returned | One helper, `endsApp` in `e2e/app.ts`: it waits for the end and takes no notice of the act's own rejection. An act that does nothing still fails, by the wait |
| `print.spec.ts`, #393: after PageDown and End the page box stayed at 2 | The third fault above. Measured with real key presses: End, 10 frames after PageDown, was lost 15 of 15 times; at 13 other delays from 0 to 30 frames, never | A real fault of the application, not of the test: fixed there. With the fix End was lost 0 times in the same measurement |

## Windows of the system in hidden runs

Xvfb hides X windows only. Over the session bus a hidden run reached the real desktop: one file window was opened by a test of `shell.spec.ts` that pressed Ctrl+O. The tests now give the application no session bus (`DBUS_SESSION_BUS_ADDRESS: 'disabled:'`), and that test presses disabled commands only.

## Channels (`shared/ipc.ts`)

`ipc.spec.ts` calls every channel from another origin and with one argument more, and fails when a channel is added and not listed. It also calls each one as it should be called. Wrong values and error answers:

| Channels | Wrong values | Good and error answers |
|---|---|---|
| `server:status` | none taken | `server.spec.ts` |
| `app:exit` | none taken | `shell.spec.ts`, `unsaved.spec.ts` |
| `study:open-folder`, `-dicomdir`, `-samples`, `study:cancel`, `-close` | none taken | `open.spec.ts`, `dicomdir.spec.ts`, `samples.spec.ts` |
| `study:open-dropped` | `open.spec.ts` | `open.spec.ts`, `recent.spec.ts` |
| `study:recent`, `-open-recent`, `-clear-recent` | `recent.spec.ts` | `recent.spec.ts` |
| `providers:keys`, `-save`, `-remove`, `-test`, `-models` | `providers.spec.ts`, `custom.spec.ts` | `providers.spec.ts`, `custom.spec.ts` |
| `local:list`, `-check`, `-download`, `-cancel`, `-state`, `-get` | `local-models.spec.ts` | `local-models.spec.ts` |
| `local:test`, `-stop-test` | `model-test.spec.ts` | `model-test.spec.ts`, `cloud.spec.ts` |
| `local:analyze`, `-stop-analyze` | `analysis.spec.ts`, `estimates.spec.ts` | `analysis.spec.ts`, `cloud.spec.ts` |
| `local:chat`, `-stop-chat` | `chat.spec.ts`, `cloud.spec.ts` | `chat.spec.ts`, `cloud.spec.ts` |
| `local:summary`, `-stop-summary` | `summary.spec.ts` | `summary.spec.ts`, `cloud.spec.ts` |
| `local:plan`, `-stop-plan` | `cloud.spec.ts` | `plan.spec.ts`, `cloud.spec.ts`, `custom.spec.ts` |
| `summary:export`, `-print` | `summary.spec.ts`, `ipc.spec.ts` | `summary.spec.ts`, `print.spec.ts` |
| Sent to the page: `study:progress`, `local:progress`, `local:test-text`, `-analyze-text`, `-chat-text` | not callable | `open.spec.ts`, `local-models.spec.ts`, `model-test.spec.ts`, `analysis.spec.ts`, `chat.spec.ts` |

## Answers, reason by reason

| Answer | Values | Test |
|---|---|---|
| `ServerStatus` | ok, unreachable, not-configured | `server.spec.ts` |
| `KeySave`, `KeyList.memory` | stored, memory, failed | `providers.spec.ts` |
| `KeyTest` | works, refused, limit, error, offline, no-key, workspace | `providers.spec.ts` |
| `KeyTest` | no-list | `custom.spec.ts` |
| Removing a key | false | `providers.spec.ts` |
| `LocalList`, `LocalCheck` | offline, error, running with cloud models; ok, cloud, no-images, missing | `local-models.spec.ts` |
| `LocalDownload`, download refused | running, failed, none; false while one runs | `local-models.spec.ts` |
| `Answer` | done, cut, stopped, failed | `analysis.spec.ts`, `chat.spec.ts`, `model-test.spec.ts`, `custom.spec.ts` |
| `LocalAnswer` failures | missing, error and the refusals of a check | `model-test.spec.ts`, `analysis.spec.ts`, `chat.spec.ts` |
| `CloudFailure` | no-key, refused, limit, unavailable, too-large, overloaded, declined, offline, error | `cloud.spec.ts`, `custom.spec.ts` |
| `OpenResult` | cancelled, unreadable, stopped, not-dicomdir, opened none, sample | `open.spec.ts`, `recent.spec.ts`, `dicomdir.spec.ts`, `samples.spec.ts` |
| `OpenResult.truncated` | the file limit | `open.spec.ts` (new) |
| `SkipReason` | not-dicom, no-image, unreadable, no-ids, duplicate, deflated, too-large, too-deep, link, special | `open.spec.ts` (new) |
| `SkipReason` | outside, missing | `dicomdir.spec.ts` |
| `ExportResult` | done, cancelled, permission, space, missing, other | `summary.spec.ts` |
| `PrintResult` | printed, cancelled, failed | `print.spec.ts` |

## Delivered rows of the parity table

Each row that is done or partly names its test files in the [parity table](../testing/parity-table.md), and CI checks that they exist. The rows were read against the test titles; no row was found without a test of its behaviour. The rows are not repeated here.

## What cannot be tested end to end

| What | Why | Instead |
|---|---|---|
| The system's file, save and print windows themselves | Native; a hidden run has no session bus | Main's call to them is answered by the test; [live test](../testing/live-test.md) |
| A full disk, a folder that may only be read | Cannot be made in a test | Writing is made to fail with ENOSPC, EPERM, EROFS |
| A print on paper, a real Ollama, real providers | Owner's rule, no hardware | Fakes |
| The real encryption of Windows | Runs on Windows only | `providers.spec.ts`, on CI's Windows job |
| A window that goes while the application stays | On Linux and Windows the last window ends the application | The test holds the end back (`model-test.spec.ts`) |

## Guards broken

Each one alone, then built, the specs that can catch it run, and restored. "Caught" means that a test failed.

| Guard broken | Caught by |
|---|---|
| Channels: another origin is let in; one argument too many is taken (no arguments, one argument, save key, test key, model name) | `ipc.spec.ts` 'every channel answers our page only, and no argument more than it knows' |
| Arguments not checked: `summary:print` | `ipc.spec.ts`, the same test |
| Arguments not checked: `study:open-dropped`, `study:open-recent` | `open.spec.ts` 'refuses open calls from elsewhere or with wrong arguments'; `recent.spec.ts` 'refuses an unknown id, a path and calls from elsewhere' |
| Arguments not checked: `providers:keys`, `providers:save`, `providers:test`, `providers:remove`, `providers:models` | `providers.spec.ts` 'refuses other callers and other arguments'; for save also 'puts no key in its output, the page, its storage or its title'; for save and test also `custom.spec.ts` 'takes https anywhere, and http only on this PC or in the own network' |
| Arguments not checked: `local:check`, `local:download` | `local-models.spec.ts` 'refuses other callers and other arguments' |
| Arguments not checked: `local:test` | `model-test.spec.ts` 'refuses other callers and other arguments' and five tests of `custom.spec.ts` |
| Arguments not checked: `local:analyze` | 'refuses other callers and other arguments' and one more test in `analysis.spec.ts`; `cloud.spec.ts` and `estimates.spec.ts`, the tests of what is taken from the page |
| Arguments not checked: `local:chat`, `local:plan` | `chat.spec.ts` 'takes from the page no cloud model of Ollama and no words of its own'; `cloud.spec.ts` 'takes no list from the page but in the one shape' |
| Arguments not checked: `local:summary`, `summary:export` | `summary.spec.ts` 'main refuses a path and whatever else it does not know' |
| One dialog at a time: a second one is let in; a failed one stays open; the export does not use the rule | `ipc.spec.ts` 'opens one native dialog at a time, and a dialog that fails does not stop the next'; for the first also `print.spec.ts` 'asks one print window at a time, takes its Cancel, and says when printing failed' |
| The hidden pages of a PDF or a print also end the model's work | `ipc.spec.ts` 'goes on writing while the pages of a PDF or a print are drawn and closed'; `summary.spec.ts` 'a PDF leaves the analysis that runs behind the window alone' |
| A new page does not end the model's work | The page-reload tests of `analysis`, `chat`, `model-test` and `summary` |
| One stop left out when the page ends: test, analysis, chat, summary | The same tests, one each |
| The plan is not stopped when the page ends | `plan.spec.ts` 'stops the plan when its page is loaded again' (added) |
| A window that goes does not end the transfer | `model-test.spec.ts` 'a window that goes ends the transfer, also while the application stays' (added) |
| No focus ring on a study heading | `open.spec.ts` 'draws a ring on a study heading that the keyboard reaches' |
| Wrong reason for a file with no image; no file-limit message | `open.spec.ts` 'names why each file was skipped'; 'says that the rest were not examined at the file limit' |
| A key that cannot be removed counts as removed | `providers.spec.ts` 'stays open when a key cannot be removed, and closes with Cancel' |
| ENOSPC, EPERM or EROFS without its own answer (each alone) | `summary.spec.ts` 'says why a file could not be written, and writes no half file' |
| Keys cannot be read again: failure not caught | `providers.spec.ts` 'says that a key is kept in memory also when the keys cannot be read again' |
| Browser cannot be opened: failure not caught | `local-models.spec.ts` 'says so when the browser cannot be opened' |

Two guards, the stop of the plan and the stop when a window goes, were not caught at first: all
159 tests passed with each of them broken. A test was added for each, and both were then caught.

## Results

Run on Linux on 2027-01-02:

- Lint and type check: passed.
- Unit tests: 433 passed, 1 skipped.
- Whole end-to-end suite on a hidden screen: 584 passed, 1 skipped (it needs the real encryption of
  Windows), no failure, no retry.
- New and changed specs (`ipc`, `open`, `local-models`, `model-test`, `plan`, `print`, `providers`,
  `shell`, `summary`, `unsaved`, `launch`) with `--repeat-each=5`: 1040 passed, 5 skipped (the same
  test), none failed.
- Calls to the desktop's file, link, print and notification services on the session bus during all
  these runs, watched with `dbus-monitor`: 0.
- After these runs only a longer time limit of one test and one comment were changed. Those two specs
  were run again: 40 passed, no failure.
- Not run here: Windows (CI does it), a real printer, a real model.

Code review: the source changes, the CI fixes and the tests were read in full on 2027-01-02. Two
remarks, both fixed: the time limit of the file-limit test, and a stale comment.
