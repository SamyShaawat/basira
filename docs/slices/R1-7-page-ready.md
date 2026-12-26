# R1-7: wait for the page before a test uses it

Issue #261.

## Scope

In: the `page` fixture in `apps/desktop/e2e/app.ts`, the theme test in `apps/desktop/e2e/shell.spec.ts` and this document.

Out: application code, assertions and every other test. No changelog line, because users see no change.

## Cause and fix

On Windows CI, `SP-01: the page has no Node and reaches no server` failed with `Cannot read properties of null (reading 'append')` at `document.body.append(form)`. The test waited only for the title. The title is in the head, so it can exist before the body is parsed.

The theme test had the same fault. It opens its own window, waits for `data-theme`, which `theme-init.js` sets from the head, and then reads the style of `document.body`.

Both places now wait for `domcontentloaded` after `firstWindow()`. No retry and no fixed wait. The other tests that call `firstWindow()` themselves do not use `document.body` or `document.head` right after it.

## Test plan and results

To show the cause, the `app:` handler was changed for one local run to send the head of the page, wait 2 seconds, then send the rest. That change is not in the repository. No test was added.

Run on Linux on 2026-12-26, hidden under `xvfb-run`, with 3 workers.

| Check | Result |
|---|---|
| The two tests, slow page, before the change | both failed: `reading 'append'` in SP-01, `getComputedStyle` got no element in the theme test |
| The two tests, slow page, after the change | both passed |
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 137 tests |
| `pnpm e2e` (build, then Playwright) | pass, 63 tests |
| `isolation.spec.ts`, each test 10 times | 70 passed |

## Not tested

- Windows and CI.

## Code review

The change was read by the session that planned the task, not by the writer. No defect found. No assertion, retry or fixed wait changed.
