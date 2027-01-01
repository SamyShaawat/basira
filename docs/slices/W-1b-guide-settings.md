# W-1b: every setting in the user guide

Issue #398.

## Scope

In: the Settings section of [the user guide](../guide/user-guide.md), one table for each tab; what "What leaves this computer" says about patient details, the list of series and your own server; Ctrl+Shift+Z in the keys table; which providers analyze; what was tried with a real model. One outdated line of the README about sign-in.

Out: application code.

## Notes

- The application's own "Keyboard shortcuts" list does not name Ctrl+Shift+Z. It is not changed here.
- Two stored values are not in the Settings window: the depth (chosen in the Analyze panel) and whether the welcome dialog stays away.

## Test plan and results

Run on Linux on 2027-01-02.

| Check | Result |
|---|---|
| Every key of the `Settings` type and every label of the pages, compared with the guide | all named |
| `check_links.py`, `check_readme.py`, `check_parity.py`, `check_no_dicom.py` | pass |
| markdownlint-cli2 on the changed files | pass |
| `git diff --check` | pass |

## Not tested

- CI on the pull request.
- The application's tests: no application code changed.

## Code review

The guide's settings and privacy sections were read in full on 2027-01-02 and compared with `useAnalyzing.ts`, `assistant.ts` and `settings.ts`. No difference found.
