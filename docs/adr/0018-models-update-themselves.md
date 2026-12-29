# 0018. AI models keep themselves up to date

- Date: 2026-12-27
- Status: accepted
- Deciders: project owner

## Context

The application listed fixed model versions, so each new version needed a release. The owner decided: "make all models continuous up to date and upgrade itself automatically", and later: "even if new model family added from the provider offer it in basira". Each provider has a model list that the user's key may read.

## Decision

The user chooses a model line, and the application uses the newest version of it that the provider lists for the stored key; a line the application does not know is offered too, but never selected by itself. The list is fetched in the main process when Settings is opened and the list is a day old, and after a key is saved; the details are in [R5-3](../slices/R5-3-model-updates.md).

## Alternatives Considered

### A fixed list per release

- Pros: every model that can be chosen was looked at first; no further request
- Cons: versions go stale until the next release
- Why not: the owner decided the models update themselves

### A list from our own server

- Pros: new versions and families could be checked before they are offered
- Cons: a service to run and to reach; it cannot say what a user's key may use
- Why not: the application has no server for this, and local use must work without one

## Consequences

### Positive

- A new version or family is offered without a release.
- Only models that the key's list holds are taken from the list.

### Negative

- Behaviour can change without a release, and without an evaluation of the new version.
- A new family is offered without evaluation by us. Where a list does not say what a model reads (OpenAI, Gemini), it may not accept images.
- More requests go to providers: one model list request per provider with a stored key, about once a day when Settings is opened, and no study data.
- **Rules for the analysis (R6):** it calls the same refresh before it sends anything; it takes the model id from the main process's own list or built-in list, never from the page; and every AI output names the exact id that answered (ORC-08), since versions change by themselves. A [custom model](../slices/R5-2-custom-models.md) is the one exception: its id comes from the page, so main checks its form again and sends it only to that provider's fixed host.

### Risks

- A provider can change how it writes ids. Our lines then stop moving, and a family may show twice or not at all.
- **Assumption:** every model of our lines on OpenAI and Gemini accepts images; their lists do not say so.

## Note, 2026-12-29

The owner wants all models listed, not a few ([R5-5](../slices/R5-5-all-models.md)). The decision stands: the lines that take the newest version by themselves stay, and stay the default. Beside them every single version can be chosen; such a choice does not move. The built-in list of single models is fixed per release, so a new model reaches someone without a key only with a release, or as the newest of a line.
