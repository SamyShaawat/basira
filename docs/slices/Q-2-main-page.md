# Q-2: split the main page code

Issue #307, epic #305.

## Scope

A refactoring of `renderer/App.tsx`. The application behaves the same: texts, DOM, class names, focus, and what is sent to the main process. No test changed.

## Modules

All are in `apps/desktop/src/renderer`.

| Module | Job |
|---|---|
| `App.tsx` | Puts the page together |
| `useStudyWork.ts` | The open study and the work on it |
| `useStudies.ts` | Open, read, close and drop studies, the recent list, the focus on the image |
| `useAnalyzing.ts` | What is analyzed, asked and summarized, and every start |
| `useModelChoice.ts` | The chosen model, its keys and its texts |
| `useUnsaved.ts` | The question before work is lost |
| `useTour.ts` | The start and end of the tour |
| `useDialogs.ts` | Which dialogs of the page are open |
| `status.ts` | The words of the status bar |
| `menus.ts` | The entries of the menus |
| `Bars.tsx` | The menu bar, the top bar and the open menu |
| `MenuBar.tsx` | The menu bar and its keys and clicks |
| `TopBar.tsx` | The header |
| `MainArea.tsx` | The start page or the open study |
| `Workspace.tsx` | The series list, the viewer and the panel beside them |
| `AnalyzeSide.tsx` | What the Analyze panel gets from the page |
| `AnalysisDialogs.tsx` | Notes, summary and the questions before a start |
| `HelpDialogs.tsx` | Shortcuts, welcome and help |
| `SetupDialogs.tsx` | Local models, provider configuration and Settings |

## Sizes

Measured with ESLint `max-lines-per-function` (blank lines and comments not counted) and `complexity`.

| | Before | After |
|---|---|---|
| `App.tsx`, lines in the file | 911 | 116 |
| Longest function, lines | `App`, 755 | `useAnalyzing`, 111 |
| Highest complexity | `App`, 123 | `useModelChoice`, 18 |

## Differences inside

Neither was found to change what the user sees.

- The open menu is now state of `Bars`, so opening a menu no longer redraws the rest of the page.
- The effect that frees the status bar when another series is shown now runs before the effect that gives the focus back after the tour. The two touch different things.

## Tests

Linux, 2027-01-01. No test was added or changed: the existing tests describe the behaviour that must stay.

- Lint and typecheck passed.
- Unit tests: 430 passed, 1 skipped.
- The whole end-to-end suite, hidden, in two shards: 572 passed, 1 skipped (a test for Windows only).
- Windows: left to CI.

Code review: done by the main agent, 2027-01-01; no open remark.
