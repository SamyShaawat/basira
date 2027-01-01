# 0022. Patient details go into AI requests only when the user ticks the box

- Date: 2026-12-30
- Status: proposed
- Deciders: project owner

## Context

The original has the box "Include the patient's name, ID and birth date in AI requests", off by default. [ADR 0020](0020-cloud-providers-receive-study-images.md) says that Basira sends no names, identifiers or dates. The owner decided on 2026-12-29 that cloud providers work as in the original, for now, and issue #322 asks for the box.

## Decision

Basira has the box, off by default and kept with the settings. While it is ticked, the name, ID and birth date of the patient go with each analysis, chat question and summary, to a model on this PC and to a cloud provider. The panel says so before each of them.

Unlike the original, Basira never adds sex or age, ticked or not.

## Alternatives Considered

### Leave the box out

- Pros: the three can never be sent by a setting
- Cons: a recorded feature is missing
- Why not: the owner asked for it

### Only for a model on this PC

- Pros: they stay on the PC
- Cons: differs from the original
- Why not: the owner wants the providers as in the original, for now

## Consequences

### Positive

- Works as recorded.

### Negative

- With the box ticked and a cloud provider chosen, identified patient data leaves the PC.

### Risks

- The box stays ticked for the next study. The panel's line is there each time.
- Before use with any study of the institute, this needs the institute's approval, as ADR 0020 says.
