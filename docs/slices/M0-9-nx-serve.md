# M0-9: start the app with nx serve

Issue #268.

## Scope

In: `nx serve basira` from the repository root starts the desktop application, and later code changes show without a manual restart.

Out: Nx for build, lint or test, Nx plugins, caching and Nx Cloud. The `pnpm` commands and CI stay as they are.

No screen changes, so there is no wireframe. No API, IPC, database or MCP change. No parity table row is about this.

## Decisions

| Decision | Reason |
|---|---|
| `nx` 24.2.1 (MIT) is a root development dependency, without plugins or `nx init` | Only one command is needed |
| `serve` in `apps/desktop/project.json` runs `pnpm run dev` | One definition of the command |
| The Nx project is named `basira`; the npm package stays `desktop` | The command the owner asked for; `pnpm --filter desktop` keeps working |
| `dev` is `electron-vite dev --watch` | The renderer already updates in place; `--watch` adds the main process and the preload |
| `analytics` off and `neverConnectToCloud` on in `nx.json` | Nothing is sent to Nx |
| Nx's install script stays blocked (pnpm's default) | `serve` works without it |

## Results

Run by hand on Linux on 2026-12-26, hidden under `xvfb-run`, with temporary `XDG_DATA_HOME` and `XDG_CONFIG_HOME`. A script started `pnpm nx serve basira`, added a line to one file at a time, restored it, and then sent SIGINT to the command's process group.

| Check | Result |
|---|---|
| Start | The application started and the development server answered 200 |
| Renderer file (`App.tsx`) changed | `hmr update /App.tsx`, same Electron process |
| Main file (`main/index.ts`) changed | Rebuilt, new Electron process, the added log line printed |
| Preload file (`preload/index.ts`) changed | Rebuilt, window reloaded, same Electron process |
| SIGINT | No process of the run was left |
| `pnpm nx show projects` | `contracts`, `basira` |
| `pnpm install --frozen-lockfile` | pass |

No automated test was added: it would have to start Nx and Electron, or only repeat `project.json`.

## Not tested

- A global `nx` installation, Windows, a real screen and Ctrl+C in a real terminal.

## Good to know

- The Nx daemon stays in the background after `serve` ends. `npx nx daemon --stop` stops it.
- A main process change closes the open study, because the application is relaunched.
