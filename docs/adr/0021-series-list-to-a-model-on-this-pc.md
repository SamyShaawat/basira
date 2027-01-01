# 0021. The series list may go to a model on this PC

- Date: 2026-12-30
- Status: superseded by [0025](0025-series-list-may-go-to-the-chosen-provider.md)
- Deciders: project owner

## Context

[ADR 0015](0015-series-list-for-ai-series-choice.md) lets only the on-site model have the list of series for "Let AI choose the series". No on-site server exists yet, and the owner asked on 2026-12-30 to make the application like the original on Linux and Windows. The original sends the list to the chosen model, and was recorded doing so with a model on the same PC.

## Decision

A model on this PC (Ollama) may have the list too: modality, series description and number of images of each series, shown to the user before it is sent. The list stays on the PC.

A cloud provider still does not get it. The request to the main process has no field for a provider.

## Alternatives Considered

### Cloud providers too

- Pros: as in the original, where every provider offers this choice
- Cons: series descriptions are free text and can hold a patient's name, which [ADR 0020](0020-cloud-providers-receive-study-images.md) keeps from the providers
- Why not: the owner decided against it in ADR 0015 and has not changed that

### Wait for the on-site server

- Pros: nothing to amend
- Cons: a recorded feature stays greyed
- Why not: the list does not leave the PC

## Consequences

### Positive

- The recorded feature works.

### Negative

- With a cloud provider chosen the panel says that this choice needs Ollama.

### Risks

- A small model may choose badly or name series that do not exist. Then nothing is analyzed, and a message says so.
