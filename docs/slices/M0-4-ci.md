# M0-4: CI and end-to-end tests

No functional requirement is covered; this is a foundation slice.

## Scope

In: CI for the desktop, the server, the contracts and the licences; a licence check; a parity table check; Dependabot for npm and uv; end-to-end tests of what the desktop does today; root commands that run the same gates locally.

Out: fake services, container tests, installers, uploaded test artifacts and new application features. The results of failed end-to-end tests are uploaded since [M3-7b](M3-7b-unsaved-question.md). One bug found by CI is fixed: the window could stay hidden.

## Decisions

| Decision | Reason |
|---|---|
| CI runs on pull requests into `dev` only | Every change reaches `dev` through a pull request |
| One `gate` job needs all others, and a skipped or cancelled job fails it | Branch protection requires one check that does not change when jobs are added |
| Desktop and server jobs run on Linux and Windows | Both are targets |
| Linux CI allows unprivileged user namespaces and runs under `xvfb-run` | The Chromium sandbox stays on |
| Windows CI enlarges the screen to 1920x1080 | The runner's screen is smaller than the window |
| Actions are pinned by commit, uv by version | A moved tag cannot change what runs |
| One standard library script checks the licences of both languages against an allow list | No new dependency; an unknown licence fails |
| Electron is added to the licence check | It ships although it is a development dependency |
| A `done` or `partly` parity row names an existing test file | A claim of delivery has evidence |
| The navigation test uses a server on `127.0.0.1` | A broken guard reaches nothing outside the machine |
| The second launch records `restore` and `focus` through stand-ins | A window manager may refuse real focus, and CI has none |
| Dependabot skips TypeScript minor and major, and Node types major | typescript-eslint and openapi-typescript limit TypeScript; the Node types follow Node |
| No test retries | A flaky test is fixed, not repeated |
| The window is shown at once, not on `ready-to-show` | Without a GPU and under load the event often never fires. Probe run by hand on Linux, `--disable-gpu`, 8 launches at once on 2 CPUs: it did not fire in 25 of 40, although the page had loaded. Shown at once, the window was visible and painted in 40 of 40 |

## How to run

From the project root:

```bash
pnpm gate
```

On Linux without a screen, or to keep windows off yours, run it under `xvfb-run -a --server-args="-screen 0 1920x1080x24"`.

## Test plan and results

Run on Linux (Ubuntu) on 2026-12-26.

| Check | Result |
|---|---|
| `pnpm gate` | pass |
| `pnpm licenses:check` fails without `MIT`, `PSF-2.0` or the MIT classifier in the allow list | pass (run by hand) |
| Parity check fails on an unknown status, a missing cell, a `done` row without a test file, a missing test file and an empty table | pass (run by hand) |
| CI on Linux | pass (pull request 218) |
| CI on Windows | pass (pull request 218) |

End-to-end tests. Each new one was seen to fail with its line of `src/main/index.ts` broken, then the file was restored.

| Test | Fault put in | Result |
|---|---|---|
| No application menu | Menu not removed | fails |
| Window size, minimum size, shown | Other width; other minimum width; `show: false` | fails for each |
| Leaving the page refused | Navigation not prevented | fails |
| Reload allowed | Every navigation prevented | fails |
| Permissions denied | No request handler; no check handler | fails for each |
| Second launch | No restore; no focus; no single instance lock | fails for each |
| Last window quits | `window-all-closed` listener that does nothing | fails |

Removing the `window-all-closed` listener altogether changes nothing, because Electron then quits by default.

## Not tested

- The device permission handler: CI has no device.
- Real window focus: recorded through a stand-in.
- Fake services: they do not exist yet, because the desktop makes no server call.

## Reviews

Code review: done on 2026-12-26 by the main session, which did not write the code; one finding, fixed: the window could stay hidden without a GPU, found by the second CI run.
Plan review: not done; the approach was fixed before the work started.
