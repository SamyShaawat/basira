"""Fail if the layout table of the development guide misses a tracked folder, its pnpm commands differ from the
root scripts, the roadmap misses a step, or the README names a local file or a pnpm command that does not exist."""
import json
import re
import subprocess
import sys
from pathlib import Path


def read(path):
    return Path(path).read_text(encoding="utf-8")


def commands(text):
    code = "\n".join(re.findall(r"^```.*?^```|`[^`\n]*`", text, re.M | re.S))
    return set(re.findall(r"\bpnpm (?:run )?([a-z][\w:-]*)", code)) - {"install", "run"}


GUIDE, ROADMAP = "docs/guide/development.md", "docs/planning/roadmap.md"
readme, guide = read("README.md"), read(GUIDE)
files = subprocess.run(["git", "ls-files", "-z"], check=True, capture_output=True, text=True).stdout.split("\0")
files = [f for f in files if f and Path(f).exists()]
layout = guide.partition("\n## Repository layout\n")[2].partition("\n## ")[0]
rows = [path.rstrip("/") for path in re.findall(r"^\|[^|\n]*?`([^`]+)`", layout, re.M)]

top = {f.split("/")[0] for f in files if "/" in f}
nested = {"/".join(f.split("/")[:2]) for f in files if re.match(r"(apps|services|packages)/[^/]+/", f)}
missing = {d for d in top if not any(row == d or row.startswith(d + "/") for row in rows)}
missing |= nested - set(rows)
bad = [f"{GUIDE}: layout table misses {d}/" for d in sorted(missing)]
bad += [f"{GUIDE}: {path} does not exist" for path in rows if not Path(path).exists()]

scripts = set(json.loads(read("package.json"))["scripts"])
bad += [f"{GUIDE}: pnpm {s} is not a root script" for s in sorted(commands(guide) - scripts)]
bad += [f"{GUIDE}: root script {s} is not named" for s in sorted(scripts - commands(guide))]
bad += [f"README.md: pnpm {s} is not a root script" for s in sorted(commands(readme) - scripts)]

stated = set(re.findall(r"^\| *([MR]\d+)\b[^|\n]*\| *(?:Done|In progress|Planned) *\|", read(ROADMAP), re.M))
steps = [f"M{n}" for n in range(11)] + [f"R{n}" for n in range(1, 9)]
bad += [f"{ROADMAP}: no row with a state for {s}" for s in steps if s not in stated]

targets = re.findall(r"\]\(([^)\s]+)\)|\b(?:src|href)=\"([^\"]+)\"", readme)
local = {t.partition("#")[0] for pair in targets for t in pair if t and not re.match(r"#|[a-z]+:", t)}
bad += [f"README.md: {path} does not exist" for path in sorted(local) if not Path(path).exists()]
print("\n".join(bad) or "readme ok")
sys.exit(bool(bad))
