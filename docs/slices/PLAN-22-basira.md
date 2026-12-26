# PLAN-22: the product is named Basira

## Decision

Owner, 2026-12-26: the product name is Basira everywhere.

## Scope

In: every tracked text file (window title, heading, product and package name, the page address `app://basira`, the bridge `window.basira`, the `BASIRA_*` environment variables, documents, repository links), and a new README picture.

Out: the pictures of earlier slices, which stay as they were taken.

## Consequences

- The page's internal address changes, so the stored theme choice is reset once.
- The product name also names the application's data folder, so a development machine starts with a new one.
- A shell that sets the orchestrator or identity provider address must use the new variable names.

## Test plan and results

The existing unit and end-to-end tests assert the new title, heading, address, bridge and variables. No behaviour is added.

Run on Linux on 2026-12-26, hidden under `xvfb-run`.

| Check | Result |
|---|---|
| `pnpm install --frozen-lockfile` | pass |
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 102 tests |
| `pnpm e2e` | pass, 43 tests |
| `pnpm contracts:check`, `pnpm licenses:check` | pass |
| `pnpm services:check` | pass, 19 tests |
| markdownlint, links, README and parity checks, `git diff --check` | pass |
| [Start page, light, 1440x900](../screenshots/PLAN-22/start-light.png) | looked at: the new name is in the top bar |

## Not tested

- Windows and CI, a packaged application, and `pnpm dev`.
- The reset of a theme stored under the old address.

## Code review

No separate reviewer: a scripted text rename.
