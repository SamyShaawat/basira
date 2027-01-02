# R3-10: no waiting for browser storage

Issues #417 and #381.

## Cause

On GitHub's Windows machines the first image of a start sometimes came many seconds late. The page **waits**: it uses almost no processor time meanwhile.

`document.cookie` and `window.sessionStorage` are answered by another process, and the page stops until the answer is there. The first such call after a start is the slow one. The drawing library makes both while the viewer's module loads:

- loglevel's `getPersistedLevel` runs for each of the library's loggers and reads `document.cookie`, 88 times in all.
- Cornerstone's `getTabId()` keeps an id of the tab in `sessionStorage`.

## Measured on Windows

2027-01-02, throw-away branches on GitHub's runners. "Wait" is from the viewer's module loaded to the first decoder asked for.

| Run | Starts | Median | 90 % | Maximum | What was seen |
|---|---|---|---|---|---|
| 1. Where the time goes | 375 | | | 23.7 s | 0.15 s processor time in the worst start, machine 12 % busy |
| 2. As then | 272 | 340 ms | 715 ms | 1690 ms | the first `document.cookie` read waits, up to 1.5 s |
| 2. With a first fix (cookie only, of these two) | 270 | 124 ms | 518 ms | 1555 ms | now the first `sessionStorage` read waits, up to 1.4 s |
| 3. As before this change | 262 | 400 ms | 689 ms | 16615 ms | 9 starts over 1.5 s |
| 3. With this change | 260 | 97 ms | 107 ms | 140 ms | no start over 1.5 s |

In run 3 (GitHub run 53289855654, every second start with the change) the worst start waited 15.0 s for the first `document.cookie` read and 1.5 s for `sessionStorage`; another 7.7 s and 4.3 s. This is the freeze of about 15 s in the failed tests.

Refuted on the way: that the graphics calls were the cause. No `getContext` took more than 10 ms, no graphics call over 200 ms, and no process ended.

## Change

In `viewportLoader.ts`, before the viewer's module is loaded, the page gets:

- a `document.cookie` that answers `''` and ignores writes;
- a `sessionStorage` that holds nothing.

Basira's own code uses neither. In the packages of the viewer's module, `getTabId()` is the only user of `sessionStorage`; it then makes a new id at each start, which is what a new window did before.

`sessionStorage` is replaced by an object with two methods, not by `undefined`: on Linux `undefined` made every start about 60 ms slower (138 against 78 ms, in repeated runs), for a reason not found.

## What stays

`theme-init.js` reads the theme from `localStorage` at the start of the window, before the first paint. That read waited up to 9.1 s on the Windows machines (run 3). The change does not touch it: Basira's theme and settings are there. **The wait at the window's start stays** and gets its own issue. After the viewer's module, `localStorage` answered at once.

## Test plan

`e2e/viewer.spec.ts`: opening a study reads neither `document.cookie` nor `window.sessionStorage`. `e2e/sign-in.spec.ts` looks for secrets in `sessionStorage`; it now also says that it reads the browser's own.

## Results

Linux, 2027-01-02.

- The new test failed without either line of the change.
- All end-to-end tests: 706 passed, 1 skipped. Unit tests: 446 passed, 1 skipped. Lint and typecheck passed. The link, README, parity, DICOM and secret checks passed.
- Module loaded to first decoder asked for: median 159 ms as before, 87 ms with the change, in a 15 s run of the measuring branch (16 starts each).

Code review: not done yet.
