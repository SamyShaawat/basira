# 0010. Link patients across systems by exact identifier and issuer only

- Date: 2026-12-26
- Status: accepted
- Deciders: project owner

## Context

Images and reports come from different systems. A wrong link would show one patient's data as another's. Whether a master identifier or mapping service exists is **Unknown**.

## Decision

Records are linked only by an exact patient identifier with its issuer, or by a mapping service the institute provides. A missing, conflicting or ambiguous match returns nothing and says why.

## Alternatives Considered

### Matching on name, birth date or similarity

- Pros: links more records
- Cons: can link different people
- Why not: a wrong link is not acceptable

## Consequences

### Positive

- No guessed links.
- The reason for a missing result is visible.

### Negative

- Some real matches are not shown.
- Without a shared issuer or mapping, sources cannot be combined.

### Risks

- Wrong identifiers at the source still produce wrong links.
