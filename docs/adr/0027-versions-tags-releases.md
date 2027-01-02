# 0027. Versions, tags and releases

- Date: 2027-01-02
- Status: proposed
- Deciders: project owner

## Context

Installers need a version, and publishing needs the owner's OK each time. Until now the version was 0.0.0 and nothing was released.

## Decision

The version is the one in `apps/desktop/package.json`, in semantic versioning, starting at 0.1.0. A tag `v<version>` on `dev` makes a **draft** GitHub release with both installers and `SHA256SUMS.txt`; only the owner publishes it. A version `0.x` or with a suffix is a pre-release.

The release workflow refuses a tag that differs from the version or is not on `dev`. Its notes are `TERMS.txt`, the unsigned warning and the summary that opens the CHANGELOG section of that version (the whole section if it has none), or `Unreleased` while there is no such section. Run by hand, it does everything except create the release.

## Alternatives Considered

### A release for every merge

- Pros: No step by hand.
- Cons: Publishes without the owner's OK.
- Why not: The owner approves each release.

### Version from the git tag

- Pros: One place less to edit.
- Cons: The About tab and local builds would not know it without git.
- Why not: The package file is already what the application shows.

## Consequences

### Positive

- One number names the installers, the About tab, the tag and the release.

### Negative

- A release needs a pull request that sets the version and dates the CHANGELOG section.

### Risks

- The draft is built from the tagged commit; nothing checks again that `gate` was green on it.
