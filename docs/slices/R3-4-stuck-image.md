# R3-4: an image that never arrives

Issue #381. On GitHub's Windows machine the viewer stayed on "Loading image..." after a small study was opened. It happened twice in about five runs: once more in `e2e/plan.spec.ts`, where the test waited 15 seconds.

## Cause

**Not known.** The page of the second failure shows an open study, "Loading image...", an empty window text and "Image 1 of 2". It does not show which step did not end. Other tests of the same run timed out too, one while the application started, so the machine may have been very slow. That is a guess.

What the code shows:

- **Decoder worker script.** If it cannot be read, the worker only fires an `error` event. Cornerstone does not listen, and the decode is never answered. Tried here with the built script renamed: the old code stayed on "Loading image..." after 65 seconds. Whether this happened in CI is not known.
- **wasm.** The codecs are loaded only when a compressed image needs them. The test images are uncompressed.
- **A message before the worker listens.** The built worker has no static import and no top-level await, so a queued message should be delivered once its listener is there. Nothing was seen that says otherwise.
- **`dicom:` handler.** It reads the whole file and answers with the bytes, or with 404 when the read fails. There is no stream to close, and an error of the read is caught. It does not look at the abort signal of a request. A read that the disk or a virus scanner holds up would make it wait; nothing limits that in the main process.
- **Viewer and thumbnail at once.** The thumbnail waits until the viewer's file is read. Neither holds anything the other needs.
- **Not covered by the limit.** After the read, Cornerstone's `setStack` draws the image. Without a GPU it can leave its promise open if drawing throws. Not seen to happen.

## Behaviour

- One try has 30 seconds, long enough for a slow disc. Then the decoding workers are replaced and the image is asked for once more. After a second 30 seconds: "This image cannot be shown.", and other images can be opened.
- Every other load that is under way is asked for again at that moment, without losing one of its two tries.
- An error that comes back is not tried again.
- A late answer is neither cached nor drawn. Nothing is asked for again for a closed study.
- The same limit covers the viewer, the read-ahead, the thumbnails and the pictures for the analysis.

## Design

- The limit sits in an image loader of our own around Cornerstone's, so that the cache holds the limited promise. A late answer then cannot add its bytes to the cache.
- `terminate` of Cornerstone's worker manager is not enough on its own. What was under way in an ended worker is never settled (Comlink drops it), the request pool goes on counting it and starts nothing more after five, and afterwards the manager makes one worker instead of all. So the workers are registered anew, the pool's count is reset and every load is given up and asked for again.

## When a test fails

The `page` fixture writes `page.log` into the test's results, which CI keeps: console and page errors, workers and their errors, every request with its time, those that never finished, what the main process wrote, and how many decodes were sent and answered. `sent` above `answered` points at the worker; equal numbers point at the drawing; 0 points at the read.

When the start itself fails, `page.log` holds the page's address, state, first 1500 characters, the requests since the start, the state of each window, the console and page errors and what the main process wrote. Forced once by renaming the page's script: the log named the request that failed. A start without menus was seen once on a local run (the built-in wait of 15 seconds ran out, and 285 further starts did not repeat it); that one left no record. With the record in place, 3 of 61 tests of a later local run failed the same way, and each log showed a `TypeError` about `markResourceTiming` from Node's fetch code in the main process, then the load of `app://basira/` failing with `ERR_UNEXPECTED`: an empty window. It was not fixed here. The cause, which is in launches through Playwright and not in the application, and the fix are in [R1-13](R1-13-empty-window.md).

## Test plan

`e2e/viewer.spec.ts`, with Playwright's clock: a worker that never answers; a request that never ends, and its late answer; no answer at all, three images in turn, then a fourth; a late answer after that; a second image under way at a restart; a closed study. The test of damaged files also counts that none is asked for twice. A hung worker is faked at `postMessage`.

## A slow first start on CI

On 2027-01-02 two of these tests failed on a Windows CI machine (pull request 405). The viewer module was fetched after 0.2 s, and its worker and first file were asked for only at 16 and 18 s, later than a test waits (15 s). The time went before any read, into the module's first start, which makes the first drawing surface (not measured on Windows). The application was not at fault.

- The alert in the failed test's picture came from the test itself: the data folder is removed at the end of a test, before the picture is taken, so the late request was answered 404.
- A thread blocked for 16 or 35 s after a file is asked for, or 35 s after a decode is sent, by hand and without the test clock: the image is shown, with no alert. After 35 s the time limit can fire first, and the second try shows the image.
- `stuck()` now opens and closes the study once before the test clock is installed, and waits for the image with a click, which has no `expect` limit. With a 16 s block put by hand at the module's start, or in the first mount, the six tests pass. Without the change, all six fail with the first block and four with the second (the other two never draw).

## Results

Linux, 2027-01-01.

- All end-to-end tests: 569 passed, 1 skipped.
- Unit tests: 414 passed, 1 skipped. Lint and typecheck passed.
- With the old `viewport.ts`, four of the new tests failed. The test of a closed study passes there, as the old code never asks twice.
- Each guard was broken once and a test failed: one try only; the pool's count not reset; the workers not replaced; the other loads not asked again; the late answer not dropped; a closed study asked again; every error tried again.
- The worker script renamed, by hand: old code, "Loading image..." after 65 seconds. New code with the file back after 2 seconds, the picture; with the file still away, "This image cannot be shown.". `page.log` named the worker error each time.
- Not tried: the markdown lint, which is not installed here.

Windows was not tried here.

Code review: not done yet.
