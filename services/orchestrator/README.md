# Orchestrator

The server side of the product. At this stage it is a skeleton with one call, `GET /health`, which returns the status and the version.

All commands run in `services/orchestrator` and need [uv](https://docs.astral.sh/uv/).

## Configure

Settings are environment variables with the prefix `ORCHESTRATOR_`.

| Variable | Default | Meaning |
|---|---|---|
| `ORCHESTRATOR_SCOPE_SIGNING_KEY` | none, required | Signs scope contexts. At least 32 characters |
| `ORCHESTRATOR_HOST` | `127.0.0.1` | Address to listen on |
| `ORCHESTRATOR_PORT` | `8000` | Port |

The service does not start while the key is missing, empty or shorter than 32 characters. It does not read `.env` by itself; pass the file to uv.

```bash
cp .env.example .env    # then set the key, as the file describes
```

## Run

```bash
uv sync --locked
uv run --env-file .env python -m orchestrator
curl -i http://127.0.0.1:8000/health
```

The interactive API pages and the schema are not served. The schema is available in code with `create_app(settings).openapi()`. `scripts/export_openapi.py` writes it to `packages/contracts`; after an API change run `pnpm contracts:generate` in the project root.

There is no access log, because uvicorn's prints the query string.

## Check

```bash
uv run ruff check
uv run ruff format --check
uv run mypy
uv run pytest
```

The version is set in `pyproject.toml`. Run `uv sync` after changing it.
