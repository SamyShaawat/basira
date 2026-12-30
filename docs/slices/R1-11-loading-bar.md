# R1-11: a moving bar while a study is loaded

Issue #328. The owner reported it on 2026-12-30, on Linux and on Windows.

## Scope

In: the window shown while the sample studies, a folder, files or a DICOMDIR are read (`Progress` in `renderer/Dialog.tsx`), its style and its tests.

Out: the titles and words of that window, a percentage, and the path of the folder, which the reference shows and Basira leaves out.

## Cause and fix

The window had words only. The reference shows a bar there: "Loading DICOM", "Scanning folder..." and a bar without a percentage (frame 310 of the second capture folder, and the recapture of 2026-12-30). Those recordings are of a folder; none shows the reference while it opens its samples.

The window now has a `<progress>` without a value, which the browser draws as a moving bar: how much there is to read is not known before it is read.

## Test plan and results

| Behaviour | Test |
|---|---|
| The bar while the samples are prepared, without a value and wider than 200 pixels | `apps/desktop/e2e/samples.spec.ts`, `Cancel while preparing...` |
| The bar while a folder is read | `apps/desktop/e2e/open.spec.ts`, `shows progress, and Cancel ends the reading` |
| The words, Cancel, Esc and a crash as before | the same two tests, and `a crash of the reading process...` |

Run on Windows 11 with Node 22 on 2026-12-30: lint and type check clean; unit tests 275 passed, 5 skipped, with a limit of 30 seconds a test.

End-to-end, on the same system, on a Windows desktop of its own that is never shown:

- Without the fix, the two tests of the bar fail: no progress bar is found.
- With it, `open.spec.ts`, `samples.spec.ts` and `dicomdir.spec.ts`: 25 passed.

The whole suite runs in CI.

![The window while the samples are prepared](../screenshots/R1-11/loading-light.png)

![The same, dark](../screenshots/R1-11/loading-dark.png)

## Not tested

- That the bar moves: the tests check that it is there and has no value. In the two pictures it is at different places.
- A DICOMDIR while it is read: it uses the same window.
