"""Start a fresh, offline test stack and remove only that project on exit."""

import json
import subprocess
import sys
import tempfile
import time
import uuid
import zipfile
from pathlib import Path

import pydicom

HERE = Path(__file__).resolve().parent
PROJECT = "synthetic-" + uuid.uuid4().hex


def compose(*args, stdin=None, stderr=None):
    return subprocess.check_output(
        ["docker", "compose", "-f", "compose.yaml", "-p", PROJECT, *args],
        cwd=HERE,
        stdin=stdin,
        stderr=stderr,
        timeout=300,
    )


def phantom(folder):
    generator = HERE.parents[1] / "tools/phantom/make_phantom.py"
    subprocess.run([sys.executable, generator, folder], check=True)
    target = folder / "study.zip"
    series = {}
    studies = set()
    with zipfile.ZipFile(target, "w") as archive:
        for path in sorted(folder.glob("s*/*.dcm")):
            ds = pydicom.dcmread(path)
            if not series:
                archive.writestr("pixels", ds.PixelData)
            studies.add(ds.StudyInstanceUID)
            series.setdefault(ds.SeriesInstanceUID, []).append(ds.SOPInstanceUID)
            archive.write(path, path.relative_to(folder))
        assert len(studies) == 1 and len(series) == 2
        assert all(len(set(ids)) == 80 for ids in series.values())
        archive.writestr("manifest.json", json.dumps([studies.pop(), series]))
    return target


def check_network():
    config = json.loads(compose("config", "--format", "json"))
    assert (
        list(config["networks"]) == ["default"]
        and config["networks"]["default"]["internal"]
    )
    assert set(config["services"]) == {"database", "identity", "orthanc", "model"}
    for service in config["services"].values():
        assert list(service["networks"]) == ["default"] and not service.get("ports")
        assert not service.get("network_mode")


def check_database():
    deadline = time.monotonic() + 90
    while True:
        try:
            value = compose(
                "exec",
                "-T",
                "database",
                "psql",
                "-h",
                "database",
                "-U",
                "postgres",
                "-Atc",
                "SELECT '[0,0]'::vector <-> '[3,4]'::vector",
            )
            assert value.strip() == b"5"
            return
        except subprocess.CalledProcessError:
            if time.monotonic() >= deadline:
                raise
            time.sleep(1)


if __name__ == "__main__":
    check_network()
    with tempfile.TemporaryDirectory() as tmp:
        study = phantom(Path(tmp))
        try:
            compose("up", "-d", "--pull", "never", "--no-build")
            check_database()
            with study.open("rb") as source:
                print(
                    compose(
                        "exec", "-T", "model", "python", "/stack/probe.py", stdin=source
                    ).decode()
                )
            # Both streams: a Python server logs to stderr.
            assert b"synthetic-marker-42" not in compose("logs", "model", stderr=subprocess.STDOUT)
        finally:
            compose("down", "--volumes")
