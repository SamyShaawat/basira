# Architecture decision records

One file per decision. The current design is in [system-architecture.md](../architecture/system-architecture.md).

| ADR | Title | Status | Date |
|---|---|---|---|
| [0001](0001-independent-build-ohif-benchmark.md) | Build independently, with OHIF as the viewer benchmark | accepted | 2026-12-26 |
| [0002](0002-desktop-client-central-servers.md) | Desktop client with central servers instead of a web app | accepted | 2026-12-26 |
| [0003](0003-electron-cornerstone3d.md) | Electron and Cornerstone3D for the desktop viewer | accepted | 2026-12-26 |
| [0004](0004-single-python-orchestrator.md) | One Python orchestrator service instead of microservices | accepted | 2026-12-26 |
| [0005](0005-postgresql-pgvector.md) | PostgreSQL with pgvector as store, search index and job queue | accepted | 2026-12-26 |
| [0006](0006-mcp-for-ai-rest-for-viewer.md) | MCP tools for the AI, REST for the viewer | accepted | 2026-12-26 |
| [0007](0007-signed-scope-outside-model.md) | Signed user and patient scope outside the model | accepted | 2026-12-26 |
| [0008](0008-on-site-models-only.md) | On-site models only, behind an OpenAI-compatible endpoint | accepted, amended by [0014](0014-local-ollama-and-optional-cloud-providers.md), [0017](0017-cloud-ai-on-by-default.md), [0019](0019-no-study-data-to-ai-providers.md) and [0020](0020-cloud-providers-receive-study-images.md) | 2026-12-26 |
| [0009](0009-query-sources-live.md) | Query sources live, keep no permanent copy | accepted | 2026-12-26 |
| [0010](0010-exact-patient-identifier-linking.md) | Link patients across systems by exact identifier and issuer only | accepted | 2026-12-26 |
| [0011](0011-disable-sources-without-user-permissions.md) | Keep sources without per-user permissions disabled | accepted | 2026-12-26 |
| [0012](0012-monorepo-generated-contracts.md) | Monorepo with generated API contracts | accepted | 2026-12-26 |
| [0013](0013-desktop-renders-model-images.md) | The desktop renders every image sent to a model; local studies can use AI | accepted, amended by [0015](0015-series-list-for-ai-series-choice.md) | 2026-12-26 |
| [0014](0014-local-ollama-and-optional-cloud-providers.md) | Local Ollama and optional cloud providers behind one provider interface | accepted, amended by [0017](0017-cloud-ai-on-by-default.md), [0019](0019-no-study-data-to-ai-providers.md) and [0020](0020-cloud-providers-receive-study-images.md) | 2026-12-26 |
| [0015](0015-series-list-for-ai-series-choice.md) | The series list may be sent to the on-site model for the AI series choice | accepted, amended by [0025](0025-series-list-may-go-to-the-chosen-provider.md) | 2026-12-26 |
| [0016](0016-fixed-desktop-proxy.md) | Fixed desktop proxy without automatic discovery | accepted | 2026-12-26 |
| [0017](0017-cloud-ai-on-by-default.md) | Cloud AI providers are on by default, institute studies included | superseded by [0019](0019-no-study-data-to-ai-providers.md) for study data | 2026-12-26 |
| [0018](0018-models-update-themselves.md) | AI models keep themselves up to date | accepted | 2026-12-27 |
| [0019](0019-no-study-data-to-ai-providers.md) | No study data goes to a cloud AI provider | superseded by [0020](0020-cloud-providers-receive-study-images.md) | 2026-12-28 |
| [0020](0020-cloud-providers-receive-study-images.md) | Cloud providers receive study images, for now | accepted, amended by [0025](0025-series-list-may-go-to-the-chosen-provider.md) | 2026-12-29 |
| [0021](0021-series-list-to-a-model-on-this-pc.md) | The series list may go to a model on this PC | superseded by [0025](0025-series-list-may-go-to-the-chosen-provider.md) | 2026-12-30 |
| [0022](0022-patient-details-when-ticked.md) | Patient details go into AI requests only when the user ticks the box | proposed | 2026-12-30 |
| [0023](0023-own-server-as-custom-provider.md) | The Custom provider reaches only this PC and private networks | superseded by [0024](0024-custom-provider-any-address-and-key.md) | 2026-12-30 |
| [0024](0024-custom-provider-any-address-and-key.md) | The Custom provider takes any https address and a key | accepted | 2027-01-01 |
| [0025](0025-series-list-may-go-to-the-chosen-provider.md) | The series list may go to the chosen provider | accepted | 2027-01-01 |
| [0026](0026-packaging.md) | Installers and what stays after removal | proposed | 2027-01-02 |
| [0027](0027-versions-tags-releases.md) | Versions, tags and releases | proposed | 2027-01-02 |
| [0028](0028-website-workspace.md) | The website is an Astro and Starlight workspace in this repository | proposed | 2027-01-02 |
| [0029](0029-video-hosting.md) | Videos are kept on releases and served by GitHub Pages | proposed | 2027-01-02 |

## How to add one

1. Copy [template.md](template.md) to `NNNN-short-title.md` with the next number.
2. Keep it readable in two minutes. Label claims **Verified**, **Assumption** or **Unknown**.
3. Set the status to `proposed`, and to `accepted` when the owner approves.
4. Add a row to the table above.

Do not rewrite an accepted record. Write a new one and set the old status to `superseded by NNNN`.
