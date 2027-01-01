# 0024. The Custom provider takes any https address and a key

- Date: 2027-01-01
- Status: accepted
- Deciders: project owner

Supersedes [0023](0023-own-server-as-custom-provider.md).

## Context

ADR 0023 held the Custom provider to servers on this PC or in the own network, without an API key, until the owner decided otherwise. The original takes any address and a key (issue #342). On 2027-01-01 the owner decided that Basira does the same.

## Decision

- The address is `https` to any host name or address, or `http` to `localhost`, a loopback address or an address of a private network (10/8, 172.16/12, 192.168/16, fc00::/7). So pictures and keys never cross the internet in clear. It holds no user name, password, query or fragment.
- One API key can be stored, optional, sealed by the operating system like the others. It is bound to the origin of the server it was saved for and sent to that origin only, in the `Authorization` header. Main decides the binding from the address; the page never reads the key.
- Main follows no redirect, sends no cookies and caches nothing.
- Near servers are asked through the session `custom`, which is direct. All others go through the session `custom-public`, which has the application's fixed HTTPS proxy when one is set. Neither falls back to the other, and each lets through only the origin that is being asked.
- For a server that is not near, the panel says that images leave this PC and names the host.

## Alternatives Considered

### Keep ADR 0023

- Pros: no study data can reach a service that was typed in
- Cons: differs from the original; servers with a name or a key cannot be used
- Why not: the owner decided otherwise

### One key for each custom model

- Pros: several services side by side
- Cons: more fields, and the original has one
- Why not: not recorded

## Consequences

### Positive

- Any service that speaks OpenAI's chat completions can be used.

### Negative

- Study pictures can be sent to any service that the user types in.
- Over http the pictures and the key cross the local network unencrypted.
- There is one key: saving one for a second server replaces the first.

### Risks

- A server may keep or pass on what it gets. Basira cannot see that.
- A host name can lead to another machine tomorrow. Its certificate is what is checked.
