# AI DICOM Reader (working title)

A DICOM imaging product in planning: a desktop application for Windows and Linux, joined to servers in a national institute's data centre, where an AI orchestrator queries the institute's own systems with models that run only there. The institute's data stays in those systems and the developers have no access to it. Another vendor uses the name "AI DICOM Reader", so the product needs a different name before any release.

> **Not for diagnostic use.** This is not a medical device.

## Status

The design is written. Two skeletons exist, a desktop application with a blank window and a server with a health call; there are no features yet. The repository also holds documents, a synthetic test data generator and repository checks.

## Planned capabilities

- Sign in with the institute's identity, search studies in its imaging system and open them; open local files for the session.
- View images in 2D and in three planes, and take measurements.
- An AI orchestrator using retrieval-augmented generation (RAG) and MCP: search guidelines, search reports and studies, draft reports and run image AI models, on an on-site GPU.
- Audit of access and AI actions, and offline installation.

The first release matches the features that an existing Windows product publishes ([analysis](docs/analysis/original-app-analysis.md)), with our own code, name and design; the orchestrator functions with retrieval and further tools follow. See the [implementation plan](docs/planning/implementation-plan.md).

## Repository layout

| Path | Content |
|---|---|
| `apps/desktop/` | Desktop application (skeleton) |
| [`services/orchestrator/`](services/orchestrator/README.md) | Server (skeleton) |
| `packages/contracts/` | OpenAPI description and the TypeScript types generated from it |
| `docs/` | Analysis, requirements, architecture, plan, test plan, workflow and benchmark screenshots |
| `tools/phantom/` | Generator of synthetic CT test data |
| `tools/ci/` | Scripts run by CI |
| `.github/` | CI workflow, issue forms and pull request template |

The folder `deploy/` is created when its first code lands.

## Synthetic test data

From the project root, into a new directory outside the repository (needs [uv](https://docs.astral.sh/uv/)):

```bash
uv run --no-project --with pydicom --with numpy python tools/phantom/make_phantom.py <OUT>
```

Geometry and ground truth are in [tools/phantom/README.md](tools/phantom/README.md). Never commit DICOM files, generated ones included.

## Develop

Desktop application and API types; the server has [its own commands](services/orchestrator/README.md). Needs Node 24 or newer and pnpm 10.28.2. From the project root:

```bash
pnpm install     # also downloads Electron
pnpm dev         # run with reload
pnpm lint
pnpm typecheck
pnpm test        # unit tests
pnpm build
pnpm e2e         # builds, then opens the app for a launch test
pnpm contracts:generate  # after an API change (needs uv)
pnpm contracts:check     # fails if packages/contracts differs from the server
```

On Ubuntu, Electron can fail to start its sandbox; see the [skeleton notes](docs/slices/M0-1-desktop-skeleton.md#linux-sandbox).

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md). To report a security or data problem, follow [SECURITY.md](SECURITY.md).

## Documentation

Start at the [documentation index](docs/README.md). Changes are recorded in [CHANGELOG.md](CHANGELOG.md).

## Licence

No licence has been granted; all rights reserved.
