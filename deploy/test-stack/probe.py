"""Run inside the isolated model container. Read only the generated fixture."""

import io
import json
import sys
import time
import zipfile
from http.client import HTTPConnection

from signin import check_sign_in


def request(
    host, path, body=None, content="application/json", expected=200, accept="*/*"
):
    conn = HTTPConnection(host, timeout=10)
    try:
        conn.request(
            "GET" if body is None else "POST",
            path,
            body,
            {"Content-Type": content, "Accept": accept},
        )
        response = conn.getresponse()
        assert response.status == expected, (host, path, response.status, expected)
        return response.read()
    finally:
        conn.close()


def ready(host, path):
    deadline = time.monotonic() + 120
    while True:
        try:
            return json.loads(request(host, path))
        except (OSError, AssertionError):
            if time.monotonic() >= deadline:
                raise
            time.sleep(1)


def check_model():
    host = "model:8080"
    prompt = b'{"prompt":"synthetic-marker-42"}'
    for _ in range(2):
        assert json.loads(request(host, "/generate", prompt)) == {
            "answer": "Synthetic answer"
        }
    request(host, "/generate", prompt.ljust(4096))
    for invalid in (
        b"{",
        b"{}",
        b'{"prompt":" "}',
        b'{"prompt":1}',
        prompt.ljust(4097),
    ):
        request(host, "/generate", invalid, expected=400)
    request(host, "/missing", prompt, expected=404)


def check_study():
    host = "orthanc:8042"
    ready(host, "/system")
    with zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())) as archive:
        study, series = json.loads(archive.read("manifest.json"))
        for name in archive.namelist():
            if name.endswith(".dcm"):
                request(host, "/instances", archive.read(name), "application/dicom")
        pixels = archive.read("pixels")

    def ids(path, tag):
        rows = json.loads(
            request(host, "/dicom-web/studies" + path, accept="application/dicom+json")
        )
        return sorted(row[tag]["Value"][0] for row in rows)

    assert ids("", "0020000D") == [study]
    assert ids(f"/{study}/series", "0020000E") == sorted(series)
    for uid, instances in series.items():
        path = f"/{study}/series/{uid}/instances"
        assert ids(path, "00080018") == sorted(instances)
    uid = next(iter(series))
    path = f"/dicom-web/studies/{study}/series/{uid}/instances/{series[uid][0]}"
    assert pixels in request(
        host, path, accept='multipart/related; type="application/dicom"'
    )


if __name__ == "__main__":
    check_model()
    check_study()
    config = ready(
        "identity:8080", "/realms/synthetic/.well-known/openid-configuration"
    )
    assert config["issuer"] == "http://identity:8080/realms/synthetic"
    check_sign_in()
    print("Model, QIDO (160 instances), WADO pixels, OIDC discovery, sign-in and sign-out passed")
