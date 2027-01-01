# PLAN-27: a licence that gives no permission

Issue #395.

## Decision

Owner, 2027-01-01: all rights reserved. Basira is not open source; nobody may use, copy or change it without written permission.

## Scope

In: `LICENSE`, the licence fields of the packages, README, CONTRIBUTING, CHANGELOG and open question 13 of the requirements, architecture and plan.

Out: application code, dependencies and the licences of third-party parts.

## What changed

| Where | Before | Now |
|---|---|---|
| `LICENSE` | - | all rights reserved |
| `package.json` files | no licence field | `SEE LICENSE IN LICENSE` in the root, `UNLICENSED` in `apps/desktop` and `packages/contracts` |
| `services/orchestrator/pyproject.toml` | no licence field | `LicenseRef-Proprietary` (PEP 639 expression) |
| README, CONTRIBUTING | "No licence has been granted" | not open source, link to `LICENSE` |
| Open question 13 | open | answered |

## Test plan and results

Run on Linux on 2027-01-01.

| Check | Result |
|---|---|
| `check_links.py`, `check_readme.py`, `check_parity.py`, `check_no_dicom.py` | pass |
| markdownlint-cli2 | pass |
| `pnpm licenses:check` | pass: 20 Python and 85 npm packages, none of our own reported |
| `uv lock --check`, and the build of `orchestrator` with the new field | pass, `uv.lock` unchanged |
| `git diff --check` | pass |

## Not tested

- CI on the pull request, and how GitHub shows the licence.
- The end-to-end, unit, lint and type tests: no application code changed.

## Code review

Done on 2027-01-01 by reading the whole change: no findings.
