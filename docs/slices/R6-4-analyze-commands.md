# R6-4: the Analyze commands stay active with every provider

Issue #317. Builds on [M5-10](M5-10-series-analysis.md). The recorded screens are the design: frames 1, 4, 85 and 86.

## Cause

The Analyze menu, Ctrl+Enter and "Start analysis" were disabled unless the provider was Ollama. The default provider is OpenAI, so the analysis looked as if it was not built.

## Scope

In: the commands stay active with every provider; the dialog "Provider Configuration"; a Local models button where a run fails because the model cannot be used.

Out: sending anything to a cloud provider. The owner decided on 2026-12-29 that cloud providers may receive study images as in the original; a new ADR and the sending come with the next slice. This slice sends nothing to a provider. "Let AI choose the series" (#206) and "Create summary" (#188) stay disabled.

## Behaviour

- With a study open in the viewer, and no analysis and no chat answer under way, "Start analysis", the four choices of the Analyze menu, Ctrl+Enter and the "Start analysis" button are active.
- With a cloud provider without a stored key each opens "Provider Configuration" with a warning icon, "Please configure your {Provider} API key in Settings." and OK (frame 85).
- With a stored key it says "Analysis with {Provider} is not built yet. Choose Ollama to run a model on this PC." This is temporary and in one place, `cloudRefusal` in `AnalyzePanel.tsx`.
- OK has the focus. Esc and x do the same, and the focus goes back. The choice of the menu entry is kept. Nothing is started.
- The line under the button still says that no images will be sent to the provider.
- With Ollama, a run that fails because the model is not installed, cannot read images, runs in Ollama's cloud or Ollama does not answer keeps its text and gets a "Local models..." button beside it.

## Differences from the recording

- The message for a stored key is ours, until the sending is built.
- The "Local models..." button under a failure is ours.

## Test plan

`e2e/analysis.spec.ts`, against the fake Ollama: each menu entry, the button and Ctrl+Enter with each cloud provider, without and with a stored key; OK, Esc, x and the focus; no request to Ollama and only the model lists, with empty bodies, to the providers; the commands disabled on the start page, during a chat answer and during a run; the Local models button for each kind of failure; the dialog in both themes, at both sizes and zoomed. No study open: `e2e/shell.spec.ts`, unchanged.

Existing tests changed, because the behaviour was meant to change:

- `analysis.spec.ts`: "sends nothing to a cloud provider, also with keys stored" expected the commands to be disabled; it is now "says why at every command with a cloud provider, and sends nothing".
- `model-test.spec.ts`: "sends the model one message" now waits for the viewer's first image request before the test of the model. It failed 2 of 40 runs under load, because it read the image IDs before any was requested.
- `analysis.spec.ts`: "says why a run failed" and "ends the run at an image that cannot be drawn" also check the Local models button.

## Results

Linux, 2026-12-30, hidden under `xvfb-run`.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 277 tests, 1 skipped |
| `e2e/analysis.spec.ts`, `--repeat-each=5 --workers=8` | pass, 135 runs |
| All e2e files, after one build, in two shards at the same time with 4 workers each | pass, 400 tests, 1 skipped |
| `model-test.spec.ts`, "sends the model one message", `--repeat-each=80` | pass, 80 runs |
| markdownlint, link, README, parity, secret and no-DICOM checks, `git diff --check` | pass |

Each guard was broken alone in a copy of the source, and a test of `analysis.spec.ts` failed:

| Broken guard | Failing test |
|---|---|
| Commands disabled on the start page; during a chat answer (also the button alone) | greys the commands on the start page and during an answer |
| Commands disabled during a run | greys the commands while a run goes on |
| A cloud provider starts nothing; commands and button active with one; the choice of the menu entry is kept; the focus stays when nothing starts; the message with and without a key; the dialog closes; the warning icon | says why at every command with a cloud provider |
| Local models button shown, only where the model cannot be used, and it opens the window | says why a run failed; ends the run at an image that cannot be drawn |

![Provider Configuration without a key](../screenshots/R6-4/provider-configuration.png)

Code review: Pending.
