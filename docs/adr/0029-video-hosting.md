# 0029. Videos are kept on releases and served by GitHub Pages

- Date: 2027-01-02
- Status: proposed
- Deciders: project owner

## Context

14 chapter videos of about 40 minutes together, at 1080p, plus a full video of about 38 minutes, must play and seek in the browser, with captions, for free. At 3 Mbit/s the chapters are about 900 MB and the full video about 850 MB. Large files must not enter the Git history.

Checked on 2027-01-02:

- **Verified** (GitHub documentation): a [Pages site](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) may be at most 1 GB, has a soft limit of 100 GB of traffic a month, and a deployment times out after 10 minutes. The limit of 10 builds an hour does not apply to a workflow of one's own.
- **Verified** (GitHub documentation): a [release](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases) holds up to 1000 files, each under 2 GiB, with no limit on total size or traffic. Git itself refuses files over 100 MiB.
- **Verified** (`curl` against our release 0.1.0): a release file redirects to a signed address that expires, answers a range request with 206, and is sent as `application/octet-stream` with `Content-Disposition: attachment` and no CORS header.
- **Verified** (`curl` against our site): Pages answers range requests with 206 and `Accept-Ranges: bytes`, and sends `Access-Control-Allow-Origin: *`.
- **Assumption:** Pages sends `.mp4` as `video/mp4` and `.vtt` as `text/vtt`. No such file is published yet.

## Decision

The videos, posters and caption files are files of a release tagged `videos-<number>`, and the build of the website copies them into the site, which serves them. All videos in the built site stay under 800 MB: the chapters first; the full video is on the page only if it fits too, and is otherwise a download from the release.

## Alternatives Considered

### The player loads the files from the release

- Pros: No size or traffic limit; no build step.
- Cons: The wrong content type, sent as an attachment, by an address that expires; without CORS a browser does not load captions from it.
- Why not: Captions cannot work, and playing rests on a browser guessing the type.

### The files in the repository

- Pros: Nothing to fetch at build time.
- Cons: Every new recording stays in the history for good.
- Why not: The owner's rule, and the repository would pass 1 GB.

### A video service

- Pros: Adapts the quality to the connection; no limits of ours.
- Cons: Visitors are counted and shown advertising by another host.
- Why not: The site asks no other host for anything.

### Segmented streaming (HLS) on Pages

- Pros: Adapts the quality.
- Cons: Larger in total, and needs a player library outside Safari.
- Why not: Nothing is gained within 1 GB.

## The build step (to be built with the first videos)

In `pages.yml`, before the site is built:

```bash
gh release download videos-1 --repo "$GITHUB_REPOSITORY" --dir website/public/videos
du -cb website/public/videos/*.mp4 | awk 'END { exit $1 > 800e6 }'
```

The tag is named in the workflow, so that a new recording is a pull request: the new tag, and the lengths and sizes in `chapters.json`. The release is published with "Set as the latest release" off. The website's release script already skips tags that begin with `videos-`. `website/public/videos/` is added to `.gitignore`.

## Consequences

### Positive

- The same origin: playing, seeking and captions work as on any web server.
- Nothing large in the Git history, and an old recording can be put back by its tag.

### Negative

- The encoding has a budget. For both the chapters and the full video to fit, about 1.3 Mbit/s on average; chapters alone, about 2.6 Mbit/s.
- Each deployment downloads all videos.

### Risks

- Traffic: 100 GB a month is about 220 visitors who watch every chapter once at 450 MB. The limit is soft; GitHub may ask to reduce it.
- **Verified:** if the repository becomes private on the free plan, the site is unpublished, and with it the player. Release files of a private repository need a signed-in account (**Assumption**), so the downloads would stop too. To keep the site and the downloads public, they would have to move to a public repository of their own before the change. That is the owner's decision.
