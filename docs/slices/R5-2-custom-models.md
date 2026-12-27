# R5-2: Custom models tab

Issue #235. Covers the recorded "Custom models" tab. ORC-12 is **not** met by this slice. Builds on [R5-1](R5-1-providers.md) and [R5-3](R5-3-model-updates.md).

## Scope

In: the tab, shown with "Show advanced settings", second, after "AI providers"; the window that adds or edits a model; the custom models in the choice of a provider's default model.

Out: any use of a chosen model (R6); Ollama (M5-14); a check of an id against a provider; the administrator rule of ORC-12 and PT-120, which is about on-site models and stays.

## Contracts

- No request, IPC, main process, CSP, database or dependency change.
- Settings, in the page's `localStorage`, gain `custom: { provider, name, model }[]`, at most 100, empty by default.
- `settings.models[provider]` may be `=` followed by the id of a custom model of that provider.
- What is stored is not trusted. An entry is kept only with a known provider, a name of 1 to 100 characters (trimmed, no control characters) and an id of letters, digits and `. _ : / -`, 1 to 128. A second entry with the same provider and id, and entries past 100, are dropped. A choice without its entry is the recommended line.

**For R6:** a custom id comes from the page. Main must check its form again and send it only to that provider's fixed host. This is an exception to the rule of [ADR 0018](../adr/0018-models-update-themselves.md), which now says so.

## Behaviour

- The tab: a help text, a table with Display name, Model ID, Provider and Actions, and "Add custom model". An empty table shows only the headers.
- "Add custom model" opens a second window with the display name focused. Escape, Cancel and the close button close only that window, and the focus returns to the button that opened it. Enter in a text field submits.
- The first wrong field gets the focus and a message: the display name, the model ID, or a second model with the same ID under one provider. The same ID under another provider, or as one of our lines, is allowed.
- "Edit" opens the same window, filled in, with "Save model". "Remove" takes the row away at once, without a question, since nothing is final before Save. The focus goes to the next row's Remove, else the previous one's, else "Add custom model". Both actions are our choice; the recording shows no row.
- Everything is a draft until Save of the Settings window.
- AI providers tab: a provider's custom models follow our lines in a group "Custom models", by display name; "Model ID" shows the exact id. When one is chosen, the "newest version" line is not shown, "Not checked by Basira: this model may not accept images." is, and the "does not list the model you chose" line never is.
- A chosen model that is edited and stays with its provider stays chosen. One that is removed or moves to another provider is replaced by the recommended line.
- "Reset to defaults" resets the chosen models but does **not** delete custom models: the button does not announce such a loss.
- At 100 models the button does nothing and a line says why. It is marked `aria-disabled`, not `disabled`, so that it keeps the focus the closed window gives back.
- Unchecking "Show advanced settings" on this tab goes to Appearance.
- The example ids are the first two lines of each provider in `core/providers.ts`.

## Screenshots

[The tab with two models](../screenshots/R5-2/custom-models.png) and [the second window](../screenshots/R5-2/add-model.png), 1440x900, light, with the sample study open.

Differences from recorded frames 66 and 71:

- Both windows are drawn inside the application: no system title bar, icon, minimise or maximise. The window behind is dimmed.
- The Analysis and Summary tabs came later, with [M5-13](M5-13-analysis-summary.md); "Reset to defaults" is beside Cancel and Save (our button).
- No Ollama in the two help texts and the examples. The example ids are those of our lists, so they differ.
- The table header is not shaded.
- The rows with "Edit" and "Remove" are our design.
- The select boxes are Chromium's.

## Test plan

`e2e/providers.spec.ts`, seven tests: adding and editing by the keyboard; the choice as default with the fake provider, which sees no further request; what happens to the choice at edit and remove; Cancel, Escape and the close button of both windows; each message; restart, reset and damaged storage; 100 long models at 1024x700 in both themes. `e2e/settings.spec.ts`: the new tab among the tabs, and its contrast and fit. `test/settings.test.ts`: what is read from storage.

## Not tested

- Any real provider or model. No id was checked against a provider.
- Windows and CI, a packaged application, a screen reader.

## Results

Linux, 2026-12-27, on the slice branch, hidden under `xvfb-run`.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | pass |
| `pnpm test` | pass, 249 tests, 1 skipped |
| `providers.spec.ts`, `--repeat-each=5 --workers=4` | pass, 205 runs, 5 skipped (the Windows-only test) |
| The whole e2e suite, two shards of 4 workers at once | pass, 258 tests, 1 skipped |
| `pnpm contracts:check`, `pnpm licenses:check` | pass |
| `check_links.py`, `check_readme.py`, `check_parity.py`, `check_no_dicom.py` | pass |
| `markdownlint-cli2` on the documents, `git diff --check` | pass |

Each guard was broken alone, its test was run and seen to fail, and the code was restored. Three were not caught at first. A choice left pointing at a removed or moved model looks like the recommended line, so the test now adds the same ID again. The contrast of the add button was only checked while it was disabled.

| Broken guard | Failing test |
|---|---|
| Stored entry: known provider, control characters, name length, id form, duplicate | keeps only valid custom models, and drops the rest without an error (unit) |
| At most 100 stored entries | keeps at most 100 custom models (unit) |
| A stored choice needs its entry | takes a custom model as the default only of the provider that has it (unit) |
| Name, id and duplicate checks of the window; the trimmed id; the message cleared by another provider | refuses a wrong display name, model ID or duplicate at its field |
| An edited entry is no duplicate of itself; the choice follows a new id; it is given up on a move or a removal; focus after Remove | gives a chosen custom model up only when it is removed or moved |
| Keys of the second window stay in it; closing Settings keeps nothing | keeps nothing of the second window when it is closed, and nothing before Save |
| Focus on the display name; Enter submits; unchecking advanced leaves the tab | adds a custom model in a second window, as recorded, by the keyboard alone |
| The group; the chosen value; no "newest version" line; the "Not checked" line; no "does not list" line | offers a custom model as the default, by its exact id, with no request |
| Save keeps the models; reset does not delete them | keeps custom models over a restart and a reset, and reads damaged ones as none |
| The limit's button, its disabled state and its reason; long values wrap; the table scrolls; the width of the second window; contrast of the button | stays readable and in a narrow window with 100 long custom models |

## Plan review

By the delegating session.

## Code review

Read by the session that planned the task: what is read from storage, the choice after edit and remove, the second window. No defect found.
