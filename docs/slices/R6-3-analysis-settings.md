# R6-3: the Analysis settings take effect

Issue #297. Covers the Analyse on open and Quick sample options of SET-06 for local studies and samples. Builds on [M5-10](M5-10-series-analysis.md) and [M5-13](M5-13-analysis-summary.md).

The recorded screens are the design (owner, 2026-12-26). Frame 67 and the grey fields of frame 145 were used. In the original, auto-analyze, representative slices and content-aware scoring showed no effect ([recapture](../analysis/recorded-evidence.md#recapture)); the owner decided on 2026-12-30 that they work in Basira.

## Scope

In: the grey sample fields; Auto-analyze on open; Delay between slides; content-aware scoring; a line that names the settings without effect.

Out:

- Slides per batch: each image has its own request, so that each observation belongs to one image.
- AI auto-measurements: the recapture shows estimated sizes in the text of an observation, and they were wrong (#198). A later slice decides.
- The summary options (#188) and administrator limits (they need the server).

## Privacy

Nothing new leaves the page. The analysis goes only to Ollama at `http://127.0.0.1:11434` ([ADR 0019](../adr/0019-no-study-data-to-ai-providers.md)). The question after an open sends nothing until the user chooses Start analysis, and is not asked with a cloud provider. A skipped image is not sent.

## Contracts

No IPC, settings, database, API, CSP or dependency change. The page's run takes two more values from the settings, `delay` and `threshold`.

## Behaviour

- **Grey fields.** While "Use representative slices" is off, percent, minimum, maximum, the content-aware box and the threshold are disabled and keep their values. Wrong text left in one of them does not stop Save: the stored value stays. A minimum is never stored above the maximum.
- **Auto-analyze on open.** After a study was opened (folder, files, DICOMDIR, recent, samples) with the setting on and Ollama chosen, "Analyze this study?" says how many images of the series go to which model, with the note about drawn-in text when it applies. "Not now" has the focus, and Esc is the same. It is asked once the image area has its focus and no other dialog is open. A failed or cancelled open asks nothing. An open ends a chat answer of the study before it, so the question can start an analysis. It also waits while a Help window is open, and it is not shown when a cloud provider was chosen while the study was read. Help > "What's new" names it. The samples that the guided tour opens for itself bring no question, and end one that is still to come; a question about a study of the user's waits until the tour has ended.
- **Delay.** A pause between two images that are sent, not before the first, after the last or after a failure. The progress card says "Waiting before the next image...". Stop ends it at once. The run holds the value from its start.
- **Content-aware scoring.** Only for the Quick sample while representative slices are on. The score of an image is the share of its pixels, drawn with a longest side of at most 64 in the window that is sent, that are brighter than 8 % of white. Below the threshold the image is skipped. This is our own rule; the original's is not known. The line under Start and the question say "Up to", a skipped image lowers the total of the run, and the first, middle and last can be skipped too. If every image is skipped the run fails and says to lower the threshold.
- **No effect yet.** The Analysis tab ends with "Slides per batch and AI auto-measurements have no effect yet."

## Differences from the recording

- The question after an open, the waiting line, "Up to", the failure for an empty sample and the line about settings without effect are our texts.
- Auto-analyze, representative slices and content-aware scoring had no visible effect in the original; here they do. The effect of its delay was not recorded.

## Test plan

`e2e/analysis.spec.ts`, against the fake Ollama of `e2e/ollama.ts`: the pause (its length, its words, the held value, Stop, failure, a delay of 0); skipped images (which are sent, the totals, the line, every one skipped, when scoring does not count, the window of the screen); the question (both sizes and themes, focus, Esc, contrast, nothing sent, every way of opening, the count and the note, failed and cancelled opens, a cloud provider, other dialogs, an open that ends a chat answer, a study dropped while a Help window is open, a cloud provider chosen while the study is read, the guided tour with its own samples and with a question still to come).

`e2e/help.spec.ts`: the line of "What's new" about the offer.

`e2e/settings.spec.ts`: the grey fields, their values over a save, wrong text left in them, and the line.

`test/analysis.test.ts`: the content score.

## Results

Run on 2026-12-30 on Linux, Electron hidden under `xvfb-run`, with the fake Ollama only, after `origin/dev` at `e507c54` (with [R6-4](R6-4-analyze-commands.md), the [help windows](M5-15-help-windows.md) and the server sign-in) was merged in. `b0f199f`, with the chat of [R7-1](R7-1-chat.md), was merged before.

- `pnpm lint` and `pnpm typecheck`: passed. `pnpm test`: 278 passed, 1 skipped.
- `e2e/analysis.spec.ts`, `e2e/help.spec.ts` and `e2e/model-test.spec.ts` with `--repeat-each=5`: 295 passed.
- Whole end-to-end suite: 413 passed, 1 skipped (it needs Windows).
- Markdown lint, links, README, parity table, no-DICOM, licences, secret scan and `git diff --check`: passed.
- Guards: broken one at a time on a copy of the application, each made a test fail: the grey fields and their values; when the question is asked and what it says; that nothing is sent before the yes; the pause; which images are scored and skipped. After the chat was merged in, four more: "Up to" in the card, the card's words while a chat answers, the status after an analysis that follows a chat, and an open that ends a chat answer. After the second merge, two more: the question waiting behind a Help window, and no question with a cloud provider chosen while the study was read. The question also waits behind "Provider Configuration"; this guard has no test, as that dialog shows only with a cloud provider, when there is no question anyway.

One test of M5-10, "bounds the picture and the answer by the depth", took 20 to 31 seconds under 8 workers and once went over its 30 second limit. It copied every pixel of the pictures out of the application to read their sizes; it now reads the sizes from the PNG headers and takes 8 seconds alone.

After the [tour](M5-12-tour.md) and the [dividers](R1-8-dividers.md) were merged in, on Windows 11 with Node 22: lint and type check passed; unit tests 276 passed, 5 skipped, with a test limit of 30 seconds. With the usual 5 seconds the two tests that check an 8 MB picture (4.6 and 4.7 seconds there) can time out on that laptop. The end-to-end suite has not run on this merge locally; CI runs it.

Found by the guards before the merge: the test of the question beside another dialog passed with its guard broken, because it read the status of the earlier open. Each round now opens its own count of images. A condition for the study context dialog had no effect, as an open closes that dialog, and was removed.

## Screenshots

Our application with the synthetic samples and a fake Ollama, 1440x900: [the Analysis tab](../screenshots/R6-3/settings.png), [the question](../screenshots/R6-3/question.png) and [a pause](../screenshots/R6-3/waiting.png). The answer in it is made-up words of the test.

## Not tested

- A real Ollama and any real model.
- How well the score tells an empty image from another on real scans.
- The application on Windows by hand, a packaged application and a screen reader.

## Plan review

By the delegating session.

## Code review

By the main session on 2026-12-30: the slice's source changes and the merge with the tour and the dividers. No findings.
