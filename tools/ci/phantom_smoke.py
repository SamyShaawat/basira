"""Generate the phantom into a temporary directory and check what was written."""
import subprocess
import sys
import tempfile
from pathlib import Path

import pydicom

script = Path(__file__).resolve().parents[1] / "phantom" / "make_phantom.py"
with tempfile.TemporaryDirectory() as out:
    subprocess.run([sys.executable, str(script), out], check=True)
    for series in ("s1", "s2"):
        files = sorted(Path(out, series).glob("*.dcm"))
        assert len(files) == 80, (series, len(files))
        ds = pydicom.dcmread(files[50])
        assert ds.PatientName == "PHANTOM^SYNTHETIC"
        assert ds.pixel_array.shape == (256, 256)
        assert list(ds.PixelSpacing) == [1.4, 1.4]
print("phantom ok")
