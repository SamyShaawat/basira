# Synthetic CT phantom

Analysis and test tooling, not application code. All data is computed; the patient is fictional.

## Generate

From the project root, into a new directory outside the repository:

```bash
uv run --no-project --with pydicom --with numpy python tools/phantom/make_phantom.py <OUT>
```

Result: `<OUT>/s1` (series 1, "AXIAL SOFT 3.0") and `<OUT>/s2` (series 2, "AXIAL SHARP 3.0"), 80 files each.
The random seed is fixed, so pixel data is the same on every run with the same NumPy behaviour. UIDs are new on each run.
The invalid file used in import tests is not written by the script; create any small non-DICOM file named `broken.dcm`.

## Geometry

256 x 256 pixels, pixel spacing 1.4 mm, 80 slices, slice spacing and thickness 3 mm, axial,
`ImageOrientationPatient` 1,0,0,0,1,0, `ImagePositionPatient` (-179.2, -179.2, 3 x index). File `NNN.dcm` has index NNN (0-based)
and `InstanceNumber` NNN+1.

Centres below are in mm from the grid centre (column 128, row 128, slice 40). Patient coordinates (LPS) are
x, y unchanged and z + 120. Negative x is the patient's right; negative y is anterior.

## Ground truth

Each structure is an ellipsoid: a voxel belongs to it when the normalised squared distance is strictly below 1.
Later rows overwrite earlier ones. Everything else is air, -1000 HU.

| Structure | Centre x, y, z (mm) | Half-axes a, b, c (mm) | HU |
|---|---|---|---|
| Fat (outer body) | 0, 0, 0 | 160, 110, 400 | -90 |
| Tissue (inner body) | 0, 0, 0 | 148, 98, 400 | 45 |
| Lung, patient right | -68, -8, 20 | 52, 70, 95 | -820 |
| Lung, patient left | 68, -8, 20 | 52, 70, 95 | -820 |
| Heart | 18, -15, 15 | 38, 42, 45 | 130 |
| Bone | 0, 72, 0 | 20, 18, 400 | 500 |
| Spinal canal | 0, 72, 0 | 9, 8, 400 | 30 |
| Nodule (18 mm sphere) | -72, -20, 30 | 9, 9, 9 | 60 |

The nodule centre is at slice index 50, column 76.6, row 113.7 (0-based).

The HU values are before noise: series 1 adds Gaussian noise with SD 14, series 2 adds a further SD 45.
Stored values are clipped to -1024..3000 and truncated to integers (slope 1, intercept 0).
Compute reference statistics from the stored pixels, not from the table.

## Rule

No real patient data enters this repository, in any form: files, screenshots, logs or test fixtures.
Generated phantom files are not committed either; generate them when needed.

## Codec fixtures

[The M0-7 spike](../../docs/slices/M0-7-codecs.md) uses `make_codecs.py` with the packages in `codec-requirements.txt`. Pass an existing empty temporary directory outside the repository. It writes single-frame 8-bit secondary captures and two raw pixel references. The unsupported video fixture deliberately has no playable stream.
