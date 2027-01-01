# Q-3: split the viewer code

Issue #308, epic #305. A refactoring: the application behaves the same.

## Scope

`renderer/Viewer.tsx` held the whole centre column in one component of 511 lines. It is split by job. No test changed, and no feature or text either.

## Modules

All in `apps/desktop/src/renderer`.

| Module | Its one job |
|---|---|
| `Viewer.tsx` | Puts the bars, the image area and the lines under them together |
| `ViewerBar.tsx` | The tool bar |
| `PlaybackBar.tsx` | The playback bar |
| `viewportLoader.ts` | Loads the viewer module; `dropImages`, and the words for an image that cannot be shown |
| `viewerTools.ts` | The tools, their keys and the window presets |
| `usePlayback.ts` | Which image is asked for and drawn, with which window, and the movie |
| `useViewerKeys.ts` | The keys and the wheel |
| `useDrawing.ts` | The mouse on the image: the drags, and what is shown and said |
| `useSketch.ts` | The measurement being drawn |
| `panContrast.ts` | A drag with the Pan or the Contrast tool |
| `useMeasurementEdits.ts` | Adds, clears, undoes and redoes measurements |
| `measurementText.ts` | The words and drawings of the measurements, and the line under the image |

`App.tsx`, `SeriesPanel.tsx`, `useAnalysis.ts` and `useChat.ts` changed their import lines only.

## Sizes

Counted by ESLint without blank lines and comments.

| | Before | After |
|---|---|---|
| `Viewer.tsx`, lines of the file | 713 | 83 |
| Longest function, lines | 511 (`Viewer`) | 110 (`useDrawing`) |
| Highest cyclomatic complexity | 37 (`Viewer`) | 15 |

Every function of these files is within 120 lines, complexity 20 and nesting 4, checked with a temporary ESLint configuration.

## Tests

Linux, 2027-01-01.

- Unit tests: 430 passed, 1 skipped.
- Lint and typecheck passed.
- The specs viewer, tools, measure, regions, undo, middle, pointer, shell, tooltips and tour: 182 passed.
- The whole end-to-end suite, in two shards: 572 passed, 1 skipped (a test for Windows), none failed.
- Not run: Windows.

Code review: done by the main agent, 2027-01-01; no open remark.
