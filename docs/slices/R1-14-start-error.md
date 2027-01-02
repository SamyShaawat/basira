# R1-14: a start that fails says why

Issue #408.

## Found

A wrong `BASIRA_ORCHESTRATOR_URL`, `BASIRA_IDENTITY_PROVIDER_URL` or proxy was written with `console.error` and the application exited. An installed application has no console, so nothing was seen.

## Change

- The line on the console stays. Once Electron is ready, `dialog.showErrorBox("Basira cannot start", message)` shows it, and the application ends with code 1. It waits for "ready" because before it Linux writes the box to stderr only.
- The messages name the variable and what is expected, never the value. The proxy message now says what is expected.

## Tests

`apps/desktop/e2e/server.spec.ts`, "an invalid address": one launch for each variable, with a password in the value. `e2e/error-box.cjs`, loaded with `electron -r` by the test only, takes the place of the box, which would wait for a click. Seen failing before the change, with no box.

Run on Linux on a hidden screen: `server`, `launch`, `isolation`, `lockdown`, `sign-in` and `shell` specs. The real box was also seen there, by hand:

![The box "Basira cannot start"](../screenshots/R1-14/start-error.png)

## Not tried

- Windows.
- An installed application.
- A start that fails later than the configuration, for example a proxy that cannot be set, is not covered: it has no box.
