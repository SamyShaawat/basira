# 0008. On-site models only, behind an OpenAI-compatible endpoint

- Date: 2026-12-26
- Status: accepted, amended by [0014](0014-local-ollama-and-optional-cloud-providers.md), [0017](0017-cloud-ai-on-by-default.md) and [0019](0019-no-study-data-to-ai-providers.md)
- Deciders: project owner

## Context

The system will handle real patient data, and the owner decided that AI models run only inside the data centre. The institute has a GPU; its model and memory are **Unknown**.

## Decision

All inference runs on the institute's GPU server behind one configured OpenAI-compatible endpoint, with vLLM as the candidate. No cloud AI service is called.

## Alternatives Considered

### Cloud model API

- Pros: strong models without local hardware
- Cons: patient data would leave the institute
- Why not: the owner ruled it out

### Model-specific integration

- Pros: uses every model feature
- Cons: changing model means code changes
- Why not: a common interface keeps the model replaceable

## Consequences

### Positive

- Data stays inside the data centre.
- Models can be changed by configuration.

### Negative

- Model quality is limited by the GPU and by licences.
- Offline delivery of models and updates.

### Risks

- One GPU serves chat, embeddings and image models.
- **Verified** (vLLM documentation): usage statistics are collected by default and must be switched off.
