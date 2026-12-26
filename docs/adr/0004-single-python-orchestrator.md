# 0004. One Python orchestrator service instead of microservices

- Date: 2026-12-26
- Status: accepted
- Deciders: project owner

## Context

The servers need an API, authorization, an agent loop, drafts, measurements, audit and jobs. The team is small and there is one deployment, on the institute's servers. Image AI and model tooling are in Python.

## Decision

One Python service built with FastAPI holds these functions as a modular monolith.

## Alternatives Considered

### Many microservices

- Pros: independent scaling and isolation
- Cons: more to deploy, secure and authorize offline
- Why not: too much for a small team

### Node or Java

- Pros: Node would share a language with the desktop
- Cons: image AI and model tooling are Python
- Why not: a second server language would still be needed

## Consequences

### Positive

- One deployment and simpler authorization.
- One language for server and model work.

### Negative

- Parts cannot be scaled or restarted separately.
- Desktop and server use different languages.

### Risks

- The service holds source credentials, so compromising it exposes what they can read.
- One language being enough for API and jobs is an **Assumption**.
