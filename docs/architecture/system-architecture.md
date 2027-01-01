# System architecture

Status: approved by the owner on 2026-12-26. Milestone M0 may start.

Date: 2026-12-26. Product name: Basira.

Labels: **Verified** (read in a primary source, named), **Assumption**, **Unknown**. Everything about how the future system behaves is design, not observation.

## 1. Decision summary

A desktop viewer on staff PCs and an AI orchestrator on servers inside the institute's data centre. The institute's data stays in its systems; the software retrieves it by queries through read-only connectors. AI models run on the institute's GPU by default, or with Ollama on the user's PC. No study data goes to a cloud AI provider; the provider settings send only a key test and a model list request ([ADR 0019](../adr/0019-no-study-data-to-ai-providers.md)). No telemetry and no other outbound internet.

| Part | Choice |
|---|---|
| Desktop | Electron 45, TypeScript, React 19, electron-vite 6, Cornerstone3D 5.29 |
| Orchestrator | One Python service (modular monolith), FastAPI |
| Connectors | Python MCP servers: imaging, reports, guidelines, image AI |
| Store | PostgreSQL with pgvector; job queue in the same database |
| Model serving | OpenAI-compatible endpoint on the GPU server; vLLM is the candidate |
| Sign-in | OpenID Connect with the institute's identity provider; Keycloak in development only |
| Deployment | Docker Compose, signed offline bundle |
| Repository | Monorepo |

Release v1.0 (M0 to M5) is the published feature set of the original, with on-site models in place of cloud providers and API keys, plus sign-in, study search and MPR, on synthetic data only. The published features of the original are **Verified (published)**, not tested ([Microsoft Store listing](https://apps.microsoft.com/detail/9NXS0T26ZDN5) and [vendor product page](https://bytesweavers.tech/ai-dicom-reader/)).

The developers have no access to institute data. Development and CI use synthetic data and a local test stack.

**v1.0 (M0 to M5) is for synthetic data only. Real patient data needs M10 and the approval of the institute.**

The system still keeps patient-linked records of its own inside the data centre (section 9). The institute sets their retention.

## 2. Technology comparison

| Question | Chosen | Alternative | Why |
|---|---|---|---|
| Client | Electron | Web viewer; Tauri | Owner chose a desktop app. **Verified** (v2.tauri.app/develop/debug/linux-graphics/): Tauri's web view has rendering problems on Linux, most often with NVIDIA |
| Rendering | Cornerstone3D | Own renderer; OHIF fork | **Verified**: MIT, measurement, MPR and codec support exist. Fit of an OHIF fork is a judgement |
| Server language | Python | Node, Java | Image AI and model tooling are Python (**Assumption**: one language is enough for API and jobs) |
| Services | One orchestrator | Many microservices | Small team, one deployment, simpler authorization |
| Vector store | pgvector | Separate vector database | One database to secure and back up |
| Queue | PostgreSQL | Redis, RabbitMQ | No extra service; low job rate (**Assumption**) |
| AI access to data | MCP tools | Direct function calls | Allowlisted, typed, auditable boundary; connectors can be replaced |

**Verified** (npm registry, releases.electronjs.org): the desktop package versions exist; Electron 45.8.2 bundles Node 24.24.0. **Verified** (pypi.org): `mcp` 2.4.1 (MIT), `fastapi` 0.168.5 (MIT), `vllm` 0.36.0 (Apache-2.0), `monai` 1.6.2 (Apache-2.0). **Assumption**: these work together; M0 checks what it uses.

## 3. Context and containers

```mermaid
flowchart LR
  U["Clinician, administrator, auditor"]
  subgraph DC["Institute network"]
    SYS["This system (desktop and servers)"]
    IDP["Identity provider"]
    PACS["Image archive"]
    RIS["Report system"]
    MON["Monitoring"]
  end
  U --> SYS
  SYS -->|"sign-in"| IDP
  SYS -->|"read-only queries"| PACS
  SYS -->|"read-only queries"| RIS
  SYS -->|"audit and metrics export"| MON
```

```mermaid
flowchart LR
  subgraph PC["Staff PC"]
    R["Renderer: UI and Cornerstone3D, no network"]
    MN["Main: tokens, TLS client, encrypted cache"]
    R -->|"validated IPC and dicom: protocol"| MN
  end
  subgraph APP["Application servers"]
    API["Orchestrator: REST API, authorization, agent loop, jobs, audit"]
    CI["Imaging connector (MCP)"]
    CR["Reports connector (MCP)"]
    CG["Guidelines connector (MCP)"]
    CA["Image AI connector (MCP)"]
    DB[("PostgreSQL with pgvector")]
  end
  subgraph GPU["GPU server"]
    LLM["vLLM: chat and embeddings"]
    W["Image AI worker (MONAI)"]
  end
  subgraph SRC["Institute source systems"]
    PACS["PACS: DICOMweb"]
    FHIR["Report system: FHIR"]
  end
  IDP["Identity provider"]
  MN -->|"HTTPS"| API
  MN -->|"sign-in in system browser"| IDP
  API --> DB
  API -->|"MCP over internal HTTP"| CI
  API --> CR
  API --> CG
  API --> CA
  API --> LLM
  W -->|"takes jobs"| API
  CI --> PACS
  CR --> FHIR
  CG --> DB
  CA --> DB
  API -->|"REST path uses connector library"| PACS
```

Two paths reach source data, with the same connector code and the same authorization check:

- **Viewer path:** REST. Study search and image streaming, proxied from DICOMweb.
- **AI path:** MCP tools only. The model never gets a URL, a credential or a REST call.

The desktop never contacts PACS or the report system.

## 4. Trust boundaries and processes

| Zone | Trusted for | Not trusted for | Controls |
|---|---|---|---|
| Renderer | Drawing | Network, files, tokens | Sandbox, context isolation, no Node, strict CSP, typed preload, IPC sender and payload checks |
| Desktop main | Tokens, cache, TLS | Deciding access | Connects only to the configured orchestrator and identity provider, directly or via a [fixed proxy](../adr/0016-fixed-desktop-proxy.md); for the provider settings, the four cloud providers and the server of the Custom provider ([ADR 0024](../adr/0024-custom-provider-any-address-and-key.md)); for ORC-15, Ollama at `http://127.0.0.1:11434`. Institute CA supported |
| Indexer (desktop utility process) | Parsing local DICOM headers | Network, tokens | One process per open, stopped when it hangs; limits |
| Orchestrator | Identity, authorization, scope, audit | Model output | Deny by default; signed scope context |
| Connectors | Enforcing scope, reading sources | Model-supplied identity | Internal network only; verify signature; strict schemas; read-only |
| Model and tool results | Suggestions | Instructions, access decisions | Treated as data; actions need a click |
| Source systems | Records | Safe content | Parse defensively; report text is untrusted |
| GPU server | Inference | Storing data, access decisions | Reachable only by the orchestrator; no telemetry; no outbound route |

Desktop rules:

- The renderer has no network and sees no token. It asks for images as `dicom://instance/<opaque id>`; main resolves the id, fetches over TLS or reads the cache.
- The app is served from a custom protocol. Navigation, new windows, permission requests and the spellchecker are off (**Verified**, Electron docs: the spellchecker otherwise downloads dictionaries on Windows and Linux).
- CSP, sent by the `app:` protocol (**Verified**, M0-5 end-to-end tests): `default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self' dicom:; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`. **Verified** in [M0-7](../slices/M0-7-codecs.md) with an app-origin module worker and WASM for seven 8-bit test files.
- Behind the CSP, the window's session cancels every request but `app:` and `dicom:`. Main reaches the configured servers through its own session, held in memory, and follows no redirect. It reaches Ollama on this PC through another one, whose filter allows `http://127.0.0.1:11434` only and which is never given the proxy ([M5-14](../slices/M5-14-local-models.md)).
- The server of the Custom provider has two sessions of its own: `custom` for this PC and private networks, never with the proxy, and `custom-public` for any other `https` address, with the fixed proxy when one is set. Each lets through only the origin that is being asked at that moment ([R5-7](../slices/R5-7-custom-any-address.md)).
- WebRTC goes past both (**Verified**, M0-5). It needs two settings: the IP handling policy `disable_non_proxied_udp` for UDP, and a proxy where nothing listens for TCP. The CSP directive `webrtc 'block'` had no effect.
- Chromium downloads spellchecker dictionaries from Google past the request filter, even with spellcheck off in the window (**Verified**, M0-5 network log). Each session gets an empty spellchecker language list, which stops it.
- No local database. Preferences hold no patient data.
- Local files open for the session only. The files never leave the PC; rendered images leave only when the user starts an AI request (section 17).
- The desktop is the only renderer of images sent to a model, for every study ([ADR 0013](../adr/0013-desktop-renders-model-images.md)).

## 5. Repository and components

| Path | Content | May depend on |
|---|---|---|
| `apps/desktop` | Electron app: `core`, `shared`, `main`, `indexer`, `preload`, `renderer` | `packages/contracts` |
| `services/orchestrator` | API, authorization, sessions, agent loop, drafts, measurements, audit, jobs | connector libraries, MCP client |
| `services/connectors/{imaging,reports,guidelines,image-ai}` | A library that reads one source, plus its MCP server | nothing in the orchestrator |
| `packages/contracts` | OpenAPI generated from FastAPI; TypeScript types generated from it | - |
| `deploy/` | Compose files, bundle scripts | - |
| `tools/`, `docs/` | Phantom and test data, CI checks, documents | - |

A folder is created when its first code lands. Inside the desktop app, `renderer` never imports `main`, `core` imports no other part, and feature folders do not import each other's internals. Lint enforces this. CI fails when generated contracts differ from the committed ones.

Window zones at 1440x900: header 48, left panel 280 (collapsible), right panel 340 with tabs Analyze, Observations, Chat and Summary (collapsible; a separate Measurements tab is left out for now by the owner's decision), viewport grid in the rest, minimum 1024x700. Below 1200 px only one side panel is open (proposal). Light and dark themes, chosen by the user (SET-04). A start page is shown when no study is open (APP-03), and a guided tour highlights real controls (APP-05). Synthetic CT, MR and X-ray samples are generated by our tools and shipped with the installer (APP-04). A menu bar with File, View, Analyze and Help gives keyboard access to the main commands (APP-06). A status bar shows the loaded image count and, from M5, the observation count (APP-07). A line under the image shows the pointer position and the pixel value there (VIEW-17).

## 6. Sequences

### 6.1 Sign-in

```mermaid
sequenceDiagram
  actor U as User
  participant M as Desktop main
  participant B as System browser
  participant I as Identity provider
  participant O as Orchestrator
  M->>I: read the discovery document
  M->>B: open authorization URL with PKCE challenge, state, nonce and prompt=login
  U->>I: authenticate
  I-->>M: code on loopback redirect
  M->>I: exchange code with verifier
  I-->>M: tokens (kept in memory)
  M->>O: GET /me with access token
  O->>O: validate token, map roles
  O-->>M: name and roles
```

As built ([M1-1b](../slices/M1-1b-sign-in-desktop.md)): main alone holds the tokens. Main listens on `127.0.0.1` for one answer of the browser, and reaches the two configured servers through its own locked session. At sign-out, at the lock after 15 minutes without input, and when the account has no role, main first removes what is on the PC, then calls `POST /session/end`, ends the session at the identity provider with the refresh token and revokes that token (RFC 7009).

### 6.2 Open a study

```mermaid
sequenceDiagram
  participant R as Renderer
  participant M as Desktop main
  participant O as Orchestrator
  participant P as PACS
  R->>M: study:open (study id)
  M->>O: GET /studies/{id}
  O->>O: authorize user for study, audit
  O->>P: QIDO-RS series and instances
  O-->>M: series and opaque instance ids
  M-->>R: list
  R->>M: GET dicom://instance/ID
  alt in cache
    M-->>R: decrypted bytes
  else
    M->>O: GET /instances/{id}
    O->>O: authorize
    O->>P: WADO-RS
    O-->>M: bytes
    M->>M: store encrypted
    M-->>R: bytes
  end
```

### 6.3 Assistant question with a tool call

```mermaid
sequenceDiagram
  participant M as Desktop main
  participant O as Orchestrator
  participant L as Model
  participant C as Reports connector
  participant F as Report system
  M->>O: POST message (conversation bound to one patient)
  O->>O: authorize, audit
  O->>L: question, view context, tool list without scope fields
  L-->>O: tool call search_reports
  O->>O: validate name and arguments, sign scope context
  O->>C: MCP call with signed context
  C->>C: resolve patient identifier and issuer, or stop
  C->>C: verify signature, expiry, patient, user
  C->>F: DiagnosticReport search for that patient
  F-->>C: reports
  C-->>O: results with source references
  O->>L: results marked as data
  L-->>O: answer with citations
  O-->>M: stream, then context-used list
```

### 6.4 Image AI job

```mermaid
sequenceDiagram
  actor U as User
  participant M as Desktop
  participant O as Orchestrator
  participant W as GPU worker
  participant P as PACS
  O-->>M: proposed action card (model, version, series)
  U->>M: approve
  M->>O: POST /actions/{id}/approve
  O->>O: authorize, check model enabled, create job
  W->>O: take job
  W->>O: request series with job token
  O->>P: WADO-RS
  O-->>W: instances
  W->>W: run model, delete input
  W->>O: overlay, version, status
  O-->>M: progress and labelled overlay
```

### 6.5 Draft approval

```mermaid
sequenceDiagram
  actor U as Clinician
  participant M as Desktop
  participant O as Orchestrator
  participant D as PostgreSQL
  M->>O: POST draft (notes, measurement ids, report refs)
  O->>O: fetch chosen inputs, generate, check citations
  O->>D: save version 1, unapproved
  O-->>M: draft with flagged statements
  U->>M: edit and approve
  M->>O: approve version n
  O->>D: record approver and content hash, audit
  M->>O: export
  O->>O: refuse unless the hash is approved
  O-->>M: text file
```

## 7. API outline

All calls need a valid access token. The server authorizes every call; errors carry a code and a plain message, no internals.

| Area | Calls | Roles |
|---|---|---|
| Session | `GET /me`, `POST /session/end` | all |
| Studies | `GET /studies`, `GET /studies/{id}`, `GET /instances/{id}` | clinician |
| Measurements | `GET/POST /studies/{id}/measurements`, `PATCH/DELETE /measurements/{id}` | clinician |
| Assistant | `POST /conversations`, `GET /conversations`, `POST /conversations/{id}/messages` (stream), `POST /messages/{id}/cancel`, `DELETE /conversations/{id}` | clinician |
| Actions | `POST /actions/{id}/approve`, `.../reject` | clinician |
| Drafts | `POST /drafts`, `GET/PUT /drafts/{id}`, `GET .../versions`, `POST .../approve`, `GET .../export` | clinician |
| Image AI | `GET /image-models`, `GET /jobs/{id}`, `POST /jobs/{id}/cancel`, `GET /results/{id}` | clinician |
| Local studies | `POST /local/messages`, `POST /local/analyses` (streamed, nothing stored), `POST /local/summary/export` | clinician |
| Settings | `GET/PUT /settings/summary-approval` | read: clinician; change: admin |
| Models | `GET /models`, `POST /models/test`; `POST /models/{id}/enable`, `.../disable` | read: clinician; change: admin |
| Analysis | `POST /studies/{id}/analyses`, `GET /analyses/{id}`, `POST /analyses/{id}/stop` | clinician |
| Summary | `GET/PUT /studies/{id}/summary`, `POST .../approve`, `GET .../export?format=pdf\|docx\|html\|text` | clinician |
| Guidelines | `GET /guidelines`, `GET /guidelines/{id}/pages/{n}`; `POST`, `POST .../withdraw` | read: clinician, admin; write: admin |
| Model admin | `POST /image-models/{id}/enable`, `.../disable` | admin |
| Audit | `GET /audit`, `GET /audit/export` | auditor |
| Evaluation | `GET /evaluation/export` | clinician with an evaluation permission (proposal) |
| Operations | `GET /health`, `GET /metrics` | internal network |

Desktop IPC exposes matching typed channels. The renderer passes ids, user text and rendered PNG images, never a URL or a path; main checks type and size. For sign-in ([M1-1b](../slices/M1-1b-sign-in-desktop.md)) `sign-in:state`, `sign-in:start`, `sign-in:cancel`, `sign-in:reopen`, `sign-in:sign-out` and `sign-in:work-signed-out` take no argument, and `sign-in:changed` pushes the state: off, signed out, locked, or signed in with name and roles. No token or address crosses IPC. For the analysis on this PC ([M5-10](../slices/M5-10-series-analysis.md)) `local:analyze` carries one PNG picture, the model, the depth, the token limit and the typed context; main adds its own fixed prompt and answers with the text. `local:stop-analyze` ends it, and `local:analyze-text` tells the page how long the answer is so far. A summary ([M5-11](../slices/M5-11-summary.md)) is `local:summary` (observations with slide labels, measurement lines in a fixed form, language, depth, token limit and context; no picture) and `local:stop-summary`. `summary:export` takes the text or the page boxes and the key images; main shows the save dialog, writes the file and answers with its path, so the page never names one. `summary:print` takes the page boxes, the key images and the orientation, and main opens the system's print window with them. For the AI series choice ([R6-7](../slices/R6-7-ai-every-provider.md)) `local:plan` carries the list of series, the model, the depth and the token limit, and `local:stop-plan` ends it. `local:test`, `local:analyze`, `local:chat`, `local:summary` and `local:plan` also take a cloud provider's id, with its model line or a custom model id; the page never names an address, a key, a header or a prompt ([R6-5](../slices/R6-5-cloud-analysis-chat.md)). The one exception is `provider: "custom"`, where `model` is the model's id, a space and the address the user saved, which main checks again. `providers:keys`, `providers:save` and `providers:test` take that same text to say which server the Custom key is for; main takes the origin from it, and the key never goes to the page ([R5-7](../slices/R5-7-custom-any-address.md)).

## 8. MCP tool contracts

**Verified** (modelcontextprotocol/python-sdk README): the SDK is MIT, speaks stdio and Streamable HTTP, can be mounted in a FastAPI or Starlette app, and offers authorization. Version 2 is current. **Assumption**: a server tool can read a request header carrying our context (spike S5).

Transport: Streamable HTTP on the internal network with TLS. **Verified** (MCP specification 2025-11-25): servers validate the `Origin` header; authorization is optional; a server must not accept or forward tokens not issued for it.

Scope context: a token signed by the orchestrator with a private key; connectors hold only the public key. Claims: user, roles, patient reference, conversation, tool, audience (one connector), expiry (60 s, **Assumption**), unique id. It travels in a header, never in tool arguments, and the model never sees it. The user's sign-in token is never passed on. This is our own mechanism, not the MCP authorization flow.

| Connector | Tool | Arguments from the model | Returns |
|---|---|---|---|
| imaging | `list_patient_studies` | date range, modality | study references, date, modality, description |
| imaging | `get_series` | study reference (checked against the patient) | series list |
| reports | `search_reports` | words, date range | report references, date, author role, snippet, link |
| reports | `get_report` | report reference | report text, link |
| guidelines | `search_guidelines` | question, language | passages with document, version, page |
| image-ai | `list_models` | series reference | enabled models that accept it |

No tool writes, deletes, takes a URL, a path or a patient identifier. Unknown fields are rejected. Result size is capped. Starting a job and saving a draft are not tools: the model may only propose them, and the user's approval calls the REST API.

## 9. Data model

```mermaid
erDiagram
  app_user ||--o{ conversation : owns
  patient_ref ||--|{ patient_identifier : "known as"
  patient_ref ||--o{ conversation : about
  message ||--o| evaluation_record : "recorded in shadow use"
  conversation ||--o{ message : has
  message ||--o{ tool_call : used
  patient_ref ||--o{ observation : about
  patient_ref ||--o{ summary : about
  chat_model ||--o{ observation : produced
  message ||--o{ proposed_action : proposes
  patient_ref ||--o{ measurement : has
  patient_ref ||--o{ draft : has
  draft ||--o{ draft_version : has
  guideline_doc ||--o{ guideline_passage : contains
  image_model ||--o{ image_job : runs
  patient_ref ||--o{ image_job : for
  image_job |o--o| image_result : produces

  patient_ref {
    uuid id PK
  }
  patient_identifier {
    uuid patient_ref_id FK
    text source_system
    text issuer
    text identifier
  }
  measurement {
    uuid id PK
    uuid patient_ref_id FK
    text study_uid
    text series_uid
    text sop_uid
    uuid author_id FK
    jsonb geometry
    jsonb stats
  }
  draft_version {
    uuid id PK
    uuid draft_id FK
    int number
    text body
    jsonb citations
    uuid approved_by
    text approved_hash
  }
  guideline_doc {
    uuid id PK
    text title
    int version
    text language
    text state
  }
  guideline_passage {
    uuid id PK
    uuid doc_id FK
    int page
    text body
    tsvector words
    vector embedding
  }
  audit_entry {
    bigint id PK
    timestamptz at
    text user_id
    text action
    text patient_ref
    text study_uid
    text tool
    text model_version
    int image_count
    text outcome
  }
```

| Table | Patient-linked | Content | Retention (set by the institute) |
|---|---|---|---|
| `app_user` | no | Identity subject, display name, roles seen | While in use |
| `patient_ref` | yes | Opaque internal patient id | While anything refers to it |
| `patient_identifier` | yes | Exact identifier and issuer per source | With its `patient_ref` |
| `evaluation_record` | yes | AI output, context references and model version recorded in shadow use | Required setting; fixed by the evaluation protocol |
| `measurement` | yes | Geometry, values, author | Required setting |
| `conversation`, `message` | yes | Question and answer text | Required setting; user can delete |
| `tool_call` | yes | Tool, argument summary, source references; not result text | With its message |
| `proposed_action` | yes | Action, arguments, decision, time | With its message |
| `draft`, `draft_version` | yes | Draft text, citations, approval | Required setting |
| `guideline_doc`, `guideline_passage` | no | Published documents and index | Until removed by an administrator; withdrawn are kept for old citations |
| `observation` | yes | Image reference, window, image checksum, text, model, effort, user | Required setting; user can delete |
| `summary` | yes | Edited summary text and its sources | Required setting; user can delete |
| `chat_model` | no | On-site model name, enabled flag | While any record refers to it |
| `image_model` | no | Version, purpose, evaluation report reference, enabled flag | While any result refers to it |
| `image_job`, `image_result` | yes | Model version, series reference, status, overlay bytes | Required setting |
| `audit_entry` | yes (references) | See section 12 | Required setting; not deletable by the application |

Notes:

- A local study or sample has no `patient_ref`. Its images, conversation, observations and summary are not stored on the server; the only record is its `audit_entry` ("local study", no patient or study reference).
- Source images, rendered images and report text are not stored. A message or draft may quote a report, so those tables can hold report text.
- A deleted conversation removes its messages and tool calls; audit entries and evaluation records stay. Measurements, drafts and results are not cascaded from a conversation.
- The job queue is `image_job`, taken with `FOR UPDATE SKIP LOCKED`.
- Migrations are numbered and forward only; a backup precedes each.
- Disk or volume encryption is the institute's platform control (**Unknown** what it offers).

## 10. Authorization model

| Check | Where | Rule |
|---|---|---|
| Who | Orchestrator | Token signature, issuer, audience and expiry |
| Role | Orchestrator | Clinician, administrator, auditor from identity provider claims. Administrators get no patient data through the application |
| Source permission | Connector library | May this user see this patient or study? If it cannot be determined, deny |
| Patient identity | Connector library | Across sources, only an exact identifier with its issuer, or the institute's mapping service (SRC-06) |
| Scope | Orchestrator signs, connector verifies | One patient per conversation, set from the study the user opened, never from model output |
| Own records | Orchestrator | Conversations and drafts visible to their author; measurements to users with study access, editable by the author |
| Actions | Orchestrator | Approval by the same user, once, with unchanged arguments |
| Local study | Orchestrator | Clinician role only; no patient reference, no scope context, no source tool |
| Images from the desktop | Orchestrator | For a source study, every series and instance reference must belong to a study the user may see |

**Unknown** (open question 6): whether the sources can answer per-user permission questions. With only a service account, the source cannot enforce anything per user. The orchestrator then needs an authoritative per-user permission feed from the institute. Without one, that source stays disabled. **This is a gate before any real use.** Only the synthetic rules of the test stack exist today.

**Built so far** ([M1-1a](../slices/M1-1a-sign-in-server.md)): the "Who" and "Role" rows. The orchestrator takes only signed access tokens of one issuer and audience, and refuses every route that names no role, except `GET /health`. Signing out ends the token's session `sid` in the memory of that process, so a restart forgets it; it moves to the database with the audit log. The desktop part of sign-in is not built.

The orchestrator holds source credentials because the viewer path uses the connector libraries in process.

### Patient identity across systems

- Two records belong to one patient only if the patient identifier and its issuer match exactly, or the institute's mapping service says so.
- Name, birth date and similarity are never used.
- A missing, conflicting or ambiguous match returns nothing from the other source, and the answer says why.
- **Unknown** (open question 10): whether a master patient identifier or mapping service exists. Without either, only sources that share an issuer can be combined.

## 11. Cache rules

- Desktop: instance bytes may be cached on disk, encrypted with a random key held only in memory. Cleared at sign-out, idle lock and exit. After a crash the files are unreadable and are removed at next start.
- Lifetime 8 hours and size limit 4 GB (**Assumptions**, configurable).
- Decoded pixels and images rendered for a model stay in memory only. Report text is not cached on disk.
- Server: no persistent copy of source data. Temporary job input is deleted when the job ends, also on failure.
- Operating system swap and crash dumps can hold patient data; institute PC policy must cover this (**Unknown**).

## 12. Audit

- The log exists from M1 for every access to patient data; AI and tool actions are added in M5.
- One entry per access to patient data and per AI action, including refusals: user, time, action, patient and study reference, tool, model version, outcome.
- For a local study or sample: user, time, "local study", image count, model, outcome. Summary approval, export and changes of the approval setting are recorded. No message, report or draft text.
- The application database role can insert and read, not update or delete. A database administrator can still alter it, so entries are exported to the institute's monitoring.
- If the entry cannot be written, the action is refused.
- Auditor reads are recorded.

## 13. Model serving

- The orchestrator calls one configured OpenAI-compatible endpoint for chat and embeddings. Changing the model is configuration.
- **Verified** (vLLM docs): vLLM serves `/v1/chat/completions` and `/v1/embeddings`; automatic tool choice needs `--enable-auto-tool-choice` and `--tool-call-parser`.
- **Verified** (vLLM docs, usage statistics): vLLM collects usage data by default. Deployment sets `VLLM_NO_USAGE_STATS=1` and `DO_NOT_TRACK=1`, and the server has no outbound route.
- **Verified** (vLLM docs, security): traffic between vLLM nodes is insecure by default and needs an isolated network.
- Models are chosen by an evaluation set, licence and GPU memory. **Unknown**: GPU model, memory and count, so no model is named.
- Development and CI use a deterministic fake model that can be scripted to misbehave.

Agent loop: one agent, an explicit loop with limits of 8 steps, 120 s and a token budget (**Assumptions**). Tool results and documents are wrapped as data. No multi-agent delegation.

The "context used" panel is built by the orchestrator from what it actually sent: passages, measurements, images (passed on as received) and tool results.

## 14. Guideline retrieval (RAG)

1. An administrator uploads a PDF or text file with title, version and language.
2. An ingestion job extracts text per page, with size, page and time limits, and splits passages.
3. Passages get a full-text column and a local embedding.
4. Search combines full-text rank and vector similarity, filtered to published versions.
5. The answer cites document, version and page. Citations that match no retrieved passage are flagged.
6. Below a relevance threshold the answer says nothing relevant was found (**Assumption**, tuned with RAG-07).

**Verified**: PostgreSQL has a built-in Arabic stemmer for full-text search (postgresql.org/docs, text search dictionaries); pgvector offers cosine distance and HNSW indexes and supports PostgreSQL 15 and later (pgvector README). **Assumption**: a multilingual embedding model with a suitable licence serves Arabic and English well enough. The extraction library is chosen in M6.

Withdrawal filters results in the same query, so it takes effect at once.

## 15. Report search and drafts

- Reports are searched live at the source. There is no persistent report index; that would need institute approval. If the source search is weak (for example no full text), results are limited, and the answer says what was searched.
- The connector may filter fetched reports of one patient in memory.
- A quote is checked against the fetched text before it is shown.
- Comparisons over time use stored measurements and show study, date and author.
- A draft uses only the chosen notes, measurements and reports. The software flags missing citations and mismatched numbers only. It does not judge whether the cited text supports the claim; the clinician's review is the control.
- Approval binds to a hash of the content. Export is refused for anything else. Nothing is written to the report system.

## 16. Image AI jobs

- Models are MONAI-based packages installed from the offline bundle; users cannot upload them.
- An administrator enables a version only with an evaluation report.
- **Verified** (MONAI docs): a MONAI bundle is a file structure for distributing a trained model with metadata and code. It can run code, so bundles are trusted software and are reviewed like it.
- The worker on the GPU server takes a job, fetches only that series with a single-job token, runs, returns the overlay and deletes the input.
- Results are labelled AI-generated with model and version, can be hidden, and are not written to PACS.
- A synthetic test model is used until the institute chooses the first task.
- Chat model and image models share the GPU. **Assumption**: jobs run one at a time; memory planning needs the GPU facts.

## 17. Series analysis, summary and models

**Models.** An administrator enables on-site chat models. Users pick one of them and an effort level (Fast, Balanced, Deep) and can test the connection. An effort level maps to model settings and image count (**Assumption**; not the Quick sample count, see below). On-site models need no user API key. [ADR 0014](../adr/0014-local-ollama-and-optional-cloud-providers.md) adds a local Ollama provider on the user's PC. The desktop's main process calls it, never the page, in a session of its own that reaches only `http://127.0.0.1:11434`, without proxy or redirects. Models that Ollama runs in its own cloud are refused before anything is sent ([M5-14](../slices/M5-14-local-models.md)). Listing, checking and downloading models is built, a text-only test with nothing of a study ([R6-1](../slices/R6-1-model-connection.md)), the series analysis ([M5-10](../slices/M5-10-series-analysis.md)) and the chat ([R7-1](../slices/R7-1-chat.md): IPC `local:chat` with the typed questions, the answers and at most one rendered image, `local:stop-chat` and the event `local:chat-text`; main adds the fixed rules). With a cloud provider the same calls carry its id ([R6-5](../slices/R6-5-cloud-analysis-chat.md), [ADR 0020](../adr/0020-cloud-providers-receive-study-images.md)): main takes the exact model from its own lists and the key from the key store, and asks in the session of the key test.

**Images sent to a model.** The desktop renders them, for source studies, local folders, DICOMDIR media and samples alike: PNG, long edge at most 1024 px (**Assumption**), from pixel data with the user's window, without overlays, annotations or file metadata. The orchestrator checks type, size and count and passes the bytes to the model unchanged. So the context-used panel shows the very images sent, and the server needs no image decoders for this path. The image AI worker (section 16) is separate and reads source instances itself.

**Series analysis (ORC-11).**

1. The user chooses the images. The default, Quick sample, is 10 % of the series, at least 6 and at most 30 images, evenly spaced and always including the first, middle and last image; a series with fewer than 6 images sends all. A sampled run has a hard server limit of 32 images. Every image and every series runs are bounded by a separate administrator limit. The minimum of 6 matches recorded frames 1 and 42; applying the 10 % and 30 of frame 67 to Quick sample is an **Assumption**.
2. The desktop shows the count and the destination before sending.
3. Only the rendered images are sent from the study: no DICOM files, file names, paths, patient names or identifiers. For a source study each image carries its study, series and instance ids, which the orchestrator authorizes and does not put in the model request. One exception: when the user lets the AI choose the series (ORC-17, [ADR 0025](../adr/0025-series-list-may-go-to-the-chosen-provider.md)), the modality, series description and image count of each series are shown and then sent; no image follows without the user's yes.
4. Each image gives an observation marked unverified. The run has its own time and token limits and can be stopped.
5. Text burned into pixels stays in the image; the image goes to the chosen model, also a cloud provider's, after a warning ([ADR 0020](../adr/0020-cloud-providers-receive-study-images.md)).

In chat, the image on screen is sent only when the user ticks the box, after the count and destination are shown.

**Local studies and samples.**

- No patient reference is created, so no source tool (reports, earlier studies, image AI) is offered. Guidelines may be added from M6.
- Before sending, a burned-in text warning is shown when the modality is US, SC, XC or OT, or BurnedInAnnotation is YES or missing.
- The orchestrator keeps nothing after the answer. Conversation, observations and summary live in desktop memory and end with the session; earlier turns are sent again with each chat request.
- The audit entry holds user, time, "local study", image count, model and outcome.

**Summary export (ORC-14).** For local studies and samples the desktop's main process makes the files itself ([M5-11](../slices/M5-11-summary.md)): a small ZIP writer for Word, and `printToPDF` of the measured page boxes in a hidden, sandboxed window without script or network. The print preview scales the same boxes, and printing gives them to the system's print window from a window like that one ([M5-11, print](../slices/M5-11-print.md)). There is no server yet, so no audit entry or approval. For a source study, later, the orchestrator generates PDF, DOCX, HTML and text itself, so the notice on every page and the audit entry do not depend on the client. For a source study it stores the edited summary; for a local study it receives the text with the export request and keeps nothing. The desktop saves the file through a native dialog and shows the print preview from the generated HTML in a sandboxed view. When key images are on (SET-06), the request for a local study also carries those rendered images, and the server keeps nothing. The export libraries are chosen in M5-11. A summary is not an approved report: report drafts with approval come in M8.

**Approval before export.** An administrator setting requires a clinician to approve the current text before export or print. The approval is bound to a hash of the text. It is on by default; a server set to synthetic-data mode (off unless configured) has it off by default.

Additions from the recorded session approved by the owner on 2026-12-26. [ADR 0014](../adr/0014-local-ollama-and-optional-cloud-providers.md) puts model calls behind one provider interface. The on-site server is the default. Until it exists, a local Ollama provider is available without an administrator's permission (our proposal); with a server, an administrator can turn it off. A cloud provider gets study data only as [ADR 0020](../adr/0020-cloud-providers-receive-study-images.md) says.

## 18. Viewer rendering

1. The renderer gets the ordered instance list; Cornerstone's loader requests `dicom://instance/<id>`; web workers decode. **Verified** in S2 with a test-only instance map. The `wadouri` loader reads the custom protocol directly.
2. Stack viewports draw 2D. MPR builds a volume after all instances arrive.
3. Grayscale: rescale slope and intercept, the file's window values or VOI LUT, MONOCHROME1 inverted, signed and unsigned pixels.
4. Calibration: Pixel Spacing gives mm; only Imager Pixel Spacing gives mm "at detector"; neither gives pixels marked "uncalibrated".
5. A volume needs one orientation and frame of reference, equal size and spacing, and even slice spacing.

Limits (**Assumptions**): image memory cache 1 GB, volume up to 512x512x1000, 9 viewports. If GPU memory is short, resolution is reduced and the screen says so.

## 19. Deployment and offline updates

| Environment | Content |
|---|---|
| Development and CI | Compose test stack: PostgreSQL with pgvector, Keycloak, Orthanc with phantom studies, fake model. Synthetic FHIR comes with the connector |
| Pilot | Compose on institute servers; GPU server separate |

- Releases are a signed bundle of container images, desktop installers, models and licence notices, verified before loading. No component downloads anything at run time.
- Backups cover the database and configuration; a restore test is documented. Secrets come from outside the repository.
- Desktop updates are installed by the institute; there is no auto-update.
- Health and metrics carry no patient data. Support bundles hold versions, configuration without secrets, and error codes.
- **Unknown**: server operating system, container policy, PC management and code signing certificate.

**Verified** (orthanc.uclouvain.be): Orthanc's core is GPLv3+ and its DICOMweb plugin is AGPLv3. Orthanc is used only as a separate test server: not linked, not modified, not shipped. **Verified**: Keycloak is Apache-2.0; it is used for development only.

### Shadow use for clinical evaluation

- A server setting turns on shadow-use mode (OPS-06). Every AI output is then shown and exported marked "not for care", and output on source studies is also written to `evaluation_record`; local studies and samples are not recorded.
- The records are exported inside the institute only, by permitted users, and the export is audited.
- The protocol and acceptance limits come from the institute's clinicians. The software sets none.

## 20. Error handling and logging

- Errors have a stable code and a plain message. A failing source, tool, viewport or job does not stop the rest.
- Logs hold codes, counts, internal ids, timings and versions. Never patient fields, UIDs, message or report text, tokens or file paths. Library error text is not logged verbatim.
- Tracing built into libraries (for example OpenTelemetry in the MCP SDK) stays without an exporter outside the institute.

## 21. Threats

| Threat | Mitigation | Test |
|---|---|---|
| Prompt injection through reports, guidelines or DICOM text | Data marking; scope outside the model; read-only tools; actions need a click; output shown without links or HTML | Hostile documents and a hostile fake model cause no action or scope change |
| Cross-patient leakage | One patient per conversation; signed context; connector checks every reference; no shared answer cache | Marker strings in other patients' records never appear |
| Confused deputy (service account does more than the user may) | Deny by default; permission check in connector; no token passthrough; audience-bound context | Forged, expired, replayed or wrong-audience context refused; denied user sees nothing |
| Stolen or shared PC | Tokens in memory, idle lock, encrypted cache with in-memory key, no local database | Disk search after sign-out and kill finds no readable patient data |
| Records of two patients linked as one | Exact identifier and issuer or the institute mapping only; ambiguous means no result (SRC-06) | Same name and birth date with different identifiers, and conflicting mappings, return nothing and a reason |
| DICOMDIR pointing outside the media folder | References resolved and kept inside the folder, links not followed out | A crafted DICOMDIR with parent and absolute references is rejected |
| Malicious DICOM or report content | Parsing in helper processes with limits; React text rendering; strict CSP | Fuzzed corpus; script strings in every text field |
| Administrator misuse | No patient data for the admin role; append-only audit exported off the server. Server root and database administrators can read data: **residual risk**, institute policy | Admin role refused on patient calls; export matches table |
| Supply chain (packages, images, models) | Lockfiles, pinned image digests, reviewed model bundles, signed release, dependency audit | CI fails on drift and known vulnerabilities; changed bundle fails verification |
| GPU server exposure | Isolated network, only the orchestrator connects, API key, no outbound route, no telemetry | Port scan from staff network; capture shows no outbound traffic |
| Network eavesdropping or fake server | TLS with the institute CA; certificate errors are not bypassable | Wrong certificate refused |
| Altered desktop sends images that are not the referenced ones | Every reference is authorized and audited; checksum stored with the observation. The server cannot prove the pixels match: **residual risk** | A reference outside the authorized study is refused |
| Local study data kept or identified | Rendered images only, without overlays or metadata; nothing stored; model server request logging off (**Assumption**, checked at deployment) | Marker names in a test file appear in no request, log or table |
| Names burned into pixels | Warning for local studies; destination shown before each send. Text in pixels is not removed; the image goes to no cloud provider, only to a model on this PC or the institute's server: **residual risk** | Warning shown for each listed modality and tag value |
| Over-reliance on AI output | Labels, citations, context panel, clinician approval, evaluation before enabling | Unapproved draft or summary export refused; labels present |

## 22. Spikes

| Spike | Slice | Question | Pass criteria | Fallback |
|---|---|---|---|---|
| S1 Stack | M0-1 to M0-4 | Do the versions build and test on Linux and Windows? | CI green, desktop launches | Pin older versions |
| S2 Protocol and codecs | M0-7 | Cornerstone through `dicom:` with workers and WASM under the CSP? | Every VIEW-01 syntax displays | Loader fallbacks in section 18 |
| S3 WebGL and performance | M0-8 | Hardware rendering and realistic targets? | Recorded figures; targets confirmed or revised | XWayland; revise targets |
| S4 Test stack | M0-6 | Does the synthetic stack run offline? | All services start with phantom data | Replace a component |
| S5 MCP scope | M5-2 | Streamable HTTP with a signed context header in the Python SDK? | Tool reads and verifies it; forged context refused | ASGI middleware around the server |
| S6 Tool calling | M5-1 | Do candidate models call tools reliably on the institute GPU? | Evaluation set passes | Other model; named tool choice |
| S7 Retrieval | M6-5 | Arabic and English quality? | recall@5 measured | Other embedding model |

## 23. Decisions log

Architecture decisions are recorded in [docs/adr](../adr/README.md). Decisions without a record are listed here.

| Date | Decision | Reason |
|---|---|---|
| 2026-12-26 | Redesigned from a single-user desktop viewer to a desktop client with an on-premises AI orchestrator. Real patients; AI only inside the data centre; data stays in institute systems | Owner |
| 2026-12-26 | Read-only towards sources in v1 | Smallest risk |
| 2026-12-26 | Owner approved the design and the start of M0 | Owner |
| 2026-12-26 | Audit log from M1; v1.0 is for synthetic data only | Every patient data access must be recorded; hardening comes in M10 |
| 2026-12-26 | First deliver the published features of the original with our own code, name and design; then the orchestrator. Cloud providers and API keys are replaced by on-site models | Owner |
| 2026-12-26 | Cloud AI providers are on by default until the owner turns them off, studies from institute sources included ([ADR 0017](../adr/0017-cloud-ai-on-by-default.md)). Replaces the cloud part of the earlier decisions | Owner |
| 2026-12-28 | No study data goes to a cloud AI provider; the provider settings stay for now ([ADR 0019](../adr/0019-no-study-data-to-ai-providers.md)). Replaces the sending part of the row above | Owner |
| 2026-12-29 | Cloud providers receive rendered pictures and typed text under the user's key, for now ([ADR 0020](../adr/0020-cloud-providers-receive-study-images.md)). Replaces the row above | Owner |

## 24. Open questions

1. Which query interfaces do the image archive (PACS) and the report system offer?
2. Which identity provider does the institute use?
3. Which GPU model, how much memory and how many are available?
4. Who approves clinical use, and what is the medical device position?
5. Which data retention rules apply?
6. Are there per-user permissions at the source, or only a service account? If only a service account, can the institute provide an authoritative per-user permission feed?
7. Which server operating system and container policy apply?
8. Which operating systems do staff PCs run?
9. What is the first image AI task?
10. Is there one master patient identifier, or a patient mapping service, across the source systems?
11. May observations from a general vision model be shown to clinicians before a clinical evaluation?
12. Owner: what is the product name? Answered 2026-12-26: Basira.
13. Owner: which licence applies and who owns the code? Answered 2027-01-01: all rights reserved, owned by the copyright holder named in LICENSE; not open source.

Defaults until answered: DICOMweb and FHIR, OpenID Connect, Docker on Linux, Windows 11 and Ubuntu desktops; observations are shown with synthetic data only.
