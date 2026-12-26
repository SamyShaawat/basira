# Delivery workflow (per slice)

Status: approved by the owner on 2026-12-26. Milestone M0 may start. Date: 2026-12-26.

Every slice goes through the same pipeline. A slice is not done until every gate is green. Milestones run from M0 (skeleton and spikes) to M6 (baseline v1.0); M7 (reference documents) and M8 (MCP server) follow it.

## 0. Wireframe first (any visible change)

- Publish one wireframe of every new or changed screen, including empty, loading and error states, at 1440x900 and 1024x700 (the minimum window), with the rules written next to each screen.
- Wait for the owner's explicit OK before writing code. "Implement all" after a discussion approves rules, not screens the owner never saw.
- Anything the owner did not ask for is marked **new** and named in one line each before approval.
- Only work with no visible change skips this step.
- Each milestone starts with approved wireframes for its screens.

## 1. Slice plan: `docs/slices/NN-<name>.md`

Written and complete before code:

- Scope, in and out, from the approved wireframes.
- Requirement IDs from [functional-requirements.md](../requirements/functional-requirements.md).
- Affected parts: `src/core`, `src/shared`, `src/main`, `src/indexer`, `src/preload`, `src/renderer`.
- IPC contract changes and database schema changes (with the `PRAGMA user_version` step).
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

- Branch `slice/NN-<name>` from an up-to-date `dev`.
- Small conventional commits (`feat(viewer): ...`, `test(core): ...`, `chore(build): ...`).
- Order:
  1. shared contracts (`src/shared`)
  2. core and its unit tests
  3. main and indexer, with integration tests
  4. preload
  5. renderer
  6. end-to-end tests
- Import rules:
  - `core` imports nothing from the other parts, and no Electron, React or DOM.
  - `renderer` never imports `main`.
  - Renderer features do not import each other's internals.
- Trust rules: the renderer stays sandboxed with no network access, refers to images only by instance id, and every IPC call validates sender and payload. Only `main` talks to the network.
- A bug fix starts with a test that fails for that bug.
- Parallel work touches different files. A separate worktree starts from a stated commit, and the merged diff is reviewed as a whole.

## 4. Code review

- A fresh, independent reviewer, plus a second model if one is available, reviews the branch diff.
- Brief the reviewer with the goal and the slice doc, not with the implementer's conclusions. Ask for file and line, failure scenario and severity.
- Extra attention:
  - IPC sender and payload validation
  - path handling (no renderer-supplied paths, traversal, symlinks, the `dicom:` protocol)
  - malformed or hostile DICOM input (no crash, no frozen UI)
  - anything that sends data out (consent, allowlist, pixels, logs, API key)
- Files in the impact search that the slice did not change are either fixed or listed with the reason.
- Verify every claim against the code before acting on it.
- Fix confirmed findings in follow-up commits. Record each decision in the slice doc.

## 5. Verify in the running app

- Run the Playwright suite against the Electron app, on Linux and Windows in CI.
- Capture a screenshot of every screen touched and compare it with the approved wireframes. Linux and Windows keep separate visual baselines.
- Look at the screenshots, not only at the test results. Passing assertions can still hide a wrong screen.
- Check correctness against the synthetic phantom: geometry, ROI statistics, window presets and orientation letters.
- Check viewport pixels apart from the UI chrome.
- CI uses no real GPU. Record any hardware-rendering check done by hand, and say when Windows hardware was not available.

## 6. Merge

- Every change lands in `dev` through a pull request with a clear description: what changed, why, requirement IDs, how it was verified, what was not tested.
- All gates and CI are green on the exact commit that lands. If `dev` moved, test the merged tree first.
- Once gates and CI are green, merge the pull request without asking again (owner's rule). This does not cover releases (step 7).
- Fast-forward local `dev`.
- Then delete the branch, local and remote, after checking it is fully merged and has no uncommitted work.
- Never force, reset or discard work that is not yours. If a branch has diverged or has local changes, leave it and tell the owner.

## 7. Release (no standing permission)

Publishing a release, a tag or an installer needs the owner's explicit OK **each time**. An earlier OK does not carry over.

Checklist:

- [ ] Product name confirmed ("AI DICOM Reader" is a working title used by another vendor).
- [ ] Version number set.
- [ ] Linux (AppImage, deb) and Windows (NSIS) installers built from the tested commit.
- [ ] Checksums published with the installers.
- [ ] Licence notices for shipped dependencies included.
- [ ] Smoke test of each installer: install, open the phantom, view, measure.
- [ ] "Not for diagnostic use" text present in the app and the release notes.

## 8. Lessons: keep this file current

Update this file when a mistake happens or a step should be better: what went wrong, why, and the rule that prevents it, placed in the step it belongs to. Sharpen an existing rule instead of adding a second one. Commit it in its own `docs(workflow): ...` commit, and tell the owner in one line.

The lessons below are carried over from an earlier project.

Editing

- A scripted replacement asserts that the old string exists first. A non-matching replace changes nothing and reports nothing.
- Never run `git checkout <file>` or `git restore` on a file with unstaged work to undo one edit. It reverts all of it. Commit a checkpoint after each layer.

Types and tests

- Vitest does not type-check. Run `pnpm typecheck` after touching any test file.
- Run `pnpm typecheck` right after changing a contract, not at the end.
- When an element's role or label changes, search unit and e2e tests for the old `getByRole` call and the old text.
- `getByRole({ name })` matches substrings. Use `exact: true` for short names.
- A test that depends on today's date pins `Date`. Fixtures with fixed calendar dates use past dates.
- Never guard an assertion with `if`. Assert on something that is always there.
- A fixture value that equals the default proves nothing. Make it differ.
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

- Only synthetic data, or publicly licensed and de-identified data, goes into the repository. `tools/phantom` generates the synthetic test data. Record the source and licence of any other data.
- No real patient data in tests, screenshots, logs, issues or pull requests.
- No automated test calls a real AI provider. Tests use a local fake server.
- Never copy GPL or proprietary code.
- Never run or unpack the FileCR installer.
- Source DICOM files are never modified.
- Improvements beyond the baseline stay apart from it: their own branches, labelled `improvement`, never mixed into baseline slices.

## Gates (Definition of Done)

These commands do not exist yet. Milestone M0 creates them.

| Gate | Command |
|---|---|
| Lint | `pnpm lint` |
| Types | `pnpm typecheck` |
| Unit and integration tests | `pnpm test` |
| End-to-end (Playwright on Electron) | `pnpm e2e` |
| Licences (no GPL or unknown licence in shipped dependencies) | `pnpm licenses:check` |
| **All gates, one run, non-zero exit on any failure** | `pnpm gate` |
| Plan review and code review | recorded in the slice doc |

- A failed gate stays failed until a new run passes. Never edit a gate record.
- When waiting for CI on a commit, use the full commit SHA, and read the exit status and job lines.
