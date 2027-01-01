# PLAN-26: the README as a product page

Issue #340.

## Decision

Owner: a professional README with a clear description, real screenshots, an animation and every feature, and nothing useless.

## Scope

In: README, the pictures and the animation with the script that takes them, the roadmap and layout table moved out of the README, `tools/ci/check_readme.py`, and the documents that named the moved parts.

Out: application code and dependencies.

## What changed

| Where | Before | Now |
|---|---|---|
| README | features, pictures of single slices, roadmap, layout, commands | description, animation, notice, features, six pictures, providers and privacy, quick start, build, status |
| `docs/planning/roadmap.md` | - | the roadmap table, rows brought up to date |
| `docs/guide/development.md` | - | also the repository layout and how to take the pictures |
| `apps/desktop/e2e/readme.capture.ts` | - | takes the pictures and the animation; its own Playwright config, so `pnpm e2e` does not run it |
| `docs/screenshots/readme/` | - | six PNG files and `demo.gif` |
| `check_readme.py` | layout, commands, roadmap and links in the README | layout and root scripts in the development guide, roadmap in its file, links and `pnpm` commands of the README |

The pictures use the synthetic sample studies and the fake Ollama; the model's answers are canned text. The settings picture uses the stand-in for the system's key store of the tests.

The README describes the application after #338, #341 and #342, so this is merged after them.

## Test plan and results

Run on Linux on 2027-01-01.

| Check | Result |
|---|---|
| `pnpm --filter desktop capture`, hidden screen | 2 passed |
| `check_readme.py` on a copy without the `apps/desktop/` layout row | fails, names `apps/desktop/` |
| `check_readme.py` on a copy without the R7 row of the roadmap | fails, names R7 |
| `check_readme.py` on a copy with a wrong picture path in the README | fails, names it |
| `check_readme.py` on a copy with `pnpm nothing` in the README | fails, names it |
| `check_readme.py` on a copy without `pnpm licenses:check` in the development guide | fails, names it |
| `check_readme.py`, `check_links.py`, `check_parity.py`, `check_no_dicom.py` | pass |
| markdownlint-cli2, `pnpm lint`, `pnpm typecheck` | pass |
| Pictures and frames of the animation looked at | text readable, nothing half loaded |

## Not tested

- The page as GitHub shows it, and CI on the pull request.
- The end-to-end tests: no application code or test changed.
- Taking the pictures on Windows.

## Code review

Pending.
