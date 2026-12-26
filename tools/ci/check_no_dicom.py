"""Fail if a DICOM file is staged or anywhere in the history of HEAD.

Detects the DICM magic at byte 128 and the usual names. A raw data set without
preamble and with another name, or DICOM inside an archive, is not detected.
"""
import re
import subprocess
import sys

NAME = re.compile(r"(\.(dcm|dicom)|(^|/)DICOMDIR)$", re.I)


def git(*args, data=None):
    return subprocess.run(["git", *args], input=data, check=True, capture_output=True).stdout


blobs = {}  # object id -> path
for entry in filter(None, git("ls-files", "-s", "-z").split(b"\0")):
    meta, path = entry.split(b"\t", 1)
    blobs.setdefault(meta.split()[1], path)
for line in git("rev-list", "--objects", "HEAD").splitlines():
    oid, _, path = line.partition(b" ")
    if path:
        blobs.setdefault(oid, path)

# ponytail: reads every blob into memory; stream it if the history grows large
out = git("cat-file", "--batch", data=b"".join(oid + b"\n" for oid in blobs))
bad, pos = [], 0
for oid, path in blobs.items():
    end = out.index(b"\n", pos)
    header = out[pos:end].split()
    if len(header) != 3:  # missing object, such as a submodule commit
        pos = end + 1
        continue
    size = int(header[2])
    body = out[end + 1:end + 1 + size]
    pos = end + 2 + size
    name = path.decode(errors="replace")
    if header[1] == b"blob" and (body[128:132] == b"DICM" or NAME.search(name)):
        bad.append(f"DICOM file committed: {name} ({oid.decode()[:10]})")
print("\n".join(bad) or f"no DICOM files ({len(blobs)} objects checked)")
sys.exit(bool(bad))
