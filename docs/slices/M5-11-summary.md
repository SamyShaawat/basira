# M5-11: summary and its export

Part of #188 (the issue stays open for print preview and print). Covers ORC-14 for local studies and samples, and the summary part of ORC-05 and PT-118. Builds on [M5-10](M5-10-series-analysis.md), [R7-1](R7-1-chat.md) and [M3-7b](M3-7b-unsaved-question.md).

The recorded screens are the design (owner, 2026-12-26). Frames 58 and 110-121 of the first recording, 131 and 231-283 of the second, and the four exported files were used.

## Scope

In: the Summary tab; Create summary, also in the Analyze menu and with Ctrl+Shift+S; the run with Stop; the Summary window with its editor, preview and Observations tab; export as PDF, Word, HTML and plain text; the notice on every page; key images; the unsaved question; the Summary tab of Settings now takes effect.

Out:

- **Print preview and print.** They come in a second pull request, [M5-11, print](M5-11-print.md). No button is shown meanwhile. The page layout they need (`core/pages.ts`) is in place, and the PDF is already made of its pages; landscape comes with them.
- Approval before export and the audit entry: they need a server.

## Privacy

For now a summary is made only by a model on this PC: the request goes to Ollama at `http://127.0.0.1:11434` through the same `chat()` as an analysis and a chat, which checks the model first ([ADR 0019](../adr/0019-no-study-data-to-ai-providers.md)). The owner has decided that cloud providers may receive study data as in the original; a later slice builds that. Today nothing is sent to one.

The request holds fixed words, the language, the observations, the measurements and the study context. A slide is named "Slide 3" or "Series 2, slide 3". No picture, file name, path, patient name, ID, date, series description, modality or UID is sent. A model's own observation can repeat text that was drawn into a picture. The series description is added on this PC to the measurement lines of the text, as recorded.

An export is a file that the user saves where they choose. It holds what the window shows and, when on, the key images.

## Contracts

- IPC `local:summary`: `{model, observations: [{label, text}], measurements: string[], language, depth, tokens, context}` and no other key. Labels and measurement lines must have their fixed forms; all observation texts together have at most 60 000 characters. The result is that of an analysis. `local:stop-summary` ends it.
- IPC `summary:export`: `{format: 'txt', text}`, `{format: 'html' | 'docx', text, images}` or `{format: 'pdf', pages, images}`. Text has at most 200 000 characters; images are at most 32 PNGs of 8 MiB each. The answer is `done` with the path, `cancelled` or `failed` with a reason. The page names no path.
- The file is written beside the chosen one and renamed, so a failure leaves no half file and keeps an old one.
- The PDF is printed from a hidden, sandboxed window without script or preload, in a session of its own that reaches nothing.
- Word is written by our own small ZIP writer (`node:zlib`). No dependency, CSP or network lock change.

## Behaviour

- **Create summary** is greyed until there is an observation, with a cloud provider, and while an analysis or a chat answer runs. One analysis, chat, test or summary is written at a time.
- **Run:** a card with a bar and Stop; the status bar says "Generating summary...", then "Ready". Stop or a failure leaves no new summary and keeps an earlier one; a failure says why under the button.
- **Long input:** texts over the total are cut to the same length, shorter ones stay whole, and the window says so. Ollama is asked for a context window that holds the request, because its default of a few thousand tokens would silently drop most of it.
- **Text:** "Informational note only (unverified):", the answer, the hand-made measurements when "Include measurements in summary" is on and there are any, and an educational disclaimer. It can be edited; the notice of the exports cannot.
- **Window:** opens by itself; editor above, preview below, a divider that moves with the pointer and Up and Down. A line in capitals over a rule of `-` or `=` is a heading in the preview. Everything is plain text.
- **Key images:** the pictures already drawn for the analysis, of the first 32 observations, after the text, at most two on a page. Not in plain text.
- **Notice:** plain text at the top and the end; HTML in a box at the end and at the foot of each printed page; Word as a real footer; PDF at the foot of each page with "Page n".
- **Lost work:** a summary that was not exported since its last change is named in "Unsaved work". Observations, summary and edits end with the study.

## Differences from the recording

- No "Print preview" button yet (second pull request).
- The window is a modal window inside the application: it has a close button and no minimise or maximise.
- A button "Open the summary" in the tab while a summary exists, and Stop returns no summary (ours).
- While a summary is written, the greyed button has no hint. The recording shows "Analyze at least one image first." there, which is wrong with an observation present.
- The notice sentence and the disclaimer are our own words, without the maker's name or a link.
- The exports name the pictures "Slide n" and include them; the recorded exports held no image although the box was ticked.
- The PDF is A4; the recorded one is Letter. A measurement of a region has no unit outside CT.
- The line above the export row that says how many pictures go in, and the lines on cut text, are ours.
- With several series, slides are numbered "Series 2, slide 3".
- The preview's headings and the list of failures of an export are ours.
- Ours: Create summary asks "Replace the summary?" (Cancel, Replace) when the text was edited and not exported since. Nothing is sent before Replace.
- Ours: when the name is typed without its suffix and the file with the suffix exists, a second system question (Cancel, Replace) is asked, because the save dialog did not see that name.

## Results

Run on Linux on 2026-12-30, with synthetic files and a fake Ollama. No real model wrote a summary.

- Type check and lint: clean. Unit tests: 323 passed, 1 skipped.
- `summary.spec.ts`: 22 tests, five times each, 110 passed. LibreOffice 26.2 opened the Word file and `pdftotext` 26.01 read the PDF pages; where one of them is missing, its checks are left out.
- Whole end-to-end suite, before the review changes: 416 passed, 1 failed, 1 skipped (a Windows-only test). The failure was `isolation.spec.ts`, which lists the bridge methods; with the three new ones added, that spec passes.
- Guards: 43 were broken one at a time on a copy, and each made a test fail. Two did not at first ("a summary is unsaved work" without observations, and a second press of Export); a test was added for each and fails without its guard.
- Added after the review: the two questions before something is lost (a file the save dialog did not ask about, and edits of a summary). Eight more guards, each caught. `isolation`, `shell`, `help`, `analysis` and `chat` specs: 74 passed. The whole suite has not run on this code yet.
- Existing tests adapted: `analysis.spec.ts`, `chat.spec.ts` and `model-test.spec.ts` share helpers now in `ollama.ts` and `app.ts`, and no longer expect a greyed Summary tab; `help.spec.ts` follows the new line of What's new; `shell.spec.ts` lists Ctrl+Shift+S; `isolation.spec.ts` names the three new bridge methods.

- After the tour, the dividers and the full model lists were merged in, on Windows 11 with Node 22: lint and type check clean; unit tests 321 passed, 5 skipped. The end-to-end suite has not run on this merge.
- After the analysis settings (R6-3) were merged in, on the same system: lint and type check clean; unit tests 322 passed, 5 skipped, with a limit of 30 seconds a test.

- End-to-end on the same merge and system, every file, on a desktop that is not shown and with the display scale set to 100 %. Three tests expected something outdated or different on Windows, and were corrected: the first sentence of the tour (two tests of `tour.spec.ts`) and the reason for a file that cannot replace a folder (`summary.spec.ts`). With that, both files pass whole, 33 tests. One test of `open.spec.ts` failed once and then passed three times; why is not known. Two cannot pass on that computer: `codecs.spec.ts` needs `uv`, which is not installed, and "takes the statistics of an oval region: CT in HU" is 1.75 HU off instead of at most 1, on `dev` too; why is not known.

Not run: Microsoft Word, a real model, a real save dialog.

![The card while a summary is written](../screenshots/M5-11/writing.png)

![The Summary window](../screenshots/M5-11/window.png)

![The Summary window, dark and small](../screenshots/M5-11/window-dark-small.png)

Code review: the whole change of `apps/desktop/src` was read by a session that did not write it, on 2026-12-30: what is sent to the model and checked in main, the writing of files, the window that prints the PDF, the Word file and the screens. No findings. The tests were not reviewed again.
