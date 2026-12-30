"""Write the OpenAPI schema of the service to a file, or check that the file is current."""

import argparse
import json
import sys
from pathlib import Path

from pydantic import SecretStr

from orchestrator.app import create_app
from orchestrator.settings import Settings

# The app needs settings to be built; the schema does not depend on them. Not secrets.
PLACEHOLDER_KEY = "x" * 32


def schema() -> bytes:
    # model_construct reads nothing from the environment.
    settings = Settings.model_construct(
        scope_signing_key=SecretStr(PLACEHOLDER_KEY),
        issuer="https://issuer.invalid",
        audience="x",
    )
    text = json.dumps(create_app(settings).openapi(), indent=2, ensure_ascii=False)
    return f"{text}\n".encode()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", type=Path)
    parser.add_argument("--check", action="store_true", help="compare only, write nothing")
    args = parser.parse_args()

    if not args.check:
        args.path.write_bytes(schema())
    elif not args.path.is_file() or args.path.read_bytes() != schema():
        sys.exit(f"{args.path.name} is out of date; run: pnpm contracts:generate")


if __name__ == "__main__":
    main()
