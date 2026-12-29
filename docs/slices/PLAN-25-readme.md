# PLAN-25: the README as a project page

Issue #301.

## Decision

Owner: the project is kept up to date continuously, the README included, and the README is professional. A second decision of 2026-12-29, about rotate, flip and invert (#55) and the rectangle and point probe (#69), which the recorded application does not have: "make it like the original". Both issues are closed as not planned.

## Scope

In: documents, `tools/ci/check_readme.py` and, after CI failed, the end-to-end test settings (see CI). README; new user and development guides; documentation index; workflow; changelog; the notes of the second decision in the requirements, implementation plan and parity test plan.

Out: application code, dependencies, new screenshots.

## What changed

| Where | Before | Now |
|---|---|---|
| README | long paragraphs and status cells | logo, notice, pictures, features, privacy, quick start, roadmap, architecture, layout, commands |
| `docs/guide/user-guide.md` | - | how the application behaves |
| `docs/guide/development.md` | - | running, variables, proxy, tests, CI |
| Workflow | README rule | also feature bullets, roadmap line, picture and user guide |
| `check_readme.py` | layout and commands | also roadmap rows and local files |
| VIEW-06, MEAS-04, MEAS-05, M3-2, PT-15, "Probe" | planned | marked dropped |
| VIEW-07, M2-3, PT-28, "Ellipse and rectangle area" | named a dropped tool | without it |
| `docs/analysis/ui-inventory.md`, our plan for the tool bar and measure menu | planned the dropped tools | marked dropped |

No total in the parity test plan counts the dropped tools: its totals count features of the original.

The measurement and question pictures were taken before the Analyze panel was added. The README says so for the measurement picture.

## CI

On 2026-12-29 the job `desktop (windows-2025, 2)` failed in `viewer.spec.ts:478` (dark) at its first picture check: "Timeout 5000ms exceeded while waiting on the predicate", with no inner error. So not one attempt of `toPass` finished: the first screenshot did not return within 5 s on a stalled machine.

Cause: commit e30deac gave all checks 15 s, but `toPass` does not take `expect.timeout`, and its calls had their own 5 s or 10 s.

Fix: `expect.toPass.timeout` is 15 s in `playwright.config.ts`, and the calls no longer set their own. No assertion changed. No product code changed.

## Test plan and results

Run on Linux on 2026-12-29.

| Check | Result |
|---|---|
| `check_readme.py` on a README without the R7 row and with "Later" for M4 | fails, names M4 and R7 |
| `check_readme.py` on a README with two wrong picture paths | fails, names both |
| `check_readme.py`, `check_links.py`, `check_parity.py`, `check_no_dicom.py` | pass |
| markdownlint-cli2 0.25.0 (CI uses its own action) | pass, 85 files |
| `git diff --check` | pass |
| README rendered locally and looked at | layout fine; the diagram and the alert style are only drawn by GitHub |

## Not tested

- The page as GitHub shows it, and CI on the pull request.

## Code review

By the delegating session, 2026-12-29: README, both guides, the check and the decision notes were read in full. Asked for: one Privacy section instead of two, and the dropped tools in the UI inventory. Both done.
