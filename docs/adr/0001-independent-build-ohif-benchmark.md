# 0001. Build independently, with OHIF as the viewer benchmark

- Date: 2026-12-26
- Status: accepted
- Deciders: project owner

## Context

The product that prompted this work is available only as an unlicensed repack, which was not run or unpacked, so its features and behaviour are **Unknown**. The project must be independently written, with no proprietary code or assets. **Verified** (local run): OHIF Viewer v3.14.0 is an MIT-licensed viewer whose behaviour can be observed.

## Decision

We write the application independently and use the observed behaviour of OHIF as the benchmark for the viewer only. We claim no parity with the original product.

## Alternatives Considered

### Reconstruct the original product

- Pros: would match what first prompted the request
- Cons: needs the repack to be run or unpacked; no official page was found
- Why not: it breaks the licensing and safety constraints

### Fork OHIF

- Pros: MIT allows it and many viewer features exist
- Cons: it is a server-oriented web app; sign-in, AI panel and drafts would work against its extension model
- Why not: the fit is poor (a judgement, **Assumption**)

## Consequences

### Positive

- No licence or malware exposure from the repack.
- Viewer behaviour has an observable reference.

### Negative

- Viewer features are written by us.
- The server and AI functions have no benchmark.

### Risks

- Users may expect the original product's features.
- OHIF behaviour that was not observed stays **Unknown**.
