# Contributing

The full delivery pipeline and its gates are in [docs/process/workflow.md](docs/process/workflow.md). This page covers the basics.

## Branches

Branch from an up-to-date `dev`. Name the branch `<type>/<short-name>`, for example `docs/server-architecture` or `chore/repo-foundation`. Application slices use `slice/NN-<name>`.

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org/): `feat(viewer): ...`, `fix(core): ...`, `docs: ...`, `test: ...`, `chore: ...`, `ci: ...`.

## Pull requests

- One task per pull request, targeting `dev`.
- Link its issue with `Closes #N`.
- Describe it clearly: what changed, why, requirement IDs, how it was checked and what was not tested.
- After the merge, delete the branch on the remote and locally.

## Data

**No real patient data, ever**: not in files, tests, screenshots, logs, issues or pull requests. No institute hostnames, addresses or credentials either. See [SECURITY.md](SECURITY.md).

## Tests

A change comes with a test that fails without it. Use synthetic data from [tools/phantom](tools/phantom/README.md). Application test commands will be added with the first application code. CI currently checks Markdown, relative links, the README layout and scripts, secrets, committed DICOM files and the phantom generator; the scripts are in `tools/ci`.
