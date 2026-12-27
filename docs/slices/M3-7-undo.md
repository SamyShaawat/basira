# M3-7: undo and redo of measurements

Issue #205, its first half, part of R4. Covers MEAS-10 for adding a measurement and for Clear, the undo named in MEAS-14, and PT-33 and PT-115 in part. Builds on [M3-8](M3-8-angle-roi.md) and [M2-13](M2-13-pointer-line.md).

## Scope

In: undo and redo by key.

Out: the question before measurements are lost (APP-08), the second half of the issue, which is a new dialog that waits for the owner's approval. Also editing and deleting a single measurement, which do not exist yet.

## Contracts

No IPC, preload, API, database, MCP, CSP or dependency change. Measurements and their history are in memory only.

## What exists and what changes

- `core/history.ts` (new, pure) holds a value with what it was before and what was undone.
- `Viewer.tsx` keeps such a history for each image instead of a list, takes the keys with the other viewer keys, and reads "Undone" or "Redone".
- `Shortcuts.tsx` lists "Ctrl+Z, Ctrl+Y", after the measuring tools.

## Behaviour

- Ctrl+Z reverses the last change of the measurements of the image on the screen: a measurement added, or Clear. Ctrl+Y and Ctrl+Shift+Z apply it again. With nothing to undo or redo on this image the keys do nothing.
- Each image has its own history, so a key never changes what cannot be seen. A new change drops what could be redone on that image.
- The history lasts while the study is open: over scrolling, playback, other series and the start page. No limit on its depth.
- With a half-finished angle, or a drag that draws, Ctrl+Z drops only that, without a word; Ctrl+Y does nothing. A drag with Pan or Contrast does not hold the keys back.
- The keys work from any focus, but not in a text field, an open menu or a dialog, nor while no image is drawn. A held key repeats. On layouts without Latin letters they go by the physical key.
- After an undo the line below the playback bar follows its usual rules: the pointer's pixel, else the last remaining measurement. After a redo of a measurement it shows that one until the pointer moves.
- The hidden live region says "Undone" or "Redone" in a new element at each press, so that the same word is put in again.

## Test plan

`e2e/undo.spec.ts`, with files written by the test: each kind; several steps and Clear; a new change; two images; another series, the start page, close and reopen; unfinished drawings; dialog, menu, text field, modifiers, other focus, another layout, an image that cannot be shown; the live region and the line below. `test/history.test.ts` for the history. Changed: the shortcuts list in `e2e/shell.spec.ts`.

## Decisions

| Decision | Reason |
|---|---|
| One history for each image | A key never changes something the user cannot see |
| Whole lists are kept as the steps | A measurement is a few numbers; add and Clear need no separate reverse |
| No buttons and no menu entries | The recorded window has none |

## Differences from the recording

- Ctrl+Z, Ctrl+Y and their line in the shortcuts list are our addition.

## Not tested

- Windows and CI, a packaged application and a real GPU.
- A real keyboard, also a real non-Latin layout (the test sends such a key event); a screen reader, so that the word is read again is not confirmed.
- A key pressed between the change of the image number and the drawing of that image: it does nothing, as Clear is disabled then.
- That the history is emptied at close and at a new study: after a new open the images have new ids, so the old history cannot be reached either way.

## Results

Linux, 2026-12-27, on the slice branch, hidden under `xvfb-run`. The viewer rendered with WebGL on SwiftShader; no real GPU.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 225 tests, 1 skipped |
| `e2e/undo.spec.ts`, five times over | pass, 55 of 55 |
| `pnpm e2e --workers=4` (build, then all files), first run | 201 passed, 1 failed (see below) |
| `pnpm e2e --workers=4`, second run, same code | pass, 202 tests |
| `pnpm contracts:check`, `pnpm licenses:check` | pass |
| markdownlint on all documents, links, README, parity and no-DICOM checks, `git diff --check` | pass |
| After merging M2-13 and its test fixes, and reading the measurement's value in `undo.spec.ts` only once it is finished: lint, typecheck, unit tests, markdownlint, `git diff --check`; `pnpm e2e --workers=4`, once | pass, 202 end-to-end tests |

The failed test was `Keyboard shortcuts keeps the keyboard to itself and leaves the open study alone` in `e2e/shell.spec.ts`: the real pointer of the shared screen read a pixel before the line under the playback bar was compared around the dialog. The cause and the fix of that test are in [M2-13](M2-13-pointer-line.md).

Each guard was broken once, `e2e/undo.spec.ts` was run, a test failed, and the source was restored.

| Broken guard | Failing test |
|---|---|
| A new change keeps what could be redone | new change |
| Clear forgets the history; no Ctrl+Shift+Z | several steps |
| Unfinished drawing not guarded; Ctrl+Y drops it too; a press without a point not guarded; a Pan drag holds the keys back | unfinished drawing |
| A redone measurement not shown; after an undo the line held too | each kind; new change |
| Keys in a text field, a dialog or a menu, or with Meta | focus |
| Another image changed | each image |
| No key repeat | held key |
| The same word not put in again; read out with nothing to do | several steps |
| The reason for a refused region kept | refused region |

Emptying the history at close and at a new study was also removed once: no test failed, as noted above.

The screenshot of [R1-1](R1-1-shortcuts.md), the shortcuts list, was taken again, from the sample study, reduced to 256 colours, and looked at. It also shows the M and A lines, which it lacked since M3-1 and M3-8. It was not compared again with frame 45.

## Plan review

By the delegating session.

## Code review

Read by the session that planned the task; no defect found.
