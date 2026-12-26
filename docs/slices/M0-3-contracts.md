# M0-3: Contracts

Implements [ADR 0012](../adr/0012-monorepo-generated-contracts.md). No functional requirement is covered; this is a foundation slice.

## Scope

In: `packages/contracts` with `openapi.json` and `api.d.ts`, both generated from the orchestrator; commands to generate them and to check for drift; type-only use by the desktop.

Out: CI jobs, an HTTP client, runtime validation and any change to the API. The desktop does not call the server yet.

## Versions

openapi-typescript 7.13.0 with TypeScript 5.9.3, the newest line its peer range (`^5.x`) accepts. The desktop stays on TypeScript 6.0.3. `pnpm-lock.yaml` is the record.

## Decisions

| Decision | Reason |
|---|---|
| Commit both generated files | The desktop type-checks without Python, and an API change shows in review |
| Types only, no client code | Nothing calls the server yet |
| The export script builds the settings with a fixed placeholder key and reads nothing from the environment | The schema does not depend on settings, and no real key is needed |
| The check writes nothing and compares bytes; a missing file is drift | The result does not depend on what is staged in git |
| `api.d.ts` is checked with `openapi-typescript --check` | It compares the whole file, so no own comparison is needed |

## Impact

New: the `contracts` package, `services/orchestrator/scripts`. Changed: `pnpm-workspace.yaml` (`packages/*`), root `package.json`, the desktop's development dependencies, mypy `files`. The server code and the API are unchanged. Nothing in `apps/desktop/src` imports the package.

## How to run

From the project root, with uv installed:

```bash
pnpm contracts:generate   # after an API change; commit the result
pnpm contracts:check
```

Never edit the two generated files by hand.

## Test plan and results

| Test | Result |
|---|---|
| Export writes a file the check accepts, without `ORCHESTRATOR_` variables, with LF endings and without the placeholder | pass |
| Check fails on a changed or missing file and writes nothing | pass |
| Desktop types a health response; its fields match the schema's required list | pass |
| Type check rejects a wrong value and an unknown field | pass |
| Generating twice gives the same files | pass (run by hand) |
| `pnpm contracts:check` fails after an edit to `openapi.json`, an edit to `api.d.ts`, removal of either file, and a new model field without regenerating | pass (run by hand) |

## Not tested

- Windows. The scripts use no shell syntax beyond `&&`, but they were run on Linux only.
- The generated file under `skipLibCheck: false` is not part of `pnpm typecheck`; it was checked once by hand.

## For later slices

- M0-4 runs `pnpm contracts:check` in CI; the job needs both Node and uv.
- A new API call needs only `pnpm contracts:generate`.

## Reviews

Code review: done on 2026-12-26 by a fresh agent (a second model was not used).

| # | Finding | Decision | Reason |
|---|---|---|---|
| 1 | The result of generating twice was not marked as run by hand | fixed | No automated test covers it |
| 2 | The workflow could be read as CI running `pnpm contracts:generate` | fixed | M0-4 adds only `pnpm contracts:check` |
| 3 | No test showed that the export reads nothing from the environment | fixed | The first test sets an invalid `ORCHESTRATOR_PORT` |
| 4 | The top-level `types` field in the package duplicated `exports` | fixed | Removed; type check passes without it |
| 5 | `openapi-typescript --check` fails when the path contains `#` | kept | Upstream limit |

Plan review: not done; the approach was fixed before the work started.
