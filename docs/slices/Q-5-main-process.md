# Q-5: split the background process code

Issue #310, part of the quality pass (#305).

## Scope

In: `main/index.ts` and `main/ollama.ts`, split into modules with one job each. A refactoring only: the channels, argument checks, origin check, session locks and proxies, and what the application does are unchanged. No test was changed.

## Modules

All in `apps/desktop/src/main`.

| Module | Job |
|---|---|
| `index.ts` | Start-up: switches, configuration, schemes, single instance, the order of `whenReady` |
| `window.ts` | The application's window: create it, find it, bring it into view |
| `sessions.ts` | The network locks and proxies of all sessions |
| `ipc.ts` | `handle`, and beside it the `Handle` type, `none`, `one` and `oneDialog` |
| `study-ipc.ts` | Opening, recent studies, samples, cancel and close |
| `provider-ipc.ts` | Keys, provider models, key test |
| `model-ipc.ts` | Local models, model test, analysis, chat, summary, plan, and the stop with the page |
| `export-ipc.ts` | Export and print |
| `ollama.ts` | Model list, model check, chat |
| `ollama-download.ts` | The download of a model: pull, state, cancel, telling the page |
| `ollama-request.ts` | What every request to Ollama goes by, and what marks a remote model |

## Order kept

- Every session is locked before the first await.
- The provider handlers are registered after the proxy is set and before the `custom` session is made direct; the model handlers after that. As before, there is no await for the proxy when none is set.

## Sizes

Lines with blanks and comments.

| File | Before | After |
|---|---|---|
| `index.ts` | 497 | 94 |
| `ollama.ts` | 226 | 137 |

The longest function was `ollama` with 162 lines; it now has 89, and is still the longest in the touched files. All touched files are within 120 lines a function, a complexity of 20 and a depth of 4. `assistant` in `main/assistant.ts` (not part of this slice) has 130 lines.

## Results

Linux, 2027-01-01.

- Lint and typecheck passed.
- Unit tests: 430 passed, 1 skipped.
- Whole end-to-end suite, two shards: 572 passed, 1 skipped (a test of Windows encryption).
- Guards broken once each, with the application rebuilt; a test failed each time:

| Broken guard | Failed |
|---|---|
| Origin check in `ipc.ts` | `test/main.test.ts` (another origin); `open.spec.ts`, `recent.spec.ts` and `providers.spec.ts` (other callers) |
| Id check of `openRecent`, `study-ipc.ts` | `recent.spec.ts` (unknown id, path) |
| Provider check of `removeKey`, `provider-ipc.ts` | `providers.spec.ts` (other callers and arguments) |
| Catalogue check of the download, `model-ipc.ts` | `local-models.spec.ts` (other callers and arguments) |
| Request check of the export, `export-ipc.ts` | `summary.spec.ts` (main refuses a path) |
| Lock of the providers session, `sessions.ts` | `providers.spec.ts`: only the key test reaches a provider; nothing asked at the start |

Code review: done by the main agent, which read the old and the new code side by side; no open remark.
