# W-19: script and templates of the chapter videos

Issues #369 and #371 (first part).

## Scope

- [Notes on the earlier video](../video/reference-notes.md).
- [The script](../video/script.md): 14 chapters, each with intro, scenes and outro, and the features that cannot
  be filmed, with the reason.
- `tools/video`: the script's data, its check, and the HyperFrames templates for intro, outro, caption bar,
  highlight box and the mark "Simulated answer".

Not in this part: the tools that drive mouse, keyboard and recording, the synthetic folders they need, the
recording on Windows 11, and the edit of the footage.

## Decisions

- The data in `tools/video/chapters` is the only source. `docs/video/script.md` and the caption files are made
  from it. Chapter titles and order come from the website's `chapters.json`, features from the
  [matrix](../website/feature-matrix.md).
- A scene quotes the application's words in "double quotes"; the check looks for each of them in the source.
- The templates take the website's colour tokens and fonts, and the application's logos, at render time. Nothing
  is copied into `tools/video`, and the compositions load nothing from the network.
- The HyperFrames CLI is run with `npx` at a pinned version. It is no dependency of the application or of the
  workspace.
- Movement is CSS animation; no animation library is added.
- The full video shows a 2 s title card between two chapters: number and title, no logo. Only the rule and the
  planned length are here; the cards are rendered and the video assembled in #375.
- Captions are drawn into the picture. The `.vtt` files hold the same sentences.
- Cloud providers are filmed with the network off and a made-up key, so nothing is sent.
- Answers of a stand-in server are marked "Simulated answer"; the mark follows the scene's data.
  It stands in the free middle of the menu and top bars, so it covers no control where the answers appear.
- SIGN-08 is not filmed: a wrong server address ends the application with nothing on the screen (#408).

## Tests

`tools/video/test_script.py` runs the check on a copy of the files with one thing broken at a time: a working
feature with no scene, an unknown row, a row both filmed and listed as not filmed, a missing reason, a label the
application does not have, a caption that cannot be read in its time, an unknown need, a short chapter, a chapter
without data and an old document. The same file checks the caption times and what `render.py` refuses. CI runs it.

## Results

Run on Ubuntu on 2027-01-02:

- `python3 tools/video/test_script.py`: 12 passed, the repository itself among them.
- Seen to fail: with the guards for a missing scene, an unknown label and a render inside the repository switched off, their tests
  fail.
- Test renders with HyperFrames 0.10.32, at most 4 workers: intro and outro of `install`, `measurements` and the
  full video, and two scenes over a test picture. All H.264, 1920 × 1080, 30 pictures a second. Frames were
  looked at: the first try drew the fallback font, which was corrected.

Not run: anything on Windows. No scene was tried in the application; its steps come from the feature matrix and
the source, so the recording may find a step that reads or behaves differently. The planned seconds are
estimates. No model was run.
