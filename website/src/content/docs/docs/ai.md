---
title: AI overview
description: What a model can do in Basira, where it runs and what its limits are.
---

:::caution
AI text is for education only. It can be wrong and is not a diagnosis. It has been tried by hand with one real model on a PC (LFM3-VL 2B in Ollama) and synthetic images; how good its text is was not judged. It has not been tried with a real cloud provider. The tests use stand-ins.
:::

A model can describe images, answer questions about what is on the screen and draft a summary. Without a model, everything else works.

## On your PC, or from a provider

| | Model on your PC | Cloud provider | Your own server |
|---|---|---|---|
| Set up | [Ollama and a model](site:docs/local-ai/) | [An account and an API key](site:docs/cloud-ai/) | [Its address](site:docs/cloud-ai/) |
| Your images | Stay on the PC | Go to the provider | Go to that server |
| Cost | None from Basira | Paid to the provider | Yours to run |
| Internet | Only to download the model | Needed | To reach the server |

What is sent, and when, is on [What leaves your computer](site:docs/privacy/).

## Limits

- The text is not checked by anyone. It can name things that are not there and miss things that are.
- It is not a diagnosis, and Basira is not a medical device.
- A model sees rendered pictures of single slices, not the study as a whole.
- Approximate sizes are the model's guesses, not measurements.
