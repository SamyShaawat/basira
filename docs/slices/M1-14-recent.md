# M1-14 Open recent

IMP-11, PT-108 and the drop and recent parts of IMP-10. It is built on [M1-6](M1-6-local-files.md) and [M1-12](M1-12-dicomdir.md). Issue #201.

## Scope

In: File > Open recent and the Open button's list > Open recent: a submenu of the last 8 folders and discs opened in this session, newest first, by name, then "Clear list". Greyed out while the list is empty.

Out: sign-out (there is no sign-in yet, so that part of PT-108 is not covered), showing images. No new dependency.

The recording never shows the list working, so this is our design, approved by the owner on 2026-12-26.

## Decisions

| Decision | Reason |
|---|---|
| The list lives in main, in memory only | Paths can hold patient names; exit clears it |
| The page gets an id, a name and a kind, and reopens by id | It can never name a path |
| An entry is added after an open that opened at least one image: a folder from the dialog, a DICOMDIR, or a drop of exactly one of the two | Dropped files, several items and the samples are not "a folder or a disc" |
| The reading process says whether the one chosen path was a folder or a disc | A dropped DICOMDIR is told by its content |
| A disc is named after the folder that holds its DICOMDIR; at the root of a drive the name is "Disc", for a folder "Drive" | A root has no name |
| The same path moves to the top; on Windows the case is ignored | One entry for one place |
| Opening again uses the same reading, progress and Cancel as any open | The open study is replaced only on success |
| A missing folder or disc stays in the list | A disc may be put back |
| The page asks for the list on load and after each open | No push channel is needed |

A missing folder says "The folder or file could not be read." A missing disc says "Failed to load DICOMDIR file. It is not a DICOMDIR or it is damaged.", the message of M1-12.

## Limits

- Two folders with one name show the same name. There is no path hint and no tooltip, because a path can hold a patient's name.
- A long name is cut with an ellipsis.
- The submenu opens and closes without a delay: a slanted path of the pointer that crosses another entry closes it.

## Impact

| Changed | Callers searched |
|---|---|
| New channels `study:recent`, `study:open-recent`, `study:clear-recent`; `Bridge` gains three calls | `preload/index.ts`, `renderer/App.tsx`, `main/index.ts`, `e2e/isolation.spec.ts` |
| The result of the reading process may carry `source` | `main/open.ts` |
| The session of `studySession` holds the list | `main/index.ts`, `test/open.test.ts` |
| `Entry` of a menu: `sub` entries replace the `submenu` flag, and `id` is new | `renderer/App.tsx`, `renderer/Menu.tsx` |

New: `main/recent.ts`.

## Test plan

Unit (`test/recent.test.ts`): names only, order, the same path, two folders of one name, the limit of 8, a drive root, a name with a direction character, case on Windows.

End to end (`e2e/recent.spec.ts`): order and reopening by mouse and keyboard; drops; the limit; cancelled, failed, empty, sample and file opens not listed; a missing folder and disc and an empty dropped folder keep the open study; Clear list and restart; no path or name in the user data folder and no path in the page; the submenu by keyboard and pointer; size and contrast in both themes at 1024 by 700; refused calls.

"Failed opens keep the open study" for the dialog and a DICOMDIR was already tested in `e2e/open.spec.ts` and `e2e/dicomdir.spec.ts`; drop and Open recent are added here.

## Results

Run on Linux on 2026-12-26, hidden under `xvfb-run`.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 169 tests; 1 skipped (case of paths, Windows only) |
| Playwright, all specs, 3 workers | pass, 88 tests |
| `pnpm contracts:check`, `pnpm licenses:check` | pass |
| markdownlint, links, README, parity, secret and no-DICOM checks, `git diff --check` | pass |

The ten end-to-end tests of the first version failed before the code was written. Each guard was broken once, a test failed, and the source was restored.

| Broken guard | Failing test |
|---|---|
| The same path listed twice | unit and e2e order tests |
| No limit of 8 | unit `keeps the last 8`, e2e `keeps the last 8` |
| The path sent to the page | unit, e2e `writes no path or name to disk...` |
| No name for a drive root; a name not cleaned | unit `names a root of a drive...` |
| An empty open listed; several drops or a dropped file listed | e2e `lists nothing that was not opened...` |
| Any id, or extra arguments, accepted | e2e `refuses an unknown id...` |
| Clear list not reaching main | e2e `Clear list empties the list...` |
| The list kept in the page's storage | e2e `writes no path or name to disk...` |
| Right arrow moving the menu bar; Escape closing everything; a submenu kept or not closed; no first focus; a walk into the submenu; focus lost on hover | e2e `the submenu works from the keyboard and the pointer` |
| No width limit | e2e `the submenu stays in the smallest window...` |

![The File menu with Open recent open: two made-up folders and a disc by name, and Clear list](../screenshots/M1-14/recent.png)

Not tested: Windows, CI, a packaged application, a real disc. The native file dialog is answered by the test.

After the merge with the viewer ([M2-1](M2-1-viewport.md)): lint, typecheck, unit tests (169 passed, 1 skipped) and `pnpm e2e` with 4 workers (98 passed) on Linux. The screenshot was taken before that merge, so it still shows the old placeholder in place of the image.
