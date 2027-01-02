# Page sources

The documentation pages are the files of `website/src/content/docs/docs/`. A page takes its text from a file of the repository by heading, so that each text is written once:

- `<!-- from: docs/guide/user-guide.md # Opening studies -->` shows that section. Without a heading, the whole file is shown, without its first line.
- `<!-- data: changelog -->` is made from data: `changelog`, `releases`, `release-line` and `third-party`.
- `[text](site:docs/settings/)` links to a page of the site.

The build fails on a heading that does not exist and on a link to something that has no page; links to `docs/adr/`, `.github/`, `services/`, `deploy/` and `tools/` stay as plain text. The files that pages may use are written out in `website/tests/sources.spec.ts`, and a new one is a decision: read it first for anything that is not for the public.

| Group | Pages | Text from |
|---|---|---|
| Getting started | What is Basira, Install on Windows, Install on Ubuntu, First start | README, user guide, own text |
| User guide | Opening studies, View and measure, Menus and keys, Settings, Files and storage, Signing in | User guide |
| AI assistance | AI overview, Models on your PC, Cloud providers and your own server, Analysis, Chat, summary and export | User guide, own text |
| Privacy and safety | What leaves your computer, Safe use and limits, Report a security problem | User guide, SECURITY.md, own text |
| Troubleshooting | Troubleshooting | Own text |
| Developers | Run from source, How Basira is built, Testing, Packaging and releases, Contributing | README, development guide, CONTRIBUTING.md, own text |
| Project | Roadmap, Changelog, Releases, Licence and terms, Acknowledgements | CHANGELOG.md, TERMS.txt, LICENSE, release data, licence lists; the roadmap is own text |

The roadmap page is written for the public from [roadmap.md](../planning/roadmap.md), without internal plan numbers: change both together.

## Not to be published

| File | Reason |
|---|---|
| `docs/analysis/original-app-analysis.md`, `recorded-evidence.md`, `reference-analysis.md`, `ui-inventory.md` | Internal study of another vendor's application and of the benchmark viewer |
| `docs/requirements/functional-requirements.md` | Internal requirements, many about one institute's servers and systems |
| `docs/architecture/system-architecture.md` (as a whole) | Describes institute systems, data and access rules. Only the parts named above, rewritten |
| `docs/planning/implementation-plan.md` | Internal plan of work |
| `docs/process/workflow.md` | Internal gates, reviews and approval rules |
| `docs/testing/parity-table.md`, `parity-test-plan.md` | Comparison with another vendor's application |
| `docs/testing/live-test.md` | Internal test record of particular machines |
| `docs/reference/ohif/` | Pictures of another project's viewer |
| `docs/wireframes/` | Design drafts, not the application |
| `docs/slices/` | Internal work records, some with results of security checks |
| `docs/screenshots/<slice>/` | Pictures for reviews; they can show an earlier state |
| `docs/adr/0002`, `0008` to `0011`, `0014`, `0017`, `0019` | About institute systems or decisions that later records replaced. Review each before any use |
| `docs/README.md` | Index of the internal documents |

## Where Basira keeps things

The table is in the user guide, under [Where the files are](../guide/user-guide.md#where-the-files-are). It was read from the code: the application's name is `Basira` (`productName` in `apps/desktop/package.json`) and no code moves Electron's folders. The package workflow looks at the Windows folder (`Local Storage` stays after removal); the others were not looked at.
