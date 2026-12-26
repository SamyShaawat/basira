# 0011. Keep sources without per-user permissions disabled

- Date: 2026-12-26
- Status: accepted
- Deciders: project owner

## Context

Access must be denied by default. A source that offers only a service account cannot enforce anything per user. Whether the institute's sources support per-user permissions is **Unknown**.

## Decision

Such a source stays disabled unless the institute provides an authoritative per-user permission feed. This is a gate before any real use.

## Alternatives Considered

### Give all clinicians what the service account can read

- Pros: works with any source
- Cons: users could see patients they may not see
- Why not: it breaks deny by default

## Consequences

### Positive

- The system never widens access.

### Negative

- Real use can be blocked until the institute supplies a feed.

### Risks

- A feed may be late or wrong; if permission cannot be determined, access is refused.
