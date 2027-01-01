"""Fail on a relative Markdown link whose target file does not exist. Anchors are not checked."""
import re
import subprocess
import sys
from pathlib import Path
from urllib.parse import unquote

files = subprocess.run(["git", "ls-files", "-co", "--exclude-standard", "-z", "*.md"],
                       check=True, capture_output=True, text=True).stdout.split("\0")
bad = []
for name in filter(None, files):
    text = Path(name).read_text(encoding="utf-8")
    text = re.sub(r"^```.*?^```|`[^`\n]*`", "", text, flags=re.M | re.S)  # code is not a link
    # A link may carry a title, and a path with spaces stands in <>.
    for target in re.findall(r"""\]\((<[^>\n]*>|[^)\s]+)(?:\s+(?:"[^"\n]*"|'[^'\n]*'))?\)""", text):
        target = target.strip("<>")
        if re.match(r"[a-z]+:|#", target):
            continue
        if not (Path(name).parent / unquote(target.split("#")[0])).exists():
            bad.append(f"{name}: broken link {target}")
print("\n".join(bad) or "links ok")
sys.exit(bool(bad))
