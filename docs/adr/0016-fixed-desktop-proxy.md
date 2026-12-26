# 0016. Allow a fixed desktop proxy and disable automatic discovery

- Date: 2026-12-26
- Status: accepted
- Deciders: project owner

## Context

**Verified** in Windows CI for M0-5. Chromium tried to retrieve a proxy script twice before the health call. These requests bypassed the application filter.

## Decision

Disable discovery and proxy scripts at startup. Main may use a single explicitly configured HTTP or HTTPS proxy for HTTPS to the approved origins. Keep loopback direct and the renderer isolated.

## Alternatives considered

Direct connections alone would exclude networks that require a proxy. Following automatic system settings would let discovery contact another host before sign-in.

## Consequences

**Verified** on Linux with a local proxy. A refused tunnel fails without a direct retry. **Unknown** for an institute deployment. IT must supply a fixed proxy if required and check that it can reach both origins. The proxy sees the destination hostname and port.
