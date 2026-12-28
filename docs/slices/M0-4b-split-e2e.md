# M0-4b: split the end-to-end tests in CI

No functional requirement is covered; this is a foundation slice. Issue 294.

## Scope

In: the `desktop` job of `.github/workflows/ci.yml` runs as two shards on each system.

Out: restructuring test files, a longer time limit and any change to the application or its tests.

## Why

The Windows desktop job of pull request 292 passed all its tests and was then cancelled during clean-up at the 20 minute limit (run 52227796811; the end-to-end step took 17 min 22 s). Earlier Windows jobs took 13 to 18 minutes.

## Decisions

| Decision | Reason |
|---|---|
| Two Playwright shards on each system, `--shard=N/2` | Less work in each job; the limit stays 20 minutes |
| Lint, type check and unit tests run in shard 1 only | Once on each system is enough |
| Both shards prepare the offline test encoders | `codecs.spec.ts` needs them; it is in shard 1 today, but the split moves when test files change |
| The results artifact name has the shard | Two jobs may not upload the same name |
| `gate` is unchanged | `needs: desktop` covers every job of the matrix |

## Test plan and results

Run on Linux on 2026-12-28, with `pnpm e2e <arguments> --list`, which builds and lists the tests without running them.

| Check | Result |
|---|---|
| Arguments reach Playwright through `pnpm e2e` | pass |
| Full list | 308 tests in 20 files |
| `--shard=1/2` | 159 tests in 14 files (52%) |
| `--shard=2/2` | 149 tests in 6 files (48%) |
| The two lists together equal the full list, no test twice or missing | pass |

Playwright splits by file here. The split is even by number of tests; the time of each shard was not measured.

## Not tested

The workflow itself, until the pull request runs.

## Reviews

Code review: done on 2026-12-28 by the main session, which did not write the change; no defect found.
