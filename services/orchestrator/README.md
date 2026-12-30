# Orchestrator

The server side of the product. So far it checks sign-in and roles; the desktop application does not call it yet.

| Call | Who | Answer |
|---|---|---|
| `GET /health` | anyone | Status and version |
| `GET /me` | any role | The user's name and roles |
| `POST /session/end` | any role | 204; the sign-in session of the token is refused from then on |

All commands run in `services/orchestrator` and need [uv](https://docs.astral.sh/uv/).

## Configure

Settings are environment variables with the prefix `ORCHESTRATOR_`.

| Variable | Default | Meaning |
|---|---|---|
| `ORCHESTRATOR_SCOPE_SIGNING_KEY` | none, required | Signs scope contexts. At least 32 characters |
| `ORCHESTRATOR_ISSUER` | none, required | The identity provider, exactly as its access tokens name it: `https`, or `http` only on this computer, with no user name, password, query or fragment |
| `ORCHESTRATOR_AUDIENCE` | none, required | The audience that access tokens must name |
| `ORCHESTRATOR_HOST` | `127.0.0.1` | Address to listen on |
| `ORCHESTRATOR_PORT` | `8000` | Port |

The service does not start while a required setting is missing or not valid; the message names the variable, never its value. It does not read `.env` by itself; pass the file to uv.

```bash
cp .env.example .env    # then fill in the required settings, as the file describes
```

## Run

```bash
uv sync --locked
uv run --env-file .env python -m orchestrator
curl -i http://127.0.0.1:8000/health
```

The interactive API pages and the schema are not served. The schema is available in code with `create_app(settings).openapi()`. `scripts/export_openapi.py` writes it to `packages/contracts`; after an API change run `pnpm contracts:generate` in the project root.

There is no access log, because uvicorn's prints the query string.

## Sign-in and roles

Every call but `/health` needs `Authorization: Bearer <access token>`, a JWT of the issuer.

- **Keys.** Read from the issuer's discovery document and its `jwks_uri`, without a proxy or redirects. They are kept for at most 10 minutes and fetched again for an unknown key id at most once a minute.
- **Token.** Signed with RS256, PS256 or ES256. `iss`, `aud`, `exp`, `iat`, `sub` and `sid` are required and checked, `nbf` when present, with 30 seconds of leeway.
- **Roles.** The claim `roles`, a list. Only `clinician`, `administrator` and `auditor` count, and none implies another.
- **New routes.** A route says `Depends(Roles(...))` or `Depends(public)`. One with neither is refused to everyone, and a test fails.
- **Ended sessions** are kept in memory. A restart forgets them, and a second process does not see them.

| Status | `code` | Meaning |
|---|---|---|
| 401 | `not_signed_in` | No token, or one that is not accepted; which check failed is not said |
| 403 | `no_role` | No known role |
| 403 | `not_allowed` | The role does not allow the call |
| 503 | `sign_in_unavailable` | The issuer's keys cannot be had |

## Check

```bash
uv run ruff check
uv run ruff format --check
uv run mypy
uv run pytest
```

The version is set in `pyproject.toml`. Run `uv sync` after changing it.
