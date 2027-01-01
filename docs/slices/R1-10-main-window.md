# R1-10: remaining texts and states of the main window

Issue #318. The owner wants the main window as in the original (2026-12-29 and 2026-12-30).

## What changed

| Place | Now, as recorded | Frame |
|---|---|---|
| Analyze menu | Start analysis shows "Ctrl+Return". The list of shortcuts says Ctrl+Enter, as recorded too | 4, 45 |
| Series panel | "Click a series to show it in the viewer." | 1 |
| Start page | The texts of the folder and DICOMDIR cards and the hint about dragging | 84 |
| Tool bar | Clear is active with an image on the screen, and does nothing without a drawing | 1 |

Clear stays greyed while no image can be shown.

## What stays different, and why

| Place | Reason |
|---|---|
| Name, logo, pictures | Ours |
| "Start by opening a study" | The owner's choice, 2026-12-26 (R1-5) |
| The paragraph under the headline | Our own words, same meaning |
| Card "Try the sample studies" | Our samples are drawn by a program, not made by AI |
| Hint of the quick sample: "in less time", not "at a lower cost" | A model on this PC costs nothing |
| "Loaded 1 image" | The original writes "Loaded 1 images" |
| Terms, disclaimer, privacy | Ours |

## Test plan

`shell.spec.ts` (the menu and the list of keys), `dicomdir.spec.ts` (the start page), `viewer.spec.ts` (the series hint, Clear active and in the colour of the other tools), `measure.spec.ts` (Clear with nothing to remove changes nothing and adds no step to undo).

Many tests took a greyed Clear as the sign that no drawing was finished. The checks of drawings, labels and announcements beside it say the same and stay; the line about Clear is gone there.

## Results

On Windows, 2026-12-30: measure, undo, middle, shell and dicomdir ran first, 65 passed; the one failure was the comparison of menu and list, which now knows the two names of the key. Then regions, viewer, shell, dicomdir and open: 97 passed.
