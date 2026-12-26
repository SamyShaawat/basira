# PLAN-23: cloud AI providers are on by default

## Decision

Owner, 2026-12-26: cloud AI providers are on by default until the owner turns them off, and studies from institute sources are included by default ([ADR 0017](../adr/0017-cloud-ai-on-by-default.md)). No provider exists yet.

## Scope

In: documents only. Also the owner's new opening line of the README (2026-12-26), true once pull request #258 (M1-6) is merged. ADR 0017; status lines of ADR 0008 and 0014 and the ADR index; README; requirements; architecture; implementation plan; parity test plan; workflow; changelog.

Out: code, configuration, milestone order, ORC-15, ORC-17, and the text of older records.

## Contradictions found

| Where | Said | Now |
|---|---|---|
| ADR 0008, 0014 | no cloud; off by default | amended by ADR 0017 |
| README | models run only on site; providers off unless an administrator enables them, never for institute studies | on site by default; providers on by default, institute studies included |
| Requirements purpose, ORC-10, ORC-16, non-goals | all AI on site; no external AI; no cloud service or API keys | ORC-16 is the exception |
| Architecture sections 1, 17, 21 | no cloud AI; burned-in text does not leave; on-site model only | on by default; burned-in text can reach a provider |
| Plan I7, merged brief, M5-S2, I7-S1 | off unless enabled; not in the institute build; on-site models | on by default |
| PT-123 | no provider by default; institute studies never sent | tests the default, the key, the switch and the identifiers |
| Workflow | no component calls a cloud AI service | no automated test or CI job does |

NFR-PRIV-01 and SP-04 keep today's rule and name the change that a delivered provider brings. Parity table: no row states the old rule, so none changed. Decision logs: new rows added.

## Test plan and results

No behaviour is added, so no new test.

Run on Linux on 2026-12-26.

| Check | Result |
|---|---|
| markdownlint-cli2 0.22.1 | pass |
| Relative links, README and parity checks | pass |
| Secret scan (commits only; no new commit yet), no DICOM files | pass |
| `git diff --check` | pass |
| Search for the old rule | only older ADRs, ADR 0017 and unrelated sentences |

## Open questions

1. Can an institute administrator also turn cloud providers off?
2. Where is the owner's switch, and who is "the owner" in an installed application?
3. Can institute studies be excluded while providers stay on?
4. May report text, tool results, measurements and guideline passages be sent to a provider?
5. Should the burned-in text warning also apply to institute studies sent to a provider?
6. The plan builds I7 after M10 unless the owner says otherwise. The goal "every recorded screen first, including AI analysis with providers" (R5, R6) needs it earlier. The order is not changed.

## Not tested

- CI on the pull request.

## Code review

The wording changes were read by the session that planned the task, not by the writer, and compared with the decision. No defect found. No separate reviewer, because only documents changed.
