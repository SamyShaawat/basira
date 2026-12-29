"""Start the real service as a process."""

import http.client
import os
import socket
import subprocess
import sys
import time

COMMAND = [sys.executable, "-m", "orchestrator"]
KEY = "p" * 32
SIGN_IN = {"ORCHESTRATOR_ISSUER": "https://issuer.invalid", "ORCHESTRATOR_AUDIENCE": "api"}


def free_port() -> int:
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        port: int = probe.getsockname()[1]
    return port


def test_refuses_to_start_without_the_secret() -> None:
    result = subprocess.run(
        COMMAND,
        env={**os.environ, **SIGN_IN, "ORCHESTRATOR_PORT": str(free_port())},
        capture_output=True,
        text=True,
        timeout=30,
    )

    assert result.returncode == 1
    assert "ORCHESTRATOR_SCOPE_SIGNING_KEY" in result.stderr
    assert "Traceback" not in result.stderr


def get(port: int, path: str, headers: dict[str, str]) -> http.client.HTTPResponse:
    connection = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
    connection.request("GET", path, headers=headers)
    response = connection.getresponse()
    response.read()
    connection.close()
    return response


def test_starts_serves_health_and_logs_no_request_data() -> None:
    port = free_port()
    env = {
        **os.environ,
        **SIGN_IN,
        "ORCHESTRATOR_PORT": str(port),
        "ORCHESTRATOR_SCOPE_SIGNING_KEY": KEY,
    }
    process = subprocess.Popen(
        COMMAND, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True
    )
    try:
        deadline = time.monotonic() + 30
        while True:
            try:
                response = get(port, "/health?patient=QUERY-MARKER", {"X-Test": "HEADER-MARKER"})
                break
            except ConnectionRefusedError:
                assert process.poll() is None, "the service exited during start-up"
                assert time.monotonic() < deadline, "the service did not start"
                time.sleep(0.1)
        bearer = {"Authorization": "Bearer TOKEN-MARKER"}
        refused = get(port, "/me", bearer)
        upgrade = {"Connection": "Upgrade", "Upgrade": "websocket"}
        get(port, "/health?patient=UPGRADE-MARKER", upgrade)
    finally:
        process.terminate()
        output, _ = process.communicate(timeout=30)

    assert response.status == 200
    assert response.getheader("server") is None
    assert refused.status == 401
    assert f"http://127.0.0.1:{port}" in output
    for hidden in ("MARKER", KEY):
        assert hidden not in output
