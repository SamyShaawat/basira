# 0001. Build independently, with OHIF as the viewer benchmark

- Date: 2026-12-26
- Status: accepted
- Deciders: project owner

## Context

The product that prompted this work has a public description: [Microsoft Store listing](https://apps.microsoft.com/detail/9NXS0T26ZDN5) and [vendor product page](https://bytesweavers.tech/ai-dicom-reader/). **Verified (published)**: it shows or states its main features; we have not tested them. The only local copy is a copy of unconfirmed origin and licence, which was not run, unpacked or decompiled. **Verified** (local run): OHIF Viewer v3.14.0 is an MIT-licensed viewer whose behaviour can be observed.

## Decision

We write the application independently, with our own code, name, texts and design, first delivering the published features of the original and using the observed behaviour of OHIF as the benchmark for the viewer. We claim only "matches published behaviour".

## Alternatives Considered

### Reverse engineer the original product

- Pros: would show unpublished behaviour
- Cons: needs a copy of unconfirmed origin and licence to be run or unpacked
- Why not: licence unconfirmed, and malware risk of an unsigned file of unknown origin

### Fork OHIF

- Pros: MIT allows it and many viewer features exist
- Cons: it is a server-oriented web app; sign-in, AI panel and drafts would work against its extension model
- Why not: the fit is poor (a judgement, **Assumption**)

## Consequences

### Positive

- No licence or malware exposure from the local copy.
- Viewer behaviour has an observable reference.
- The published features give a scope to build against.

### Negative

- Viewer features are written by us.
- The server functions and the orchestrator have no benchmark.
- Published features can only be matched as described, not tested side by side.

### Risks

- Unpublished behaviour of the original stays **Unknown** until someone with a licensed copy checks it.
- OHIF behaviour that was not observed stays **Unknown**.
