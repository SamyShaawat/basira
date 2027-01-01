# R3-3: a click while the series plays

Issue #343. A test of the half-finished line failed once in CI on Windows: after Space and a click with Measure the button still said "Pause".

## Cause

The viewer is a frame ahead of the picture: it has read the next image and notes it, and the picture is drawn in the next animation frame. In between, `Viewer.tsx` compared the picture on the screen with the noted image, found no picture of that image and refused the press.

The same comparison stood behind the drawings, the pointer line, Clear, Undo and Redo, and the drag of a measurement. They vanished or did nothing in that moment. Pan and Contrast did not use it.

## Behaviour

- The picture on the screen is the one that was last drawn. The image number, the slider, the drawings, the pointer line, Clear, Undo and Redo go by it.
- A press with Measure, Angle or ROI while playing pauses on that picture and sets the point there, also when the playback has gone further.
- After a move by hand the number changes with the picture, a frame after the move.
- Paused, as before: while another image is on its way no drawing is started.

## Test plan

`e2e/measure.spec.ts` (2): frames are held back and the playback is stepped by hand, so that the viewer is ahead of the picture without luck. Once with equal images, once with another pixel size in the next one.

## Results

Linux, 2027-01-01.

- The seven viewer specs: 131 passed.
- The new test and the half-finished line, 10 times each: 30 passed.
- "Shows a line only on its own image", 16 times: 16 passed.
- Unit tests: 399 passed, 1 skipped.
- With the old code the new test fails in both variants.
- The first version of the fix let the number run ahead of the drawings. An existing test caught it, and it was corrected.
- `viewer.spec.ts` now waits for the picture before it reads the number after a move by hand.
- Windows was not tried here.

Code review: done by the main agent, 2027-01-01; no open remark.
