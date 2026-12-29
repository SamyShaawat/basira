# M5-10: series analysis with a model on this PC

Issue #186. Covers ORC-11, ORC-13 and the Depth of ORC-12 for local studies and samples. Builds on [R6-1](R6-1-model-connection.md), [M5-14](M5-14-local-models.md), [M5-13](M5-13-analysis-summary.md) and [M3-7b](M3-7b-unsaved-question.md).

The recorded screens are the design (owner, 2026-12-26). Frames 1, 4, 18, 19, 45, 48-50, 56, 80, 102-105 and 128 were used, and the run, stop, menu and study context frames of the recording of 2026-12-26.

## Scope

In: the Depth row; the card "2. Choose what to analyze"; study context; the Analyze menu and its keys; the run with progress and Stop; the Observations tab; the question before observations are lost.

Out:

- Analyze on open, delay, slides per batch and content scoring (kept in Settings, not used).
- Auto-measurements (#297).
- Let AI choose the series (#206): it needs a model on the institute's server (ORC-17).
- The context-used panel.
- Chat (R7) and summary (#188).
- The audit entry: it needs a server.

## Privacy

Images and study context go only to Ollama at `http://127.0.0.1:11434` ([ADR 0019](../adr/0019-no-study-data-to-ai-providers.md)). Main has no way to send them elsewhere, and the model is checked with `/api/show` before every chat. A request holds the rendered picture, a fixed prompt and the typed context. It holds no DICOM file, file name, path, patient name, ID, date, series description, modality or UID. Text drawn into the pixels is part of the picture; a note warns of it.

## Contracts

- IPC `local:analyze`, for one image: `{model, image, depth, tokens, context}` and no other key. `image` is a PNG of at most 8 MiB, `tokens` is within the limits of Max tokens, `context` has at most 4000 characters. The result is `done` (text, cut), `stopped` or `failed`.
- IPC `local:stop-analyze` (no arguments) and the event `local:analyze-text` (the length of the answer so far, at most four times a second).
- Main writes one answer at a time: a test and an analysis exclude each other. Both end when the page is loaded again or closed.
- `/api/chat` as in R6-1, with `images` (base64) on the user message.
- Settings: the new field `depth`.
- A series carries one boolean, `burned`, to the page. No other header value was added.
- No database, API, MCP, CSP or dependency change.

## Behaviour

- **Depth.** The recording does not show what it changes. Ours:

  | Depth | Longest side | Tokens of the answer | Thinking |
  |---|---|---|---|
  | Fast | 512 px | at most 512 | no |
  | Balanced (default) | 768 px | at most 1024 | no |
  | Deep | 1024 px | Max tokens of Settings | allowed |

  The answer is never longer than Max tokens. A picture is never enlarged.
- **Choices.** This image; a quick sample (default); every image in this series; every series in this study, in the order of the series list. The choice is not stored.
- **Quick sample.** 10 %, at least 6 and at most 30 images, or the numbers of Settings when "Use representative slices" is ticked. Rounded up, evenly spaced, with the first, middle and last image, never over 32. A smaller series is sent whole.
- **Picture.** The whole image with square pixels, without overlay or drawings. A series on the screen uses the window of the screen, the others their file's window or the CT default. One picture is made at a time.
- **Run.** It goes on while the start page or another series is shown. Its images, model, depth, tokens and context are fixed at the start. A new run replaces the earlier observations. Stop keeps the finished ones and drops the unfinished text.
- **Failure.** The first image that fails ends the run; finished observations stay, and the tab says why and how many images were done. An answer with no text is a failure. There is no time limit for one image.
- **Observations.** Each is marked unverified and shown as plain text. Choosing one shows its text and its image.
- **Burned-in text.** A note shows before Start when a chosen series has the modality US, SC, XC or OT, or an image without BurnedInAnnotation NO. The synthetic samples already have NO; they were not changed.
- **Cloud provider.** Start and the menu entries are disabled, and the card says that no images will be sent to it.
- **Lost work.** Observations, a running analysis and measurements are named in the question "Unsaved work". Observations, context and a run end with the study.

## Differences from the recording

- The sentence of the quick sample ends "in less time", not "at a lower cost", which is about paid providers.
- "1 observation", not "1 observations".
- Nothing is sent to a cloud provider; the card says so instead of counting images for it.
- Let AI choose the series is listed and disabled.
- Our texts: the other sentences under the choice, the note about drawn-in text, the failures, the cut-off mark and the unsaved question.

## Test plan

`e2e/analysis.spec.ts` runs against the fake Ollama of `e2e/ollama.ts`. It covers the second card; the exact request bodies and the order of the images; the pictures compared by their pixels (window, size, square pixels); markers in names, paths and identifiers that no request holds; no request to a cloud provider with keys stored; study context; Stop in each phase; every failure; the observations and their images; a run while the start page, another series or another study is shown; the menu and keys; the burned-in note; the unsaved question; a closed study, a reload and a closed window; refused IPC calls; contrast and layout in both themes, at both sizes and zoomed.

`test/analysis.test.ts`: the sample, the prompt, the request check, the stored depth and the burned-in flag.

## Results

Linux, 2026-12-29, hidden under `xvfb-run`.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 274 tests, 1 skipped |
| `e2e/analysis.spec.ts`, `--repeat-each=5 --workers=4` | pass, 120 runs of 24 tests |
| All e2e files, after one build, in two shards at the same time with 4 workers each | pass, 360 tests, 1 skipped |
| markdownlint, link, README, parity, secret and no-DICOM checks, `git diff --check` | pass |

Existing tests changed, each because the behaviour was meant to change:

- `unsaved.spec.ts` and the helper in `drawing.ts`: the question is titled "Unsaved work".
- `isolation.spec.ts`: three new bridge functions.
- `model-test.spec.ts` (the panel): Observations is enabled, the second card is there, and the tab keys move between the two working tabs.
- `shell.spec.ts`: the shortcuts list has Ctrl+Enter and Ctrl+.; the test chooses Ollama, so that Start analysis is enabled.

`test/dicom.ts` can now write BurnedInAnnotation and a VOI LUT table, and `test/settings.test.ts` stores the depth.

Each guard was broken alone, a test was seen to fail, and the source was not changed: the breaks were made in copies.

| Broken guard | Failing test (`analysis.spec.ts` unless named) |
|---|---|
| Argument check of `local:analyze`, also an extra argument | refuses other callers |
| A reload ends the run | a reload ends the run |
| One answer at a time; Stop ends its own kind only; a locked Provider, Model, Depth, choice and "Test model"; no second run from the menu; the status bar after another series | goes on while the start page or another series is shown |
| Stop aborts the transfer and reaches main; nothing is sent for a picture or answer that comes after Stop | keeps what is finished at Stop |
| A read that fails after Stop is dropped | ends the run at an image that cannot be drawn |
| Max tokens and thinking by depth; no enlarging | bounds the picture and the answer by the depth |
| The window of the screen, only for its series | draws each picture whole |
| The window of the screen over the file's table | takes a window of the screen over the table of the file |
| No run with a cloud provider | sends nothing to a cloud provider |
| Observations end with a new study; a closed study ends the run and resets the choice | asks before observations or a run are lost; a closed study ends the run |
| Observations and a running analysis count as unsaved work | asks before observations or a run are lost |
| Ctrl+Enter in a text field | starts from the menu |
| A test makes way for a run | a test of the model makes way |
| An answer with no text fails | says why a run failed |
| No burned-in note for a cloud provider | warns before text in the pictures may be sent |
| Blank context; its limit; dropped with the study | adds study context |
| The arrow keys scroll the observation's text | shows the observations as recorded |
| Tab keys move no image | `model-test.spec.ts`, shows the panel |
| Request check (keys, model name, bytes, size, PNG, depth, tokens, context); sample (at least three, all of a small series, the Settings box, the middle); notes cannot close their block; nothing about empty notes; the burned-in flag (missing tag, modality); the stored depth | `test/analysis.test.ts` |

Three breaks were not caught, because a second guard covers the same case. All three guards stay.

| Broken guard | Covered by |
|---|---|
| A closed window ends the run | the application quits with its last window, which ends the connection |
| The check for Stop before a picture is made | the check after the picture, before anything is sent; only an unused picture would be made |
| Main drops the late text of a stopped answer | the panel takes a test's text only while testing, and shows a run's count only while it runs |

Not broken on their own, since no test can see the difference: the second check for a closed study when an image is read, forgetting an image the viewer does not hold, and the second refusal of a run while one runs or with a cloud provider (in the hook and on the button).

## Screenshots

Our application with the synthetic samples and a fake Ollama, 1440x900: [main window](../screenshots/M5-10/main-window.png), [card 2](../screenshots/M5-10/card-2.png), [running](../screenshots/M5-10/running.png), [observations with a chosen card](../screenshots/M5-10/observations.png) and [dark](../screenshots/M5-10/dark.png). The answers in them are made-up words of the test.

## Not tested

- A real Ollama and any real model. How good the descriptions are, and whether Deep helps, is unknown.
- Windows, a packaged application and a screen reader.

## Plan review

By the delegating session.

## Code review

By the delegating session, 2026-12-29: the code, the tests and the documents were read in full. No open remark.
