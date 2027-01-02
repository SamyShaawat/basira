# Notes on the earlier video

Issue #369. The owner's earlier HyperFrames video for another product was studied from the rendered file
(86 seconds) with FFmpeg; its source project was not available, so nothing here comes from its code. Only
technique is noted. Its brand, content, names, pictures and data are not copied into this repository.

## What it does

| Subject | Seen in the file |
|---|---|
| Length and pace | Intro about 4 s, eight numbered steps of 3 to 14 s, a success screen about 7 s, outro about 5 s. A step holds two to four small actions |
| Intro | Logo, short title that comes up out of a blur, a thin rule, one line under it; pictures of the product drift beside it |
| Outro | Logo, rule, one sentence on what is now done, the owner's name. Nothing moves after it is in |
| Captions | Above the application: a number, the step's title in bold, and one instruction in grey that changes within the step |
| Application | In a rounded card with a soft shadow, on a plain light ground |
| Cursor | A large arrow, about 35 by 55 pixels, dark with a white edge; it glides to the target and does not jump |
| Click | A small pale ring at the point |
| Zoom | Eases in over about a second to the part being used, about 1.5 to 2 times, holds, and eases out |
| Highlight | An outline around the target while the rest is greyed, for about 2 s, before the click or on the result |
| Transitions | Short cross fades, about 0.3 s; no wipes or flips |
| Progress | A thin bar in segments at the bottom, one for each step |
| File | H.264 High, 1920 × 1080, 30 pictures a second, yuv420p, BT.709, about 2.9 Mbit/s, no sound |

## What we take over

- One sentence at a time, in the words of a person doing the task, changed as the action changes.
- Every click is followed by its result on the screen, held long enough to be read.
- A large pointer that glides, a ring at each click, zoom only where the text is small.
- The outline with the rest dimmed, used before a result that is easy to miss.
- Short cross fades, one calm movement in the intro and the outro.
- The same render settings, without a sound track.

## Where we differ, and why

- The application fills the whole 1920 × 1080 picture, as a Windows recording with title bar and taskbar, and is
  not put in a smaller card: its own text must stay readable. The caption is a bar over the picture, at the
  bottom or the top, whichever covers nothing that matters.
- The ground of intro and outro is the website's dark theme, not a light one.
- No progress bar: each chapter is its own video, and the website shows the chapters.
- No drifting pictures in the intro: one movement only.

The pointer, the click ring and the zoom belong to the recording tools and the edit, which are not built yet.
