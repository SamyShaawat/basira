# W-16: deployment of the website

Issue #368.

## Scope

`.github/workflows/pages.yml` builds the website and publishes it to `https://samyshaawat.github.io/basira/` with GitHub Pages.

- It runs on a push to `dev` that changes the website, the README pictures, the logo, the lockfile or the workflow, and by hand. Never on a pull request.
- When a release is published or edited, a small job starts the same workflow on `dev`; it may only start workflows (`actions: write`). Build and deploy do not run in the release's own run.
- The build job can only read. It checks the types, runs the website tests, writes the release data and builds.
- The deploy job may only write Pages and prove who it is. It then asks the live address for the notice and, with a release, asks the download page for its Windows installer, for up to about two minutes.
- No secrets. The release list is read with the run's own token.

## Release data

`website/scripts/release.ts` turns GitHub's list of releases into `release.json`. Drafts are ignored. The newest stable release counts, or the newest pre-release while there is none. A release must carry `Basira-<version>-windows-x64.exe`, `Basira-<version>-linux-amd64.deb` and `SHA256SUMS.txt`, else the build fails and names the file. Without a release the data stays `null`.

## Settings of the repository

- Settings > Pages > Source: GitHub Actions (set on 2027-01-02).
- The environment `github-pages` allows only the branch `dev`. The tag rule `v*`, set on 2027-01-02, is not needed any more and is removed.

## Release runs were not published (#406)

The run for the release 0.1.0 built the pages with 0.1.0 and reported success, but the live site kept the old pages. GitHub Pages silently drops the deployment of a `release` run on a commit that was deployed before ([actions/deploy-pages#383](https://github.com/actions/deploy-pages/issues/383), open and measured by several people). A run started by hand on the same commit is deployed. The release's run therefore only starts the workflow on `dev`, and the check of the live address now asks for what was built.

A release run takes the workflow file from the release's tag. Editing the release 0.1.0, tagged before this change, still runs the old file; its deploy is then refused for the tag.

| Run | Started by | Result |
|---|---|---|
| 53254715179 | push | deployed |
| 53260845979 | push | deployed |
| 53261602420 | release | dropped: success reported, live site unchanged |
| 53262084010 | by hand, same commit `e995392` | deployed: the live site offers 0.1.0 |

## Code review

The workflow, the release script and its tests were read on 2027-01-02. No fault found. The first release run then showed the fault above.

## Also

The test of the first load of Home counted the pictures further down only when they happened to be in. It now waits for them: 378 KB, under the limit of 600 KB.

## Tests

`website/tests/release.spec.ts` gives the script sample answers; no network.

## Results

- Website tests: 43 passed, 6 of them for the script. `astro check`: 0 errors.
- Seen to fail: drafts counted, stable not preferred, oldest taken, no "no release" case, a missing file, another address, an empty file, a tag that is no version, an answer of another shape, a command that prints nothing.
- The command run on the repository's real release list, which was empty on 2027-01-02: `null`.

- For #406: the YAML parses. The shell of the live check was run against the live site: it passed with 0.1.0 and with no release, and failed with a wrong version (9.9.9). The job that starts the workflow was not run. `actionlint` was not at hand.
