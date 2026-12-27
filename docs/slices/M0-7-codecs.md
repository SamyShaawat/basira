# M0-7 Cornerstone and codec spike

Issue #30. Spike S2, VIEW-01 and PT-11. No change to a product screen. The owner approved the minimum test-only dependencies. The viewer, registration of instances and the visible error state belong to M1 and M2.

## Scope and impact

- Extend tools/phantom with a single-frame fixture generator. Reuse the existing soft CT volume. The existing generator and its callers in the CI phantom smoke test and M0-6 do not change.
- Use one synthetic unsigned 8-bit grayscale frame so baseline JPEG and the lossless formats have identical inputs. Generate explicit and implicit little endian, RLE, lossless JPEG, JPEG-LS, JPEG 2000 and baseline JPEG. Use pydicom and imagecodecs in the test environment only.
- Bundle Cornerstone and its DICOM loader only for Playwright. Exercise the built app with its existing preload, session restrictions and policy. In test main replace only the empty dicom handler with an exact URL map for generated instances. No arbitrary paths. The production protocol still rejects unknown instances.
- The renderer test draws to a detached test viewport. No production renderer import or new user-facing UI. No API, IPC, MCP or database changes. The desktop e2e job runs on both platforms. Prepare encoder packages before running offline tests.

## Verification plan

Compare every decoded lossless pixel with the original and JPEG baseline with an independent reference decode, allowing at most two grayscale levels for integer rounding. Check rendered pixels as well as decoded values. Reject a corrupt instance and an unsupported syntax, and expose the unsupported UID in the test result. Confirm actual worker and WASM use with the CSP intact and no external calls. Break guards, rerun and restore. Run the full gate and record only observed results.

## Independent plan review

| Finding by a fresh agent | Decision | Reason |
|---|---|---|
| Evaluation alone might bypass CSP | Fixed in plan | Load an app script and check workers, WASM, GET and app-origin CORS |
| A stale image could look correct | Fixed in plan | Render each image on a fresh canvas with an identity window. Verify recovery after refusals |
| Identify reference and limits | Fixed in plan | Use imagecodecs JPEG decode independently of Cornerstone. Record UID list and 8-bit scope |

## Findings

Cornerstone 5.29.0 loads `wadouri:dicom://instance/<uuid>` directly. The test reloads the page after registering the synthetic handler because the original page still used the empty handler and got 404. The app protocol served the worker and three WASM files. No CSP change or production dependency was needed. VTK's XML builder extends EventEmitter at module evaluation. Without the browser events package the test module failed to initialize.

Each row uses the UID prefix `1.2.840.10008.1.2`. The 256 by 256 source is slice 40 of the soft phantom, shifted, scaled and clipped to unsigned bytes. This measures transfer and rendering of that frame only.

| Syntax | UID suffix | Reference |
|---|---|---|
| Implicit VR little endian | none | Original bytes |
| Explicit VR little endian | .1 | Original bytes |
| RLE | .5 | Original bytes |
| JPEG lossless SV1 | .4.70 | Original bytes |
| JPEG-LS lossless | .4.80 | Original bytes |
| JPEG 2000 lossless | .4.90 | Original bytes |
| Baseline JPEG | .4.50 | Native imagecodecs decode of the encoded frame. Cornerstone uses libjpeg-turbo WASM. The two builds can share codec code |

## Independent code review

| Finding by a fresh agent | Decision | Reason |
|---|---|---|
| Identical lossless pixels could hide a substituted file | Fixed | Check the actual metadata UID and every instance URL |
| One channel misses tint and transparency | Fixed | Require equal channels and full opacity |
| Offline setup missing | Fixed | README and CI prepare the encoder cache |

## Results

- Linux PT-11 subset. All seven decoded and CPU canvas comparisons had maximum error zero. The loader rejected a truncated file and reported the unsupported UID ending in .4.100. The same page then rendered valid frames.
- Removing WASM permission failed at JPEG-LS. Replacing either negative fixture with valid data failed its assertion. Substituting implicit VR for RLE failed the UID check. A transparent pixel failed the canvas check. Each fault was removed.
- No production viewer, on-screen error, 16-bit diagnostic image, GPU rendering, or real patient data was tested. Full PT-11 remains with the viewer.
- Linux `pnpm gate` passed on 2026-12-26 with 86 desktop unit tests, 25 end-to-end tests and 19 server tests.
