# 0005. PostgreSQL with pgvector as store, search index and job queue

- Date: 2026-12-26
- Status: accepted
- Deciders: project owner

## Context

The system stores measurements, conversations, drafts, audit and a guideline index, and runs image AI jobs. Installation is offline and must be backed up. **Verified**: pgvector offers vector search inside PostgreSQL, and PostgreSQL has an Arabic stemmer for full-text search.

## Decision

PostgreSQL with pgvector is the only store, the guideline search index and the job queue.

## Alternatives Considered

### Separate vector database

- Pros: specialised search features
- Cons: another service to secure and back up
- Why not: one database is enough

### Redis or RabbitMQ for jobs

- Pros: purpose-built queue
- Cons: another service
- Why not: the job rate is low (**Assumption**)

## Consequences

### Positive

- One system to secure, back up and restore.
- Withdrawn guidelines are filtered in the same query.

### Negative

- Database load from search and jobs is shared.
- Patient-linked records are concentrated in one place.

### Risks

- A database administrator can read the records and alter the audit; exports to monitoring reduce this.
- Search quality in Arabic is unmeasured.
