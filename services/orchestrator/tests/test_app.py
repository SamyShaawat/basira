import logging
from importlib.metadata import version

import pytest
from fastapi import Depends
from fastapi.testclient import TestClient
from pydantic import SecretStr

from orchestrator.app import create_app
from orchestrator.auth import public
from orchestrator.settings import Settings

SETTINGS = Settings(
    scope_signing_key=SecretStr("k" * 32), issuer="https://issuer.invalid", audience="api"
)


def test_health_returns_status_and_version_only() -> None:
    response = TestClient(create_app(SETTINGS)).get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "version": version("orchestrator")}


@pytest.mark.parametrize("path", ["/docs", "/redoc", "/openapi.json", "/docs/oauth2-redirect"])
def test_docs_and_schema_are_not_served(path: str) -> None:
    assert TestClient(create_app(SETTINGS)).get(path).status_code == 404


def test_schema_is_available_in_code() -> None:
    schema = create_app(SETTINGS).openapi()

    assert schema["info"]["version"] == version("orchestrator")
    assert "/health" in schema["paths"]


def test_unknown_error_gives_generic_body_and_message_is_not_logged(
    caplog: pytest.LogCaptureFixture,
) -> None:
    app = create_app(SETTINGS)

    @app.get("/boom", dependencies=[Depends(public)])
    async def boom(value: str) -> None:
        raise RuntimeError(f"failed for {value}")

    with caplog.at_level(logging.DEBUG):
        response = TestClient(app).get("/boom", params={"value": "PATIENT-42"})

    assert response.status_code == 500
    assert response.json() == {"code": "internal_error", "message": "Internal error."}
    assert "Unhandled RuntimeError" in caplog.text
    # The test client logs its own request line, so look at the server's records only.
    server = [r.getMessage() for r in caplog.records if r.name == "uvicorn.error"]
    assert not any("PATIENT-42" in message for message in server)


def test_framework_telemetry_stays_off(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("FASTAPI_OTEL_AUTO_CONFIGURE", "true")

    telemetry = create_app(SETTINGS)._telemetry

    assert not any(
        (telemetry["tracing"], telemetry["metrics"], telemetry["logs"], telemetry["auto_configure"])
    )
