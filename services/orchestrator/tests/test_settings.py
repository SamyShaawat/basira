import pytest
from pydantic import SecretStr, ValidationError

from orchestrator.settings import Settings, load_settings

NAME = "ORCHESTRATOR_SCOPE_SIGNING_KEY"
SHORT = "short-value-that-must-not-show"  # 30 characters
ISSUER = "https://issuer.example.org/realms/synthetic"


@pytest.fixture(autouse=True)
def sign_in_settings(clean_environment: None, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ORCHESTRATOR_ISSUER", ISSUER)
    monkeypatch.setenv("ORCHESTRATOR_AUDIENCE", "api")


@pytest.mark.parametrize("value", [None, "", SHORT, "x" * 31])
def test_missing_empty_or_short_secret_is_refused(
    monkeypatch: pytest.MonkeyPatch, value: str | None
) -> None:
    if value is not None:
        monkeypatch.setenv(NAME, value)

    with pytest.raises(SystemExit) as refused:
        load_settings()

    assert NAME in str(refused.value)
    if value:
        assert value not in str(refused.value)


def test_validation_error_hides_the_value(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv(NAME, SHORT)

    with pytest.raises(ValidationError) as refused:
        Settings()

    assert SHORT not in str(refused.value)
    assert SHORT not in repr(refused.value)


def test_secret_is_masked_and_host_defaults_to_loopback(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv(NAME, "s3cret-" * 6)

    settings = load_settings()

    assert settings.scope_signing_key == SecretStr("s3cret-" * 6)
    assert "s3cret" not in repr(settings)
    assert "s3cret" not in str(settings)
    assert settings.host == "127.0.0.1"


@pytest.mark.parametrize("name", ["ORCHESTRATOR_ISSUER", "ORCHESTRATOR_AUDIENCE"])
@pytest.mark.parametrize("value", [None, ""])
def test_issuer_and_audience_are_required(
    monkeypatch: pytest.MonkeyPatch, name: str, value: str | None
) -> None:
    monkeypatch.setenv(NAME, "k" * 32)
    if value is None:
        monkeypatch.delenv(name)
    else:
        monkeypatch.setenv(name, value)

    with pytest.raises(SystemExit) as refused:
        load_settings()

    assert name in str(refused.value)


@pytest.mark.parametrize(
    "issuer",
    [
        "http://secret-host.example.org/realms/synthetic",
        "ftp://secret-host.example.org",
        "secret-host.example.org",
        "https:///secret-host",
        "https://secret-host@example.org",
        "https://user:secret-host@example.org",
        "https://example.org/?secret-host",
        "https://example.org/?",
        "https://example.org/#secret-host",
        "https://example.org:secret-host",
        "https://[secret-host",
        "https://example.org/secret-host here",
        "https://example.org\\@secret-host",
        "http://127.0.0.1.secret-host.example.org",
    ],
)
def test_unsafe_issuer_is_refused_without_showing_it(
    monkeypatch: pytest.MonkeyPatch, issuer: str
) -> None:
    monkeypatch.setenv(NAME, "k" * 32)
    monkeypatch.setenv("ORCHESTRATOR_ISSUER", issuer)

    with pytest.raises(SystemExit) as refused:
        load_settings()

    assert "ORCHESTRATOR_ISSUER" in str(refused.value)
    assert "secret-host" not in str(refused.value)


@pytest.mark.parametrize(
    "issuer",
    [ISSUER, "http://127.0.0.1:8080/r", "http://localhost:8080/r", "http://[::1]:8080/r"],
)
def test_https_or_loopback_issuer_is_taken_as_written(
    monkeypatch: pytest.MonkeyPatch, issuer: str
) -> None:
    monkeypatch.setenv(NAME, "k" * 32)
    monkeypatch.setenv("ORCHESTRATOR_ISSUER", issuer)

    assert load_settings().issuer == issuer
