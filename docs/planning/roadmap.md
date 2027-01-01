# Roadmap

The first goal is every screen and feature of a recorded reference application, plus sign-in (R1 to R8, and sign-in from M1). The table is in build order, and there are no clinical features yet.

| Step | State | In short |
|---|---|---|
| M0 Foundations | In progress | Desktop isolation, contracts, CI and test stack. Performance baseline waits until after R8 |
| R1 Window and start page | In progress | Window, menus, start page, themes, resizable side panels. Commands without a feature are disabled |
| R2 Open studies | In progress | Folder, DICOMDIR, samples, drop and recent |
| R3 Viewer | In progress | Scrolling, playback, contrast, zoom, pan and pointer values |
| R4 Measurements on the image | In progress | Distance, angle and oval region |
| R5 Settings | In progress | Providers, custom models, custom provider for a server of your own, with an optional key, patient details box, viewer and theme. Administrator limits not built |
| R6 AI analysis | In progress | Analysis with a local or cloud model, with Stop; AI series choice and auto-analyze with every provider; auto-measurements as marked estimates. Tried only with fakes |
| R7 Chat and summary | In progress | Chat and summary with a local or cloud model, export, print preview and printing included; tried only with fakes and no real printer |
| R8 Tour and help | In progress | Guided tour, welcome dialog, What's new and About and terms, whose texts are drafts |
| M1 Sign-in and study access | In progress | Sign-in, sign-out, the idle lock and roles are built; not run against a real Keycloak with the application. Study search and audit not built |
| M2 2D viewer | Planned | The rest of the institute 2D viewer |
| M3 Measurements | Planned | Saved measurements, list and export |
| M4 Multiplanar reconstruction | Planned | Axial, sagittal and coronal planes |
| M5 Orchestrator core | Planned | AI analysis, chat and summary with on-site or local models |
| M6 Guideline retrieval | Planned | Search of guidelines with citations |
| M7 Reports and studies search | Planned | Search of reports and earlier studies |
| M8 Report drafts | Planned | Cited report drafts |
| M9 Image AI models | Planned | Image models on the institute's server |
| M10 Hardening and pilot readiness | Planned | Offline installation and readiness for a pilot |

Release v1.0 is M0 to M5 and is for synthetic data only. Real patient data needs M10 and the institute's approval. The [implementation plan](implementation-plan.md) has the details.
