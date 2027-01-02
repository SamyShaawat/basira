# W-16: deployment of the website

Issue #368.

## Scope

`.github/workflows/pages.yml` builds the website and publishes it to `https://samyshaawat.github.io/basira/` with GitHub Pages.

- It runs on a push to `dev` that changes the website, the README pictures, the logo, the lockfile or the workflow, when a release is published or edited, and by hand. Never on a pull request.
- The build job can only read. It checks the types, runs the website tests, writes the release data and builds.
- The deploy job may only write Pages and prove who it is. It then asks the live address for the notice.
- No secrets. The release list is read with the run's own token.

## Release data

`website/scripts/release.ts` turns GitHub's list of releases into `release.json`. Drafts are ignored. The newest stable release counts, or the newest pre-release while there is none. A release must carry `Basira-<version>-windows-x64.exe`, `Basira-<version>-linux-amd64.deb` and `SHA256SUMS.txt`, else the build fails and names the file. Without a release the data stays `null`.

## Settings of the repository

Both were made on 2027-01-02:

- Settings > Pages > Source: GitHub Actions.
- The environment `github-pages` allows the branch `dev` and the tags `v*`. A run for a release runs on its tag.

## Code review

The workflow, the release script and its tests were read on 2027-01-02. No fault found.

## Also

The test of the first load of Home counted the pictures further down only when they happened to be in. It now waits for them: 378 KB, under the limit of 600 KB.

## Tests

`website/tests/release.spec.ts` gives the script sample answers; no network.

## Results

- Website tests: 43 passed, 6 of them for the script. `astro check`: 0 errors.
- Seen to fail: drafts counted, stable not preferred, oldest taken, no "no release" case, a missing file, another address, an empty file, a tag that is no version, an answer of another shape, a command that prints nothing.
- The command run on the repository's real release list, which was empty on 2027-01-02: `null`.

- Not run: the workflow itself has still not run. `actionlint` was not at hand; the YAML was only parsed.
