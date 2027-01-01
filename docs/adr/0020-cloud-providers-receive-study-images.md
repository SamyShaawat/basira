# 0020. Cloud providers receive study images, for now

- Date: 2026-12-29
- Status: accepted
- Deciders: project owner

## Context

[ADR 0019](0019-no-study-data-to-ai-providers.md) let no AI provider have study data. The original application sends studies to cloud providers. On 2026-12-29 the owner said of this difference: "let them like the original for now". This record replaces ADR 0019.

## Decision

With OpenAI, Gemini, Claude or OpenRouter chosen and the user's own API key stored, Basira sends that provider:

- the rendered pictures that are analyzed, and the one picture ticked in Chat;
- the fixed prompt;
- with approximate auto-measurements on (off by default), each picture twice, the provider's own first answer and, for a calibrated image, the size in millimetres that the picture shows (#338);
- the study context the user typed, and the chat questions and answers;
- for a summary, the observations and measurements, named by slide number only, and no picture.

It does not send names, identifiers, dates, UIDs, paths or file names. Text drawn into a picture is part of the picture, and Basira warns of it before the send. A model on this PC stays as it was.

Institute studies do not exist in Basira yet. Before real use with any study of the institute, this needs the institute's approval.

To turn it off again: set `CLOUD_RECEIVES_STUDIES` to `false` in [assistant.ts](../../apps/desktop/src/main/assistant.ts). Main then refuses every request that names a provider. The texts and tests that say what is sent must be changed with it.

How it is built (decided in planning, not the owner's words):

- Only the main process talks to a provider, through the session of the key test: four fixed addresses, no redirect, no cookies, no cache, and the key in a header.
- The page names a provider and a model. Main takes the exact model id from its own lists, but for a custom model, whose id the user typed.
- OpenAI, Gemini and OpenRouter are asked not to store the request. For Anthropic's Messages API no such field is sent.
- Our choice: OpenRouter is told to use only hosts that do not collect the data (`data_collection: "deny"`).

## Alternatives Considered

### Keep ADR 0019

- Pros: no study data leaves the PC
- Cons: the providers in the panel do nothing
- Why not: the owner wants them as in the original, for now

### A question before every send

- Pros: the user confirms each send
- Cons: differs from the original, which states what is sent beside the button
- Why not: the panel names the provider and the number of images before the send

## Consequences

### Positive

- Every listed provider works, as in the original.

### Negative

- Study pictures leave the PC and are handled under each provider's own terms.
- The user pays the provider for what is sent.

### Risks

- A picture can hold a name or number drawn into it. The warning rests on the file saying so, or not saying that it is free of such text.
- **Unknown**: how long each provider keeps what it receives.
