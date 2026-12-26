# 0003. Electron and Cornerstone3D for the desktop viewer

- Date: 2026-12-26
- Status: accepted
- Deciders: project owner

## Context

The desktop client needs 2D viewing, measurements, multiplanar reconstruction and compressed image formats on Windows and Linux. **Verified**: Cornerstone3D is MIT-licensed and provides measurement, MPR and codec support.

## Decision

The desktop application uses Electron, TypeScript, React and Cornerstone3D.

## Alternatives Considered

### Tauri

- Pros: small install
- Cons: **Verified** (Tauri documentation): web view rendering problems on Linux, most often with NVIDIA
- Why not: the rendering problems on Linux

### Own renderer

- Pros: full control
- Cons: all viewing, measurement and codec work is ours
- Why not: Cornerstone3D already provides it

### OHIF fork

- Pros: many features exist
- Cons: server-oriented web app
- Why not: see ADR 0001

## Consequences

### Positive

- One rendering engine on Windows and Linux.
- Less viewer code to write.

### Negative

- Large install size and memory use.
- Electron must be kept patched.

### Risks

- Loading through the `dicom:` protocol with workers and WASM under a strict CSP is an **Assumption** until spike S2.
- Package versions working together is an **Assumption** until M0.
