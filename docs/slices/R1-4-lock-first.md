# R1-4: lock the server session first

Issue #252.

## Scope

In: the order of two steps for the server session in `apps/desktop/src/main/index.ts`, this document and the changelog.

Out: the window's session, the request filter itself and `network.ts`.

## Cause and fix

`lockSessions()` created the server session, waited for `setProxy`, and only then locked it. The lock installs the request filter and empties the spellchecker languages. During the wait, with `HTTPS_PROXY` set, Chromium sometimes asked the proxy for a tunnel to `redirector.gvt1.com:443`, where it gets spelling dictionaries.

The session is now locked right after it is created, before anything is awaited.

The window's session needed no change. It is locked before the first `await` in `lockSessions()`, and it gets its dead proxy later.

## Test plan and results

The existing test `a fixed proxy receives HTTPS only, with no direct retry` is the regression test. It is probabilistic: one run can pass with the fault present. No deterministic test was added, because the fault depends on timing inside Chromium.

Run on Linux on 2026-12-26, hidden under `xvfb-run`, repeats with 6 workers on 12 cores.

| Check | Result |
|---|---|
| Proxy test, 200 repeats, before the change | 103 failed, 97 passed; every failure was the extra `redirector.gvt1.com:443` tunnel |
| Proxy test, 200 repeats, after the change | 200 passed |
| `a whole launch connects to the orchestrator only`, 50 repeats | 50 passed |
| Net logs of 20 launches without a proxy and 20 with one, after the change, searched for `gvt1` | no mention |
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 102 tests |
| `pnpm e2e` | pass, 44 tests |
| markdownlint, links, README, parity, secret and DICOM checks, `git diff --check` | pass |

## Not tested

- Windows and CI, a packaged application, and `pnpm dev`.

## Code review

The diff was reviewed by the session that planned the slice, not by the implementer. No defect found. No separate reviewer, because only the order of two steps changed.
