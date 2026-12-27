# PLAN-24: no study data goes to a cloud AI provider

Issue #290.

## Decision

Owner, 2026-12-28: "i do not want any ai provider to have access to these data", and about the provider settings: "keep Ai providers for now" ([ADR 0019](../adr/0019-no-study-data-to-ai-providers.md)). No study data has been sent to a provider so far.

## Scope

In: documents only. ADR 0019; status lines of ADR 0008, 0014 and 0017 and the ADR index; README; changelog; requirements; architecture; implementation plan; parity test plan and table; workflow.

Out: code, configuration, milestone order, and the text of older records. SECURITY.md says nothing about providers.

## What changed

| Where | Said | Now |
|---|---|---|
| ADR 0008, 0014 | amended by ADR 0017 | also amended by ADR 0019 |
| ADR 0017 | accepted | superseded by 0019 for study data |
| README | cloud providers on by default, institute studies included | provider settings kept; no study data is sent |
| Requirements purpose, 3, 22.7, non-goals | data may go to a cloud provider | it does not |
| ORC-10 | no external AI except ORC-16 | no external AI receives study data |
| ORC-15 | off unless an administrator allows it; any loopback address | available without one (our proposal); only `http://127.0.0.1:11434`; Ollama's cloud models refused |
| ORC-16 | cloud providers on by default | settings kept, sending withdrawn; no switch |
| NFR-PRIV-01 | two requests to providers | the same, and the loopback address to come with ORC-15 |
| Architecture 1, 17, 21, 24 | burned-in text can reach a provider | it cannot; local model calls in main |
| Plan R6-1, I7, I7-S1, M5-14, M5-S8, decisions | provider connection; on by default | local model connection; no study data to providers |
| PT-96, PT-122, PT-123, PT-124, SP-04 | providers receive studies | only the key test and model list reach a provider |
| Parity table | no switch to turn providers off | no study data is sent |
| Workflow | no test calls a cloud AI service | also: the application sends it no study data |

## For #211

`apps/desktop/src/renderer/Providers.tsx:201` says "Patient name, ID and birth date are never sent to a provider." It must become "Nothing of a study is sent to a provider."

How Basira recognises Ollama's cloud models is to be checked against current Ollama documentation.

## Test plan and results

No behaviour is added, so no new test.

Run on Linux on 2026-12-28.

| Check | Result |
|---|---|
| markdownlint-cli2 0.25.0 (CI uses its own action) | pass |
| Relative links, README and parity checks | pass |
| Secret scan (commits only; no new commit yet), no DICOM files | pass |
| `git diff --check` | pass |
| Search for the old rule | only older ADRs, ADR 0017, dated entries and unrelated sentences |

## Open questions

1. May Ollama be used without an administrator's permission until a server exists? Our proposal: yes.
2. Should the cloud provider settings be removed later?

## Not tested

- Any local or institute model, and the hardware it needs.
- CI on the pull request.

## Code review

Read by the session that planned the task: ADR 0019, every changed requirement and test row, and the application's outgoing requests (key test, model list and server status only). No defect found.
