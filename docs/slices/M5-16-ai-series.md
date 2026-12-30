# M5-16: let the AI choose the series

Issue #206. Covers ORC-17 and PT-124 for a model on this PC ([ADR 0021](../adr/0021-series-list-to-a-model-on-this-pc.md)).

The recorded screens are the design: the choice (frames 4 and 19), its texts, the card and the "AI Planner" message (recapture of 2026-12-30). The approval window was not recorded; it follows the approved list of screens (docs/analysis/ui-inventory.md, "AI series choice").

## Scope

In: the choice in the panel and the Analyze menu, with Ollama. Out: cloud providers and the institute's server.

## Contracts

- New IPC `local:plan` and `local:stop-plan`. The request holds a local model, depth, max tokens and the list; it cannot name a provider. Main writes the words around the list.
- No dependency, CSP or network change.

## Behaviour

- The panel shows the list before the start, exactly as it is sent, and says that descriptions can hold names.
- While the model chooses: the recorded card with Stop, and nothing else starts.
- The answer opens a question with the chosen series and the number of images. No image is sent before the yes. Cancel has the focus.
- After the yes a quick sample of each chosen series is analyzed. The original's choice of images is not known, so this is ours.
- One number that is not in the list refuses the whole answer, with the recorded message.
- At most 500 series, and 200 characters of a description.

## Test plan

`e2e/plan.spec.ts` (9): the list, the whole request with marker values in the header and a description that gives orders, the order of plan, question and images; Cancel and Esc; an unlisted series, no series, no text; Ollama gone; Stop from card, menu and closing the study; no list to a cloud provider, by button, key, menu or a call of the page; menu, themes and drawn text.

`test/plan.test.ts` (18): the request, the list and reading the answer.

## Results

On Windows, 2026-12-30: the 9 end-to-end tests and the 18 unit tests passed. With a guard broken they failed: the unlisted answer accepted, the cloud check removed, the request not stopped, a description closing its block, the warning of drawn text removed, images sent after Cancel.

Not tried: a real model.
