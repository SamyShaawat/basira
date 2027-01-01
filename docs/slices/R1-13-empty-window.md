# R1-13: the window stays empty after a start

Issue #383.

## The fault

In some test starts, locally and in CI (see also [R3-4](R3-4-stuck-image.md)), loading `app://basira/` failed with `ERR_UNEXPECTED` after a `TypeError` about `markResourceTiming` from Node's fetch code in the main process. The window stayed empty.

## Cause

- The global `performance` of this Electron's Node is a lazy getter that keeps the module it got (`mod ??= require('perf_hooks')`).
- Node's fetch code, which Electron's `app://` handling needs, loads `perf_hooks`.
- A read of the global in the middle of that load gets the half-loaded, empty module, and the getter keeps it. The global is then `undefined` for the life of the process.
- Playwright reads the global over the debugger (`global.performance` in `playwright-core`), so in a launch through Playwright a read can fall in that moment.

Without a debugger, nothing was found that reads the global there. The application is not changed.

## The first idea, and why it was dropped

The main window loaded the page again after a failed load, at most three times. It rested on a forced fault that a second load got over. The real fault did not behave so: on the branch merged with `dev`, 2 of 7 launch tests failed with it, and `page.log` showed all four loads failing within 100 ms. The retry, its tests and its script were taken out.

## Fix

`e2e/performance.cjs` sets `globalThis.performance` to that of `node:perf_hooks`, which ends the lazy getter, whatever it held. `start` of `e2e/app.ts`, the only place that launches Electron through Playwright, loads it with `-r` before the application's folder.

## Test plan

No spec: a test cannot tell when the debugger's read falls. By hand, against the built application, without Playwright: a second `-r` script reads the global in the middle of the load of `perf_hooks` and reports the failed loads and whether the menus are there.

## Results

Linux, 2027-01-01.

- The read without `performance.cjs`: 5 of 5 starts had an empty window, with the `TypeError` and `ERR_UNEXPECTED`.
- The read armed before `performance.cjs`: it still fell in the load, and 5 of 5 starts showed the menus.
- The read armed after `performance.cjs`: `perf_hooks` was already loaded, and 5 of 5 starts showed the menus.
- `e2e/launch.spec.ts`, each test ten times, with one busy loop per core besides: 40 passed. Without `performance.cjs` the same run passed too (40), so it did not show the fault and is no proof of the fix.
- The whole suite: 572 passed, 1 skipped (a Windows test). Lint, typecheck and unit tests passed, as did the checks of `tools/ci` for links, README, parity and DICOM files. The markdown lint was not run.

Windows was not tried here.

Code review: done by the main agent; no open remark.
