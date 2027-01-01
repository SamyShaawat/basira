# 0023. The Custom provider reaches only this PC and private networks

- Date: 2026-12-30
- Status: superseded by [0024](0024-custom-provider-any-address-and-key.md)
- Deciders: project owner

## Context

The original has a "Custom" provider: a model with the address of any server. Issue #319 asks for it, and accepts only a server on this PC or inside the institute until the owner decides otherwise, so that no study data goes to an outside service by a typed address.

## Decision

- The address must be `localhost`, a loopback address, or an address of a private network (10/8, 172.16/12, 192.168/16, fc00::/7), over http or https. A name is refused, since it can lead anywhere.
- Main checks the address of each request, follows no redirect, and asks through a session that reaches such addresses only and never a proxy.
- The request is OpenAI's chat completions, streamed, which local servers commonly offer.
- No API key can be stored for it.

## Alternatives Considered

### Any address, as in the original

- Pros: same as recorded
- Cons: study pictures could go to an unknown service
- Why not: the owner has not decided that

### Host names of the institute

- Pros: easier to type
- Cons: what a name leads to can change after the check
- Why not: a number is enough for now

## Consequences

### Positive

- A model on another PC of the network, or another program on this one, can be used.

### Negative

- A server that wants a key, or has only a name, cannot be used.
- Over http the pictures cross the local network unencrypted.

### Risks

- A server on the network may pass on what it gets. Basira cannot see that.
