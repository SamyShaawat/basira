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

A change comes with a test that fails without it. Every behaviour that a slice delivers gets an end-to-end test, error cases included. Use synthetic data from [tools/phantom](tools/phantom/README.md).

`pnpm gate` runs all gates of both applications on your machine. It needs what the [development guide](docs/guide/development.md) lists under Requirements. The scripts in `tools/ci` need Python 3.12 or newer and Git; the secret scan runs on Linux x64 and downloads gitleaks, and the phantom test needs `tools/ci/requirements.txt`.

CI runs on pull requests into `dev` only. Its `gate` check must pass before a merge.

## Licence

Basira is not open source: all rights are reserved, see [LICENSE](LICENSE). Ask the owner before you send a change.
