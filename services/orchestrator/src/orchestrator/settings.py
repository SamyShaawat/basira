from urllib.parse import urlsplit

from pydantic import Field, SecretStr, ValidationError, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ENV_PREFIX = "ORCHESTRATOR_"
LOOPBACK = {"127.0.0.1", "::1", "localhost"}


def check_url(url: str) -> str:
    """An https address, or http on this computer. The error never quotes the address."""
    try:
        parts = urlsplit(url)
        _ = parts.port  # raises on a port that is not a number
    except ValueError:
        raise ValueError("is not a valid address") from None
    if not url.isprintable() or " " in url or "\\" in url or not parts.hostname:
        raise ValueError("is not a valid address")
    if parts.scheme != "https" and not (parts.scheme == "http" and parts.hostname in LOOPBACK):
        raise ValueError("must use https (http only on this computer)")
    if parts.username is not None or parts.password is not None or "?" in url or "#" in url:
        raise ValueError("must have no user name, password, query or fragment")
    return url


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix=ENV_PREFIX, hide_input_in_errors=True)

    # Signs the user and patient scope contexts (ADR 0007). No default on purpose.
    scope_signing_key: SecretStr = Field(min_length=32)
    # The identity provider whose access tokens are accepted, and the audience they must name.
    issuer: str
    audience: str = Field(min_length=1)
    host: str = "127.0.0.1"
    port: int = Field(default=8000, ge=1, le=65535)

    _check_issuer = field_validator("issuer")(check_url)


def load_settings() -> Settings:
    """Read the settings from the environment, or exit naming the variables at fault."""
    try:
        return Settings()
    except ValidationError as error:
        problems = "\n".join(
            f"  {ENV_PREFIX}{str(item['loc'][0]).upper()}: {item['msg']}"
            for item in error.errors(include_input=False, include_url=False)
        )
        raise SystemExit(f"Invalid configuration:\n{problems}") from None
