# 0028. The website is an Astro and Starlight workspace in this repository

- Date: 2027-01-02
- Status: proposed
- Deciders: project owner

## Context

Students and people without programming knowledge need a page that shows what Basira is, offers the installers and explains how to use it. It must cost nothing, ask no other host for anything, and say the same as the application and the repository's documents.

## Decision

The website is the pnpm workspace `website/` of this repository, built with Astro and its Starlight documentation theme, and published on GitHub Pages from `dev`. Documentation pages take their text from the repository's files at build time. Design choices are in [design.md](../website/design.md).

## Alternatives Considered

### A repository of its own

- Pros: Its own history; could stay public while the sources are private.
- Cons: Texts, labels, colours and pictures would be copied and drift apart; a change of the application and of its page would be two pull requests.
- Why not: One source for each fact.

### Plain HTML, or a general framework with its own documentation pages

- Pros: Fewer dependencies, or more freedom.
- Cons: Search, navigation, contents lists and accessible themes of the documentation would be written by hand.
- Why not: Starlight has them, and Astro sends pages that work without scripts.

### A wiki or a documentation service

- Pros: Nothing to build.
- Cons: Another host, another design, and no check against the code.
- Why not: The site must ask no other host for anything.

## Consequences

### Positive

- One pull request changes the application, its documents and its pages, and CI checks them together.
- The pages are static; there is no server to keep.

### Negative

- The repository and CI carry the website's dependencies.

### Risks

- **Verified:** on GitHub's free plan, a published Pages site is unpublished when its repository becomes private ([GitHub documentation](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility)). See [0029](0029-video-hosting.md).
