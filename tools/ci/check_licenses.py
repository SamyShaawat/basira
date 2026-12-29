"""Fail on a shipped dependency whose licence is not on the allow list.

Run inside the server's production environment: `pnpm licenses:check`.
"""
import json
import shutil
import subprocess
import sys
from importlib.metadata import distributions
from pathlib import Path

ALLOWED = {
    "MIT",
    "Apache-2.0",
    "BSD-2-Clause",
    "BSD-3-Clause",
    "ISC",
    "PSF-2.0",
    # h11 states its licence only this way.
    "License :: OSI Approved :: MIT License",
}
# Approved by the owner for these packages only, on 2026-12-26 unless a line says otherwise.
ALLOWED_FOR = {
    "argparse": "Python-2.0",
    "caniuse-lite": "CC-BY-4.0",
    "cffi": "MIT-0",  # approved on 2026-12-29
    "pako": "(MIT AND Zlib)",
    "spark-md5": "(WTFPL OR MIT)",
}
ROOT = Path(__file__).resolve().parents[2]


def python_licenses():
    for dist in distributions():
        meta = dist.metadata
        if meta["Name"] == "orchestrator":
            continue
        found = [meta.get("License-Expression")] if meta.get("License-Expression") else []
        found = found or [c for c in meta.get_all("Classifier", []) if c.startswith("License ::")]
        yield meta["Name"], found or [meta.get("License", "unknown")]


def npm_licenses():
    out = subprocess.run([shutil.which("pnpm"), "licenses", "list", "--prod", "--json"],
                         cwd=ROOT, check=True, capture_output=True, text=True, encoding="utf-8").stdout
    for licence, packages in json.loads(out).items():
        for package in packages:
            yield package["name"], [licence]


python, npm = list(python_licenses()), list(npm_licenses())
# Electron ships with the application although it is a development dependency.
electron = ROOT / "apps/desktop/node_modules/electron/package.json"
shipped = npm + [("electron", [json.loads(electron.read_text(encoding="utf-8")).get("license", "unknown")])]

bad = [f"{name}: licence not allowed: {licence[:60]!r}"
       for name, licences in python + shipped for licence in licences
       # "A OR B" gives a choice, so one allowed option is enough.
       if ALLOWED.isdisjoint(licence.split(" OR ")) and ALLOWED_FOR.get(name) != licence]
if not python:
    bad.append("no Python packages found")
if not npm:
    bad.append("no npm packages found")
print("\n".join(bad) or f"licences ok ({len(python)} Python, {len(shipped)} npm packages)")
sys.exit(bool(bad))
