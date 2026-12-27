# 0017. Cloud AI providers are on by default, institute studies included

- Date: 2026-12-26
- Status: superseded by [0019](0019-no-study-data-to-ai-providers.md) for study data
- Deciders: project owner

## Context

[ADR 0008](0008-on-site-models-only.md) allowed on-site models only, and [ADR 0014](0014-local-ollama-and-optional-cloud-providers.md) added cloud providers that were off by default, enabled only by an administrator, absent from the institute build's configuration and never used for studies from institute sources. The owner has now decided otherwise for cloud providers. This record amends both. No provider exists yet.

## Decision

Cloud AI providers are on by default until the owner turns them off, and studies from institute sources are included by default. Patient name, identifier and birth date are never sent, the destination and the image count are shown before every send, and nothing is sent to a provider before the user has a key for it.

Unchanged: the application's own telemetry stays off; development and evaluation use synthetic data only; real patient data needs M10 and the institute's approval; the application may be turned to on-site or local models at any time. "Let AI choose the series" stays for on-site models only ([ADR 0015](0015-series-list-for-ai-series-choice.md)). This record does not set the milestone that delivers the providers.

## Alternatives Considered

### Keep cloud providers off by default

- Pros: no data leaves the institute unless someone chooses it first
- Cons: each installation must turn them on before use
- Why not: the owner decided they are on by default

### On by default for local studies only

- Pros: images of institute studies stay in the institute
- Cons: two rules for the same action; institute studies cannot use a provider
- Why not: the owner included institute studies

## Consequences

### Positive

- A user with a key can use a provider for any study without setup by someone else.
- One rule for local and institute studies.

### Negative

- Images of institute studies can leave the institute.
- The network rules change: NFR-PRIV-01, the isolation rows and SP-04 must allow the providers. The pull request that delivers a provider changes them.

### Risks

- Names burned into pixels are not removed by dropping identifiers, and can reach a provider. The burned-in text warning of ORC-11 covers local studies and samples only.
- Typed text can hold names. It is not stated whether report text or tool results may be sent.
- **Unknown**: each provider's terms, where it keeps data and for how long.
- **Unknown**: the institute's approval. It is not settled.
- **Unknown**: the legal and data protection review.
