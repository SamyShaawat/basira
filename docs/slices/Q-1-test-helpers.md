# Q-1: shared test helpers

Issue #306. Many spec files had their own copy of the same helper. This slice changes test code only: nothing under `apps/desktop/src`, and no test was added, removed or renamed.

## Design

| File | Holds |
|---|---|
| `e2e/locators.ts` (new) | Locators and small page actions that two or more specs use |
| `e2e/texts.ts` (new) | Expected texts that two or more specs use, written out and not imported from the app |
| `e2e/callers.ts` (new) | The calls from a foreign origin and from our own page with any payload, used by ten specs |
| `test/helpers.ts` (new) | The file writer, the PNG bytes and bad pictures, the fake reading process and the ESLint instance of the unit tests |
| `e2e/drawing.ts` | Also the image area helpers that `tools.spec.ts` and `viewer.spec.ts` had copies of |
| `e2e/app.ts` | `resize` for every window resize, and the usual window sizes |

Each helper is imported from the file that defines it.

Where a shared helper does a little more or differs from a copy it replaced:

- `resize` now also waits for the height, and always sets the zoom. The copies waited for the width, or for the exact width and height.
- `callers` makes its calls one after the other. Two specs made them all at once.
- `recent.spec.ts` reads the id of the recent study through the main window, not through the extra one.
- A failing case of a request with a picture is named by the picture's size. Writing out an 8 MB picture for each case took most of the 5 second limit of two unit tests: they now run in under 10 ms instead of about 2.7 s.

Left as they are: helpers with the same name that do something else (for example `save` in `custom.spec.ts`), the arrange lines at the start of tests, and the few values that the unit and end-to-end tests both write out.

## Test plan

No new tests: the existing ones are the check.

- The test titles before and after are the same.
- Every lower count of `expect(` in a spec is an assertion that moved into a shared helper.
- Shared code and the guard it tests are broken once each, and the tests must fail.

## Results

Linux, 2027-01-01.

- Titles: 573 end-to-end tests listed before and after, and the same unit test list.
- `expect(`: 4409 before, 4395 after. The 14 that are gone are repeats of the checks now in `resize`, `ready`, `showSettings`, `saveSettings` and `rulesBroken`.
- Lines in `e2e` and `test`: 27101 before, 26746 after. Repeated blocks that jscpd finds: 79 before, 50 after.
- Guards broken once each:
  - The origin check of `main/ipc.ts` taken out: the ten tests that use `callers` failed.
  - `callers` leaving out its first call with a payload: the same ten failed.
  - A good picture in the shared list of bad pictures: the two request tests failed.
  - The shared lint helper reporting no rule: 49 lint rule tests failed.
- Lint, typecheck and unit tests: passed.
- Whole end-to-end suite: 572 passed and 1 skipped (it needs Windows).

Code review: done by the main agent. A script compared every check of every file before and after: each one is still there, or moved into a shared helper. No open remark.
