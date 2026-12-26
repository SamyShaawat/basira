# M0-2: Orchestrator skeleton

Requirements: OPS-04 and NFR-PRIV-01, server side only. NFR-SEC-01 is about the desktop and is not covered here.

## Scope

In: `services/orchestrator` with its own lock file, the app factory, `GET /health`, settings with one required secret, lint, type check, tests and a start command.

Out: database, sign-in, model client, MCP, containers, CI jobs, contract generation, TLS and `GET /metrics`.

## Versions

Python 3.12 or later, developed on 3.12. FastAPI 0.168.5, Starlette 1.11.2, uvicorn 0.58.0, Pydantic 2.14.4, pydantic-settings 2.16.4. Development: pytest 9.2.0, httpx2 2.18.2, ruff 0.17.8, mypy 2.5.0. `uv.lock` is the record.

## Decisions

| Decision | Reason |
|---|---|
| mypy in strict mode | It installs completely from `uv.lock`; the pyright package downloads Node at run time |
| `httpx2` instead of `httpx` for the test client | Starlette deprecates `httpx` there |
| FastAPI telemetry switched off in code | The framework has OpenTelemetry built in, and an environment variable can turn on its export |
| No access log | uvicorn's access log prints the query string |
| WebSockets off | There are none, and uvicorn logs their paths with the query string |
| Unknown errors logged as type and code locations only | An exception message can quote request data |
| No `openapi_url` | Removes the schema and the docs pages; `app.openapi()` still works for M0-3 |
| Settings do not read `.env` | One source, the environment; `uv run --env-file` covers development |

## API

`GET /health` returns `{"status": "ok", "version": "<version>"}`. An unknown error returns status 500 with `{"code": "internal_error", "message": "Internal error."}`.

## How to run

See [the service README](../../services/orchestrator/README.md).

## Test plan and results

| Test | Result |
|---|---|
| Health returns the status and version, nothing else | pass |
| Missing, empty, short and 31-character key refused; the value is not in the error | pass |
| Key masked in `repr` and `str`; host defaults to loopback | pass |
| Docs and schema routes return 404; schema built in code | pass |
| Unknown error: generic body, exception message not logged | pass |
| Telemetry stays off with the environment variable set | pass |
| Real process without the key exits with code 1 and names the variable | pass |
| Real process with the key answers, sends no `Server` header, logs no query string, header or key | pass |

The log test and the telemetry test were also run with their guard removed, and both failed as expected.

## Not tested

- Windows, and Python versions other than 3.12.
- Outbound connections: no network capture was made. The capture belongs to the M0 exit criteria.
- An error raised after a streamed response has started. No call streams yet.

## For later slices

- Error responses for 404 and invalid input still use the FastAPI shape, and the invalid-input one repeats the input to the caller. The first call that takes input should set the error shape of the architecture, section 7.
- M0-3 calls `create_app` with settings that hold a placeholder key.
- The licence check for the services is chosen in M0-4 together with CI.

## Reviews

Code review: done on 2026-12-26, no findings that need a change. Plan review: not done; the approach was fixed before the work started.
