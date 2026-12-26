"""Fail if a parity table row is malformed, or claims delivery without naming a test file that exists."""
import re
import sys
from pathlib import Path

TABLE = "docs/testing/parity-table.md"
TEST_FILE = re.compile(r"\.(spec|test)\.tsx?$|(^|/)test_[^/]*\.py$")

lines = Path(TABLE).read_text(encoding="utf-8").splitlines()
table = [(number, line) for number, line in enumerate(lines, 1) if line.startswith("|")]
rows = table[2:]  # after the header and its separator
bad = [] if rows else [f"{TABLE}: no rows found"]
for number, line in rows:
    cells = [cell.strip() for cell in line.strip().strip("|").split("|")]
    where = f"{TABLE}:{number}"
    if len(cells) != 7:
        bad.append(f"{where}: {len(cells)} cells instead of 7")
        continue
    status, evidence = cells[4], cells[6]
    if status not in ("done", "partly", "not done"):
        bad.append(f"{where}: unknown status {status!r}")
    elif status != "not done":
        tests = [p for p in re.findall(r"`([^`]+)`", evidence) if TEST_FILE.search(p)]
        if not tests:
            bad.append(f"{where}: {status} but Evidence names no test file")
        bad += [f"{where}: {p} does not exist" for p in tests if not Path(p).is_file()]
print("\n".join(bad) or f"parity table ok ({len(rows)} rows)")
sys.exit(bool(bad))
