# R1-5: start page headline

Covers APP-03 in part.

## Decision

Owner, 2026-12-26: the start page headline is "Start by opening a study". It was "Start by opening a DICOM study". This is an approved difference from the recorded reference application. "DICOM" stays wherever it names the file format.

## Scope

In: the headline, its test, the README picture and its text, the parity row and the changelog.

Out: all other uses of "DICOM" (DICOMDIR, file messages, code and documents).

## Test plan and results

The start page test in `shell.spec.ts` now checks the headline text exactly.

Run on Linux on 2026-12-26, hidden under `xvfb-run`.

| Check | Result |
|---|---|
| New assertion with the old headline | failed, as it should |
| `pnpm install --frozen-lockfile` | pass |
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 102 tests |
| `pnpm e2e` | pass, 44 tests, 4 workers |
| markdownlint, links, README, parity, secret scan, no DICOM files, `git diff --check` | pass |
| Screenshot [light 1440x900](../screenshots/R1-5/start-light.png) | looked at: the headline fits on one line |

## Not tested

- Windows and CI, a packaged application, and `pnpm dev`.
- A screen reader.

## Code review

The diff and the screenshot were reviewed by the session that planned the slice, not by the implementer. No defect found. No separate reviewer, because only text changed.
