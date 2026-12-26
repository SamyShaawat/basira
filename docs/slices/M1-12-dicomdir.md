# M1-12 DICOMDIR

IMP-08 and the DICOMDIR part of IMP-10, PT-100 and PT-107. It is built on [M1-6](M1-6-local-files.md). Issue #172.

## Scope

In: opening a media set through its DICOMDIR file from "Open DICOMDIR..." (File menu, Open list, Ctrl+Shift+O), the "Open a DICOMDIR" card, or the file dropped on the window. The start page shows the recorded drop hint again.

Out: showing images, Open recent. No new dependency.

No screen is added. The recorded frames are the design, so there is no wireframe.

## Decisions

| Decision | Reason |
|---|---|
| Main shows the dialog; the new channel takes no payload | The page never sees or names a path |
| One guard for both native dialogs | Two dialogs cannot open |
| The reading process reads the DICOMDIR; main never parses | A file that crashes or hangs the parser cannot take main down |
| A DICOMDIR is told by its content: the `DICM` prefix and a Directory Record Sequence (0004,1220) with records | IMP-04; the name proves nothing |
| Only the Referenced File ID (0004,1500) and the Record In-use Flag (0004,1410) are read. Studies and series come from the headers of the referenced files | No other text of the DICOMDIR is trusted |
| Records are taken in the order of the sequence; the offsets between them are not followed | Only the list of files is needed, and offsets could loop |
| Any warning of the parser, and a deflated DICOMDIR, are refused | A cut sequence of undefined length is only a warning; the parser would inflate without a limit |
| The reference is read from the bytes | The parser's text stops at a NUL and would hide what follows |
| Names that differ in case only are found; an exact name wins | Disc file systems are often shown in lower case |
| A dropped or chosen file that holds no image is also tried as a DICOMDIR. One found inside a folder is not | The folder walk already finds the files |
| The real path of a referenced file is kept | A link inside the media folder cannot be repointed to change what is served |

## Which references are opened

| Reference | Result |
|---|---|
| A name that is empty, `.` or `..`, or holds `/`, `:` or a control character | "Points outside the media folder"; nothing is looked up |
| A folder that is a link leading out of the media folder | "Points outside the media folder", before anything in it is listed |
| The last name is a link | "A symbolic link, which is not followed" |
| Absent, also without regard to case | "Listed in the DICOMDIR but not found" |
| The same file twice | Read once |
| A record whose In-use Flag is 0 | Ignored |

If the DICOMDIR is unreadable, not DICOM, damaged or without records, an "Error" dialog says "Failed to load DICOMDIR file. It is not a DICOMDIR or it is damaged." and the open study stays. The recording closed it; keeping it is the fix of IMP-10.

## Limits

A DICOMDIR is at most 64 MB. The limits of M1-6 apply to the referenced files, the skip list, progress, Cancel and silence; a DICOMDIR of more than 100,000 records is cut there and reported as the file limit.

## Impact

| Changed | Callers searched |
|---|---|
| New channel `study:open-dicomdir`; `Bridge.openDicomdir()` | `preload/index.ts`, `renderer/App.tsx`, `main/index.ts` |
| `IndexRequest` also takes `{ dicomdir }`; `indexPaths` takes it too | `indexer/index.ts`, `main/open.ts` |
| The result of the reading process may carry `notDicomdir` | `main/open.ts` |
| `OpenResult` fails also with `not-dicomdir`; `SkipReason` gains `outside` and `missing` | `renderer/Dialog.tsx`, `main/open.ts` |
| `StartPage` props; no card is disabled now | `renderer/App.tsx` |
| `write` and `drop` moved to `e2e/app.ts` | `e2e/open.spec.ts`, `e2e/dicomdir.spec.ts` |

New: `core/media.ts` (reference rules). `e2e/shell.spec.ts` no longer expects the DICOMDIR entries to be disabled. No API, MCP or database change; CSP, sandbox and the network lock are unchanged.

## Test plan

Test media sets are built as bytes by `apps/desktop/test/dicom.ts`; none is committed.

Unit (`test/dicomdir.test.ts`): reference rules; case; in-use flag; duplicates; absent and unusable references; links out of the folder (not on Windows); no file outside is opened; truncated, deflated and broken directories with defined and undefined lengths; NUL; size, file and entry limits; progress for absent files; drop against folder; a failed open in the session.

End to end (`e2e/dicomdir.spec.ts`): the five entries and unchanged source files (PT-100); absent and outside references and a canary file outside the folder that is never served; text, damaged, absent and image files chosen as DICOMDIR with a study open (PT-107); cancel and a second dialog; refused calls.

## Results

Run on Linux on 2026-12-26, hidden under `xvfb-run`.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 165 tests in 10 files |
| `pnpm e2e`, 3 workers | pass, 74 tests |
| `pnpm contracts:check`, `pnpm licenses:check` | pass |
| markdownlint, links, README, parity, secret and no-DICOM checks, `git diff --check` | pass; Markdown lint leaves out the ignored `.venv` and `node_modules` folders |

Each guard was broken once, a test failed, and the source was restored. The new end-to-end tests also failed, all five, with the sources as before this slice.

| Broken guard | Failing test |
|---|---|
| `.`, `..` and empty names accepted | unit `takes a reference apart...` |
| `/`, `:` and control characters accepted | unit `takes a reference apart...` |
| No match without regard to case | unit `finds files whose names differ in case only` |
| A link out of the folder followed | unit `does not leave the media folder through a link` |
| A link as last name not reported | unit `does not leave the media folder through a link` |
| An absent folder not reported as missing | unit `reports absent, outside and unusable references...` |
| In-use flag ignored; a file read twice | unit `skips inactive records...` |
| No entry limit; no progress for absent files | unit `ends a list of references that is too long...` |
| No file limit | unit `stops at the file limit` |
| Parser warnings ignored | unit `refuses a truncated directory...` |
| Deflated DICOMDIR parsed | unit `refuses what is not a directory` |
| No size limit | unit `refuses a directory over its size limit` |
| A chosen link opened | unit `does not leave the media folder through a link` |
| Reference read as text | unit `keeps what follows a NUL...` |
| A dropped DICOMDIR not recognised, or one in a folder followed | unit `reads a dropped directory as a media set...` |
| `notDicomdir` ignored by the session | unit `a failed directory keeps the open study` |
| No guard against a second dialog | e2e `a cancelled dialog changes nothing, and only one dialog opens` |
| `study:open-dicomdir` takes any payload | e2e `refuses the DICOMDIR call...` |

The `DICM` check before the whole file is read has no test of its own: without it the parser still refuses the file.

![A media set opened, with three studies in the series panel and the Skipped files dialog naming one file not found and one reference outside the media folder](../screenshots/M1-12/skipped.png)

The first Windows CI run failed 6 unit tests that compared short temporary paths (`RUNNER~1`) with real ones; the tests now start from the real path. The review of them found that Windows would read a file twice under two spellings, so the real name of each referenced file is now kept (not yet run on Windows).

Not tested: Windows, CI, a packaged application, a DICOMDIR written by other software or on a real disc. The native file dialog is answered by the test and was not seen on a screen.

## Plan review

The plan was made by the session that delegated the task. No separate reviewer.

## Code review

The application code was read by the session that planned the task, not by the writer, with most care for the reference rules and the folder check. No defect found.
