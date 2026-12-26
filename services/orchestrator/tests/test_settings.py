import pytest
from pydantic import SecretStr, ValidationError

from orchestrator.settings import Settings, load_settings

NAME = "ORCHESTRATOR_SCOPE_SIGNING_KEY"
SHORT = "short-value-that-must-not-show"  # 30 characters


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
