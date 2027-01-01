# Q-4: the panels and settings code, split

Issue #309, epic #305. A refactoring: the application behaves as before.

## Scope

`Settings.tsx`, `AnalyzePanel.tsx`, `Providers.tsx`, `LocalModels.tsx` and `Menu.tsx` in `apps/desktop/src/renderer`. No test changed, and no file outside these and the new ones beside them.

## New modules

| Module | Its one job |
|---|---|
| `settingsFields.ts` | The number fields: what they hold, what is wrong, what Save takes |
| `SettingsInputs.tsx` | The number field and the checkboxes of the Settings pages |
| `AnalysisSettings.tsx` | The Analysis page |
| `AppearanceSettings.tsx` | The Appearance page |
| `useSettingsKeys.ts` | The typed keys, what main has, and what Save does with them |
| `providerModels.ts` | The models of the providers and the words about their answers, without React |
| `modelChoices.tsx` | The entries of the Provider and Model lists |
| `ProviderKey.tsx` | The key: show, test, save, remove |
| `ProviderFields.tsx` | The Model and Privacy groups |
| `AiTabs.tsx` | The tab bar of the panel |
| `ModelSection.tsx` | Step 1: provider, model, depth and test |
| `ScopeSection.tsx` | Step 2: what to analyze and the start |
| `useModelTest.ts` | The test of the chosen model |
| `tabKeys.ts` | The keyboard of a tab list, for Settings and the panel |
| `localModelText.ts` | The words and numbers of the local models |
| `useOllama.ts` | The state of Ollama and the download |
| `ModelCard.tsx` | One model of the catalogue |
| `menuKeys.ts` | The keyboard of a menu |
| `MenuItem.tsx` | One entry of a menu |

The observations already had their own component, `Observations.tsx`.

The words and the models have no React around them, so the hooks that need them import `localModelText.ts` and `providerModels.ts` directly.

The repeated blocks of `Providers.tsx` are now `ModelGroup`, `PrivacyGroup` and `sentTo`. The two lists of providers are now one.

## Sizes

Lines of the longest function, without blank lines and comments, and the highest complexity.

| File | Lines before | Lines after | Longest function before | after | Complexity before | after |
|---|---|---|---|---|---|---|
| `Settings.tsx` | 410 | 226 | 331 | 119 | 12 | 5 |
| `AnalyzePanel.tsx` | 368 | 166 | 249 | 72 | 57 | 19 |
| `Providers.tsx` | 540 | 194 | 295 | 55 | 32 | 8 |
| `LocalModels.tsx` | 246 | 118 | 182 | 79 | 17 | 8 |
| `Menu.tsx` | 186 | 151 | 128 | 106 | 20 | 12 |

Every function of these files and of the new ones is within 120 lines, complexity 20 and nesting 4, checked with ESLint and a temporary configuration.

## Results

Linux, 2027-01-01, hidden on an X virtual screen.

- `pnpm lint` and `pnpm typecheck` passed.
- Unit tests: 430 passed, 1 skipped.
- The specs of the touched parts (settings, providers, custom, local-models, model-test, cloud, patient, plan, shell, estimates, analysis, tooltips), before `tabKeys.ts` was added: 243 passed, 1 skipped.
- The whole end-to-end suite on the final code: 572 passed, 1 skipped (the key test of Windows encryption).
- Windows: left to CI.

No new test: no behaviour changed.

Code review: done by the main agent, which read the old and the new code side by side; one comment left without its field was removed.
