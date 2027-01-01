# R6-7: AI series choice and analyze on open with every provider

Issue #341. Covers ORC-17, PT-124 and the "Auto-analyze on open" of SET-06 for every provider ([ADR 0025](../adr/0025-series-list-may-go-to-the-chosen-provider.md)). Builds on [M5-16](M5-16-ai-series.md), [R6-3](R6-3-analysis-settings.md) and [R6-5](R6-5-cloud-analysis-chat.md).

## Scope

In: "Let AI choose the series" and "Auto-analyze on open" with OpenAI, Gemini, Claude, OpenRouter and Custom, as with Ollama.

Out: the institute's server.

## Contracts

- `local:plan` takes the optional `provider`, checked as for `local:analyze`. The list of series, the words around it and `local:stop-plan` are unchanged.
- No new dependency, CSP or network change.

## Behaviour

- What is sent is the same as with Ollama: modality, series description, number of images and fixed words. Never patient details, also when their box is ticked.
- The panel shows the list and where it goes before the start. For a provider or Custom the note is amber and says that the descriptions leave this PC.
- The Analyze menu and Ctrl+Enter: if the panel does not show the list (another tab or another choice), a provider or Custom gets nothing; the Analyze tab opens with this choice selected, and the next start sends. Ollama starts at once, as before.
- Without a key the "Provider Configuration" dialog comes, and without a custom model its message. Failures use the words of each provider.
- The question before the images names the destination instead of "on this PC".
- With "Auto-analyze on open" the question comes with every provider. Without a key or model there is no question, also not after the key is saved.

## Difference from the original

- With a provider, the menu shows the list before it sends. The original was not recorded doing this.

## Test plan

`e2e/cloud.spec.ts` (new): each provider's plan request with markers in the header, the order of list, question and images, Cancel; a provider failure, an unlisted answer, Stop and closing the study; the menu and key with the list unseen; no key; refused shapes of the call; the question of analyze on open, and none without a key. `e2e/custom.spec.ts` (new): the own server. `e2e/plan.spec.ts` keeps the tests with Ollama.

## Results

On Linux, 2027-01-01, after the merge: the custom, cloud, plan, estimates, help, tooltips, settings and analysis specs, 142 tests passed and 2 failed. The mistake was in the test: it opened the folder that holds the fake's certificate. Corrected, `custom.spec.ts` passed 11 of 11. Unit tests: 414 passed, 1 skipped.

9 guards were broken one by one and all were caught: the menu sending a list unseen; any provider accepted; patient details with the list; the token limit; no note over the list; no line in the questions; a failure told in the words of a local model; no question for a provider; a question after a key is saved.

Not tried: a real model or provider, Windows.

![The list and where it goes](../screenshots/R6-7/list.png)

Code review: done by the main agent, 2027-01-01; no open remark.
