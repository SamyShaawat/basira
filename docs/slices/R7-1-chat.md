# R7-1: chat about the open study with a local model

Issue #300. Covers ORC-01 and the Stop of ORC-05 for local studies and samples. Builds on [M5-10](M5-10-series-analysis.md).

The recorded screens are the design (owner, 2026-12-26). Frames 57 and 106-109, and frames 130 and 210-231 of the recording of 2026-12-26, were used.

## Scope

In: the Chat tab with its greeting, questions and answers, the box "Include the image on screen", Send and Stop, Clear, and the question before a conversation is lost.

Out:

- Kept history (ORC-09) and the audit entry: they need a server. Nothing of a chat is written to disk.
- The measurements, series and slice as context of a question (ORC-01): they belong to the server's assistant.
- The summary (#188).

## Privacy

A question goes only to Ollama at `http://127.0.0.1:11434` ([ADR 0019](../adr/0019-no-study-data-to-ai-providers.md)), through the same `chat()` as an analysis, which checks the model with `/api/show` first. A request holds fixed rules, the typed questions, the earlier answers and, when the box is ticked, one rendered picture on the last question. It holds no DICOM file, file name, path, patient name, ID, date, series description, modality or UID. **Study context is not sent with a chat**: the window says that it goes with an analysis. Text drawn into the pixels is part of the picture; a note warns of it.

## Contracts

- IPC `local:chat`: `{model, turns, image?, depth, tokens}` and no other key. `turns` are `{role, text}` with role `user` and `assistant` in turn, first and last `user`, at most 40; a question has 1 to 4000 characters, an answer at most 65536. `image` is a PNG of at most 8 MiB. The result is that of `local:analyze`.
- IPC `local:stop-chat` (no arguments) and the event `local:chat-text` (the answer so far, at most four times a second).
- Main writes one answer at a time: a test, an analysis and a chat exclude each other. All end when the page is loaded again or closed.
- The rules around the questions are a constant of `core/chat.ts`; the page cannot send any.
- No database, API, MCP, CSP or dependency change.

## Behaviour

- **Send.** Enter or Send. A blank question does nothing. The field is emptied and keeps the focus. The bubble says "Thinking..." until the first text, then shows the text as it comes. The status bar says "AI responding...", then "Ready".
- **Finished.** The answer begins with "Informational note only (unverified):" on its own line, also when it was stopped or failed half way. It is shown as plain text.
- **Stop.** While an answer is written Send is "Stop". The text written so far stays, with "Stopped." under it. A double click on Send does not stop.
- **Failure.** The bubble says why, in the words of an analysis, and the question stays. An answer with no text is a failure. A cut-off answer says so.
- **History.** The earlier questions go along with their answers, without our first line. A question without any answer is left out. The oldest pairs are left out beyond 40 turns.
- **Image.** Off at first; it stays as set until the study ends. The picture is the image on the screen when Send is pressed, drawn as for an analysis (window of the screen, no drawings, size by Depth). Depth and Max tokens of Settings apply to a chat as to an analysis. Earlier pictures are not sent again.
- **Cloud provider.** Send is disabled and the line says that nothing will be sent to it.
- **One at a time.** While a chat answers, "Start analysis", "Test model" and the Analyze menu's run entries are disabled, and the card says why. While an analysis or a test runs, Send is disabled and a line says why.
- **State.** The conversation and the typed text go on while another tab, the start page or another series is shown, and end with the study. A folder or a disc can hold more than one study, also of different patients: opened together they are one study here, so the conversation goes on over them and the earlier turns are sent with the next question. The questions count as unsaved work.
- **Clear.** Stops a running answer and empties the conversation at once, without a question. The result of Clear was not recorded.
- **List.** It follows the end while the user is there, and does not move when they scrolled up. A new question of the user goes to the end.

## Long conversations

Basira does not set the context length (`num_ctx`), so Ollama's own applies: by default 4k tokens with less than 24 GiB of video memory, 32k below 48 GiB and 256k above ([Ollama: context length](https://docs.ollama.com/context-length)). In Ollama's current source (`server/prompt.go`, read on 2026-12-29), a chat that does not fit loses its oldest turns without an error or a notice, unless the request says `truncate: false`. The system message, so our rules, and the last message are kept. With a 4k context this can happen well before 40 turns, and the window still shows what the model no longer sees. No limit was added: the context length depends on the user's computer and settings, so a fixed limit would cut too much on one and too little on another. Not tried with a real Ollama.

## Differences from the recording

- Stop; the original greys Send and the field while it answers. Our field stays usable, so that the next question can be typed.
- The line under the box, the note about drawn-in text, and the lines that say why Send is disabled.
- Nothing is sent to a cloud provider.
- Unsaved chat questions are asked about.

## Test plan

`e2e/chat.spec.ts` runs against the fake Ollama of `e2e/ollama.ts`: the tab and its keys; blank and too long questions; the exact request bodies and the history; the image (the same bytes as an analysis of that image, only when ticked, only on the last question); the box and the warning; markers in names, paths, identifiers and study context that no request holds; no request to a cloud provider with keys stored, and refused IPC calls; Stop at each point; no text of a stopped answer in the next one; every failure and markup as plain text; the 40 turns; one answer at a time; the state while elsewhere, Clear, the unsaved question and another study; a reload; the following list; contrast and layout in both themes, at both sizes and zoomed.

`test/chat.test.ts`: the request check, the rules and the turns.

## Results

Run on 2026-12-29 on Linux, Electron hidden under `xvfb-run`, with the fake Ollama only.

- `pnpm lint` and `pnpm typecheck`: passed. `pnpm test`: 277 passed, 1 skipped.
- `e2e/chat.spec.ts` with `--repeat-each=5`: 75 passed.
- Whole end-to-end suite: 392 passed, 1 skipped (it needs Windows).
- Guards: 41 broken one at a time on a copy of the application, each made a test fail: the checks of a request; what is sent (rules, the picture on the last question only, the token limit, the history); no sending with a cloud provider; one answer at a time; Stop, Clear, a reload and the end of a study; the unsaved question; the following list and the keys.

Found while finishing:

- Text of a stopped answer could appear in the next one, when Stop and Send were pressed before the page had read the text already on its way. The page now ignores answer text until main confirms the stop. The test failed without this.
- A test of Stop while the picture is made waited a fixed time that was shorter than the encoding, so it passed with its guard broken. It now waits for the picture.
- `sendQuestion` in `App` checked the provider and a running analysis again, which the Chat tab already does. The second check was removed.

Adapted tests: `analysis.spec.ts`, `model-test.spec.ts` and `isolation.spec.ts` for the enabled Chat tab and the new IPC calls; `ollama.test.ts` for the listeners of `ollama()`, now one object.

## Screenshots

Our application with the synthetic samples and a fake Ollama, 1440x900: [the greeting](../screenshots/R7-1/greeting.png), [an answer being written](../screenshots/R7-1/answering.png), [answered](../screenshots/R7-1/answered.png) and [dark, with a stopped and a failed answer](../screenshots/R7-1/dark.png). The answers in them are made-up words of the test.

## Not tested

- A real Ollama and any real model. How good the answers are is unknown, and so is what happens to a long conversation (see [Long conversations](#long-conversations)).
- Windows, a packaged application and a screen reader.
- Enter while an input method composes a word, and Enter with Ctrl or Alt.

## Plan review

By the delegating session.

## Code review

By the delegating session, on the whole change, with the privacy rules first. Its remarks (late text of a stopped answer, the listeners of `ollama()`, long conversations, several studies) are done; no open remark.
