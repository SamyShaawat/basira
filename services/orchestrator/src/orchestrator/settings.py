from pydantic import Field, SecretStr, ValidationError
from pydantic_settings import BaseSettings, SettingsConfigDict

ENV_PREFIX = "ORCHESTRATOR_"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix=ENV_PREFIX, hide_input_in_errors=True)

    # Signs the user and patient scope contexts (ADR 0007). No default on purpose.
    scope_signing_key: SecretStr = Field(min_length=32)
    host: str = "127.0.0.1"
    port: int = Field(default=8000, ge=1, le=65535)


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
