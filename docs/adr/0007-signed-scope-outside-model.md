# 0007. Signed user and patient scope outside the model

- Date: 2026-12-26
- Status: accepted
- Deciders: project owner

## Context

Model output can be steered by text in reports and documents. A tool that trusted a patient or user named by the model could return another patient's data.

## Decision

The orchestrator signs a short-lived scope context with user, patient and audience, and connectors verify it. The scope is never a tool argument, and one conversation is bound to one patient.

## Alternatives Considered

### Patient identifier as a tool argument

- Pros: simple
- Cons: the model, and injected text, could choose it
- Why not: scope must not depend on model output

### MCP authorization flow or forwarding the user token

- Pros: standard mechanism for the flow
- Cons: the flow is optional; forwarding a token not issued for the server is forbidden by the specification
- Why not: our context carries patient scope, which we control

## Consequences

### Positive

- Injected instructions cannot widen access.
- Forged, expired or wrong-audience requests are refused.

### Negative

- It is our own mechanism, not the MCP authorization flow.
- Signing keys must be managed.

### Risks

- It does not protect against a compromised orchestrator.
- Header access in the SDK is an **Assumption** until spike S5.
