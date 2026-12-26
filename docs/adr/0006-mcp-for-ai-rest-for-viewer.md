# 0006. MCP tools for the AI, REST for the viewer

- Date: 2026-12-26
- Status: accepted
- Deciders: project owner

## Context

The viewer and the AI both need data from the same source systems. The viewer streams images; the model must be limited to a known set of actions. The owner asked for an orchestrator using MCP.

## Decision

The model reaches data only through allowlisted MCP tools, and the viewer uses the REST API. Both use the same connector code and the same authorization check.

## Alternatives Considered

### Direct function calls for the model

- Pros: less code
- Cons: no separate typed boundary; connectors harder to replace
- Why not: an allowlisted, auditable boundary is wanted

### MCP for the viewer too

- Pros: one path only
- Cons: none recorded
- Why not: the approved design gives the viewer REST; no further reason is recorded

## Consequences

### Positive

- One authorization rule for both paths.
- Each tool call is typed, limited and audited.

### Negative

- Two interfaces to maintain.
- The orchestrator imports the connector libraries in process for REST.

### Risks

- Reading the signed context from a header in the Python SDK is an **Assumption** until spike S5.
- A difference between the two paths could open a gap; tests cover both.
