# 0009. Query sources live, keep no permanent copy

- Date: 2026-12-26
- Status: accepted
- Deciders: project owner

## Context

The institute's data stays in its systems, and the developers have no access to it. The system retrieves it by queries.

## Decision

Images and reports are queried at the source when needed, with only a short-lived encrypted cache. There is no persistent index of patient reports.

## Alternatives Considered

### Copy images and reports into our store

- Pros: fast and uniform search
- Cons: a second copy of patient data to protect and keep current
- Why not: data is to stay in the source systems

### Persistent vector index of reports

- Pros: better report search
- Cons: holds patient content
- Why not: it would need the institute's approval

## Consequences

### Positive

- No second archive of source data.
- Source permissions and corrections apply at query time.

### Negative

- Report search is limited by what the source can do.
- A source outage or slowness is felt directly.

### Risks

- Messages and drafts that quote a report do hold report text.
- Source interfaces are **Unknown**.
