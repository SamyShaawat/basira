# Q-8: review server, tools and styles

Issue #313, part of #305.

## Scope

A review of `services/`, `tools/`, `deploy/test-stack/`, the Python lint in CI and the renderer's CSS, with fixes of real faults. Nothing else of `apps/desktop` changes. The application looks and behaves the same.

## Findings

| Finding | Decision |
|---|---|
| Python in `tools/` and `deploy/` was not linted | Fixed: `ruff.toml` in the project root (line length 120; B, E, F, I, RUF, SIM, UP, W), run in the services job on Linux and in `pnpm services:check`. The server keeps its own rules |
| Two findings of that ruff run (list concatenation, blank lines after imports) | Fixed. A third, the import order in `make_codecs.py`, came from ruff not knowing the script's neighbour is local: `src` in `ruff.toml` says so |
| `check_links.py` skipped links with a title or with `<path with spaces>` | Fixed |
| `smoke.py` looked for the prompt marker in the standard output of the model's logs only; Python's server and logging write to standard error | Fixed: both streams are read. Not run here, there is no Docker daemon; CI runs it |
| CSS rule for a disabled AI tab: no tab is ever disabled | Fixed: removed |
| Seven focus ring rules with the same declarations | Fixed: two rules, one for each offset |
| The observations and chat columns and their headings had the same declarations | Fixed: one rule each |
| The same blue, `#2563eb`, written 13 times for filled controls | Fixed: `--accent` |
| `!important` on the Fit button's margin | Fixed: `.bar .fit` |
| `.tree summary:focus-visible` is never used by the tests | Kept: the keyboard reaches a study's heading. For Q-7 |
| `check_readme.py` has its own copy of the link pattern | Kept: `check_links.py` covers the README too, with titles and `<>` |
| `signin.py` and `probe.py` check with `assert` | Kept: they are only run by `smoke.py`, without `-O` |
| Server (`services/orchestrator`): source, script and tests | No fault found |

Nothing needs an issue of its own.

## Rules that never match

Measured once with CDP `CSS.startRuleUsageTracking` on the CSS of `dev`, over 588 application starts of the whole end-to-end suite (572 passed, 3 skipped). The tracking was temporary and is removed. Of our rules, two were never used: the two in the table. Print styles of `core/print.css` are used in another window and were not judged.

## Sizes

| File | Before | After |
|---|---|---|
| `style.css` | 1906 lines | 1873 lines |
| `summary.css` | 158 lines | 158 lines |

## Results

Linux, 2027-01-01.

- Lint and typecheck passed. Unit tests: 430 passed, 1 skipped.
- End-to-end, the whole suite in two shards: 572 passed, 1 skipped (a Windows test).
- Screenshots with the CSS before and after, 1440x900, both themes: start, tour steps 1 and 3, viewer, settings, summary, print preview. All 14 are identical to the pixel.
- Server: `ruff check`, `ruff format --check`, `mypy` passed; `pytest` 130 passed.
- `ruff check ../../tools ../../deploy` passed; `pnpm licenses:check` passed.
- `check_links.py` on a scratch folder with three broken links (with a title, in `<>`) failed on all three; the script of `dev` passed the same folder.
- `check_links.py`, `check_readme.py`, `check_parity.py`, `check_no_dicom.py`, `secret_scan.sh`, markdownlint on the changed documents and `git diff --check` passed.
- Not run: `deploy/test-stack/smoke.py` (no Docker daemon), Windows.

Code review: done by the main agent; no open remark.
