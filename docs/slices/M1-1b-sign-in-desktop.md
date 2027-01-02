# M1-1b: sign-in, sign-out and idle lock, desktop part

Issue #35. Requirements AUTH-01, AUTH-03 and, for sign-out, APP-08 and IMP-11. Follows [M1-1a](M1-1a-sign-in-server.md), the server part. The screens are the [approved wireframes](../wireframes/M1-1-sign-in/README.md).

## Scope

In: sign-in through the system browser (OpenID Connect, code flow with PKCE); the signed-in user and "Sign out"; the lock after 15 minutes without input; the end of a session at both servers; two calls of sign-out added to the test stack probe.

Out:

- Study search and images of the institute (M1-3, M1-4). There are no institute images and no cache yet, so sign-out and the lock have none to remove.
- The audit entry.

## Behaviour

- Sign-in shows only when `BASIRA_ORCHESTRATOR_URL` and `BASIRA_IDENTITY_PROVIDER_URL` are both set. Otherwise the application is as before, and main sends nothing for it. Changed by #402 ([W-1d](W-1d-sign-in-visible.md)): the "Sign in" button now shows also then, and says that no server is set up.
- Main reads the issuer's discovery document. The issuer must equal the configured one, PKCE S256 must be offered, and the authorization, token, end-session and revocation addresses must be on the issuer's origin.
- The request has scope `openid`, PKCE, state, nonce and `prompt=login`, because PCs are shared.
- Main listens on `127.0.0.1` for one `GET /callback` with the right `Host`, for at most five minutes. Its page is a fixed text. A wrong state, or a wrong `iss`, ends the attempt.
- The ID token is checked (issuer, audience, expiry, nonce), not its signature: it came straight from the token endpoint (OpenID Connect Core 3.1.3.7, rule 6).
- `GET /me` gives the name and the roles. Without a known role the user is not signed in, Open recent is emptied and the session is ended.
- One attempt at a time. Tokens that arrive after Cancel are ended.
- Requests go through main's locked `server` session, which reaches the two configured origins only, with no redirect, cache or cookies, 5 seconds and 64 KiB.
- Sign-out and the lock first remove what is on the PC (tokens, name, roles, Open recent). Then main renews the access token if it has run out, calls `POST /session/end`, ends the session at the identity provider with the refresh token, and revokes that token. A failure is not shown.
- The lock is main's: 15 minutes without an input event of the window, checked every second and again at each input, so that sleep does not extend it.
- At the lock the page is hidden and inert. Menus, shortcuts and file drop are off. An open window is closed as by Cancel or ×, so the question about unsaved work is answered with Cancel. A window that arrives during the lock opens after it. An analysis, a summary and the reading of files go on.

- In a narrow top bar the study's title gives way first, then the user's name, which ends in an ellipsis; the arrow stays. The menu shows the full name and role.

## Contracts

- IPC `sign-in:state`, `sign-in:start`, `sign-in:cancel`, `sign-in:reopen`, `sign-in:sign-out`, `sign-in:work-signed-out`: no argument. Event `sign-in:changed`: `off`, `signed-out`, `locked`, or `signed-in` with name (at most 200 characters) and known roles.
- `sign-in:start` answers `signed-in`, `cancelled`, `timeout`, `unreachable`, `no-browser`, `refused` or `no-role`.
- `src/main/callback.ts` may import `node:http`, to listen; the import rule allows that file and that module only.
- No new dependency, CSP change, database or server change.

## Differences from the wireframes

- Older words of other parts of the screens (cards, hints) stay as the application has them today.
- The list "Removed" of screen 5b names institute images and their cache: there are none yet.
- Screen 3f does not name Open recent; it is emptied there too.

## Limits

- Nothing is ended at the servers when the application closes. The session there runs out by itself.
- The idle time and the five minutes follow the computer's clock.
- A file window or the print window of the system cannot be closed by Basira and stays above the lock.
- Closing the application while it is locked with unsaved work does nothing until the lock is left: the question is behind it.
- Keycloak's logout by refresh token, which sign-out uses, is Keycloak's own: another identity provider may refuse it. The revocation is standard.
- A PC clock more than about five minutes fast refuses every sign-in, as the ID token looks run out.

## Test plan

Against a fake identity provider and institute server (`apps/desktop/e2e/identity.ts`), with the system browser replaced by a stub whose address the test opens.

- `e2e/sign-in.spec.ts`: the request and PKCE; nothing sent before "Sign in"; not configured; no token, code or name in page, storage, profile files or output; each discovery, token, ID token, `/me` and callback fault; the listener; timeout; no browser; Cancel at each step; two attempts; reload; the focus on the user button also when the answer comes while the dialog is still open; the session lock; words, focus and keys; sizes and themes.
- `e2e/lock.spec.ts`: sign-out and its calls, with the servers failing or silent; the lock at 15 and not 14 minutes, reset by key, pointer, wheel and click, after sleep; what is hidden and off; the ways on; reload; menus, Settings, tour, tooltip and the unsaved question.
- `e2e/lock-work.spec.ts`: an analysis, a summary and a reading of files behind the lock.
- `e2e/sign-in.spec.ts`, top bar: with a name of 200 characters, at every window size and both themes, start page and open study, no control ends beyond the bar's padding. Signed out, the same check with "Sign in".
- `e2e/ipc.spec.ts`: the six sign-in channels are in the table of every channel: refused from another origin and with one argument more; the event `sign-in:changed` is listed as sent to the page.
- `test/network-rules.test.ts`: only `callback.ts` may import `node:http`.
- `deploy/test-stack/signin.py`: on Keycloak, logout by refresh token and revocation; then the refresh token and the identity provider's user info are refused.

## Pictures

Made from the application with the fake servers, at 1440 by 900.

![Start page with the Institute studies card and the Sign in button](../screenshots/M1-1b/start-signed-out.png)

![The dialog that waits for the browser](../screenshots/M1-1b/waiting.png)

![The dialog for an account without a role](../screenshots/M1-1b/no-role.png)

![The signed-in user's menu](../screenshots/M1-1b/signed-in-menu.png)

![The lock screen, dark theme](../screenshots/M1-1b/locked-dark.png)

## Guards broken

Each one alone, then built, the tests that can catch it run, and restored. "Caught" means that a test failed. The script has 53 guards; each was caught in its last run. `focus-behind-lock`, `focus-behind-dialog` and `late-tokens-not-ended` were run with the code as fixed below. One more, the import rule, was widened and caught by a unit test.

| Guard broken | Caught by |
|---|---|
| Discovery: another issuer, no S256, an address of another origin, no `prompt=login` (4) | `sign-in.spec.ts` |
| ID token: issuer, audience (two checks), authorised party, expiry, nonce; token type and lifetime (8) | `sign-in.spec.ts` |
| Requests: answer size, redirect, time limit, only the two configured servers (4) | `sign-in.spec.ts` |
| Callback listener: state, issuer of the answer, host, method, open sockets, five minutes (6) | `sign-in.spec.ts` |
| Attempts: tokens of a failed or late attempt not ended, Cancel before the browser opens, a second attempt, Cancel of the wait in the page, sign-in without both addresses (6) | `sign-in.spec.ts` |
| Account: unknown roles, long name (2) | `sign-in.spec.ts` |
| Focus counted as given although the open dialog refused it: `focus-behind-dialog` (1) | `sign-in.spec.ts` |
| Late tokens not ended, at the one place that ends them: `late-tokens-not-ended` (1; 2 tests failed) | `sign-in.spec.ts` |
| Account: sign-in while signed in, Open recent not emptied or not read again, no role, servers not told, session not ended, token not renewed, removal waits for the servers (8) | `lock.spec.ts` |
| Idle time: the check at an input, the reset by an input, the 15 minutes (3) | `lock.spec.ts` |
| Lock and sign-out in the page: no question before sign-out, windows and menus stay open, page not hidden or not inert, file drop on, Escape, focus behind the lock (8) | `lock.spec.ts` |
| A window opens over the lock; the reading of files stops behind it (2) | `lock-work.spec.ts` |
| Import rule widened: more than `callback.ts` may import `node:http` | `test/network-rules.test.ts` |

Not right at the first run:

- `late-tokens` (tokens that arrive after Cancel are not ended) was not caught. The tests were improved, and it was then caught.
- `focus-behind-lock` was not caught. The tests were improved, and it was then caught.
- `asks-before-sign-out` did not build at first. Broken so that it builds, it was caught.

## Code review

Main, preload and page code and the two scripts of the test stack were read in full on 2027-01-02, with care for the tokens. One fault, found by the tests and not by the reading, is fixed: the focus was lost after sign-in.

## Results

Run on Linux on 2027-01-02.

The first full run had 2 failures and the first run with `--repeat-each=5` had 3, all from one fault: after sign-in the focus was sometimes on the page, not on the user button. The focus was asked for while the sign-in dialog was still open, it was refused, and the wish was then dropped. In `useSignIn.ts` the wish is now kept until the focus has arrived. A new test in `sign-in.spec.ts` makes the case certain: it failed 10 of 10 without the fix and passed 20 of 20 with it.

With the fix:

- Lint, type check and build: passed.
- Unit tests: 434 passed, 1 skipped.
- Whole end-to-end suite on a hidden screen, two shards at once: 684 passed, 1 skipped (it needs the real encryption of Windows), none failed.
- `sign-in`, `lock`, `lock-work`, `ipc`, `isolation` and `unsaved` specs with `--repeat-each=5`: 755 passed, none failed.
- Not run here: Windows and the Keycloak test stack (`deploy/test-stack`), which run in CI only. No real identity provider was used.

### The top bar in CI

The first CI run of the pull request failed on one test, Ubuntu shard 2: at 1024 by 700 and zoom 1.5 the user menu was not fully in the window (0.999 of it). The test was right. The user button could not shrink, so the bar ran past the window: by 25 pixels beyond its padding with "Dr. Sample User" on this PC (11 of them outside the window), and by 89 with a name of 200 characters. It passed here only because the test's click scrolls the clipped page. Now the user button shrinks (`style.css`).

Measured after the fix at every size, theme, start page and open study: nothing ends beyond the padding, also with letter spacing 3 % wider, as a guard against wider fonts. The narrowest user button is then 91 pixels. The bar at 1440 by 900 is the same picture as before, byte for byte.

The new test, with the old style: 2 of 6 failed (1024 by 700, zoom 1.5, both themes). With the fix:

- Lint, type check and build: passed. Unit tests: 434 passed, 1 skipped.
- The specs of sign-in, lock, every window size and the top bar (16 files): 354 passed.
- `sign-in`, `lock` and `lock-work` with `--repeat-each=3`: 318 passed.
- The whole suite was not run again here: CI runs it.
