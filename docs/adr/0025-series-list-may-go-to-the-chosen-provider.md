# 0025. The series list may go to the chosen provider

- Date: 2027-01-01
- Status: accepted
- Deciders: project owner

## Context

[ADR 0021](0021-series-list-to-a-model-on-this-pc.md) gave the list of series for "Let AI choose the series" to a model on this PC only, and "Auto-analyze on open" asked only with such a model. The original offers both with every provider. On 2027-01-01 the owner decided that both work with every provider, as in the original. This record supersedes 0021 and amends [ADR 0015](0015-series-list-for-ai-series-choice.md) and [ADR 0020](0020-cloud-providers-receive-study-images.md).

## Decision

- "Let AI choose the series" sends the chosen model, on this PC, of a cloud provider or of the user's own server ([ADR 0024](0024-custom-provider-any-address-and-key.md)), the modality, series description and number of images of each series, with fixed words.
- No patient details go with the list, also when their box is ticked ([ADR 0022](0022-patient-details-when-ticked.md)).
- The list and its destination are on the screen before it is sent. From the Analyze menu and its key, a list for a provider or the own server is shown first and sent by the next start.
- No image follows without the user's yes to the plan.
- With "Auto-analyze on open" Basira asks after an open with every provider, naming the destination. Nothing is sent before the yes, and without a key or a model there is no question.

## Alternatives Considered

### Keep the list on this PC

- Pros: series descriptions, which can hold names, never leave the PC
- Cons: two recorded features work with Ollama only
- Why not: the owner wants them as in the original

### Remove names from descriptions before sending

- Pros: less can leak
- Cons: free text cannot be cleaned reliably
- Why not: a filter that misses gives a false sense of safety

## Consequences

### Positive

- Both features work with every provider.

### Negative

- Series descriptions can now leave the PC. The panel says so before the send.

### Risks

- A description can hold a patient's name. The user sees the list first, but may not read it.
- Before real use with studies of the institute, this needs the institute's approval, as ADR 0020 does.
