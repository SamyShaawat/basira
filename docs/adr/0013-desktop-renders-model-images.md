# 0013. The desktop renders every image sent to a model, and local studies can use AI

- Date: 2026-12-26
- Status: accepted, amended by [0015](0015-series-list-for-ai-series-choice.md)
- Deciders: project owner

## Context

The original offers AI on any folder, DICOMDIR media or sample, and the owner wants the same features with no cloud. Local files are only on the PC. The "context used" panel must show what the model really received.

## Decision

The desktop renders every image sent to a model, for source and local studies. For local studies and samples only those images are sent from the study, to the on-site orchestrator, which keeps nothing but an audit entry.

## Alternatives Considered

### Server renders source studies, desktop renders local ones

- Pros: the server knows the pixels of a source study match the reference
- Cons: two renderers that can differ from each other and from the screen; server-side decoding of every supported transfer syntax
- Why not: two paths are harder to keep truthful and to test

### No AI on local files

- Pros: no file content leaves the PC
- Cons: a feature of the original is missing
- Why not: the owner asked for the same features

## Consequences

### Positive

- One renderer: the context panel shows the very images sent.
- No server-side decoding for the model path.

### Negative

- The server cannot verify that received pixels match the referenced instance.
- Conversation, observations and summary of a local study are lost when the session ends.

### Risks

- An altered desktop could attach wrong images to a study it is already allowed to see.
- Names burned into pixels reach the on-site model.
