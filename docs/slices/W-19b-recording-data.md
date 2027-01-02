# W-19b: data and stand-in servers of the recording

Issues #370 and #371 (part).

## Scope

- `tools/video/make_data.ts`: every synthetic folder that a scene names.
- `tools/video/stand-ins.ts`: model server, identity provider, institute server and Ollama stand-ins.
- [The checklist](../video/recording-on-windows.md) of the recording day.

Not in this part: the tool that moves the mouse and records, the higher-version installer of the update scenes,
and any run on Windows.

## Decisions

- Both commands run with Node 24 alone: no `pnpm install` on the recording PC.
- The generator reuses the tests' DICOM writer, and `tools/phantom` (through `uv`) for the chest CT.
- The stand-ins are the fakes of the end-to-end tests. Their server parts moved to files without Playwright:
  `e2e/identity-server.ts`, `e2e/ollama-server.ts`.
- The model ID chooses what the model server does (`demo`, `demo-slow`, `demo-cut` and so on), and a key with
  the word "refused" is refused, so no scene needs a second window to switch it.
- A scene with synthetic data names its sets; the check refuses a set the generator does not have.
- CLOUD-20 (100 custom models) is no longer a scene: no script can put them into the installed application.

## Tests

`e2e/video-data.spec.ts` starts both commands as the owner does. It opens every set and checks what its scene
expects, drives the model server through each model ID and the refused key, signs in through the sign-in page,
and reads the cloud model of the Ollama stand-in. The last is skipped where an Ollama already uses port 11434.
`tools/video/test_script.py` covers the new check.

## Results

Run on Ubuntu on 2027-01-02, invisible screen, at most 4 workers:

- `node tools/video/make_data.ts`: 21 folders, about 480 MB in some 35,000 files, 12 s.
- `e2e/video-data.spec.ts`: 5 passed. **Large study** opened in 2.9 s; a very large image showed after 1.6 s.
- Full end-to-end suite: 704 passed, 3 failed. Two were a renaming missed in `custom.spec.ts`, one the wrong
  words in the new spec and the script (a refused key says "refused this key"). After the fixes the specs of
  the video data, the custom provider, sign-in and local models passed (116); the full suite was not run again.
- Seen to fail: with the non-empty folder guard, the burned-in flag, the cut-off answer, the sign-in page and
  the cloud model each broken, the matching test fails.
- `python3 tools/video/test_script.py`: 14 passed; the two new tests fail with the data check switched off.
- `pnpm test` 446 passed, 1 skipped; `pnpm typecheck`, ESLint, ruff, markdownlint, links, no-DICOM: ok.

Not run: anything on Windows, CI.
