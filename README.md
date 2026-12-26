# AI DICOM Reader (working title)

A DICOM imaging product in planning: a desktop viewer for Linux and Windows, to be joined to central servers in a national institute's data centre, where an AI orchestrator queries the institute's own systems. The institute's data stays in those systems and the developers have no access to it. Another vendor uses the name "AI DICOM Reader", so the product needs a different name before any release.

> **Not for diagnostic use.** This is not a medical device.

## Status

Planning for the desktop viewer is complete. There is no application code yet. The repository holds documents, a synthetic test data generator and repository checks.

## Planned capabilities

- Open local DICOM files and keep a study library.
- View images in 2D and in three planes, and take measurements.
- An AI orchestrator using retrieval-augmented generation (RAG) and MCP, running inside the data centre on an on-site GPU.
- Central servers that query the institute's systems. Their architecture is planned and not written yet.

The current documents describe the desktop viewer and its AI, RAG and local MCP features; they do not yet describe the central servers.

## Repository layout

| Path | Content |
|---|---|
| `docs/` | Analysis, requirements, architecture, plan, test plan, workflow and benchmark screenshots |
| `tools/phantom/` | Generator of synthetic CT test data |
| `tools/ci/` | Scripts run by CI |
| `.github/` | CI workflow, issue forms and pull request template |

## Synthetic test data

From the project root, into a new directory outside the repository (needs [uv](https://docs.astral.sh/uv/)):

```bash
uv run --no-project --with pydicom --with numpy python tools/phantom/make_phantom.py <OUT>
```

Geometry and ground truth are in [tools/phantom/README.md](tools/phantom/README.md). Never commit DICOM files, generated ones included.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md). To report a security or data problem, follow [SECURITY.md](SECURITY.md).

## Documentation

Start at the [documentation index](docs/README.md). Changes are recorded in [CHANGELOG.md](CHANGELOG.md).

## Licence

No licence has been granted; all rights reserved.
