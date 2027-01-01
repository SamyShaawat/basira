# R5-7: Custom provider with any address and a key

Issue #342 and [ADR 0024](../adr/0024-custom-provider-any-address-and-key.md), which replaces ADR 0023. The recorded screens are the design: the API key field of the other providers, shown with Custom.

## Scope

In: `https` to any host; an optional API key for the Custom provider with Show, Test key and Remove key; the warning for a server that is not near. Out: one key for each model, self-signed certificates, "Let AI choose the series".

## Contracts

- `providers:keys` takes an optional choice of the Custom provider and then lists `custom` if the stored key is for its server. `providers:save` and `providers:test` take `custom` with the choice as a further argument. No new channel.
- The stored key is the origin and the key, sealed together in `provider-keys.json`.
- New key test outcome `no-list`: the server has no `GET /models`.
- New session `custom-public`. No CSP or dependency change.

## Behaviour

- An address is `https` to anything, or `http` to this PC or a private network. No user name, password, query or fragment.
- The key goes to the origin it was saved for. For another server the field says that no key is stored, and requests go without one.
- A key typed while one server is chosen is dropped when another is chosen.
- Test key asks `GET {address}/models` with the key: works, refused, limit, cannot be checked (404), failed or no answer.
- For a server that is not near: "Images leave this PC and go to HOST.", in amber, and the host in the lines under Start and in Chat.
- Near servers are asked directly. Others use the fixed HTTPS proxy when one is set, with no direct retry.

## Differences from the recording

- `http` to a server on the internet is refused.
- The key is bound to its server, and Test key has more outcomes.
- The amber warning is ours.

## Test plan

`e2e/custom.spec.ts` (8), against a fake server on a loopback port and the fake HTTPS server for a name on the internet: the whole way near; accepted and refused addresses and refused calls of the page; failures; restart and edits; a public server and its warnings; the key (field without a model, test, save, sent to its origin only, not in the page, the profile or the output, restart, removal); every outcome of the key test and redirects; the session locks and the proxy. `test/endpoint.test.ts`: addresses and the binding of the key.

Adapted: `takes only a server on this PC or in the own network` is now `takes https anywhere, and http only on this PC or in the own network`; the text for 401 changed; in `test/endpoint.test.ts` the refused `https://example.com` cases are now `http://example.com`. `e2e/fake-provider.ts` also answers for the test's public host and trusts the new session.

## Results

On Linux, 2027-01-01: the custom, providers, settings, isolation, lockdown, server, cloud and model-test specs, 134 tests passed. Unit tests: 411 passed, 1 skipped.

12 guards were broken one by one and all were caught: http to any host; the key not bound to its origin; the session open to other origins; a session taking the other kind of address; no proxy for a public server; a redirect followed; page calls not validated; a typed key shown for another server; the key field open without a model; no warning for a public server; a 404 not told apart; Save keeping a key typed for another server.

Not tried: a real server.

Code review: done by the main agent, 2027-01-01; no open remark.
