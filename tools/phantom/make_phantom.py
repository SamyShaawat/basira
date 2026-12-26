"""Write a synthetic CT phantom: two 80-slice series of fictional data, for analysis and tests.

Usage: make_phantom.py OUT_DIR   (writes OUT_DIR/s1 and OUT_DIR/s2; UIDs differ per run, pixels do not)
"""
import argparse
from pathlib import Path

import numpy as np
from pydicom.dataset import Dataset, FileMetaDataset
from pydicom.uid import CTImageStorage, ExplicitVRLittleEndian, generate_uid

SIZE = 256            # rows and columns
SLICES = 80
PIXEL_MM = 1.4        # in-plane pixel spacing
SLICE_MM = 3.0        # slice spacing and thickness
SEED = 7
NOISE_SD = 14         # series 1
EXTRA_NOISE_SD = 45   # added on top for series 2
CLIP_HU = (-1024, 3000)
AIR_HU = -1000

# (name, centre x, y, z in mm from the grid centre, half-axes a, b, c in mm, HU); later entries overwrite earlier ones
STRUCTURES = [
    ("fat", (0, 0, 0), (160, 110, 400), -90),
    ("tissue", (0, 0, 0), (148, 98, 400), 45),
    ("lung, patient right", (-68, -8, 20), (52, 70, 95), -820),
    ("lung, patient left", (68, -8, 20), (52, 70, 95), -820),
    ("heart", (18, -15, 15), (38, 42, 45), 130),
    ("bone", (0, 72, 0), (20, 18, 400), 500),
    ("spinal canal", (0, 72, 0), (9, 8, 400), 30),
    ("nodule (18 mm sphere)", (-72, -20, 30), (9, 9, 9), 60),
]


def volumes():
    """Return the two noisy volumes (slices, rows, columns) in HU."""
    rng = np.random.default_rng(SEED)
    z, y, x = np.mgrid[0:SLICES, 0:SIZE, 0:SIZE].astype(np.float32)
    x = (x - SIZE / 2) * PIXEL_MM
    y = (y - SIZE / 2) * PIXEL_MM
    z = (z - SLICES / 2) * SLICE_MM
    v = np.full((SLICES, SIZE, SIZE), AIR_HU, np.float32)
    for _, (cx, cy, cz), (a, b, c), hu in STRUCTURES:
        v[((x - cx) / a) ** 2 + ((y - cy) / b) ** 2 + ((z - cz) / c) ** 2 < 1] = hu
    v += rng.normal(0, NOISE_SD, v.shape)
    return v, v + rng.normal(0, EXTRA_NOISE_SD, v.shape)


def write_series(out, vol, number, description, study_uid, frame_uid):
    out.mkdir(parents=True, exist_ok=True)
    series_uid = generate_uid()
    origin = -SIZE / 2 * PIXEL_MM
    for i in range(SLICES):
        meta = FileMetaDataset()
        meta.MediaStorageSOPClassUID = CTImageStorage
        meta.MediaStorageSOPInstanceUID = generate_uid()
        meta.TransferSyntaxUID = ExplicitVRLittleEndian
        ds = Dataset()
        ds.file_meta = meta
        ds.SOPClassUID = CTImageStorage
        ds.SOPInstanceUID = meta.MediaStorageSOPInstanceUID
        ds.StudyInstanceUID = study_uid
        ds.SeriesInstanceUID = series_uid
        ds.FrameOfReferenceUID = frame_uid
        ds.PatientName = "PHANTOM^SYNTHETIC"
        ds.PatientID = "TEST-0001"
        ds.PatientBirthDate = "19700101"
        ds.PatientSex = "O"
        ds.StudyDate = ds.SeriesDate = "20260101"
        ds.StudyTime = ds.SeriesTime = "120000"
        ds.AccessionNumber = "ACC-TEST"
        ds.StudyID = "1"
        ds.StudyDescription = "SYNTHETIC CHEST"
        ds.SeriesDescription = description
        ds.Modality = "CT"
        ds.Manufacturer = "SYNTHETIC"
        ds.InstitutionName = "TEST"
        ds.SeriesNumber = number
        ds.InstanceNumber = i + 1
        ds.ImagePositionPatient = [origin, origin, i * SLICE_MM]
        ds.ImageOrientationPatient = [1, 0, 0, 0, 1, 0]
        ds.PixelSpacing = [PIXEL_MM, PIXEL_MM]
        ds.SliceThickness = SLICE_MM
        ds.SliceLocation = i * SLICE_MM
        ds.Rows = ds.Columns = SIZE
        ds.SamplesPerPixel = 1
        ds.PhotometricInterpretation = "MONOCHROME2"
        ds.BitsAllocated = 16
        ds.BitsStored = 16
        ds.HighBit = 15
        ds.PixelRepresentation = 1
        ds.RescaleIntercept = 0
        ds.RescaleSlope = 1
        ds.RescaleType = "HU"
        ds.WindowCenter = 40
        ds.WindowWidth = 400
        ds.ImageType = ["ORIGINAL", "PRIMARY", "AXIAL"]
        ds.PixelData = vol[i].clip(*CLIP_HU).astype("<i2").tobytes()
        ds.save_as(out / f"{i:03d}.dcm", enforce_file_format=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("out", type=Path, help="output directory")
    out = parser.parse_args().out
    soft, sharp = volumes()
    study_uid, frame_uid = generate_uid(), generate_uid()
    write_series(out / "s1", soft, 1, "AXIAL SOFT 3.0", study_uid, frame_uid)
    write_series(out / "s2", sharp, 2, "AXIAL SHARP 3.0", study_uid, frame_uid)


if __name__ == "__main__":
    main()
