# R5-5: every model of each provider

Issue #321. The owner (2026-12-29): all models must be listed, not a few. Builds on [R5-1](R5-1-providers.md), [R5-3](R5-3-model-updates.md) and [M5-14](M5-14-local-models.md). Decision: [ADR 0018](../adr/0018-models-update-themselves.md), with its note. Frames 17, 75, 77, 79 and 81 were used.

## Scope

In: a built-in list of single models for the four cloud providers; every usable model of a key's list; the groups of the Model list; the installed Ollama models in the Model lists.

Out: any request with a model; the analysis with a cloud provider; a search box; a download.

## Contracts

- No IPC, main request, CSP, database or dependency change. The panel and Settings also call the existing `local:list`, when the Model list for Ollama gets the focus.
- `settings.models[provider]` may be `@` followed by the exact id of one model (letters, digits and `. _ : / -`, 1 to 128). Line ids, `+` families and `=` custom models are read as before.
- `provider-models.json` keeps every offered id in `others`, not only the newest of each family. A file of the release before is read as before and is filled by the next fetch, at most a day later.
- For whatever sends a request later: an `@` id comes from the page. Main must take it only when it is built in or in its own list (ADR 0018).

## Behaviour

- The Model list of a cloud provider, in the panel and in Settings, has the groups **Always the newest** (our three lines, the first recommended and the default), **Custom models**, **All versions** (built in, newest first) and **Also offered by** the provider (from the key's list).
- A choice of one model stays that model. No "newest version" line is shown for it.
- With a key, **Also offered by** holds: the newest version of each family that is none of our lines, which the choice follows, as before; every other version; and previews, after the others and marked "(preview)".
- Left out, as before: other kinds of models, moving `latest` names, experimental, alpha and beta names, fine-tuned models, `:` variants and ids with other characters. A snapshot by date or number is left out when the model without the date is listed or built in. At most 1000 entries.
- The name `instruct` is now left out for OpenAI's old completion models only. Elsewhere it names chat models that read images.
- A stored family choice keeps working. When the newest model of that family is built in, the list shows it at its built-in entry, and the choice still follows the family.
- A stored single model that the list no longer holds gives the recommended line and the "does not list" line; the choice is kept.
- Ollama: the twelve recorded models with their sizes, "smallest" and "graphics card" as recorded, then **Other installed models**. When Ollama does not answer, the twelve and the choice stay.

## Built-in models

Read on 2026-12-29. A hint is shown only where the provider's words say it. An id that was not found is not listed.

### OpenAI (19)

GPT-6.3 Astra (most capable: "flagship model for your hardest projects"), 6.2 Astra, 6.2 Sol, 6.1 Terra (fast), 6.1 Sol, 6 Luna (most efficient), 6 Sol, 6 Astra, 5.6 Sol, 5.6 Terra, 5.6 Luna, 5.5, 5.5 Pro, 5.4 mini, 5.4, 5.4 Pro, 5.2, 5.2 Pro, 4.1.

Sources: the [list of all models](https://developers.openai.com/api/docs/models/all) and each model's page (`/api/docs/models/<id>.md`), which names image input and text output.

- GPT-4.1 is marked deprecated, but still served and recorded, so it is listed.
- Left out: the other deprecated models (among them GPT-4o, 5.1, 5.4 nano); GPT-6.2 Cyber and gpt-oss (their pages name text input only); GPT-6 Cyber, GPT-5.6 Cyber and `gpt-rosalind-research` (for approved organizations).

### Gemini (11)

Gemini Helium, 4 Neon, 4 Hydrogen, 4 Carbon (most capable), 3.8 Flash, 3.6 Flash, 3.5 Flash-Lite (fastest), 3.1 Flash-Lite, 3.1 Pro (preview), 3 Flash (preview), 2.5 Flash-Lite.

Sources: [models](https://aistudio.google.com/docs/models), each model's page for its inputs, and [deprecations](https://aistudio.google.com/docs/deprecations).

- Recorded but left out, since the provider answers these ids with another model now: 3.7 Flash, 3.5 Flash, 2.5 Pro, 2.5 Flash, 4 Argon.
- Recorded but left out: Omni 1.2 Flash, which makes video.
- Left out: speech, image, video, music, live, embedding and robotics models, the agents, and Gemini Decision (it returns probabilities, not text).

### Claude (15)

Opus 5.6, Sonnet 5.6, Fable 5.2, Haiku 5.5 (fastest), Sonnet 5.5, Opus 5.5, Fable 5.1, Opus 5, Sonnet 5, Fable 5, Opus 4.8, Opus 4.7, Sonnet 4.6, Opus 4.6, Haiku 4.5.

Sources: [models overview](https://platform.claude.com/docs/en/models/overview) ("All current models support text and image input") and [model deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations).

- Left out: Opus 4.5 (deprecated), the retired models, and Mythos 5, 5.1 and 5.2 (limited availability).

### OpenRouter (201)

The [public model list](https://openrouter.ai/api/v1/models): 491 models, 340 with image input and text output only. Of these, the rules above leave out `~` aliases, `:` variants, experiments, other kinds and dated copies; two routers (`openrouter/free`, `typesafe/jev-router`) are left out too. The ids, newest first, are in [`built-in-models.ts`](../../apps/desktop/src/core/built-in-models.ts). All 18 recorded models are among them.

## Screenshot

[The open Model list](../screenshots/R5-5/model-list.png), of our application with the sample study.

## Differences from the recording

- Groups, and the three entries that follow the newest version.
- Recommended is our line (GPT-6.3 Astra, Gemini 3.8 Flash), not the recorded one.
- The lists are those of 2026-12-29, so they are longer and some recorded entries have gone.

## Limits

- The built-in list is fixed per release.
- A choice in the built-in list is offered also when the key's list does not hold it.
- With a key, what a list says is trusted for what a model can do; OpenAI's and Gemini's say nothing about images, and their further models are marked as not checked in Settings.

## Test plan

`e2e/providers.spec.ts`, four new tests with the fake provider: without a key, every built-in model, chosen by the keyboard and kept over a reload, with no connection; with a key, older versions, snapshots, aliases and previews, a chosen model that stays or goes; 600 models in one list at 1024x700; a choice of the release before. `e2e/model-test.spec.ts`: the Ollama lists of the panel and Settings with 200 installed models, unreadable lists and no Ollama. A list of a provider that fails to load is in the existing failure test. `test/providers.test.ts`: the rules and the built-in lists.

Existing tests adapted, because the lists are longer and grouped: the option counts and texts (only the group "Always the newest" or "Also offered by" is read now); the models read from a list, which now hold single versions too; `gemini-4-neon` became `gemini-4-quartz` and `claude-fable-5-2` became `claude-nova-1` where a model that is not built in is meant; the custom models group is second; a single dated or preview id is no longer expected to give nothing.

Two test faults showed up under repeated runs and were fixed; neither is in the application.

- "takes a list that arrives late" failed about once in five: an open list is a window of its own, and it closed when another test started an app on the same X screen (shown with a probe: 3 of 3 times; alone the test passed 20 of 20). It now runs on a screen of its own.
- "sends the model one message with nothing of the study" (from R6-1) failed twice in ten: it could end before the first image was loaded. It now waits for that load first.

## Not tested

- Any real provider, key, keyring or Ollama. No model was called.
- Windows and CI, a packaged application, a screen reader.

## Results

Linux, 2026-12-30, on the slice branch, hidden under `xvfb-run`.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 279 tests, 1 skipped |
| `providers.spec.ts` and `model-test.spec.ts`, `--repeat-each=10 --workers=8` | 598 passed, 2 failed, 10 skipped (the Windows-only test). Both failures were the R6-1 test above; after its fix it passed 30 of 30 |
| The whole e2e suite, two shards of 4 workers at once | pass, 402 tests, 1 skipped |
| `pnpm contracts:check`, `pnpm licenses:check` | pass |
| `check_links.py`, `check_readme.py`, `check_parity.py`, `check_no_dicom.py`, the secret scan | pass |
| `markdownlint-cli2` on the documents, `git diff --check` | pass |

Each guard was broken alone in a copy and a test was seen to fail: 23 guards. One, the built-in ids offered a second time by the list filter, was not caught at first; a unit assertion was added.

| Broken guard | Failing test |
|---|---|
| Built-in versions shown; a stored `@` id read | offers every built-in model without a key |
| A stored `@` id checked; a dated id is not followed as a family; "instruct" left out for OpenAI only | unit tests |
| Snapshots, `latest` names, the newest of a family twice, previews last and marked, a chosen model that is now a family's newest | offers every model of a key list |
| Built-in ids offered twice | unit: offers every single version |
| At most 1000 entries | takes no id but its own kind from a provider |
| A family at its built-in entry: shown there, once, with the "newest version" line | keeps a choice of the release before |
| The Ollama lists: asked on focus (panel and Settings), no entry twice, the choice before an answer, the old list dropped | lists the recorded local models |

## Code review

Code review: Pending.
