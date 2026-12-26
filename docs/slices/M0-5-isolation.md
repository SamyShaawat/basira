# M0-5: process isolation and network lock

Covers NFR-SEC-01. It covers the desktop part of NFR-PRIV-01 for a start of the application and one status call; SP-04 over the whole suite comes later.

## Scope

In: the `app:` and `dicom:` protocols, the content security policy, the network lock, a typed preload with one call (server status), IPC sender and payload checks, two configuration variables, lint rules and tests.

Out: instance registration (M1-4), sign-in, institute certificate authorities, packaging, Electron fuses and any change to what the window shows.

## Decisions

| Decision | Reason |
|---|---|
| The page is `app://baseerah/`, served from the built renderer with a CSP and `nosniff` | A `file:` page has no headers and no useful origin |
| The handler refuses any spelling of a path escape and reads with `node:fs` | The built files need no escapes, and the lock would cancel a `file:` fetch |
| `dicom://instance/<uuid>` answers 404, everything else 400 | Nothing registers instances until M1-4 |
| The window's session cancels all requests but `app:` and `dicom:` | The CSP is not the only layer |
| In development it also allows the dev server, its socket and `devtools:`, and has no dead proxy | The dev server and DevTools must work |
| Main reaches servers through its own in-memory session, limited to the two configured origins, with redirects refused | A server cannot send the application elsewhere |
| WebRTC: IP handling policy `disable_non_proxied_udp` and a proxy where nothing listens (`127.0.0.1:9`) | It goes past the CSP and the filter; the policy stops UDP, the proxy stops TCP, and neither alone was enough. `webrtc 'block'` in the CSP had no effect |
| Each session gets an empty spellchecker language list | Chromium otherwise downloads dictionaries from Google past the filter, even with spellcheck off in the window |
| Lint forbids Node's network modules, `undici`, global `fetch` and `WebSocket` in `src` | Node networking goes past the session filters |
| One wrapper around `ipcMain.handle` checks the frame, its origin and the arguments | Every channel gets the same checks |
| Refusals say only `refused` | The payload is not echoed |
| `shared/` holds channel names and types only | Main, preload and renderer agree without importing each other |
| The preload is CommonJS | A sandboxed preload must be |

## Follow-up plan for proxy discovery

NFR-PRIV-01 and SP-04 allow a fixed transport proxy selected by the administrator. Disable automatic proxy discovery and PAC scripts before Chromium starts. Use the system HTTPS_PROXY variable for main's HTTPS requests. Keep loopback direct and leave the renderer proxy unchanged. No API, IPC, database or MCP changes.

Impact: main startup calls readConfig and lockSessions. Only serverStatus uses the server partition in production. The test launch helper must clear inherited proxy variables. Check invalid settings, a synthetic HTTPS tunnel request to a local refusing proxy, no fallback, a local PAC URL that must receive nothing, and the existing launch log and WebRTC controls.

| Independent plan review by a fresh agent | Decision | Reason |
|---|---|---|
| HTTPS_PROXY alone misses Windows manual settings | Fixed in plan | Read the current user's manual Windows proxy when the variable is absent. Document the fixed transport exception in NFR-PRIV-01 |
| A failed tunnel alone cannot exclude direct retry | Fixed in plan | Check CONNECT authority, network log and loopback bypass. Break the PAC guard and check the fixture receives a request |

## How to configure

Both server variables are optional. For fixed proxy settings see the [README](../../README.md) and [ADR 0016](../adr/0016-fixed-desktop-proxy.md).

| Variable | Server |
|---|---|
| `BASEERAH_ORCHESTRATOR_URL` | The orchestrator, asked for `/health` under this address |
| `BASEERAH_IDENTITY_PROVIDER_URL` | The identity provider, allowed but not used yet |

Each must be `https`, or `http` on `127.0.0.1`, `localhost` or `[::1]`, without a user name or password. Otherwise the application names the variable on stderr and exits with code 1 before any window.

## How to run

From the project root, on Linux without opening windows on your screen:

```bash
env -u WAYLAND_DISPLAY XDG_SESSION_TYPE=x11 xvfb-run -a --server-args="-screen 0 1920x1080x24" pnpm gate
```

`xvfb-run` alone keeps `WAYLAND_DISPLAY`, and Electron then opens on the desktop.

## Limits

- The network log covers Chromium, not Node sockets. The lint rule covers those, and it reads only `src`, not the code of dependencies.
- The session filter does not see Chromium's own requests. The network log test is what finds them.
- Chromium still connects one UDP socket to `2001:4860:4860::8888` to ask the system for an IPv6 route. It sends nothing. The network log test allows exactly this.
- Environment variables are for development. The installer slice decides where an institute's configuration lives.
- Electron fuses belong to packaging.
- The WebRTC proxy assumes that nothing listens on `127.0.0.1:9`.

## Test plan and results

Run on Linux (Ubuntu) on 2026-12-26. HTTP and TURN use loopback. STUN uses a local non-loopback IPv4 interface, and the launched application cannot resolve any name.

| Check | Result |
|---|---|
| `pnpm gate`, run as above | pass |
| `pnpm dev` under `xvfb-run`: page loads, dev server connects, the bridge returns the version of a fake server | pass (run by hand) |
| CI on Linux | pass (c61863b, 86 desktop unit, 24 end-to-end, 19 server) |
| CI on Windows | pass (c61863b, 86 desktop unit, 24 end-to-end, 19 server) |

| Plan row | Test |
|---|---|
| SP-01 | No Node globals; fetch, XHR, WebSocket, beacon, image, script, stylesheet, iframe, form and prefetch send nothing; WebRTC sends nothing; CSP and filter each proved alone; `app:` and `dicom:` refusals. Navigation and new windows stay as tested in M0-4 |
| SP-02 | Another origin, a payload and an unknown channel are refused; the sender check also in unit tests |
| SP-04 (part) | The network log of one launch with a status call names only the fake orchestrator |

Each guard was removed or broken once, the tests were run, and the file was restored.

| Fault put in | Tests that failed |
|---|---|
| Startup discovery guard absent | Local PAC server saw a connection |
| Fixed proxy ignored | Local proxy received no CONNECT |
| Proxy validation absent | Invalid HTTPS_PROXY did not stop startup |
| No CSP header | Page headers; CSP alone |
| Window session allows everything | Filter alone |
| Main's session allows everything | Configured origins only |
| No WebRTC policy | WebRTC |
| No dead proxy | WebRTC |
| Dictionary download not stopped | Network log |
| No sender check | SP-02; unit |
| No payload check | SP-02; unit |
| No path check | `app:` refusals; unit |
| No host check | `app:` refusals; unit |
| No `dicom:` id check | `dicom:` refusals |
| Redirects followed | Server status; unit |
| No configuration check | Invalid address, both variables; unit |
| No containment check after the path check | none: the path check already refuses every input that would escape |

## Findings

- Windows tried proxy auto-discovery twice before the health call. The offline resolver masked both lookups as `~NOTFOUND:80` (fb64e88). Proxy events preceded each lookup (d014a5b). Mapping only `wpad` to loopback showed two requests for `http://wpad/wpad.dat` and connection attempts to the local marker (3d5b608). The log does not identify the owning sessions. The diagnostic mapping and logging were removed.
- Windows received TCP but no UDP in the unrestricted WebRTC control on loopback (fb64e88). Binding the STUN socket to the runner’s own non-loopback IPv4 address made both halves pass (c61863b, 86 desktop unit, 24 end-to-end, 19 server). The OS-level reason for the difference is unconfirmed. On Linux the revised test failed with the UDP policy disabled and passed with it restored.
- The first network log of this slice showed a dictionary download from `redirector.gvt1.com` at startup. The test made a real connection to Google that time, with no application data in it. Tests now resolve no names.
- The WebRTC test failed in a run of several faults in a row and passed in every later run. Taking the network away reproduces a failure of its control half, so a short loss of network is the likely cause. It cannot pass wrongly this way.

## Not tested

- Reading an actual Windows registry with a manual proxy enabled. Unit tests use synthetic registry output.
- A packaged application.
- DevTools has no committed test; it was seen to load once in development mode under `xvfb-run`.
- An orchestrator over `https`.

## Reviews

Code review: done on 2026-12-26 by the main session, no findings that need a change.

| Follow-up review by a fresh agent | Decision | Reason |
|---|---|---|
| Encoded separators could become proxy rules and an empty Windows HTTPS rule could select direct | Fixed | Both regression checks failed first. Validate the normalized host and reject an empty rule |
| The network log compared only the end of each address | Fixed | Match the complete host and port, with or without the HTTP scheme |

Plan review: not done; the approach was fixed before the work started.
