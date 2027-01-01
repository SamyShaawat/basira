# Q-6: limits that hold for later work

Issue #311, part of the quality pass (#305).

## Scope

In: stricter compiler options, lint with type information, limits on function size and branching, and the changes that the
code needed to pass them. The application behaves the same. No new dependency, no `eslint-disable`, no `any`.

## Compiler

Added to `tsconfig.base.json`: `noUncheckedIndexedAccess`, `noImplicitReturns`, `noFallthroughCasesInSwitch`,
`noImplicitOverride` and `allowUnreachableCode: false`.

Not added:

- `exactOptionalPropertyTypes`: 85 reports (measured before the slice), from tests that leave a field out on purpose.
- `noPropertyAccessFromIndexSignature`: a matter of style only.

Most reports were in `src/core/samples`, where the loop itself keeps the index in range: they have `!`, and the tables are
typed as tuples. Outside it, `src` had three reports of a missing return, now written as `return undefined`. No report
showed a value that can really be missing.

## Lint

- `recommendedTypeChecked` for `ts` and `tsx`, with the two `tsconfig` files named: the project service finds only a file
  called `tsconfig.json`, and there is none.
- `no-misused-promises` does not check JSX attributes; `require-await` is off; `switch-exhaustiveness-check` is on. In
  `test` and `e2e`, the `no-unsafe-*` rules and `unbound-method` are off.
- In `src`, `test` and `e2e`: at most 120 lines a function (without blank lines and comments), complexity 20, depth 4.
- The tests that lint made-up files switch the type-aware rules off, there only.

CI already runs `pnpm lint` and `pnpm typecheck`.

## Splits

| Before | Now |
|---|---|
| `PrintPreview`, 197 lines | `PrintPreview.tsx`, with `PrintTools.tsx` (toolbar), `PrintPages.tsx` (scrolled pages) and `usePageView.ts` (size, scroll, current page) |
| `assistant`, 130 lines | `main/answering.ts` holds the one answer at a time: start, text, stop |
| `SummaryWindow`, 121 lines | `ExportDone` says how the export ended |
| `start` in `useAnalysis.ts`, complexity 21 | `requestOf` builds the request of one picture |
| `project` in `chest.ts`, complexity 34 | One function for each group drawn, in the same order |
| `dicom` in `test/dicom.ts`, complexity 23 | `imageElements` and `pixelData` |

The longest of the functions that were split is now `SummaryWindow`, with 105 lines.

## Handlers that are async

Seven JSX handlers in `src` give back a promise. Five handle their failures. Two do not; they are unchanged here:

- `LocalModels.tsx`, the link to `ollama.com/download`: if the system cannot open it, nothing is shown and the rejection is
  unhandled.
- `Settings.tsx`, Save: `save` in `useSettingsKeys.ts` awaits the reading of the keys without a catch. If that call failed
  after a key was kept in memory only, Save would stay without effect until the window is opened again.

## Nothing changed

- After the compiler options and the type-only edits, `pnpm build` gave the same files as before, byte for byte. After the
  splits, the main and renderer bundles differ by the moved functions.
- The sample studies have the same SHA-256 over all names and bytes. Their generation took a median of 1635 ms before and
  1611 ms after, over seven runs each.

## Tests

- `test/limit-rules.test.ts`: each limit refuses a function over it and accepts one at it, in `src`, `test` and `e2e`.
  With each rule taken out in turn, its case failed.
- By hand, in a temporary file: lint refused a promise that nothing waits for (`no-floating-promises`), and the type check
  refused `list[0]` returned as a `number`.
- Existing tests were changed only for the new rules: types, `!`, the way a fake reads a request, and `new Error` in one
  rejection.

## Results

Linux, 2027-01-01.

- `pnpm lint` took about 3.6 s before and 12 to 18 s now, on a PC that other work was loading.
- Lint and type check passed. Unit tests: 433 passed, 1 skipped.
- Whole end-to-end suite, two shards: 569 passed, 3 failed, 1 skipped (a test of Windows encryption). All three failed
  at the start of the application, with an empty window and the `markResourceTiming` error of [R3-4](R3-4-stuck-image.md)
  (#383). Run again alone, all three passed.

Code review: done by the main agent, which read the old and the new code side by side and compared every check of the tests; no open remark.
