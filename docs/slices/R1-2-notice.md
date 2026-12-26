# R1-2: notice text

Covers APP-01.

## Decision

Owner, 2026-12-26: the notice follows the recorded reference application, not our own wording. The notice stays permanent.

| Place | Text |
|---|---|
| Status bar | Non-Diagnostic Viewer — For Educational & Reference Use Only |
| Start page | Non-Diagnostic Viewer — For Educational & Reference Use Only. This app is not a medical device and AI output is not a diagnosis. |

## Scope

In: the two texts (one constant, `renderer/notice.ts`), their tests, the README line, and the documents that state the wording as the current rule.

Out: other start page texts, the AI output label (ORC-08), and quotes of the benchmark, recorded evidence and past results.

## Test plan and results

`launch`, `isolation`, `lockdown` and `shell` specs match the status bar text exactly, so the start page sentence cannot satisfy them. The notice test in `shell.spec.ts` also checks the start page text, at 1440x900 and 1024x700 in both themes.

Run on Linux on 2026-12-26, hidden under `xvfb-run`.

| Check | Result |
|---|---|
| `pnpm install --frozen-lockfile` | pass |
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 102 tests |
| `pnpm e2e` | pass, 43 tests |
| markdownlint, links, README and parity checks, `git diff --check` | pass |
| Screenshots [light 1440x900](../screenshots/R1-2/start-light.png) and [dark 1024x700](../screenshots/R1-2/start-dark-1024.png) | looked at: no wrapping or overlap in the status bar |

With the status bar text removed, 4 tests failed (the four specs above) and 39 passed; the file was restored.

## CI failure on the pull request

PR #249 failed on Linux CI: `a held shortcut acts once` expected the dark theme and got light for 5 s. The failure was not reproduced: 60 local repeats passed.

A likely cause was found: the key listener was attached in `useEffect`, which can run after the menu bar is already on screen. The new test `a shortcut works from the moment the menu bar shows` presses Ctrl+Shift+L once, as soon as the bar is in the document. It failed 20 of 20 runs before the change and passed 40 of 40 with `useLayoutEffect`. This proves that such a press was lost. It does not prove that this caused the CI failure.

Earlier, one local full run had a launch failure in another test (`The platform failed to initialize`). That test passed twice alone and the next full run passed. The cause is not confirmed.

## Not tested

- Windows and CI, a packaged application, and `pnpm dev`.
- A screen reader.

## Code review

The diff was reviewed by the session that planned the slice, not by the implementer. One finding: the README picture from another branch still showed the old notice; fixed. No separate reviewer, because only text changed.
