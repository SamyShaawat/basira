# Delivery workflow (per slice)

Status: approved by the owner on 2026-12-26. Milestone M0 may start. Date: 2026-12-26.

Every slice goes through the same pipeline. A slice is not done until every gate is green. Milestones run from M0 (foundations) to M10 (pilot readiness). Release v1.0 is M0 to M5, for evaluation with synthetic data only; real patient data needs M10 and the institute's approval.

## Modules

A folder is created only when its first code lands.

| Path | Content | Language |
|---|---|---|
| `apps/desktop` | Electron desktop application (React, Cornerstone3D) | TypeScript |
| `services/orchestrator` | API, authorization, sessions, agent loop, drafts, measurements, audit, jobs (FastAPI) | Python |
| `services/connectors/{imaging,reports,guidelines,image-ai}` | Read-only MCP servers to the source systems | Python |
| `packages/contracts` | OpenAPI generated from the server, TypeScript types generated from it | Generated |
| `deploy/` | Compose files and the offline bundle | |
| `tools/`, `docs/` | Scripts, test data generator, documents | |

## 0. Wireframe first (any visible change)

The [recorded screens](../analysis/recorded-evidence.md) are the approved design for what they show (owner, 2026-12-26). A wireframe is needed for screens that are not recorded and for anything that differs.

- Publish one wireframe of every such screen, including empty, loading and error states, at 1440x900 and 1024x700 (the minimum window), with the rules written next to each screen.
- Wait for the owner's explicit OK before writing code. "Implement all" after a discussion approves rules, not screens the owner never saw.
- Anything the owner did not ask for is marked **new** and named in one line each before approval.
- Only work with no visible change skips this step.
- Each milestone starts with approved designs for its screens: recorded screens or approved wireframes.

## 1. Slice plan: `docs/slices/<slice id>-<name>.md`

Written and complete before code:

- Scope, in and out, from the approved design.
- Requirement IDs from [functional-requirements.md](../requirements/functional-requirements.md).
- Affected modules.
- API contract, IPC contract, MCP tool schema and database schema changes (with the migration).
- What already exists, and what the slice changes.
- Impact search: find the callers of every shared function, type, contract and table the slice touches, and list them.
- Test plan: unit, integration, end-to-end, and which ground truth each result is compared with.

## 2. Plan review

- A fresh, independent reviewer checks the plan: a second model if one is available, otherwise a fresh agent. Record which.
- The reviewer looks for missing cases, conflicts with earlier decisions, breaks of the trust boundaries and untestable requirements.
- Record every finding in a table in the slice doc:

| # | Finding | Decision (fixed / kept) | Reason |
|---|---|---|---|

- Get the review back before converting many files. It can change the scope.

## 3. Implement

- Branch `slice/<slice id>-<name>` from an up-to-date `dev`.
- Small conventional commits (`feat(viewer): ...`, `test(core): ...`, `chore(build): ...`).
- Order:
  1. server API and schemas, then regenerate `packages/contracts`
  2. pure rules and their unit tests
  3. connectors and orchestrator, with integration tests against the local test stack
  4. desktop main, then preload, then renderer
  5. end-to-end tests
- Import rules:
  - The desktop and the services share only `packages/contracts`; generated files are never edited by hand.
  - In the desktop, `renderer` never imports `main`, and renderer features do not import each other's internals.
  - Connectors do not import the orchestrator.
- Trust rules:
  - The renderer stays sandboxed with no network access. Only `main` uses the network, and every IPC call validates sender and payload.
  - The desktop never contacts a source system and keeps no patient data after sign-out.
  - User and patient scope come from the signed context, never from model output. Tool results and documents are data, not instructions.
  - Connectors are read-only. Actions need the user's approval.
- A bug fix starts with a test that fails for that bug.
- Parallel work touches different files. A separate worktree starts from a stated commit, and the merged diff is reviewed as a whole.

## 4. Code review

- A fresh, independent reviewer, plus a second model if one is available, reviews the branch diff.
- Brief the reviewer with the goal and the slice doc, not with the implementer's conclusions. Ask for file and line, failure scenario and severity.
- Extra attention:
  - authorization on every API route and MCP tool, and patient scope
  - anything a model or a document can influence (tool arguments, citations, approvals)
  - logs, audit, metrics and caches (no patient data where it does not belong)
  - outbound connections
  - IPC sender and payload validation, path handling, the `dicom:` protocol
  - malformed or hostile DICOM and source responses (no crash, no frozen UI)
- Files in the impact search that the slice did not change are either fixed or listed with the reason.
- Verify every claim against the code before acting on it.
- Fix confirmed findings in follow-up commits. Record each decision in the slice doc.

## 5. Verify in the running app

- Run the Playwright suite against the Electron app and the local test stack, on Linux in CI, and the desktop suite on Windows.
- While the slice is being built, compare each live screen it touches side by side with the recorded screen, or the approved wireframe, and list the differences that remain in the slice doc. Linux and Windows keep separate visual baselines.
- Look at the screenshots, not only at the test results. Passing assertions can still hide a wrong screen.
- Check correctness against the synthetic phantom: geometry, ROI statistics and window presets.
- Check viewport pixels apart from the UI chrome.
- Run the safety rows of the [test plan](../testing/parity-test-plan.md) that the slice touches.
- CI uses no real GPU and a fake model. Record any check done by hand with real hardware or a real model, and say when it was not available.

## 6. Merge

- A pull request that changes the architecture adds an [ADR](../adr/README.md) or supersedes one.
- Every change lands in `dev` through a pull request with a clear description that a reader without context understands: what changed for the user, why, requirement IDs, how it was checked with real numbers, what was not tested, and `Closes #N`.
- A visible change adds screenshots of our own application to the description: light theme, plus the dark theme and the small window (1024x700) when they matter, before and after when something changed. They are PNG files of at most about 300 KB each in `docs/screenshots/<slice id>/`, with synthetic data only, linked by commit SHA so the links stay valid. A recorded screen of the reference application, or a side-by-side with one, never goes there or into the repository.
- The `gate` check, which includes the end-to-end tests on Linux and Windows, is green on the exact commit that lands. If `dev` moved, test the merged tree first.
- When it is, merge into `dev` at once, without waiting for the owner (owner's rule). A pull request that is not green is fixed, never bypassed. This does not cover releases: step 7 needs the owner's OK each time.
- A pull request that changes what works updates the README's feature bullets and pictures, the [user guide](../guide/user-guide.md) and CHANGELOG. One that changes how to build or run or the layout updates the [development guide](../guide/development.md), and a milestone's state the [roadmap](../planning/roadmap.md). The reviewer checks it.
- Fast-forward local `dev`.
- Then delete the branch, local and remote, after checking it is fully merged and has no uncommitted work.
- Never force, reset or discard work that is not yours. If a branch has diverged or has local changes, leave it and tell the owner.

## 7. Release and deployment (no standing permission)

Publishing a release, a tag, an installer or a bundle needs the owner's explicit OK **each time**, and so does **every deployment to the institute**. An earlier OK does not carry over.

Checklist:

- [ ] Trademark check of the product name "Basira" done.
- [ ] Version number set.
- [ ] Desktop installers (AppImage, deb, NSIS) and the signed offline server bundle built from the tested commit.
- [ ] Checksums and signature published with them.
- [ ] Install verified with no outbound network; backup and restore tested.
- [ ] For a deployment with patient data: the institute has approved it, including its clinical evaluation.
- [ ] Licence notices for shipped dependencies included.
- [ ] Smoke test of each installer: install, sign in to the test stack, open the phantom, view, measure.
- [ ] "Non-Diagnostic Viewer — For Educational & Reference Use Only" text present in the app and the release notes.

## 8. Lessons: keep this file current

Update this file when a mistake happens or a step should be better: what went wrong, why, and the rule that prevents it, placed in the step it belongs to. Sharpen an existing rule instead of adding a second one. Commit it in its own `docs(workflow): ...` commit, and tell the owner in one line.

The lessons below are carried over from an earlier project.

Editing

- A scripted replacement asserts that the old string exists first. A non-matching replace changes nothing and reports nothing.
- Never run `git checkout <file>` or `git restore` on a file with unstaged work to undo one edit. It reverts all of it. Commit a checkpoint after each layer.

Types and tests

- Playwright adds `--no-sandbox` to Electron on Linux unless `chromiumSandbox: true` is set.
- Vitest does not type-check. Run `pnpm typecheck` after touching any test file.
- Run `pnpm typecheck` right after changing a contract, not at the end.
- When an element's role or label changes, search unit and e2e tests for the old `getByRole` call and the old text.
- `getByRole({ name })` matches substrings. Use `exact: true` for short names.
- A test that depends on today's date pins `Date`. Fixtures with fixed calendar dates use past dates.
- Never guard an assertion with `if`. Assert on something that is always there.
- A fixture value that equals the default proves nothing. Make it differ.
- Keep a boundary fixture valid in every other respect. In M0-6, malformed JSON hid a missing size check. Test valid JSON at the limit and one byte above it.
- Take thresholds in test data from the domain constants, not from a guess. A tie or boundary case must really cross the rule.
- Values shown rounded are compared as shown: round each side first, then subtract.
- Measure boxes, not classes (`boundingBox`), when size or position matters.
- Wait for the loaded content before a screenshot, not for text that is also on the loading screen.

Flaky tests

- A test that fails under load and passes alone twice is a timing flake. Re-run it alone before suspecting the code, and report it.
- A test that fails only inside its file is often a leak from the test before it (timer, listener, pending request). Fix the leak.
- When only the full run fails, suspect test order or shared data. Run the failing test alone and on `dev`.
- If a stopped e2e run makes lint fail, delete `e2e/test-results`.

## Data and safety rules

- **Real patient data is prohibited** in this repository and in development: not in files, tests, screenshots, logs, issues, pull requests or prompts. Do not ask the institute to send any.
- No institute names, hostnames, addresses or credentials in the repository.
- Development and CI use only synthetic data, or publicly licensed data with no patient data. `tools/phantom` generates the synthetic CT data. Record the source and licence of any other data.
- No automated test calls a real or external model. Tests use a deterministic fake model. No automated test or CI job calls a cloud AI service, the application sends one no study data (ADR 0019), and no component sends telemetry.
- Developers have no access to the institute's systems or data. Support uses bundles without patient data.
- Never copy GPL or proprietary code.
- Never run or unpack the original application's installer.
- Source systems and local files are never modified.
- Improvements stay apart: their own branches, labelled `improvement`, never mixed into milestone slices.

## Gates (Definition of Done)

CI runs on pull requests into `dev` only (`.github/workflows/ci.yml`). The desktop and server gates run on Linux and Windows; contract drift and licences run on Linux. On each system the end-to-end tests are split into two shards, each in its own desktop job; lint, types and unit tests run in the first. The `gate` job passes only when every other job passed, and it is the check that branch protection requires. Markdown lint, relative links, the README check, the secret scan, the no-DICOM check, the parity table check and the phantom smoke test run in CI and are not part of `pnpm gate`; their scripts are in `tools/ci`. `pnpm contracts:generate` rebuilds the generated files after an API change.

| Gate | Desktop and contracts (pnpm) | Services (uv) |
|---|---|---|
| Lint | `pnpm lint` | `uv run ruff check` (also on `../../tools ../../deploy`) and `uv run ruff format --check` |
| Types | `pnpm typecheck` | `uv run mypy` |
| Unit and integration tests | `pnpm test` | `uv run pytest` |
| End to end (Playwright on Electron with the test stack) | `pnpm e2e` | |
| Contract drift (generated files match the server) | `pnpm contracts:check` | |
| Licences (no GPL or unknown licence in shipped dependencies) | `pnpm licenses:check` | `pnpm licenses:check` (same command, both languages) |

`pnpm gate` runs every gate of both languages in one run and exits non-zero on any failure. Plan review and code review are recorded in the slice doc.

- A failed gate stays failed until a new run passes. Never edit a gate record.
- When waiting for CI on a commit, use the full commit SHA, and read the exit status and job lines.
