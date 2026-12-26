"""Run the schema export script as a process."""

import json
import subprocess
import sys
from pathlib import Path

import pytest

SCRIPT = Path(__file__).parents[1] / "scripts" / "export_openapi.py"
PLACEHOLDER_KEY = "x" * 32


def export(*args: str | Path) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, SCRIPT, *args], capture_output=True, text=True, timeout=30
    )


def test_writes_a_schema_that_the_check_accepts(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # No key is set (see conftest), and an invalid port must not matter: nothing is read.
    monkeypatch.setenv("ORCHESTRATOR_PORT", "abc")
    target = tmp_path / "openapi.json"

    assert export(target).returncode == 0
    assert export("--check", target).returncode == 0

    content = target.read_bytes()
    assert "/health" in json.loads(content)["paths"]
    assert content.endswith(b"}\n")
    assert b"\r" not in content
    assert PLACEHOLDER_KEY.encode() not in content


def test_check_fails_on_a_changed_file_and_leaves_it(tmp_path: Path) -> None:
    target = tmp_path / "openapi.json"
    export(target)
    changed = target.read_bytes().replace(b"/health", b"/other")
    target.write_bytes(changed)

    result = export("--check", target)

    assert result.returncode == 1
    assert result.stderr.splitlines() == [
        "openapi.json is out of date; run: pnpm contracts:generate"
    ]
    assert target.read_bytes() == changed


def test_check_fails_on_a_missing_file_and_does_not_create_it(tmp_path: Path) -> None:
    target = tmp_path / "openapi.json"

    result = export("--check", target)

    assert result.returncode == 1
    assert "pnpm contracts:generate" in result.stderr
    assert not target.exists()
