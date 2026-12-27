# R5-1: the AI providers tab, stored keys and the key test

Issue #234. Covers part of ORC-16, which is **not** met by this slice. Builds on [M2-15](M2-15-settings.md).

The recorded screens are the design. Frames 59 to 62 and 65 were used.

## Scope

In: the AI providers tab of Settings with OpenAI, Gemini, Claude and OpenRouter; a default model for each; API keys stored, removed and tested.

Out: Ollama (M5-14) and Custom (R5-2), which are not shown; the Custom models, Analysis and Summary tabs; analysis, chat and any other use of a provider or of the chosen model; the top bar's "No AI model" and the Analyze panel (R6).

**Open:** there is no switch yet for the owner to turn cloud providers off (ORC-16).

## Contracts

- IPC: `providers:keys` (which providers have a key, never the key), `providers:save`, `providers:remove`, `providers:test`. Each takes a known provider id and, where a key is given, 1 to 512 printable ASCII characters after trimming; anything else is refused.
- Network: a third session, `providers`, held in memory, reaches the four origins below and nothing else. It takes the same fixed proxy as the `server` session. The page's session, its policy and the `server` session are unchanged.
- No API, database, MCP, CSP or dependency change.

## Behaviour

- AI providers is the first tab and the one shown at opening. With advanced settings the order is AI providers, Viewer, Appearance, as recorded.
- Nothing changes until Save: typed keys and removals of all providers are applied with the other settings. Cancel, Esc and × discard them. Reset to defaults sets the provider and the models back and does not touch keys.
- A stored key is never shown: the empty field says that one is stored, and Remove key (our addition) appears. Show reveals only what is typed now.
- If a key cannot be stored, the window stays open with a message, the typed text stays and no other setting is applied. Keys of other providers that were already stored stay stored.
- While keys are being stored, Save is not taken twice and the window does not close.
- The provider and the default model of each are kept with the other settings in `localStorage`, checked on reading. **Nothing uses the chosen model yet**: that comes with the analysis.

### Storage of keys

`provider-keys.json` in the application's data folder: one entry per provider, the key encrypted by Electron `safeStorage` (asynchronous API), written to a second file and renamed. A damaged file, or an entry that cannot be opened, is taken as no key. `safeStorage` is asked to encrypt or decrypt only when there is a key to store or an entry to read, so someone who uses no AI meets no keyring prompt.

On Linux with the `basic_text` backend (no password manager), or when encryption is not available, no key is written: it is kept in memory until the application closes, and the Privacy text says so. An older entry of that provider is removed from the file.

ORC-16 says keys are kept in the operating system's **credential store**. We read this as encrypted with a key that the operating system protects: on Windows `safeStorage` uses DPAPI, not Credential Manager (which the recorded screen names); on Linux the password manager (libsecret or KWallet).

### Test key

One GET request from main, with the typed key, or the stored one when the field is empty. Without either no connection is made. The key is in a header, never in the address. Redirects are errors, no cache, no cookies, 10 s limit. Only the status is read; the provider's words are never shown.

| Provider | Request | Header |
|---|---|---|
| OpenAI | `https://api.openai.com/v1/models` | `Authorization: Bearer` |
| Gemini | `https://generativelanguage.googleapis.com/v1beta/models` | `x-goog-api-key` |
| Claude | `https://api.anthropic.com/v1/models` | `Authorization: Bearer`, `anthropic-version: 2026-10-21` |
| OpenRouter | `https://openrouter.ai/api/v1/key` | `Authorization: Bearer` |

| Answer | Shown as |
|---|---|
| 2xx | The provider accepted the key |
| 401, 403 (Gemini also 400) | Refused |
| 429 | A limit is reached |
| Claude, 400 | The key covers a whole organization; use a key made for one workspace |
| Any other status | The provider could not check the key |
| No connection, a redirect, 10 s | No answer |

A late answer is dropped when the provider or the key changed or the window closed. One test runs at a time in the window.

**Not certain:** Gemini's current pages give 401 for a bad key and also group bad keys under 400, so both count as refused. An Anthropic key scoped to the organization gets a 400 without a workspace header, which is not sent ([API keys](https://platform.claude.com/docs/en/manage-claude/api-keys), "Select a workspace"), so Claude's 400 says to use a key of one workspace. Anthropic also documents 400 for rarer cases, such as an organization on hold; they would get the same words.

Pages read (2026-12-27):

- OpenAI: [list models](https://developers.openai.com/api/reference/resources/models/methods/list), [error codes](https://developers.openai.com/api/docs/guides/error-codes), [models](https://developers.openai.com/api/docs/models)
- Gemini: [models API](https://aistudio.google.com/api-reference/models), [API keys](https://aistudio.google.com/docs/api-key), [API errors](https://aistudio.google.com/docs/api-errors), [troubleshooting](https://aistudio.google.com/docs/troubleshooting), [models](https://aistudio.google.com/docs/models) and the pages of the three models listed
- Claude: [list models](https://platform.claude.com/docs/en/api/models/list), [API keys](https://platform.claude.com/docs/en/manage-claude/api-keys), [API versions](https://platform.claude.com/docs/en/api/versioning), [errors](https://platform.claude.com/docs/en/api/errors), [models](https://platform.claude.com/docs/en/models/overview)
- OpenRouter: [current key](https://openrouter.ai/docs/api/api-reference/api-keys/get-current-key), [errors](https://openrouter.ai/docs/api-reference/errors), [public model list](https://openrouter.ai/api/v1/models)

## Models

`src/core/providers.ts`. The first of each is the recommended one. All accept images, by the provider's page (OpenRouter: its public list).

| Provider | Models | Recorded, and why changed |
|---|---|---|
| OpenAI | `gpt-6.2-sol`, `gpt-6.3-astra`, `gpt-6-luna` | `gpt-6.2-sol`, confirmed and kept. The provider's page suggests `gpt-6.3-astra` as a starting point |
| Gemini | `gemini-3.8-flash`, `gemini-4-carbon`, `gemini-3.5-flash-lite` | `gemini-3.6-flash` exists; 3.8 Flash is its newer equivalent |
| Claude | `claude-sonnet-5-6`, `claude-opus-5-6`, `claude-haiku-5-5` | `claude-sonnet-5-5` exists; Sonnet 5.6 replaces it |
| OpenRouter | `openai/gpt-6.2-sol`, `anthropic/claude-sonnet-5.6`, `google/gemini-3.8-flash` | `openai/gpt-6.2-sol`, confirmed and kept |

Not confirmed: that a given key may use a model, and the models' behaviour; no model was called.

## Decisions

| Decision | Reason |
|---|---|
| No privacy checkbox, only a note | ADR 0017: name, ID and birth date are never sent |
| One `safeStorage` file in main, no new dependency | The page cannot read a key |
| A default model per provider | Changing the provider does not lose the choice for another |
| No check of `safeStorage` at startup | No keyring prompt for those who use no AI |

## Differences from the recording

- No Ollama and Custom, and no checkbox to include identifiers.
- The privacy text is ours; it names no Windows Credential Manager.
- Remove key, Reset to defaults and the result line are ours.

## Test plan

`e2e/providers.spec.ts`. No provider is contacted: `--host-resolver-rules` leads the four host names to a local HTTPS server, whose certificate is made at test time with `openssl` and accepted only by the test, through `setCertificateVerifyProc` on the `providers` session, so the real lock is exercised. `safeStorage`'s methods are replaced where encryption is needed, except in one test of the real encryption, which runs on Windows only: **it runs only in CI and has not been run here**. Every e2e launch now passes `--password-store=basic`, so the real keyring is not used.

`test/providers.test.ts`: the key's limits, the models, the reading of stored settings, the results of each status, and the key store.

Changed: `e2e/settings.spec.ts` for the new first tab (it also checks the new tab's contrast and fit), `e2e/isolation.spec.ts` (the list of the bridge's functions), `test/settings.test.ts`.

## Not tested

- Any real provider, and so a real key.
- A real keyring or Windows DPAPI; Windows and CI (also that `openssl` is found there), a packaged application, a screen reader.
- The Windows manual proxy with this session.

## Results

Linux, 2026-12-27, on the slice branch, hidden under `xvfb-run`.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` in `apps/desktop` | pass |
| `pnpm test` | pass, 238 tests, 1 skipped |
| `pnpm e2e providers.spec.ts --workers=4 --repeat-each=5` | pass, 100 runs (20 tests) |
| `pnpm e2e --workers=4` (build, then all files), once | pass, 237 tests |
| `pnpm contracts:check`, `pnpm licenses:check` | pass |
| markdownlint on all documents, links, README, parity and no-DICOM checks, `git diff --check` | pass |

One failure was found and fixed while writing the tests: the test set up the fake certificate before the application was ready.

Each guard was broken once, a test failed, and the source was restored.

| Broken guard | Failing test (`e2e/providers.spec.ts` unless said) |
|---|---|
| Providers' session open to every address | only the key test reaches a provider |
| Redirects followed | every answer, no redirect |
| Answers cached; cookies sent | one request for each key |
| No time limit of 10 s | gives up |
| A request without a key | no connection without a key |
| Late answer shown; second test while one runs | one test at a time |
| A key to be removed still tested; Reset discards the removal | stores and removes at Save only |
| IPC arguments not checked | other callers and arguments |
| No proxy on the providers' session | the fixed proxy |
| Stored key taken before the typed one | typed or stored |
| Key saved while typing | typed or stored, and others |
| `basic_text` not noticed | no key without a protected store |
| Window closes although a key was not sealed | stays open once |
| Window closes although storing failed | storing fails |
| Window closes, or Save is taken twice, while storing | while a key is being stored |
| Typed key with other letters not refused at Save | no connection without a key |
| Provider and model not saved | keeps the choice over a restart |
| Damaged file or entry throws | damaged file, and others |
| Key written to the application's output | no key in its output |
| Unchecking advanced leaves any tab | `e2e/settings.spec.ts`, tabs |
| Key length, stored provider, stored model, older entry left on disk, opened text not checked | `test/providers.test.ts` |

After the review changes (the Anthropic organization key, the Windows test, spacing): lint, typecheck, `pnpm test` (238 tests, 1 skipped), markdownlint, links and `git diff --check` pass; `providers.spec.ts`, `settings.spec.ts` and `isolation.spec.ts` with 4 workers, once, 42 tests pass and the Windows one is skipped; the full e2e once, 237 pass and the same one is skipped. The new status line was broken once and `test/providers.test.ts` and the e2e test of the answers failed. The Windows test was not run or seen failing.

Screenshots, from the sample studies, looked at and compared with frames 59 to 62, with no key; the protected store is faked, so that the usual text shows:

- [AI providers, light](../screenshots/R5-1/providers.png)
- [AI providers, dark](../screenshots/R5-1/providers-dark.png)

## Plan review

By the delegating session.

## Code review

Read by the session that planned the task; no defect found in key handling or the network lock. Changed after it: a clear message for an Anthropic organization key, a Windows-only test of the real encryption, spacing.
