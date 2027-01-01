# R1-12: tooltips drawn by the application

Issue #339. Covers part of VIEW-18. Builds on [R3-2](R3-2-tooltips.md), which gave the buttons their texts.

The tooltips were `title` attributes. The system draws those: they differ between Windows and Linux and never show on keyboard focus. The look now follows frames 16 to 40 of the second capture folder, a dark box with light text under the control ([recorded evidence](../analysis/recorded-evidence.md#second-capture-folder)).

## Scope

In: one drawn tooltip for the top bar, the tool bar, the playback bar, the tools of the print preview and the mark of a thumbnail that could not be made.

Out: other texts of the tooltips; the titles of dialogs, which are no tooltips.

## Contracts

No IPC, preload, API, database, MCP, CSP, settings or dependency change.

- `renderer/Tooltip.tsx`: `<Tooltip />`, mounted once in `App`, serves every element with `data-tip`. `tip(text)` gives an element `data-tip` and `aria-description`, so that the description read out is what it was.
- The tools of the print preview have `data-tip` only: their name is the same text, and they had no description before either.

## Behaviour

- It comes when the pointer has rested 500 ms on the control, and at once on keyboard focus. A focus by a click shows nothing.
- It does not go away by itself, and stays while the pointer is on it (WCAG 1.4.13).
- It goes when the pointer leaves, on blur, a press of a button of the mouse, a key that is not a modifier, the wheel, a scroll that moves the control, a window blur or resize, and when the control goes away or loses its text. Esc is not stopped: it still picks the Select tool or closes a dialog.
- A changed text, as of Play and Pause, is followed.
- A greyed control shows it too, as before.
- None comes during a drag, and none over a modal dialog for a control behind it, so none during the guided tour.
- It lies under the control, above it where there is no room, inside the window, at most 320px wide. It is drawn inside the dialog of its control, so it lies above that dialog, and above an open menu. There is no animation.

## Differences from the recording

- In the dark theme the box is light with dark text. The recording has no tooltip of the dark theme; both use our theme colours.
- The box is centred under its control.

## Test plan

`e2e/tooltips.spec.ts`: names and descriptions as before and no `title` left; the delay and its restart; the box hovered and kept; keyboard focus, and none after a click; each way out; the text followed and Esc; greyed buttons; a drag and the tour; over the menu its control has open; inside the window, under and above, with contrast in both themes at 1440x900, 1024x700 and 150 %. `e2e/print.spec.ts`: over the print preview, hovered, and Esc closing the preview.

Adapted, because the attribute is now `data-tip`: one test each of `viewer.spec.ts` (thumbnail errors), `model-test.spec.ts` (the top bar's model button) and `tour.spec.ts` (the Tour button).

## Results

On Linux, 2027-01-01: the specs of this slice, 84 and 54 tests passed.

29 guards were broken one by one: 28 were caught. The one left, the popover attribute, had no effect and was removed. After that `tooltips.spec.ts` and `print.spec.ts`: 18 passed. Without the `z-index` that keeps the tooltip over an open menu, its test failed.

## Screenshots

Our application with the synthetic samples.

![A tooltip in the light theme](../screenshots/R1-12/tooltip-light.png)

![A tooltip in the dark theme](../screenshots/R1-12/tooltip-dark.png)

## Not tested

- Windows, a packaged application and a real GPU.
- A real mouse, touch screen or screen reader.

Code review: done by the main agent, 2027-01-01; no open remark.
