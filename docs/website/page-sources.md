# Page sources

The pages of the website, and the file and section each one is made from. "New" means that no file covers it yet. The features behind the pages are in [feature-matrix.md](feature-matrix.md).

In the tables, UG is [user-guide.md](../guide/user-guide.md), DG is [development.md](../guide/development.md), SA is [system-architecture.md](../architecture/system-architecture.md) and README is the [root README](../../README.md). A source that names institute servers, data sources or a test machine is rewritten for the public page, not copied.

## Getting Started

| Page | Source |
|---|---|
| What is Basira? | README, "What it does" |
| System requirements | New. DG "Requirements" covers only building from source |
| Download | New. The website offers the installers of the latest release |
| Windows installation | New; DG "Packaging". The installer is published with each release |
| Linux installation | New; DG "Packaging". The package is published with each release |
| First launch | UG "Guided tour" and "Help" |
| Quick start | README "Quick start" (from source only); the part with the sample study is new |
| Updating | New; ADR 0026. A newer installer run over the old one; no automatic updates |
| Uninstalling | New; ADR 0026. Removal keeps the user data folder |

## User Guide

| Page | Source |
|---|---|
| Application overview | UG "Side panels", "Menus and keys" |
| Guided tour | UG "Guided tour" |
| Opening studies | UG "Opening studies" |
| DICOM viewer | UG "Viewing" |
| Study navigation | UG "Side panels"; the rest is new |
| Series navigation | UG "Side panels" |
| Image navigation | UG "Viewing" |
| Window and contrast controls | UG "Tools" |
| Zoom and pan | UG "Tools" |
| Measurements | UG "Measuring" |
| Keyboard shortcuts | UG "Menus and keys" |
| Settings | UG "Settings" |
| Themes | UG "Settings"; the rest is new |
| File and storage locations | UG "What is kept, and where", and the table below |

## AI Assistance

| Page | Source |
|---|---|
| AI overview | UG "Analyze panel and cloud providers" |
| Local versus cloud AI | README "AI providers and privacy", UG "What leaves this computer" |
| Ollama installation | UG "Local AI models"; the installation steps are new |
| Local model configuration | UG "Local AI models" |
| OpenAI, Gemini, Claude, OpenRouter configuration (four pages) | UG "Analyze panel and cloud providers"; how to get a key is new |
| Custom models | UG "Analyze panel and cloud providers" and "Settings" |
| Image analysis | UG "Analysis" |
| Analysis modes | UG "Analysis" |
| Study chat | UG "Chat" |
| Summary generation | UG "Summary" |
| Document exports | UG "Summary" |
| AI limitations | New |

## Privacy and Safety

| Page | Source |
|---|---|
| Non-diagnostic disclaimer | New. The notice of the application, quoted |
| Educational and reference use | README "What it does"; the rest is new |
| Synthetic data | UG "Opening studies", [CONTRIBUTING.md](../../CONTRIBUTING.md) "Data" |
| Data handling | UG "What is kept, and where" |
| Local processing | README "AI providers and privacy" |
| Cloud processing | UG "What leaves this computer" |
| API key security | UG "Analyze panel and cloud providers" and "Settings" |
| Patient information sharing | README "AI providers and privacy", UG "What leaves this computer" |
| Known limitations | UG "Not built yet"; the rest is new |
| Security reporting | [SECURITY.md](../../SECURITY.md) "Reporting a vulnerability" |

## Troubleshooting

| Page | Source |
|---|---|
| Download | New |
| Installation | New |
| Windows security warnings | New |
| Application startup | DG "Ubuntu", "Environment variables" |
| Study loading | UG "Opening studies" |
| Display | New |
| Local AI connection | UG "Local AI models" |
| Cloud AI connection | UG "Analyze panel and cloud providers" |
| Model configuration | UG "Analysis" and "Settings" |
| Export | UG "Summary" |
| FAQ | New |

The error messages and the way on from each are rows of the feature matrix.

## Developer Documentation

| Page | Source |
|---|---|
| Development environment | DG "Requirements", "Run" |
| Repository structure | DG "Repository layout" |
| System architecture | SA sections 3 and 5, rewritten for the public |
| Electron architecture | SA section 4 |
| Security boundaries | SA section 4, [ADR 0016](../adr/0016-fixed-desktop-proxy.md) |
| Orchestrator | DG "Server", rewritten for the public |
| API contracts | DG "Contracts" |
| ADRs | [adr/](../adr/README.md), only after each record is reviewed (see below) |
| Testing | DG "Checks", "End-to-end tests", "Synthetic test data" |
| Building from source | README "Quick start", DG "Run" |
| Packaging | New. Nothing is built |
| Release process | New |
| Contributing | [CONTRIBUTING.md](../../CONTRIBUTING.md) |

## Project

| Page | Source |
|---|---|
| Roadmap | [roadmap.md](../planning/roadmap.md), reworded: no internal plan numbers or third-party comparison |
| Changelog | [CHANGELOG.md](../../CHANGELOG.md), after a review of its wording |
| Releases | New. The repository's Releases page |
| License | [LICENSE](../../LICENSE) |
| Acknowledgments | New |

Pictures for the pages can come from [screenshots/readme/](../screenshots/readme/), which the application makes from synthetic data.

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

Read from the code. The application's name is `Basira` (`productName` in `apps/desktop/package.json`), and no code moves Electron's folders, so its user data folder is `%APPDATA%\Basira` on Windows and `~/.config/Basira` on Linux (`$XDG_CONFIG_HOME/Basira` if that is set). The package workflow looks at the Windows folder (`Local Storage` stays after removal); the others were not looked at: the tests give the application a folder of their own.

"Chosen by" says who decides the place: the application, the user, or another program.

| What | Chosen by | Windows | Linux |
|---|---|---|---|
| Settings and theme | Application (browser storage of the window) | In `%APPDATA%\Basira`, folder `Local Storage` | In `~/.config/Basira`, folder `Local Storage` |
| API keys, sealed by the system | Application | `%APPDATA%\Basira\provider-keys.json` | `~/.config/Basira/provider-keys.json`; without a protected key store, memory only |
| Model lists of the providers | Application | `%APPDATA%\Basira\provider-models.json` | `~/.config/Basira/provider-models.json` |
| Recent studies | Application | Memory only | Memory only |
| Sign-in tokens | Application | Memory only | Memory only |
| Sample studies | Application | Memory only | Memory only |
| Logs | Application writes none | Not known (what Electron itself may write) | Not known |
| Temporary files | Application: an export is first written beside the chosen file as `<name>.<random>.part` | The folder the user chose | The folder the user chose |
| Caches | Electron | In `%APPDATA%\Basira`; exact folders not known | In `~/.config/Basira`; exact folders not known |
| Ollama models | Ollama | Not known from this code | Not known from this code |
| Exported summaries | User, in the save window; suggested name `imaging_summary` and the format's ending | Not known (the window's first folder is the system's) | Not known |
| DICOM studies | User; read where they are, not copied or changed | Where they are | Where they are |
| Program files | User, in the Windows wizard; the system on Linux | The chosen folder; by default `%LOCALAPPDATA%\Programs\Basira` (not seen) | `/opt/Basira` |
| Installer download | User or browser | Not known | Not known |
| Launcher entry (only when run from source with `pnpm dev`) | Application | None | `~/.local/share/applications/`, see DG "Linux launcher files" |
