# M5-11: print preview and print

Issue #188, second and last part. Covers the print preview of ORC-14 and PT-99. Builds on the [summary](M5-11-summary.md) and, for the pages behind it, on [R6-5](R6-5-cloud-analysis-chat.md).

The recorded screens are the design (owner, 2026-12-26): frame 119 of the first recording, and the print preview pages of the recapture of 2026-12-30.

## Scope

In: "Print preview" beside Export in the Summary window; the preview with its tools; portrait and landscape; Print through the system's print window.

Out: page setup (the system's print window has paper and copies); approval before printing and the audit entry, which need a server; landscape for the PDF, which the original does not offer.

## Contracts

- IPC `summary:print`: `{pages, images, landscape}` and no other key. Pages and images are checked as those of a PDF export. The answer is `printed`, `cancelled` or `failed`. The page names no printer.
- `silent` is always false: nothing is printed without the system's window.
- The pages are printed from a hidden, sandboxed window without script or preload, as the PDF is, in a session of its own that reaches nothing. It belongs to the main window and goes with it.
- No CSP, settings, dependency or network change.

## Behaviour

- **Pages.** The preview draws the page boxes of the PDF (`core/pages.ts`, `print.css`) and only scales them, so lines break where they do on paper. Landscape is laid out anew. Title on the first page; notice and "Page n" on each.
- **At open:** a whole page, portrait, single pages, page 1. The pages have the focus, so the arrow keys, Page Up, Page Down, Home and End scroll them.
- **Zoom.** Fit width, Fit page, a list from 12.5 % to 800 %, and steps of a tenth, as recorded. The page stays when the size changes.
- **Page.** First, Previous, Next, Last and a box: Enter goes to the page, a number beyond the end to the last one, anything else changes nothing. Scrolling changes the number.
- **Views.** Single; facing, with the first page on the right; all pages. In the overview the fit and page buttons are greyed, as recorded.
- **Print...** One print window at a time. A cancelled print says nothing; a failed one says "The summary could not be printed." A print does not count as an export: the summary stays unsaved.

## Differences from the recording

- Title, page number and key images are on the pages, as in our PDF. The recorded preview has no title and no page number.
- A button "Print..." that can be seen; in the recording it is hidden behind the right edge, and it was never pressed there.
- Our own icons. Our own dialog frame, without minimise and maximise, and with a Close button.

## Test plan

- `e2e/print.spec.ts`: the start state; text, picture, title and notice of the pages, and as many as the PDF has; every way to move; the zooms; facing, overview and landscape, with no line lost, doubled or under the notice; the options and the pages given to the system, upright and landscape; one window at a time, Cancel and a failure; both themes, a low window and 150 % zoom. The system's print window is native: main's call to it is answered in the test.
- `test/preview.test.ts`: the places of the pages and the zoom. `test/summary.test.ts`: the checks of a print request. `test/documents.test.ts`: landscape paper.

## Results

Windows 11, 2026-12-30, on a desktop of its own that is not shown.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | 346 passed, 5 skipped |
| `print`, `summary`, `isolation` and `help` end-to-end tests | 40 passed, 1 skipped (no LibreOffice) |

The whole end-to-end suite runs in CI.

Guards broken in copies, each seen to fail a test: the orientation given to the system, the number that follows the scrolling, the zoom step, the greyed buttons of the overview, one print window at a time, the room above the notice in landscape, the page that stays at a zoom, a cancelled print, the closing of the hidden window and the title. Two of them passed at first; the tests were made stricter and then failed.

Also here: the test of an oval region's mean failed on this computer by 1.75 HU, on `dev` too. The value of the application was right. The test did not count that its pointer stands on whole pixels; it now does, and allows 0.1 instead of 1.

Not tried: the system's own print window, a real printer, and Linux.

![The print preview](../screenshots/M5-11/preview.png)

![All pages, landscape and dark](../screenshots/M5-11/preview-overview-dark.png)
