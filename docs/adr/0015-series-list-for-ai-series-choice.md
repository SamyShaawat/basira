# 0015. The series list may be sent to the on-site model for the AI series choice

- Date: 2026-12-26
- Status: accepted
- Deciders: project owner

## Context

The original offers "Let AI choose the series". That choice needs text about each series, while [ADR 0013](0013-desktop-renders-model-images.md) allowed only rendered images to be sent from a local study or sample. This record amends 0013.

## Decision

For "Let AI choose the series", the desktop may send the modality, series description and image count of each series to the on-site model, after showing them to the user.

## Alternatives Considered

### Leave the feature out

- Pros: only rendered images are ever sent
- Cons: a feature of the original is missing
- Why not: the owner allowed it for on-site models

### Choose by a local rule without a model

- Pros: nothing new leaves the PC
- Cons: a fixed rule cannot judge free-text descriptions
- Why not: it is not the recorded feature

## Consequences

### Positive

- The user can leave the choice of series to the model and still confirms it before any image is sent.

### Negative

- Text from the study, not only images, reaches the model.

### Risks

- Series descriptions are free text and can hold names; for local studies the user is warned.
