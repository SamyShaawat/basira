# 0014. Local Ollama and optional cloud providers behind one provider interface

- Date: 2026-12-26
- Status: accepted, amended by [0017](0017-cloud-ai-on-by-default.md) and [0019](0019-no-study-data-to-ai-providers.md)
- Deciders: project owner

## Context

The owner decided that institute data goes to no cloud service ([ADR 0008](0008-on-site-models-only.md)). The owner then asked to merge a rebuild brief, taken from a recorded session of the original, that has cloud providers and a local Ollama service. This record amends ADR 0008: the on-site server stays the default, local Ollama is available when an administrator allows it, and cloud providers are never used for studies from institute sources.

## Decision

Model calls go through one provider interface, with the on-site server as the default. A local Ollama provider on the user's PC, loopback address only, is available if an administrator allows it. Cloud adapters are optional, off by default and not present in the institute build's configuration and never used for studies from institute sources.

## Alternatives Considered

### Keep on-site models only

- Pros: no new data path; nothing to change
- Cons: the recorded local models dialog and providers are missing; users without the server's model have none
- Why not: the owner asked to merge the two approaches

### Full cloud parity with the original

- Pros: same providers and keys for every study
- Cons: patient data of institute studies would leave the institute
- Why not: the owner ruled out cloud for institute data

## Consequences

### Positive

- The institute setup does not change unless an administrator changes it.
- A local model keeps images on the user's PC.

### Negative

- More providers to build and test; model lists change often and must be checked when built.
- A local Ollama call bypasses the orchestrator: no connector tools or retrieval, and the desktop must send an audit entry to the server when signed in. The server cannot verify that entry.
- The network rules change: NFR-PRIV-01, ORC-10, SP-04 and the non-goals must allow loopback and, for ORC-16, the enabled providers. The pull request that delivers a provider changes them.
- Ollama downloads models from the internet, which an offline or locked-down PC cannot do.

### Risks

- Names burned into pixels can reach a cloud provider with a local study.
- Staff PC hardware may be too weak for a local vision model (**Unknown**).
