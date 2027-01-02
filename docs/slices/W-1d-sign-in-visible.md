# W-1d: "Sign in" always visible

Issue #402. Changes one behaviour of [M1-1b](M1-1b-sign-in-desktop.md), at the owner's request.

## Behaviour

- The top bar has "Sign in" also when no institute server is set up, that is, unless `BASIRA_ORCHESTRATOR_URL` and `BASIRA_IDENTITY_PROVIDER_URL` are both set.
- There it opens the "Sign in" window with: "Sign-in is for institutes that run their own Basira servers. None is set up on this computer. Everything in Basira works without signing in." Only Close and ×, no warning picture. Close has the focus; Esc closes; the focus goes back to "Sign in".
- The page decides this from the state. Main is not asked to sign in, no browser opens and nothing is sent. Main still refuses a sign-in by itself.
- Before main's state has arrived, the page takes the state anew, so a press then does not show the wrong window.
- The "Institute studies" card stays hidden. With servers nothing changes.

## Test plan

In `apps/desktop/e2e/sign-in.spec.ts`:

- Each address missing, and both: the button, the words, no browser, no request at the fake servers, main refuses.
- Open and close by Enter, Space, Esc, Close and ×, and the focus back on the button.
- Every window size and both themes without servers: contrast, the top bar's controls within the bar, the window in view.
- A press before the state has arrived starts the sign-in.

## Guards broken

Each one alone, then built, the tests run, and restored.

| Guard broken | Caught by |
|---|---|
| No button without servers | 'has the button, says that no server is set up, and sends nothing' (3 failed) |
| The page asks main to sign in instead of deciding | the same (3 failed) |
| A warning picture in that window | the same (3 failed) |
| "Try again" in that window | the same (3 failed) |
| The state is not taken anew | 'takes the state anew when "Sign in" is pressed before it has arrived' (1 failed) |

## Pictures

Made from the application at 1440 by 900, without servers.

![Start page with the Sign in button](../screenshots/W-1d/start-light.png)

![The same, dark theme](../screenshots/W-1d/start-dark.png)

![The window that says that no server is set up](../screenshots/W-1d/dialog-light.png)

![The same, dark theme](../screenshots/W-1d/dialog-dark.png)

## Results

Run on Linux on 2027-01-02, on a hidden screen:

- Before the change, the 11 new or changed tests failed.
- Lint, type check and build: passed. Unit tests: 434 passed, 1 skipped.
- 26 specs, among them every one that looks at the top bar, the Tab order or the window sizes: 553 passed, 1 skipped.
- `sign-in`, `lock` and `lock-work` with `--repeat-each=3`: 342 passed.
- No other spec had to change: none counted or listed the top bar's buttons in a way the new button breaks.
- Not run here: the rest of the suite, and Windows; CI runs both.

Code review: read in full on 2027-01-02, pictures looked at. No fault found.
