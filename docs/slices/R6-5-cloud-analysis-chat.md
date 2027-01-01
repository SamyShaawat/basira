# R6-5: analysis, chat and summary with cloud providers

Issue #320. Covers ORC-16 for analysis, chat, summary and the model test. Builds on [R6-1](R6-1-model-connection.md), [M5-10](M5-10-series-analysis.md), [R7-1](R7-1-chat.md), [R5-1](R5-1-providers.md) and [R5-3](R5-3-model-updates.md).

The recorded screens are the design. On 2026-12-29 the owner said "let them like the original for now".

## Scope

In: the four cloud providers for analysis, chat, summary ([M5-11](M5-11-summary.md)) and Test model; the amber note and the line under the button as recorded; the "Provider Configuration" dialog without a key.

Out:

- "Auto-analyze on open" with a cloud provider: the question is asked for a model on this PC only.
- The custom provider and administrator limits.
- "Let AI choose the series".

## Privacy

[ADR 0020](../adr/0020-cloud-providers-receive-study-images.md) replaces ADR 0019. A provider gets the rendered pictures, the fixed prompt, the typed context, the chat and, for a summary, the observations and measurements by slide number. It gets no DICOM file, file name, path, patient name, ID, date, series description, modality or UID. Text drawn into the pixels is part of the picture; a note warns of it before the send. Institute studies need the institute's approval before real use.

Requests go from the main process only, in the session of the key test: four fixed addresses, no redirect, no cookies, no cache, the key in a header. The provider's own words are never shown or logged.

## The four APIs

Read in the official documentation on 2026-12-29.

| | OpenAI | OpenRouter | Claude | Gemini |
|---|---|---|---|---|
| Endpoint | `/v1/responses` | `/api/v1/responses` | `/v1/messages` | `/v1beta/models/{model}:streamGenerateContent?alt=sse` |
| Picture | `input_image`, data URL | the same | `image` block, base64 | `inline_data` |
| System text | `instructions` | the same | `system` | `systemInstruction` |
| Token limit | `max_output_tokens` | the same | `max_tokens` | `generationConfig.maxOutputTokens` |
| Depth | `reasoning.effort` | the same | `output_config.effort` | `thinkingConfig.thinkingLevel` |
| Not stored | `store: false` | `store: false` | no field sent | `store: false` |
| End | `response.completed` or `.incomplete` | the same | `message_stop` | `finishReason` of the last piece |

Our choice for OpenRouter: `provider.data_collection: "deny"`, so that only hosts which do not collect the data are used. A custom or free model can then be "not available".

Sources:

- OpenAI, developers.openai.com: streaming responses, images and vision, reasoning, error codes, the Responses API reference.
- Claude, platform.claude.com: `/docs/en/build-with-claude/streaming`, `/vision`, `/effort`, `/handling-stop-reasons`, `/docs/en/api/errors`, `/versioning`, `/overview` (a Console API key is accepted as `Authorization: Bearer`; `x-api-key` is the older way).
- Gemini, aistudio.google.com: stream generate content, thinking.
- OpenRouter, openrouter.ai/docs: the Responses API, provider selection, errors.

## Contracts

- `local:test`, `local:analyze`, `local:chat` and `local:summary` also take `provider`; `model` is then a line, a family of the provider's list, or `=` and a custom model id. No other new key; no new channel.
- A failure has one of: `no-key`, `refused`, `limit`, `unavailable`, `too-large`, `overloaded`, `declined`, `offline`, `error`.
- One test, analysis, chat or summary answer is written at a time, over all providers.
- No database, API, MCP, CSP or dependency change.

## Behaviour

- **Depth** sets the size of the picture as for Ollama, and the effort `low`, `medium` or `high` for our listed model lines only; another model may refuse the field. It does not lower Max tokens, because a provider's model thinks within it.
- **Test model** sends one short question, at low effort, with at most 1024 tokens.
- **Without a key** Start and the menu entries open "Provider Configuration"; Chat and Test model say the same sentence. Nothing is sent.
- **Failures** each have their own sentence. A failed image ends the run; finished observations stay. Basira itself sends nothing a second time. Chromium does send a request again when a connection it reused closes before any answer.
- **Answers** are limited per line and in all, and shown as plain text. An answer without its closing event is a failure.

## Differences from the recording

- The note with a stored key says that the images leave the PC and go to the provider.
- A warning about drawn-in text shows before the send.
- Our texts for the failures.

## Test plan

`e2e/cloud.spec.ts` runs against the fake providers of `e2e/fake-provider.ts`, reached through host resolver rules. It covers analysis, chat, a summary and Test model with each provider; streaming; Stop closing the connection; each failure; no connection; a safety refusal; markers and the key in every request; no key; refused IPC calls; contrast and layout in both themes, at both sizes and zoomed. `test/cloud.test.ts` covers the request and stream of each provider, the error codes, the size limits and one answer at a time.

## Results

Run on Windows 11 with Node 22 on 2026-12-30, after the summary, the analysis settings, the tour and the dividers were merged in: lint and type check clean; unit tests 332 passed, 5 skipped, with a limit of 30 seconds a test.

End-to-end, the whole suite on the same system, on a desktop that is not shown and with the display scale set to 100 %: 486 passed, 3 failed.

- `codecs.spec.ts` needs `uv`, which is not installed there.
- "takes the statistics of an oval region: CT in HU" is 1.75 HU off instead of at most 1, on `dev` too; why is not known.
- "asks after an open, and sends nothing before the yes" ran out of its 30 seconds while other tests were running. Alone it passed five times and took about 20 seconds; it now has more time.

No result of an earlier run on Linux is known.

## Screenshots

Our application with the synthetic samples and a fake provider, 1440x900: [panel](../screenshots/R6-5/panel-openai.png), [no key](../screenshots/R6-5/no-key.png), [observations](../screenshots/R6-5/observations.png) and [chat, dark](../screenshots/R6-5/chat-dark.png). The answers are made-up words of the test. They were taken before the summary, the tour and the dividers were merged in, so the Summary tab is still greyed there.

## Not tested

- Any real provider, key or model. Whether each accepts these requests is known only from its documentation.
- A packaged application and a screen reader.

## Code review

The change of `apps/desktop/src` was read on 2026-12-30 by a session that did not write it: what is sent and to whom, the key, the reading of the streams, the failures and the screens. No defect was found in it. Two things of the merge were put right: the Local models button no longer shows beside a provider's error, and the summary goes through the same single queue of answers.
