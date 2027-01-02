# R3-9: one drawing context

Issues #414 and #381.

## Cause

`viewport.ts` called Cornerstone's `init()` without configuration. Its default makes seven WebGL contexts for each `RenderingEngine` (`rendering.webGlContextCount`), and Basira made a new engine for each study. Basira shows one image. A browser allows 16 contexts.

`engine.destroy()` does not give them back: vtk.js only counts them down and never calls `loseContext`, so they stay until the garbage collector takes them.

## Change

- `init()` with `webGlContextCount: 1`.
- One engine for the life of the page. A study that is closed or replaced only disables its viewport, and the next one is enabled on the same context.

With one viewport, one context is all the pool uses: a stack viewport takes context number "viewports so far, modulo the count". Resize and Fit go through the same pool. Without a GPU there is no pool. Thumbnails and the pictures for the analysis do not use the engine: they are drawn on the CPU (`renderToImageDataCPU`) into 2D canvases.

## Test plan

`e2e/viewer.spec.ts`:

- 18 studies opened and closed in one window, every context held by the test: no warning about WebGL contexts, the last image is drawn right, and two contexts are live (the viewer's, and one that vtk.js makes once to try a texture format).
- A second study opens without a GPU.

## Measurements

Linux, 2027-01-02, invisible screen, software drawing (SwiftShader). A tiny synthetic image. Medians of 10 fresh starts, in ms; 20 studies in one window for the rest.

| | Before | After |
|---|---|---|
| Viewer module arrived to first file asked for | 148 | 147 |
| Viewer module arrived to image drawn | 285 | 260 |
| Open to image drawn, first study | 495 | 465 |
| Open to image drawn, later studies | 165 | 118 |
| Contexts made, one study (2 of them are probes, given up at once) | 10 | 4 |
| Contexts made, 20 studies | 143 | 4 |
| "Too many active WebGL contexts" warnings, 20 studies | 125 | 0 |

With the configuration alone, 20 studies still made 23 contexts and 5 warnings.

Between the module's arrival and the first file, in one profiled start (90 ms in that run): about 51 ms is the evaluation of the module, of which Cornerstone's probe of the GPU takes 18 ms (13 ms of it the texture limits) and the compiling of its metadata rules 6 ms. Nothing of this was changed.

## What is not shown

That the freeze of 15 to 20 seconds on GitHub's Windows machines comes from the seven contexts is **not proven**. Here a context costs about 3 ms, and nothing takes more than a fraction of a second. Windows was not tried. The measuring script was temporary and is not in the repository.

## Results

Linux, 2027-01-02.

- All end-to-end tests: 705 passed, 1 skipped. After that run, `debug: {}` was added for the type check, and the viewer, measure, pointer and tools tests ran again: 100 passed.
- Unit tests: 446 passed, 1 skipped. Lint and typecheck passed. The link, README, parity, DICOM and secret checks passed.
- The new test failed with the old `viewport.ts`, with the configuration alone and with the kept engine alone. The test without a GPU failed with a destroyed engine used again.

Code review: not done yet.
