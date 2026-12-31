# R1-8: drag the dividers beside the viewer

Issue #299. Part of APP-07. Builds on [M1-7](M1-7-app-shell.md) and [R3-1](R3-1-scroll.md).

Frames 1 and 205 of the second capture folder show a pale bar, about 6 px wide, on each side of the viewer ([recorded evidence](../analysis/recorded-evidence.md#second-capture-folder)). That the bars can be dragged was never recorded in the original: it is inferred from their look. Everything below about moving them is our design.

## Scope

In: the two bars, by mouse and by keys; limits; a double click for the default; the widths for the session.

Out: keeping the widths over a restart, and hiding a panel.

## Contracts

No IPC, preload, API, database, MCP, CSP, settings or dependency change.

## Behaviour

- Each bar replaces the 4px border of its panel. It is 6px wide, the full height, with the same colour and a resize cursor. The grab area is 2px wider on each side and lies on no control and no scrollbar.
- The default widths stay 255 and 340px, 170 and 220px in a window below 900px. The content of the series list is 2px narrower; that of the AI panel is as wide as before.
- A drag with the left button sets the width. A press without a move changes nothing. A cancelled pointer or a lost capture ends the drag. A double click puts the default width back.
- A bar is a separator that takes the focus. Left and Right move it 16px the way of the arrow; Home and End give the narrowest and widest panel. These keys move no image; the other keys work as from elsewhere. With Shift, Ctrl, Alt or Meta a key is not the bar's.
- The series list goes from 160 to 480px and the AI panel from 220 to 640px. The viewer keeps at least 320px.
- In a smaller or zoomed window the AI panel gives way first, then the series list, each as far as its minimum. The chosen widths are kept and come back in a wider window. With no room even then, the viewer gets what is left, as before.
- The widths are kept for the session: over the start page, another study and closing a study. They are not stored, and Reset to defaults in Settings does not touch them.
- The image stays fitted when fitted and in place when zoomed, drawings stay on their points, and a drag reads no file.

## Differences and limits

- Between 900 and 933px of page width the default AI panel is narrower than 340px, so that the viewer keeps 320px.
- While a small window has narrowed the AI panel, a narrowed series list gives that room to the AI panel, and the same drag or key cannot go back further than where it started.

## Test plan

`e2e/dividers.spec.ts`: both bars by mouse and by keys; the names and values; the grab area; the limits and the viewer's 320px; 1440 and 1024 wide, 150% zoom, a window made smaller and wider again; double click; right and middle button and a press without a move; the pointer taken away and a cancelled touch; start page, another study, closing, Reset to defaults; a restart; a drawing on a fitted and a zoomed image, with no file read; focus ring and its contrast in both themes; the chat of [R7-1](R7-1-chat.md) in the narrowest and widest AI panel, with a long word and the fake Ollama. The window is never narrower than 1024, so narrower pages are a zoomed window.

One existing test was extended: `help.spec.ts` checks the line on the bars in "What's new".

## Results

Run on Linux on a hidden display, on the branch merged with `dev` at b0f199f:

- `pnpm lint` and `pnpm typecheck` pass. `pnpm test`: 277 passed, 1 skipped.
- `e2e/dividers.spec.ts`, 14 tests, `--repeat-each=5`: 70 passed.
- The whole end-to-end suite: on the merge with b0f199f, 406 passed, 1 skipped (a test for Windows only). After the merge with the help windows (f3615ef) it was not run again here; these four specs, `dividers`, `help`, `shell` and `chat`, once: 57 passed.

The first whole run after the merge had one failure, `model-test.spec.ts` "shows the recommended model names in full": the AI panel's content had become 2px narrower and one name no longer fitted. The panel's left padding is now 4px, the width of the border it replaced.

After the merge of the guided tour (`origin/slice/M5-12-tour` at 79288d6, [M5-12](M5-12-tour.md)):

- `tour.spec.ts` has a new test: with both panels widened by their bars (8 presses of an arrow key each), the ring fits its control at steps 1 to 7, which include "Pick a series" and both steps of the Analyze panel; after Esc the focus is back on the bar it was on and the widths are unchanged. `--repeat-each=5`: 5 passed. The three bar helpers of `dividers.spec.ts` moved to `e2e/drawing.ts`.
- `tour`, `dividers`, `help`, `shell`, `chat` and `providers` specs, once: 109 passed, 1 skipped (a test for Windows only).
- `pnpm lint` and `pnpm typecheck` pass. `pnpm test`: 277 passed, 1 skipped.
- Broken alone on a copy, and the new test failed: the ring's width cut for the series list, and for a card of the Analyze panel; the focus not given back to a bar; the widths reset when the tour ends.
- The two "What's new" pictures and the tour's zoomed step 7 were taken again.
- The whole end-to-end suite on 2fb98aa (the dividers, the fixed tour and `dev` at e507c54), one build, two shards at the same time with 4 workers each: 426 passed, 1 skipped (a test for Windows only).
- After that the all-models change (#326) was merged in. `pnpm lint`, `pnpm typecheck` and `pnpm test` ran again and passed (279 passed, 1 skipped); the whole end-to-end suite did not.

Each of these was broken alone, on a copy, and a test failed: left button only; the left button let go while another is held; a move that changes nothing; lost capture; pointer capture; double click; the keys moving no image; modifiers; a key at a limit; the widest and narrowest limit; the viewer's room for a drag or key; the widest value never under the shown width; the watching of the panel and of the viewer; the series list giving way and its minimum; the AI panel giving way and its minimum; the viewer's 320px; no overflow without room; the narrow window defaults; the wider grab area; no system touch gesture; the focus ring; a long word breaking in a chat bubble; the chat's question field shrinking.

At first no test failed for four of them: the widest value, the watching of the panel, the AI panel's minimum and the touch gesture. Assertions were added for each to two of the new tests.

## Screenshot

Our application with the synthetic samples, 1440x900, both panels widened: [dividers](../screenshots/R1-8/dividers.png).

## Not tested

- Windows, a packaged application and a real GPU.
- A real mouse, pen or touch screen.
- A screen reader.

## Code review

By the delegating session, on the whole change: no open remark.
