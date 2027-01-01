# 0019. No study data goes to a cloud AI provider

- Date: 2026-12-28
- Status: superseded by [0020](0020-cloud-providers-receive-study-images.md)
- Deciders: project owner

## Context

[ADR 0017](0017-cloud-ai-on-by-default.md) put cloud AI providers on by default, institute studies included. The owner has now decided otherwise: "i do not want any ai provider to have access to these data", and about the provider settings already built: "keep Ai providers for now". This record amends [ADR 0008](0008-on-site-models-only.md) and [ADR 0014](0014-local-ollama-and-optional-cloud-providers.md) and replaces the sending part of ADR 0017.

## Decision

No study data (images, report text, tool results, study context, measurements, chat about a study) goes to any cloud AI provider: OpenAI, Gemini, Claude, OpenRouter, or a custom endpoint outside the PC and the institute, for local, sample and institute studies alike. AI analysis, chat and summaries use a model on the user's PC (Ollama) or, once it exists, the institute's own server. The cloud provider settings that exist (keys, key test, model lists, custom models) stay for now: they send the key and nothing of a study, and a cloud provider cannot be chosen for an analysis.

Note of 2026-12-28 (owner): the panel beside the viewer lists every provider, like the original, so a cloud provider can be selected there. No analysis, chat or summary runs with it, and nothing of a study is sent to it; its "Test model" is the key test ([R6-1](../slices/R6-1-model-connection.md)). The rule above is unchanged.

How it is built (decided in planning, not the owner's words):

- The desktop's main process makes the local model calls, never the page, in a network session of their own that reaches only `http://127.0.0.1:11434`, the recorded address. No other host or address can be entered; the recorded "base URL" field is not offered. No proxy, no redirects.
- Calls to a model on the institute's server go through the orchestrator, later.
- Ollama can also offer models that run in Ollama's own cloud. Basira refuses them, by name and by what the service reports about them, before anything is sent. **To be verified** against current Ollama documentation in #211. Note of 2026-12-28: settled in [M5-14](../slices/M5-14-local-models.md). A cloud model is recognised by a `remote_host` or `remote_model`, or a name ending in `-cloud` or `:cloud`; this trusts what Ollama reports.
- Downloading a model makes Ollama fetch it from the internet, with no study data. The dialog says so first.
- When the user is signed in, later, the desktop sends an audit entry to the server, as ADR 0014 says.

Proposed by us, following from the decision, for the owner to overrule: local Ollama is available without an administrator's permission, because no administrator setting exists without a server. When the server exists an administrator can turn it off. This changes ORC-15 and ADR 0014.

## Alternatives Considered

### Cloud providers with a question before every send

- Pros: strong models stay usable, and the user sees each send
- Cons: one yes sends study data to a provider
- Why not: the owner wants no AI provider to have access

### Remove the providers now

- Pros: no code that can reach a provider
- Cons: built and recorded settings are lost
- Why not: the owner keeps them for now

### The institute's server only

- Pros: no model on staff PCs
- Cons: no AI until the server exists; none for a user without it
- Why not: a model on the PC keeps the data on the PC and needs no server

## Consequences

### Positive

- No study data reaches an AI provider through Basira.
- With a model on the PC, images stay on the PC.

### Negative

- Local models are weaker and slower than cloud models, and depend on the PC's hardware (**Unknown**, not tested).
- Differs from the original, which sends studies to cloud providers.
- The provider settings do nothing for analysis.
- The switch of ORC-16 to turn providers off is dropped: there is no sending to stop.
- ADR 0018's rules for the analysis (R6) no longer apply while no cloud provider gets data.

### Risks

- What a user does outside Basira is not covered, such as copying an image or a report into a provider's site.
- **Unknown**: whether the refusal of Ollama's cloud models can be made complete; settled in #211. Note of 2026-12-28: it rests on what Ollama reports, so it is complete only for an honest Ollama.
