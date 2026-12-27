# R5-3: AI models keep themselves up to date

Issue #282. Covers part of ORC-16, which is **not** met by this slice. Builds on [R5-1](R5-1-providers.md). Decision: [ADR 0018](../adr/0018-models-update-themselves.md).

## Scope

In: the newest version of each model line, taken from the provider's list for the stored key; every other model family of that list, offered too; the request, its cache and the changed AI providers tab.

Out: any use of the chosen model (R6); a check of a model before it is offered.

## Contracts

- IPC: `providers:models`, one boolean. It returns the exact model id of each line of each provider; with `true` it first fetches the lists that are due. Anything else is refused. No channel takes a model id from the page.
- Network: the existing `providers` session and its four origins. No CSP, API, database, MCP or dependency change; the page's session is unchanged.
- File: `provider-models.json` in the application's data folder: per provider the time, the ids of our lines and the ids of the other families.

## Behaviour

- The settings keep a line, not a version. A stored exact id of the release before is read as its line; an unknown value gives the recommended line.
- A line of ours: a strict id pattern yields the version, and versions compare as numbers (6.10 is after 6.9). The newest listed one is used, also when it is older than the built-in one. Without one in the list, or without an answer, the last good id stays, else the built-in one.
- Other families follow under "Also offered by ...", named by their exact id, sorted; the group shows only when there are any. A family is never selected by itself.
- When a chosen other family is not in the list, the tab says so and shows the recommended line. The stored choice is kept, also through Save, and counts again when the family is back.
- "Not checked by Basira: this model may not accept images." shows for another family of OpenAI or Gemini.
- The tab shows what is known at once and changes when a list arrives; the focus, an open list and the choice stay.
- A list is fetched when Settings is opened and the provider's list is a day old (a time in the future counts as old), and after a key is saved. Never at startup, so a person who uses no AI meets no keyring prompt and no connection. One fetch per provider at a time; a key saved during one is asked about after it.
- A failure is silent and nothing is logged; the next opening of Settings tries again.

### The request

GET from main with the stored key, by the rules of the key test: key in a header, redirects are errors, no cache, no cookies, 10 s. Only for providers with a stored key, OpenRouter too.

| Provider | Address | Pages | What the list says a model can do |
|---|---|---|---|
| OpenAI | `https://api.openai.com/v1/models?limit=10000` | `has_more`, `last_id` as `after` | Nothing |
| Gemini | `https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000` | `nextPageToken` as `pageToken` | `supportedGenerationMethods` (`generateContent` is required); not what it reads |
| Claude | `https://api.anthropic.com/v1/models?limit=1000` | `has_more`, `last_id` as `after_id` | `capabilities.image_input.supported` (required) |
| OpenRouter | `https://openrouter.ai/api/v1/models` | `links.next`, only on the same address | `architecture.input_modalities` (`image` required) and `output_modalities` (`text` only) |

At most five pages, and 8 MiB a page: the public OpenRouter list was 997,998 bytes with 496 models on 2026-12-27, in one page.

### What is taken from a list

Ids are untrusted text. Only letters, digits and `. _ : / -`, at most 128 characters. No name of the provider is read; all names are ours or the id itself, shown as text.

Another family is an id without its version: the first number after the last `/` that is not a size such as `120b` (Claude also writes `5-6`). The newest of each family is offered. Left out, for our lines and others: preview, experimental, alpha, beta and `latest` names, dated or numbered snapshots, `ft:` models and `:` variants such as `:batch` or `:free`; and ids that name embedding, audio, speech, transcription, realtime, live, image or video work, moderation, search, guard, rerank, robotics, computer use or old completion models. At most 1000 other families per provider; of the public OpenRouter list, 116 are offered besides our three lines.

## Models

| Provider | Lines, the first recommended | Built-in |
|---|---|---|
| OpenAI | GPT Astra, GPT Sol, GPT Luna | `gpt-6.3-astra`, `gpt-6.2-sol`, `gpt-6-luna` |
| Gemini | Flash, Carbon, Flash-Lite | `gemini-3.8-flash`, `gemini-4-carbon`, `gemini-3.5-flash-lite` |
| Claude | Sonnet, Opus, Haiku | `claude-sonnet-5-6`, `claude-opus-5-6`, `claude-haiku-5-5` |
| OpenRouter | GPT Sol, Claude Sonnet, Gemini Flash | `openai/gpt-6.2-sol`, `anthropic/claude-sonnet-5.6`, `google/gemini-3.8-flash` |

OpenAI's default changed from Sol to Astra. OpenAI's models page suggests GPT-6.3 Astra as a starting point and says it accepts images. It costs $8 in and $40 out per million tokens, Sol $2 and $10. A saved choice of Sol stays Sol, also for someone who only pressed Save before.

## Limits

- Behaviour changes without a release, and nothing new is evaluated.
- **Assumption:** the models of our OpenAI and Gemini lines accept images; those lists do not say.
- The general family rule is a rule of thumb: an id written another way can show as a family of its own, or be left out, for example a new model that exists only as a preview or `:free`.
- A line of ours whose model leaves the list keeps the last id, which may no longer work.
- Remove key keeps that provider's last list, so its versions and families stay shown until a new key brings a new list. Nothing uses them yet; R6 decides.
- Claude's list has its own `line` field. It is not used: our lines go by the id pattern.

## Pages read (2026-12-27)

- OpenAI: [list models](https://developers.openai.com/api/reference/resources/models/methods/list), [models](https://developers.openai.com/api/docs/models)
- Gemini: [Model resource](https://aistudio.google.com/api-reference/models), [list models](https://aistudio.google.com/api-reference/models/list-models), [models](https://aistudio.google.com/docs/models)
- Claude: [list models](https://platform.claude.com/docs/en/api/models/list)
- OpenRouter: [get models](https://openrouter.ai/docs/api/api-reference/models/get-models), [the public list](https://openrouter.ai/api/v1/models)

## Test plan

`e2e/providers.spec.ts`, with the fake HTTPS server of R5-1, which now also answers the lists and counts its connections. Stored lists are aged by changing the time in the file. One test uses the real sealing of the run's plain store (`--password-store=basic`), so that a fetch at startup could not go unseen. `test/providers.test.ts`: versions, variants, families, what is left out, list pages and the reading of stored settings. `e2e/isolation.spec.ts` lists the new bridge function.

## Screenshot

[The tab with a new family chosen](../screenshots/R5-3/models.png): from a written list file, without a key.

## Not tested

- Any real provider, key or keyring. No model was called.
- Windows and CI, a packaged application, a screen reader.
- The atomic write of the cache file.
- The model list through the fixed proxy (it uses the session of the key test, which is tested).

## Results

Linux, 2026-12-27, on the slice branch, hidden under `xvfb-run`.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 246 tests, 1 skipped |
| `pnpm e2e providers.spec.ts --repeat-each=5 --workers=4` | pass, 170 runs, 5 skipped (the Windows-only test) |
| `pnpm e2e --workers=4` | pass, 251 tests, 1 skipped |
| `pnpm contracts:check`, `pnpm licenses:check` | pass |
| `check_links.py`, `check_readme.py`, `check_parity.py`, `check_no_dicom.py` | pass |
| `markdownlint-cli2` on the documents, `git diff --check` | pass |

Each guard was broken alone, its test was run and seen to fail, and the code was restored. One guard, the newest version of another family, was not caught at first: the list in its test now names the newer id first.

| Broken guard | Failing test |
|---|---|
| A list is asked for again only after a day; a time in the future counts as old; no request without a key; asked after Save | asks for each list with its key, after Save and when a day old |
| No fetch at startup | asks nothing at the start, also with stored keys and an old list |
| Versions compare as numbers | takes the newest version of a line, compared as numbers (unit) |
| The newest version of another family; previews and snapshots, other kinds, the id length of 128 and the limit of 1000 families | offers every other family once; leaves out variants, other kinds and ids it cannot trust (unit) |
| Image input (Claude, OpenRouter), text output only (OpenRouter), `generateContent` (Gemini); the "Not checked" line only where the list does not say | takes only models that read images and write text |
| Our lines are not offered again as families; the line for a chosen family that has gone | offers a new family, follows its versions and says when it has gone |
| The characters of an id; the limit of 1000 families | takes no id but its own kind from a provider, and no name |
| 8 MiB a page; an error status; no redirect; a failure is caught; the 10 s limit (that test then ran into its own 30 s) | keeps the last good list through every failure |
| Five pages at most; a next page only on the same address | follows the pages of a list, five at most |
| A line not in the list keeps its last id | uses the newest version of the chosen line |
| Stored ids are checked against the line's pattern | reads a damaged or changed list file as no list |
| One fetch per provider; a key saved during one is asked about after it | asks once more for a key saved while a list is on its way |
| A stored exact id is read as its line; the form of a stored family | reads the provider and each default model (unit) |
| Only one boolean on `providers:models` | refuses other callers and other arguments |
| A list that arrives does not remount the model select | takes a list that arrives late |
| The model select fits the window with the longest ids | works by the keyboard and fits 1024 pixels with the longest ids |

## Plan review

By the delegating session.

## Code review

Read by the session that planned the task: the request, what is kept of a list, the settings of the release before, the tab. No defect found. Noted: the list that stays after Remove key (Limits).
