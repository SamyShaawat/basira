# W-12: download page, guides and project pages

Issues #364 (download), #365 (user guide), #366 (installation guides) and #367 (developer and project pages).

## Scope

- Documentation pages in seven groups: Getting started, User guide, AI assistance, Privacy and safety, Troubleshooting, Developers and Project.
- Each text is written once. A page takes sections of the user guide, the development guide, the README, CONTRIBUTING, SECURITY, TERMS and LICENSE at build time (`website/src/loaders/`), and its links become links between pages. See [page sources](../website/page-sources.md).
- Roadmap, changelog, releases, licence and terms, security reporting and acknowledgements are pages of the site.
- The download page shows version, date, size and SHA-256 checksum of each installer, with release notes and installation guides. The system of the visitor is chosen for the button; both are always listed.
- Every documentation page says under its title that Basira is not for diagnosis.

## If GitHub does not answer

The site is static: releases are read while it is built. If the list of releases or a checksum file cannot be read, the build fails and the published site stays as it was. A visitor never sees that state.

## Not done

- **Pictures of the Windows installation.** They need a real Windows 11. Their places are comments `PICTURE from real Windows` in `install-windows.md`. Issue #366 stays open for them.
- **The graphical installation on Ubuntu** has not been tried on a real desktop; the page says so.
- **#364** asks for a clear text if GitHub does not answer: see above.

## Tests

`pnpm --filter website test:site`: 57 tests in Chromium, once on the site as it is and once built with sample data of a release.

| Behaviour | Seen to fail with |
|---|---|
| A missing heading, page or data stops the build | each check removed |
| A section ends at its next heading, not at a `#` in code | code blocks not recognised |
| Links between sections and `site:` links become links between pages | each rewrite removed |
| Pages use only the allowed files | a page taking another file |
| The settings page lists every setting of the user guide | another section taken |
| Notice under the title of every documentation page | the notice removed |
| Changelog in short; releases, earlier ones too, or none | the developer list shown; earlier ones left out; the text removed |
| Acknowledgements name packages and decoders; licence and terms | the table or the text removed |
| Checksum shown, and needed; a failed download of the sums stops the build | each removed |
| Installation guide link on the download page | another address |
| No link into the repository except a released file | a navigation link to a file on GitHub |

## Pictures

[Screenshots](../screenshots/W-12/) of the new kinds of page.
