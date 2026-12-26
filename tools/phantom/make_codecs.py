"""Write synthetic single-frame secondary captures to a test directory."""
import sys
from pathlib import Path

import imagecodecs as codecs
import numpy as np
from pydicom import uid
from pydicom.dataset import Dataset, FileMetaDataset
from pydicom.encaps import encapsulate

from make_phantom import volumes


def generate(out):
    pixels = np.clip((volumes()[0][40] + 1024) / 8, 0, 255).astype(np.uint8)
    pixels.tofile(out / "original.raw")
    baseline = codecs.jpeg8_encode(pixels, level=90)
    codecs.jpeg8_decode(baseline).tofile(out / "baseline.raw")
    frames = {
        uid.ExplicitVRLittleEndian: None,
        uid.ImplicitVRLittleEndian: None,
        uid.RLELossless: None,
        uid.JPEGLosslessSV1: codecs.jpeg8_encode(pixels, lossless=True, predictor=1),
        uid.JPEGLSLossless: codecs.jpegls_encode(pixels),
        uid.JPEG2000Lossless: codecs.jpeg2k_encode(pixels, codecformat="J2K", reversible=True),
        uid.JPEGBaseline8Bit: baseline,
        uid.MPEG2MPML: b"unsupported",
    }
    for syntax, frame in frames.items():
        ds = Dataset()
        ds.file_meta = FileMetaDataset()
        ds.file_meta.TransferSyntaxUID = uid.ExplicitVRLittleEndian
        ds.SOPClassUID = uid.SecondaryCaptureImageStorage
        ds.SOPInstanceUID = uid.generate_uid()
        ds.StudyInstanceUID = uid.generate_uid()
        ds.SeriesInstanceUID = uid.generate_uid()
        ds.Modality = "OT"
        ds.Rows, ds.Columns = pixels.shape
        ds.SamplesPerPixel = 1
        ds.PhotometricInterpretation = "MONOCHROME2"
        ds.BitsAllocated = ds.BitsStored = 8
        ds.HighBit = 7
        ds.PixelRepresentation = 0
        ds.PixelSpacing = [1, 1]
        ds.WindowCenter, ds.WindowWidth = 128, 256
        ds.PixelData = pixels.tobytes()
        if syntax == uid.RLELossless:
            ds.compress(syntax)
        elif frame is not None:
            ds.PixelData = encapsulate([frame])
            ds["PixelData"].is_undefined_length = True
        ds.file_meta.TransferSyntaxUID = syntax
        ds.save_as(out / f"{syntax}.dcm", enforce_file_format=True)


if __name__ == "__main__":
    generate(Path(sys.argv[1]))
