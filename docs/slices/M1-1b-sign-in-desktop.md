# M1-1b: sign-in, sign-out and idle lock, desktop part

Issue #35. Requirements AUTH-01, AUTH-03 and, for sign-out, APP-08 and IMP-11. Follows [M1-1a](M1-1a-sign-in-server.md), the server part. The screens are the [approved wireframes](../wireframes/M1-1-sign-in/README.md).

## Scope

In: sign-in through the system browser (OpenID Connect, code flow with PKCE); the signed-in user and "Sign out"; the lock after 15 minutes without input; the end of a session at both servers; two calls of sign-out added to the test stack probe.

Out:

- Study search and images of the institute (M1-3, M1-4). There are no institute images and no cache yet, so sign-out and the lock have none to remove.
- The audit entry.

## Behaviour

- Sign-in shows only when `BASIRA_ORCHESTRATOR_URL` and `BASIRA_IDENTITY_PROVIDER_URL` are both set. Otherwise the application is as before, and main sends nothing for it.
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

- `e2e/sign-in.spec.ts`: the request and PKCE; nothing sent before "Sign in"; not configured; no token, code or name in page, storage, profile files or output; each discovery, token, ID token, `/me` and callback fault; the listener; timeout; no browser; Cancel at each step; two attempts; reload; the session lock; words, focus and keys; sizes and themes.
- `e2e/lock.spec.ts`: sign-out and its calls, with the servers failing or silent; the lock at 15 and not 14 minutes, reset by key, pointer, wheel and click, after sleep; what is hidden and off; the ways on; reload; menus, Settings, tour, tooltip and the unsaved question.
- `e2e/lock-work.spec.ts`: an analysis, a summary and a reading of files behind the lock.
- `test/network-rules.test.ts`: only `callback.ts` may import `node:http`.
- `deploy/test-stack/signin.py`: on Keycloak, logout by refresh token and revocation; then the refresh token and the identity provider's user info are refused.

## Pictures

Made from the application with the fake servers, at 1440 by 900.

![Start page with the Institute studies card and the Sign in button](../screenshots/M1-1b/start-signed-out.png)

![The dialog that waits for the browser](../screenshots/M1-1b/waiting.png)

![The dialog for an account without a role](../screenshots/M1-1b/no-role.png)

![The signed-in user's menu](../screenshots/M1-1b/signed-in-menu.png)

![The lock screen, dark theme](../screenshots/M1-1b/locked-dark.png)

## Code review

Pending.

## Results

RESULTS
