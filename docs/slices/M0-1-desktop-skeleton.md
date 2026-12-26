# M0-1: Desktop skeleton

## Scope

In: pnpm workspace, `apps/desktop` (Electron main process and a renderer with the working title and "Not for diagnostic use"), strict TypeScript, unit tests, lint with import rules, one Electron launch test.

Out: preload and IPC, CSP and the `dicom:` protocol (M0-5), contracts (M0-3), CI (M0-4), Cornerstone (M0-7), installers, UI features.

No wireframe: the milestone plan lists a blank window.

## Versions

| Package | Version |
|---|---|
| pnpm | 10.28.2 |
| Node | 24 or newer (verified on 26.15.0) |
| Electron | 45.8.2 |
| electron-vite | 6.0.0 |
| Vite | 8.4.6 |
| React | 19.3.1 |
| TypeScript | 6.0.3 |
| Vitest | 5.1.2 |
| Playwright | 1.66.1 |
| ESLint, typescript-eslint | 10.17.0, 8.77.0 |

## Decisions

- TypeScript 6.0, not 7: typescript-eslint 8.77 supports versions below 6.1.
- `preload` and `shared` do not exist yet because they would be empty. electron-vite prints `preload config is missing` until M0-5 adds one.
- Import rules are a small local ESLint rule (`apps/desktop/import-rules.js`) that resolves relative paths. It assumes no path aliases. A feature is reachable from another feature only through its `index`.
- No `onlyBuiltDependencies`: no dependency needs a build script. Electron 45 has no install script, so the app's `postinstall` runs `install-electron` to download the binary. esbuild is not installed.
- The application menu is removed, because the default one links to external sites.
- The renderer loads from `file:` until the custom protocol of M0-5.
- The Chromium sandbox is never turned off. Playwright adds `--no-sandbox` on Linux unless `chromiumSandbox: true`, so the launch test sets it.

## Run

See "Develop" in the [README](../../README.md).

## Test plan and results

Run on Linux (Ubuntu) on 2026-12-26.

| Check | Covers | Result |
|---|---|---|
| `pnpm install --frozen-lockfile` | Lockfile, Electron download | Pass |
| `pnpm lint` | Source and configuration | Pass |
| `pnpm typecheck` | Source and tests | Pass |
| `pnpm test` | Window title; import rules reject and allow sample imports | Pass, 20 tests |
| `pnpm build` | Main and renderer bundles | Pass |
| `pnpm e2e` | Title, notice, no `require` or `process`, `window.open` denied, temporary user data folder, sandbox not disabled | Pass, 1 test |
| `pnpm audit --prod` | Known vulnerabilities | None |
| Manual probe | Window visible at 1440x900, minimum 1024x700, renderer under seccomp, navigation away refused, `pnpm dev` loads and reloads | Pass |

## Linux sandbox

This machine restricts unprivileged user namespaces (`kernel.apparmor_restrict_unprivileged_userns=1`). The tests passed from a shell whose AppArmor profile (`nautilus`, unconfined) may allow them. From another terminal, over SSH or on a CI runner, Electron from `node_modules` can stop with a sandbox error. The fix is an AppArmor profile or a setuid `chrome-sandbox` set up by the machine's administrator, not `--no-sandbox`.

## Not tested

- Windows.
- A shell without the AppArmor allowance, and CI.
- Permission denial and the single-instance lock: implemented, no automated test.
- A network capture (belongs to M0-5).
- Installers and packaged builds.

## Review

Code review: done on 2026-12-26, no findings that need a change. Plan review: not done; the approach was fixed before the work started.
