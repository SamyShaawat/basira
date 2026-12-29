# M1-1a: sign-in and roles, server part

Part of issue #35. Requirements AUTH-02, and the server side of AUTH-01 and AUTH-03. No screen changes. The desktop part is the next pull request, with the [approved wireframes](../wireframes/M1-1-sign-in/README.md).

## Scope

In: the check of access tokens; three roles with deny by default; `GET /me` and `POST /session/end`; two required settings; a sign-in client and synthetic users in the test stack, with a probe.

Out:

- Anything in the desktop application: the browser sign-in, tokens in main, sign-out, idle lock.
- Study access and source permissions (AUTH-04), and the audit log.
- Ended sessions that survive a restart or are shared between processes.

## Contracts

- Settings `ORCHESTRATOR_ISSUER` and `ORCHESTRATOR_AUDIENCE`, both required, no default.
- `GET /me`: `{name, roles}`. `POST /session/end`: 204. Errors are `{code, message}` with 401, 403 or 503.
- `packages/contracts` regenerated.
- One new dependency: PyJWT with its crypto extra, which brings `cryptography` and `cffi`.
- No database, IPC, MCP or desktop change.

## Behaviour

The rules for tokens, roles, keys and error codes are in the [README of the service](../../services/orchestrator/README.md#sign-in-and-roles).

- The issuer of the discovery document must equal the configured one, and an `https` issuer takes `https` keys only.
- An ID token is refused: its audience is the client, not the service.
- The name is the claim `name`, else `preferred_username`, else empty, at most 200 characters.
- Ending a session refuses the tokens of that `sid` whose `auth_time` (else `iat`) is not later than the moment of ending, so a new sign-in passes. It is kept for a day, or longer while a longer-lived token of it is known.
- Every answer but `/health` has `Cache-Control: no-store`. Nothing of a token, name or subject is logged, nor what the issuer sends.

## Test stack

The synthetic realm has the public client `basira-desktop` (code flow, PKCE S256 required, redirect `http://127.0.0.1/*`, no direct or implicit grant), the audience `basira-api` in access tokens only, realm roles in the claim `roles`, 5 minute tokens, and four synthetic users (clinician, administrator, auditor, no role). `deploy/test-stack/signin.py`, run by the probe, goes through the code flow by HTTP.

## Test plan

- `tests/test_auth.py`: a small identity provider on this computer and keys made in the test. Every refusal of a token or header, each role on sample routes, a route that names no role, ended sessions, key refresh, an issuer that is down, slow, redirecting or wrong, no proxy, and the log.
- `tests/test_settings.py`: unsafe issuer addresses are refused without showing them.

## Plan review

By the delegating session, which decided the design.

## Code review

By the delegating session, on the whole change: no open remark. The owner approved the licence of `cffi` (`MIT-0`, for this package only) and the `A OR B` rule of the licence check on 2026-12-29.

## Results

Linux, 2026-12-29.

| Check | Result |
|---|---|
| `pnpm services:check` (ruff, format, mypy, pytest) | pass, 130 tests |
| `tests/test_auth.py`, five runs | pass, 89 tests each |
| `pnpm lint`, `pnpm typecheck`, `pnpm test` | pass, 277 tests, 1 skipped |
| `pnpm contracts:check` | pass |
| `pnpm licenses:check` | pass, 20 Python and 85 npm packages |
| `signin.py` against canned answers | runs through |

Not run:

- The Keycloak test stack on this PC: Docker is not started here. In CI on pull request #314, commit 256e713, its smoke test passed on the real Keycloak.
- The Electron end-to-end suite: nothing in `apps/desktop` changed.

The licence check now accepts `A OR B` when one of the two is allowed, as `cryptography` states `Apache-2.0 OR BSD-3-Clause`. The owner approved this rule on 2026-12-29.

Each of 66 guards was broken alone in a copy, and a test failed. Writing them showed that the catch of `RecursionError` had no effect (PyJWT handles it) and that one expiry check in the ended sessions only let tokens through earlier; both were removed.

| Broken guards |
|---|
| Algorithm list, signature, audience, issuer, expiry, not-before, issue time, leeway both ways, required `exp`, `sub` and `sid`, short and encryption keys, missing key id |
| Header: scheme, one header only, size limit |
| Claims: roles as a list, `sub` and `sid` types, `auth_time` numbers, name length |
| Roles: no role, wrong role, no role implies another, a route without a role, `public` mark, the gate itself |
| Keys: discovery issuer, `jwks_uri` check, `https`, no redirect, no proxy, size and time limits, refresh and retry limits, maximum age, one fetch at a time, failures |
| Sessions: ended check, clock ahead, sign-in time, longer tokens, one day, dropping due entries |
| Answers and log: `no-store`, `WWW-Authenticate`, the issuer's words in the log |
| Settings: each rule of the issuer address, empty audience, hidden input |
