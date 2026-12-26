# 0012. Monorepo with generated API contracts

- Date: 2026-12-26
- Status: accepted
- Deciders: project owner

## Context

A TypeScript desktop application and Python services must agree on one API. One team builds both.

## Decision

One repository holds the desktop, the services and the deployment files. TypeScript types are generated from the server's OpenAPI description, and CI fails when they differ.

## Alternatives Considered

### Separate repositories

- Pros: independent releases
- Cons: contract changes span repositories
- Why not: one team, shared contracts

### Hand-written types on both sides

- Pros: no generation step
- Cons: the two sides drift apart
- Why not: generation catches drift in CI

## Consequences

### Positive

- A contract change and its users land in one pull request.

### Negative

- CI covers two toolchains.
- A generation step must be run after API changes.

### Risks

- Installed desktop versions can differ from the server version.
