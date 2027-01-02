---
title: How Basira is built
description: The parts, the security boundaries and the layout of the repository.
---

## The parts

```text
This PC
  Sandboxed page  <->  Main process  ->  Indexer: reads the files
                           |
                           +->  Ollama on this PC
                           +->  the chosen cloud provider, with your key
                           +->  your own server
                           +->  institute sign-in server (optional)
```

- **Page:** the window you see, built with React and Cornerstone3D. It draws; it has no files, no keys and no network.
- **Main process:** holds keys and tokens, and is the only part that talks to a server.
- **Indexer:** a separate process that reads DICOM files, one for each opening, stopped when it hangs.
- **Server (orchestrator):** a Python service for institutes. So far it checks sign-in and roles; the application does not call it yet.

## Security boundaries

- The page runs sandboxed, with context isolation and without Node.
- The application is served from its own protocol, under a strict content security policy. The window's session cancels every other request.
- Navigation, new windows, permission requests and spellchecker downloads are off.
- The page and the main process talk over a small typed interface. Main accepts a call only from its own page and with the expected arguments.
- What a model, a file or a server returns is treated as data, never as instructions.

<!-- from: docs/guide/development.md # Repository layout -->

<!-- from: docs/guide/development.md # Server -->

<!-- from: docs/guide/development.md # Contracts -->
