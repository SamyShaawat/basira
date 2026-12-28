# M5-14: a model on this PC with Ollama

Issue #211. Covers ORC-15 as changed by [ADR 0019](../adr/0019-no-study-data-to-ai-providers.md). Builds on [R5-1](R5-1-providers.md) and [M5-13](M5-13-analysis-summary.md).

The recorded screens are the design (owner, 2026-12-26). Frames 63, 88, 89 and 100 were used.

## Scope

In: Ollama in the Provider list of Settings; the Local models window (service state, the twelve recorded models, download with progress and cancel, other installed models, use, refresh); the check that a chosen model runs on this PC and reads images.

**No study data is sent to Ollama yet.** AI analysis and chat are R6.

Out:

- AI analysis and chat (R6).
- The Analyze panel with its own "Local models..." link, and the model button in the top bar (R6).
- Deleting installed models.
- The administrator switch and the audit entry: they need a server.
- A base URL field: no address can be entered (ADR 0019).

## Contracts

- Settings, in the page's `localStorage`: `provider` may be `ollama`; new `local`, the exact Ollama name, `qwen3.5:2b` by default. A stored name that is not usable (wrong characters, over 128, or a cloud name) reads as the default. The default provider is unchanged.
- IPC, each with strict argument checks: `local:list`, `local:check` (a usable model name), `local:download` (an id of the catalogue), `local:cancel`, `local:state`, `local:get` (opens `https://ollama.com/download` in the system's browser), and the event `local:progress`.
- Requests of the main process, to `http://127.0.0.1:11434` only: `GET /api/tags`, `POST /api/show` `{"model": name}`, `POST /api/pull` `{"model": id}`.
- No database, API, MCP, CSP or dependency change.

## Behaviour

- Main makes every call, in an in-memory session of its own whose filter allows only that origin. It is never given the proxy. No redirect is followed, nothing is cached, no cookie or `Origin` header is sent.
- Nothing is asked of Ollama until the Local models window opens; opening Settings asks nothing, also with Ollama chosen.
- List: 10 seconds, at most 8 MB. No connection or no answer in time reads as not running; a bad status, no JSON or no `models` array as a program that does not answer like Ollama. Entries with an unusable name or size are dropped.
- Download: one at a time, with no time limit. It counts as done only at a line whose status is `success`. An error line, a bad status, broken JSON, a line over 1 MB, more than 1000 layers or a stream that ends early fails it. Progress is the sum over the layers; the speed leaves out what a stopped download had already left.
- A download goes on while the window is closed and is shown again when it opens. It ends with the application.
- Cancel ends the transfer. Ollama keeps the part it has, so the next download continues.
- The page is told of progress at most four times a second, and always of the last state.
- "Use" and "Use selected" check the model first. A usable one goes into the Settings window's draft and closes Local models: Save keeps it, Cancel discards it. Otherwise a message says why, and the window stays. An answer that comes after the window closed, or after a newer choice, is dropped.
- Nothing Ollama answers in words is shown or logged.

## Cloud models

Ollama can list models that run in Ollama's own cloud. Basira recognises one by either sign, and refuses it:

- a non-empty `remote_host` or `remote_model`, in the entry of `/api/tags` or in the answer of `/api/show`;
- a name that ends in `-cloud` or `:cloud`, in any case.

In the list they are left out and only counted. A check of `/api/show` also asks for `vision` in `capabilities`. R6 must check again before each send. **Limit:** this trusts what Ollama reports. A service on that address that hides where it runs a model cannot be found out.

Sources, read on 2026-12-28 when the design was planned: [list](https://docs.ollama.com/api/tags), [pull](https://docs.ollama.com/api/pull), [errors](https://docs.ollama.com/api/errors), [cloud](https://docs.ollama.com/cloud) and the tag pages of the [library](https://ollama.com/library). `/api/show` was checked through Ollama's API document. The twelve ids were in the library that day and read images.

## Model texts

The names, sizes and the advice of the first three are recorded. **The advice of the other nine is our estimate from the download size, not measured.**

## Decisions

| Decision | Reason |
|---|---|
| Main only, own session, one fixed address | ADR 0019 |
| `ProviderId` stays the four cloud providers | Keys, the key test and model lists cannot be asked for Ollama |
| Only the catalogue can be downloaded | The page cannot make Ollama fetch any other name |
| One button on each card changes from Download to Cancel to Use | The focus stays on it |
| The second click of a double click is ignored there | It would cancel what the first began |
| Native `progress` and list | No new dependency |

## Differences from the recording

- No "API key or base URL" field and no "Test key" for Ollama; a group says that it runs on this PC, with the button "Local models...". The recorded window reaches it from the Analyze panel, which does not exist yet.
- The Privacy group has no box for identifiers, and says that nothing of a study leaves the computer.
- One more sentence in the introduction: Ollama downloads models from the internet, and nothing of a study is sent.
- Cloud models are left out and counted.
- The window is drawn inside the application, with no minimise or maximise button.
- Our texts: the advice for nine models, progress, failure, refusals and the answer of a program that is not Ollama.
- For the cloud providers the privacy sentence is now "Nothing of a study is sent to a provider."

## Test plan

`e2e/local-models.spec.ts` runs against a fake Ollama on a free loopback port. A Chromium host rule leads the fixed address to it and resolves no other name, so no real Ollama and no outside address is reached; "not running" maps the address to nothing. It covers: no request before the window; the exact requests; the recorded texts and order; each status; cloud models; refusals; Save, Cancel and restart; download, progress, cancel, one at a time, every failure; a redirect; the proxy; other sessions and the page reaching nothing; refused IPC calls; the download link; keyboard and focus; contrast and fit in both themes, also zoomed.

`test/ollama.test.ts`: names, list, check and the reading of a download. `test/settings.test.ts`: the two settings.

## Results

Linux, 2026-12-28, hidden under `xvfb-run`.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 262 tests, 1 skipped |
| `e2e/local-models.spec.ts`, `--repeat-each=5 --workers=4` | pass, 75 runs of 15 tests |
| All e2e files, after one build, in two shards at the same time with 4 workers each, before the review's corrections | pass, 322 tests, 1 skipped |

After the review's corrections (CSS, the fit test, README and screenshots):

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 262 tests, 1 skipped |
| `e2e/local-models.spec.ts`, `--repeat-each=5 --workers=4` | pass, 75 runs of 15 tests |
| `e2e/local-models.spec.ts` with DejaVu Sans | pass, 15 tests |
| `e2e/settings.spec.ts`, `e2e/providers.spec.ts`, `e2e/unsaved.spec.ts` | pass, 105 tests, 1 skipped |
| markdownlint, link, README, parity and no-DICOM checks, `git diff --check` | pass |

In CI on 2026-12-28, job `desktop (windows-2025, 1)`, one test failed: "drops an unfinished region when the image changes" (`regions.spec.ts`). The first image still showed "Loading image..." after 5 s, and the page had been read only 3 times in that time; the same test passed on Linux, and this slice does not touch the viewer. A stalled runner is the likely cause, not proven; the default wait of an `expect` in the e2e tests is now 15 s, with no retries.

With the old height rule, "stays readable and fits" failed: the window's content was 12px higher than the window.

Each guard was broken alone, a test was seen to fail, and the source was restored.

| Broken guard | Failing test |
|---|---|
| The service's report of a remote model | reads the list (unit) |
| The cloud name, in the check of names | stored settings (unit) |
| The `vision` check; an early end; an error line; the line and layer limits; speed without what was there; progress above a layer's size; one download at a time; the stored name | the unit test of each |
| Redirects refused; the 8 MB limit; a greyed Download does nothing | says what it finds at the address |
| No cookies; the last progress is sent; the list is asked after a download; a window opened again gets the state | downloads with its progress |
| The session's filter | reaches Ollama from main only |
| No proxy (the session was given it) | sends nothing of it through the proxy |
| Argument checks of check and download | refuses other callers |
| Cancel ends the transfer; a late end of a cancelled download; the double click; no list after a cancel | downloads one at a time |
| A failed transfer is ended | says when a download fails |
| A late check is dropped | checks a model before it takes it |
| Refresh drops the choice | shows the window as recorded |
| Escape closes the top window only | works by the keyboard |

## Screenshots

From the fake, 1440x900: [Settings with Ollama](../screenshots/M5-14/settings-ollama.png), Local models [light](../screenshots/M5-14/local-models-light.png) and [dark, downloading](../screenshots/M5-14/local-models-dark.png).

## Not tested

- A real Ollama and any real model. The fake follows the documentation. That `/api/pull` streams `application/x-ndjson` is documented, not tried ([pull](https://docs.ollama.com/api/pull), [errors](https://docs.ollama.com/api/errors)); it matters, since Chromium holds back a stream that has no type.
- Windows, a packaged application and a screen reader.
- Whether this computer's memory suffices for a model: nothing checks it.

## Plan review

By the delegating session.

## Code review

By the delegating session: every source file, the tests, the documents and the screenshots, compared with frames 63, 88, 89 and 100. Found and corrected: the lower edge of the window was cut, two README sentences, the dark screenshot.
