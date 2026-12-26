"""Fail if the README layout table misses a tracked folder, or its pnpm commands differ from the root scripts."""
import json
import re
import subprocess
import sys
from pathlib import Path

readme = Path("README.md").read_text(encoding="utf-8")
files = subprocess.run(["git", "ls-files", "-z"], check=True, capture_output=True, text=True).stdout.split("\0")
files = [f for f in files if f and Path(f).exists()]
layout = readme.partition("\n## Repository layout\n")[2].partition("\n## ")[0]
rows = [path.rstrip("/") for path in re.findall(r"^\|[^|\n]*?`([^`]+)`", layout, re.M)]

top = {f.split("/")[0] for f in files if "/" in f}
nested = {"/".join(f.split("/")[:2]) for f in files if re.match(r"(apps|services|packages)/[^/]+/", f)}
missing = {d for d in top if not any(row == d or row.startswith(d + "/") for row in rows)}
missing |= nested - set(rows)
bad = [f"README.md: layout table misses {d}/" for d in sorted(missing)]

code = "\n".join(re.findall(r"^```.*?^```|`[^`\n]*`", readme, re.M | re.S))
named = set(re.findall(r"\bpnpm (?:run )?([a-z][\w:-]*)", code)) - {"install", "run"}
scripts = set(json.loads(Path("package.json").read_text(encoding="utf-8"))["scripts"])
bad += [f"README.md: pnpm {s} is not a root script" for s in sorted(named - scripts)]
bad += [f"README.md: root script {s} is not named" for s in sorted(scripts - named)]
print("\n".join(bad) or "readme ok")
sys.exit(bool(bad))
