# 0002. Desktop client with central servers instead of a web app

- Date: 2026-12-26
- Status: accepted
- Deciders: project owner

## Context

The system runs in a national institute's data centre, and staff need to open it from their PCs. A web app was the recommended alternative. The owner chose a desktop app with central servers because it matches the original desktop product and the owner wants nothing outside the institute. A web app hosted on the institute's own servers would also use no cloud, so the second reason does not separate the two.

## Decision

Staff use a desktop application that talks only to the orchestrator and the identity provider. Data access, AI and storage run on central servers.

## Alternatives Considered

### Web app (recommended at the time)

- Pros: no installation on PCs, updates in one place, no per-PC data clean-up
- Cons: none recorded
- Why not: the original is a desktop product, and the owner chose a desktop app

## Consequences

### Positive

- Matches the form of the original product (**Verified (published)**).
- Local files can be opened for the session.
- The main process controls every network connection of the application.

### Negative

- Installers for Windows and Ubuntu must be built, signed, delivered and updated by the institute.
- Cached patient data on each PC must be encrypted and cleared.

### Risks

- PC operating systems and management are **Unknown**.
- Old client versions may stay in use.
