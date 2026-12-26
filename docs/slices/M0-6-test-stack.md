# M0-6 Local test stack

Issue #29, architecture spike S4. No screen changes.

## Scope

Run four development services on an internal Compose network with no published ports. Use a separate Orthanc with DICOMweb, a development Keycloak realm, PostgreSQL with pgvector, and a deterministic fake model over HTTP. Prepare images and Python wheels before the offline run. Only generated phantom data enters the stack. The owner deferred FHIR to the connector slice.

No sign-in flow, production credentials, patient sources, connector implementation, shipping images, or production deployment. This provides fixtures for SRC-03, STU-01, ORC-01 and NFR-PRIV-01. It does not complete their product tests.

## Impact and contracts

- New files under deploy/test-stack. No existing Compose files or stack callers. Linux CI runs the offline smoke check after preparation. The gate already checks every job in its needs list.
- tools/phantom/make_phantom.py stays unchanged. tools/ci/phantom_smoke.py already calls it. The new smoke check generates a study in a temporary directory, then streams it to the stack.
- No application API, IPC, MCP, generated contract or application schema changes. The disposable test database enables the vector extension. No production migration.
- The test-only fake accepts POST /generate with JSON containing a synthetic prompt. It returns a fixed answer without logging input. Invalid input returns 400 and unknown paths return 404.

## Verification plan

- Validate Compose configuration, no published ports and internal networking. Use a unique project per test and remove only its own containers and volumes on exit.
- Check OIDC discovery against the synthetic realm issuer, a known vector distance in PostgreSQL, and valid, invalid and unknown fake model requests. Run the probes inside the network without a system proxy.
- Upload all 160 synthetic instances, compare QIDO study and series identities with the generator and retrieve one instance through WADO for pixel comparison. This is fixture coverage for PT-46. Connector errors and timeouts come later.
- Break each guard, observe failures and restore. Run the existing gates and Linux CI. Record only actual results.

## Plan review

Independent review by a fresh agent.

| Finding | Decision | Reason |
|---|---|---|
| Host setup could still fetch dependencies | Fixed | Prepare first. Run with pulls and builds disabled and verify the sole internal network on all four containers |
| A partial upload could pass | Fixed | Compare every QIDO instance UID with both generated series |
| Invalid prompts and logging need checks | Fixed | Test malformed JSON and missing, empty and non-string prompts. Check a marker is absent from logs. Bound readiness waits and clean up on failure |

## Run

From the root with Docker Compose and Python 3.12. Prepare once with network access.

```bash
docker compose -f deploy/test-stack/compose.yaml pull
uv run --no-project --with-requirements tools/ci/requirements.txt python -c 'import numpy, pydicom'
```

Then run offline.

```bash
uv run --offline --no-project --with-requirements tools/ci/requirements.txt python deploy/test-stack/smoke.py
```

Each invocation creates an isolated project, generates a fresh study, runs the checks and removes its own containers and volumes. No host ports are published. Only use synthetic data. Orthanc has authentication disabled, PostgreSQL trusts its isolated clients and Keycloak runs in development mode. None of these settings is for deployment.

Orthanc (GPLv3+) and the DICOMweb plugin (AGPLv3) run as a separate, unmodified test service. Keycloak (Apache-2.0), PostgreSQL and pgvector (PostgreSQL Licence) and Python (PSF Licence) are development tools. The test images are never shipped.
