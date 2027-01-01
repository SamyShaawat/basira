# R1-13: the window stays empty after a start

Issue #383.

## The fault

Electron's protocol code builds a `Request` for `app://basira/`. Node then loads its fetch code, which reads the global `performance`. In some starts that load throws `TypeError` (`markResourceTiming`), the page fails with `ERR_UNEXPECTED` and the window stays on Chromium's empty error page. It was seen in local test runs and in CI (see also [R3-4](R3-4-stuck-image.md)). Why `performance` is undefined in those starts is not known.

It was reproduced on purpose: a script loaded with `-r` makes the first read from the fetch code return `undefined`. A second load of the page then works, as Node loads the code again.

## Behaviour

When the page of the main window fails to load, it is loaded again, at most three times in the life of the window. `ERR_ABORTED`, which means that another load took its place, is not counted. After the third try the window stays as it is; there is no message.

## Test plan

`e2e/launch.spec.ts`, with `e2e/no-performance.cjs` breaking the reads of `performance`:

- the first load fails: the menus show and the sample study opens;
- each load fails: four loads and no more;
- an aborted load and a failed load of a frame (events sent by the test, as the page cannot cause them) start no load.

`start` of `e2e/app.ts` takes a script to load with `-r`, which has to come before the application's folder.

## Results

Linux, 2027-01-01.

- Before the fix the first two tests failed: no menus, and one load where four were expected.
- `e2e/launch.spec.ts`, each test five times: 35 passed.
- The whole suite: 575 passed, 1 skipped (a Windows test). Lint, typecheck and unit tests (430 passed, 1 skipped) passed, as did the checks of `tools/ci` for links, README, parity and DICOM files. The markdown lint was not run.
- Each guard was broken once and a test failed: no retry; no limit; `ERR_ABORTED` not excluded; frames not excluded.

Windows was not tried here.

Code review: done by the main agent; no open remark. The fix was then moved to `main/window.ts`, where Q-5 had put the window.
