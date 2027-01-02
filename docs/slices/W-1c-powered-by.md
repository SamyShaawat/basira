# W-1c: powered by

Issue #400, with #401 in the same branch. The place of the logo and the texts are the owner's wishes; there is no recorded screen for either.

## Behaviour

- "Powered by" and the logo of Smart Scientific Solutions (3S) end the start page and stand under the version in Help > "About and terms" > About. With a study open the page is gone and About keeps it.
- The logo opens the company's LinkedIn page in the system's browser. Nothing is loaded from LinkedIn.
- When the browser cannot be opened, the address is shown beside the logo.
- The README shows the same logo and link at the top.
- #401: the owner approved the five texts of "About and terms" on 2027-01-02, so the draft line is gone. The texts are unchanged.

## Design

- `renderer/PoweredBy.tsx` is the only markup, used by `StartPage.tsx` and `Help.tsx`.
- One channel without arguments, `app:open-company-page`. Main opens the fixed address of `core/company.ts`; the page can pass none.
- One picture, `renderer/3s-logo.webp` (200 x 200, lossless), also used by the README. It has a white tile, which shows in the dark theme.
- `renderer/browserNotOpened.ts` is the message, also used by the Local models window.

At 1440x900 the logo is visible without scrolling. At 1024x700 the start page now scrolls down to it, so the "nothing cut off" test of `shell.spec.ts` allows that one scroll at that height.

## Results

Linux, 2027-01-02.

- The first new tests failed before the code was written (9 of 9).
- Guards broken once each and caught: another address (4 tests), a channel that takes arguments (`ipc.spec.ts`), no message on refusal (2 tests).
- The draft line put back: the "five tabs" test of `help.spec.ts` failed.
- shell, help, ipc, isolation, lock, local-models, welcome, tour, sign-in, logo, open and tooltips specs: 208 passed.
- The new tests and `help.spec.ts` five times each: 35 and 20 passed.
- Lint, typecheck and unit tests (434 passed, 1 skipped) passed, and the checks of `tools/ci`.
- The whole end-to-end suite and Windows: left to CI.

Code review: read in full on 2027-01-02, pictures looked at. No fault found.
