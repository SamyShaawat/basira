# R5-4: Custom provider

Issue #319 and [ADR 0023](../adr/0023-own-server-as-custom-provider.md). The recorded screens are the design: frames 16, 64, 71 and 87, and the recapture of 2026-12-30.

## Scope

In: "Custom" in the panel and in Settings; "Other endpoint" with "API endpoint:" in the custom model dialog; test, analysis, chat and summary. Out: an API key, host names, "Let AI choose the series".

## Contracts

- `local:test`, `local:analyze`, `local:chat` and `local:summary` take `provider: "custom"`; `model` is then the model's id, a space and the address.
- Settings: a custom model of this provider has a `url`; new field `endpoint` for the chosen one. A wrong entry is dropped.
- New session `custom`. No CSP or dependency change.

## Behaviour

- Without a model: "No models configured", Test model is greyed, and a start says that a model must be added.
- With one: "[Custom] name" in the list and the top bar, and "will be sent to your custom endpoint."
- The choice follows an edit, and goes to another model when its own is removed.
- What the server says is never shown; the reasons are our own words.

## Differences from the recording

- Only near servers, and no API key field.
- An empty or wrong address gets a message. The original only moves the focus.
- Edit exists beside Remove, as for the other custom models.

## Test plan

`e2e/custom.spec.ts` (4), against a fake server on a loopback port: the whole way with test, analysis, chat and summary and what is sent; refused addresses; nine ways an answer fails or is cut, and Stop; restart, edit and removal. `test/endpoint.test.ts` (27): addresses, choices, requests and stored entries.

## Results

On Windows, 2026-12-30: the 4 end-to-end tests and all unit tests passed. With a guard broken they failed: any address accepted, redirects followed, the choice not following an edit, a start without a model. Without the check for an error inside the stream nothing visible changes, so no test covers that line.

Not tried: a real server.
