# R6-1: the connection to the local model, and "Test model"

Issue #237. Covers part of ORC-12, ORC-15 and ORC-16. Builds on [M5-14](M5-14-local-models.md) and [R5-3](R5-3-model-updates.md).

The recorded screens are the design (owner, 2026-12-26). Frames 1, 17, 56, 74, 76, 78, 80, 86 and 101 of the session were used, and frame 17 of the recording of 2026-12-26 for the tooltip of the model button.

## Scope

In: one function that gets an answer from a model on this PC, streamed and stoppable, for later slices; the panel beside the viewer with its four tabs, of which Analyze works; its card "1. Choose an AI model" with Provider and Model; "Test model"; the model button of the top bar.

**No study data is sent anywhere.** The test of a local model is one fixed text message.

Out:

- The Depth row and the card "2. Choose what to analyze": they come with the analysis (#186).
- Observations, Chat and Summary: their tabs are greyed until their slices.
- Images in a message.

## Contracts

- IPC: `local:test` (a usable local model name, nothing else), `local:stop-test` (no arguments), and the event `local:test-text` (the answer so far, at most four times a second, the last one before the result). The result is `done` (text, seconds, cut), `stopped` or `failed` (the refusal of the check, or `error`).
- Requests of the main process, to `http://127.0.0.1:11434` only: `POST /api/show`, then `POST /api/chat` with `model`, `messages`, `stream: true`, `options.num_predict`, and `think` only for a model that lists the capability `thinking` and, where it lists `thinking.values`, only a value among them.
- No new request to a cloud provider: `testKey` and `providerModels` as before. Main has no way to send a chat to one.
- Settings: no new field. The panel writes `provider`, `models` and `local` at once.
- No database, API, MCP, CSP or dependency change.

Sources for `/api/chat`, read on 2026-12-28: [chat](https://docs.ollama.com/api/chat), [errors](https://docs.ollama.com/api/errors) and [Ollama's API document](https://github.com/ollama/ollama/blob/main/docs/api.md). The first two give `message.content`, `done`, `done_reason` with `length`, and that a stream without `done: true` is incomplete even with HTTP 200. The capability `thinking` of `/api/show` and the refusal of `think` without it are in Ollama's source ([server/routes.go](https://github.com/ollama/ollama/blob/main/server/routes.go), `ChatHandler`); that `/api/show` may also list `thinking.values` is in [thinking](https://github.com/ollama/ollama/blob/main/docs/capabilities/thinking.mdx). Both read on 2026-12-28.

## Behaviour

- The model is checked with `/api/show` before every chat, as ADR 0019 asks: a cloud model, a missing one, one without vision (the panel is for images) and no service refuse before anything else is sent.
- `message.content` is added up; `message.thinking` is ignored. An `error` line, broken JSON, a bad status or a stream without `done: true` fails. `done_reason: "length"` says the answer was cut off.
- An answer over 64 Ki characters ends the transfer and counts as cut off.
- No time limit on the answer: loading a model can take minutes. Stop aborts the transfer.
- One test at a time. It ends when its model or provider changes, its study is closed, or its page is loaded again or closed; a late result is dropped.
- The test asks for at most 200 tokens. The reply is shown shortened to 200 characters.
- Ollama's error words are not shown or logged.
- Showing the panel or changing a choice asks no provider and no Ollama.
- For a cloud provider the note says that Basira sends no study data to it, also under a result. "Test model" is the key test of Settings, with its own limit of 10 seconds; the link is greyed while it runs.
- The top bar's button shows the model's name, with "Needs key" for a cloud provider without a stored key, and opens Settings on AI providers. Its tooltip is the provider, the panel's note and "Click to change the model."

## Differences from the recording

- The note of a cloud provider says that no study data is sent, not "Add your ... API key in Settings before analyzing.": analyzing with it does not happen.
- "Test model" for a cloud provider tests the key; no prompt is sent.
- No Custom provider: Basira has no custom endpoint.
- No Depth row and no second card yet.
- Observations, Chat and Summary are greyed.
- The reason of a missing key names the provider as Settings does ("OpenAI"), not "openai".
- What the top bar's button opens is not shown in either recording. Settings on AI providers is our choice; the recorded tooltip says that a click changes the model.
- Our texts: testing, stopped, the other failures and the cut-off reply.
- In a narrow or zoomed window the tool bars wrap, and below 900 CSS pixels the series list, the panel and the tool buttons get smaller and the tabs may wrap.

## Sizes

The panel is 340 wide. The image tools stay on one row at 1440x900.

| Window | Viewer width |
|---|---|
| 1440x900 | 832 |
| 1024x700 | 416, the tool bar on two rows |
| 1024x700 at 150% | 280 |

## Test plan

`e2e/model-test.spec.ts` runs against the fake Ollama of `e2e/ollama.ts`, moved there from the M5-14 spec and given `/api/chat`, and answers in place of the providers inside the app. It covers: exact bodies and the order of the requests; nothing of the open study in them; streaming with a split line and a split character; every failure and refusal; Stop, one at a time, double click; model, provider, study, reload and window closed during a test; one choice with Settings over a restart; every provider with its models and texts; no request by showing or choosing; the key test as the only request of a cloud test; refused IPC calls; keyboard; contrast and layout in both themes and at three sizes; recommended model names shown in full where the font allows, else with an ellipsis.

`test/ollama.test.ts`: the reading of a stream, `think`, and a stop.

Existing tests changed: `local-models.spec.ts` imports the fake from `e2e/ollama.ts`; `shell.spec.ts` expects the model button enabled with its new text; `isolation.spec.ts` lists the three new bridge functions; the helper `announced` of `drawing.ts` names the viewer's live region, since the panel has one too. `pointer.spec.ts` (resting pointer): at 1024 the image tools now take a second row, so the image area starts lower; the test works out the pointer's place in the moved area and still expects the exact pixel.

## Results

Linux, 2026-12-28, hidden under `xvfb-run`.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 265 tests, 1 skipped |
| `e2e/model-test.spec.ts`, `--repeat-each=5 --workers=4` | pass, 65 runs of 13 tests |
| All e2e files, after one build, in two shards at the same time with 4 workers each | pass, 335 tests, 1 skipped |
| markdownlint, link, README, parity and no-DICOM checks, `git diff --check` | pass |

After the review's corrections (the Model list's CSS, `think`, two layout checks):

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 265 tests, 1 skipped |
| `e2e/model-test.spec.ts`, `e2e/settings.spec.ts`, `e2e/providers.spec.ts` | pass, 78 tests, 1 skipped |
| markdownlint, link, README, parity and no-DICOM checks, `git diff --check` | pass |

With the old style both new checks failed, and without the `thinking.values` condition its unit test failed.

The first full run had 29 failures in two causes, both from this slice and then corrected: the panel's live region matched the viewer's helper, and the moved image area in `pointer.spec.ts`.

Each guard was broken alone, a test was seen to fail, and the source was restored.

| Broken guard | Failing test |
|---|---|
| Check before the chat; bad status | says why a test failed |
| Stopped before the send; `think` only with the capability; error line; end without `done`; answer limit; cut off by length | the unit tests of the reader |
| The transfer left half way is ended | says why a test failed, shows the answer |
| One test at a time; Stop aborts; the last text before the result | Stop ends the transfer |
| A reload ends the test | a test ends when its model, study or page goes away |
| Argument check of `local:test` | refuses other callers |
| Stop at a change | goes away; the provider changes |
| A late local result is dropped | goes away |
| A late key result is dropped; one key test at a time; no prompt to a cloud provider; keys read again after Settings | tests a cloud provider by its key alone |
| Tooltip; the top button opens Settings | keeps one choice |
| The second click of a double click | Stop ends the transfer |
| Tab keys move no image | shows the panel |
| Tabs wrap; the rules of a narrow window | fits and stays readable |

## Screenshots

Our application with synthetic data and fake services, 1440x900: [main window](../screenshots/R6-1/main-window.png), the panel [light with a reply](../screenshots/R6-1/panel-light.png) and [dark while testing](../screenshots/R6-1/panel-dark-testing.png), and [1024x700 with a cloud provider](../screenshots/R6-1/small-window.png).

## Not tested

- A real Ollama and any real model or provider. The fakes follow the documentation.
- Windows, a packaged application and a screen reader.
- The tooltip as the system draws it: its text and the accessible description are tested.

## Plan review

By the delegating session.

## Code review

Done on 2026-12-28 by the main session, which did not write the code: two findings, corrected (a cut model name; `think` for models that list their own values).
