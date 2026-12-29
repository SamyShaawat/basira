# M1-1 sign-in wireframes

Status: **Approved by the owner, 2026-12-29**. No code is written for these screens yet. All names and data are invented.

Sign-in is only for the institute's servers. Local folders, DICOMDIR and the samples open without it (owner's decision 1). The password is typed only in the system browser (OpenID Connect with PKCE), never in Basira.

All screens with their rules on one page: [index.html](index.html) (open it in a browser).

## What is new

- "Institute studies" card and top bar "Sign in" button.
- Sign-in dialog: waiting, and six failures.
- User button and menu with name, role and "Sign out".
- Status message after sign-out.
- Lock screen after idle time.

## Differences from the recording

- The recorded original has no sign-in; all of this is ours.

## Decisions of the owner

1. Local folders, DICOMDIR and the samples open without signing in.
2. The idle time before the lock is 15 minutes.
3. "Work on without signing in" stays on the lock screen.
4. At the lock, unsaved measurements of a local study are kept, hidden, until the user is back. Institute images are removed all the same. At a manual sign-out the existing question still comes first.

## Screens and rules

### 1. Start page, signed out

![1. Start page, signed out, light theme, 1440 by 900](01-start-signed-out-1440.png)

![1. Start page, signed out, light theme, 1024 by 700](01-start-signed-out-1024.png)

![1. Start page, signed out, dark theme, 1440 by 900](01-start-signed-out-dark-1440.png)

![1. Start page, signed out, dark theme, 1024 by 700](01-start-signed-out-dark-1024.png)

- Layout: **new**: a fourth card "Institute studies" and a "Sign in" button right of the theme button. The other cards keep their words and functions and become narrower.
- Focus and keys: Focus as today. Tab reaches the top bar "Sign in" after the theme button and the card's "Sign in" after "Try the sample studies". Enter or Space starts sign-in. No new shortcut.
- Screen reader: Heading "Institute studies", its sentence, button "Sign in".
- Sent: Nothing. No request leaves the computer for sign-in until "Sign in" is pressed.
- Removed: Nothing.

### 2. Waiting for the browser

![2. Waiting for the browser, light theme, 1440 by 900](02-waiting-1440.png)

![2. Waiting for the browser, light theme, 1024 by 700](02-waiting-1024.png)

- Focus and keys: "Cancel" has the focus. Esc and × are "Cancel". The rest of the window is inert. Focus then returns to the button that started sign-in.
- Screen reader: Dialog "Sign in", the sentence, then "Cancel, button".
- Sent: To the identity provider, through the system browser: client id, loopback redirect address, PKCE challenge, state and nonce. Basira listens on the loopback address only. The password is typed in the browser and Basira never sees it. After the answer, the main process sends the code and verifier to the identity provider, then GET /me with the access token to the institute server. Tokens stay in the main process's memory.
- Buttons: "Open the browser again" opens the same request. "Cancel" stops listening; a late answer is ignored.
- Time limit: 5 minutes, then screen 3b.
- Removed: On cancel: the code verifier and state.

### 3a. Cancelled in the browser

![3a. Cancelled in the browser, light theme, 1440 by 900](03a-cancelled-1440.png)

![3a. Cancelled in the browser, light theme, 1024 by 700](03a-cancelled-1024.png)

- Focus and keys: "Try again" has the focus. Tab moves between "Try again", "Close" and the title bar's ×. Esc is "Close"; focus returns to the button that started sign-in.
- Screen reader: The dialog "Sign in" announces the sentence, then the focused button.
- Sent: Nothing more. Shown when the identity provider answers that the user refused. A closed browser tab sends no answer and ends in 3b.
- Removed: The code verifier and state of this attempt. No token is kept. No patient data was fetched.

### 3b. No answer in time

![3b. No answer in time, light theme, 1440 by 900](03b-no-answer-1440.png)

![3b. No answer in time, light theme, 1024 by 700](03b-no-answer-1024.png)

- Focus and keys: "Try again" has the focus. Tab moves between "Try again", "Close" and the title bar's ×. Esc is "Close"; focus returns to the button that started sign-in.
- Screen reader: The dialog "Sign in" announces the sentence, then the focused button.
- Sent: Nothing more. Basira stops listening.
- Removed: The code verifier and state of this attempt. No token is kept. No patient data was fetched.

### 3c. The sign-in service cannot be reached

![3c. The sign-in service cannot be reached, light theme, 1440 by 900](03c-unreachable-1440.png)

![3c. The sign-in service cannot be reached, light theme, 1024 by 700](03c-unreachable-1024.png)

- Focus and keys: "Try again" has the focus. Tab moves between "Try again", "Close" and the title bar's ×. Esc is "Close"; focus returns to the button that started sign-in.
- Screen reader: The dialog "Sign in" announces the sentence, then the focused button.
- Sent: A request to the identity provider or the institute server failed (network, proxy or server). Basira does not retry by itself.
- Removed: The code verifier and state of this attempt. No token is kept. No patient data was fetched.

### 3d. The browser could not be opened

![3d. The browser could not be opened, light theme, 1440 by 900](03d-no-browser-1440.png)

![3d. The browser could not be opened, light theme, 1024 by 700](03d-no-browser-1024.png)

- Focus and keys: "Try again" has the focus. Tab moves between "Try again", "Close" and the title bar's ×. Esc is "Close"; focus returns to the button that started sign-in.
- Screen reader: The dialog "Sign in" announces the sentence, then the focused button.
- Sent: Nothing.
- Removed: The code verifier and state of this attempt. No token is kept. No patient data was fetched.

### 3e. The answer was refused

![3e. The answer was refused, light theme, 1440 by 900](03e-refused-1440.png)

![3e. The answer was refused, light theme, 1024 by 700](03e-refused-1024.png)

- Focus and keys: "Try again" has the focus. Tab moves between "Try again", "Close" and the title bar's ×. Esc is "Close"; focus returns to the button that started sign-in.
- Screen reader: The dialog "Sign in" announces the sentence, then the focused button.
- Sent: Nothing more. Shown when state or nonce does not match, the code is not accepted, or the token or GET /me is refused.
- Removed: The code verifier and state of this attempt. No token is kept. No patient data was fetched.

### 3f. Signed in, but without a role

![3f. Signed in, but without a role, light theme, 1440 by 900](03f-no-role-1440.png)

![3f. Signed in, but without a role, light theme, 1024 by 700](03f-no-role-1024.png)

- Focus and keys: "Try again" has the focus. Tab moves between "Try again", "Close" and the title bar's ×. Esc is "Close"; focus returns to the button that started sign-in.
- Screen reader: The dialog "Sign in" announces the sentence, then the focused button.
- Sent: GET /me answered with no role. Basira also ends the session at the identity provider, and "Try again" asks for the password again, so that another account can be used.
- Removed: The tokens. The user is not signed in. No patient data was fetched.

### 4. Signed in, user menu open

![4. Signed in, user menu open, light theme, 1440 by 900](04-signed-in-1440.png)

![4. Signed in, user menu open, light theme, 1024 by 700](04-signed-in-1024.png)

![4. Signed in, user menu open, dark theme, 1440 by 900](04-signed-in-dark-1440.png)

![4. Signed in, user menu open, dark theme, 1024 by 700](04-signed-in-dark-1024.png)

- Layout: **new**: the button shows the user's name (cut with "…" if long). The menu holds the name, the role "Clinician" and "Sign out". The card says "Study search is not built yet." until slice M1-3.
- Focus and keys: Like the other menus: Enter, Space or Down opens with "Sign out" focused. Esc or a click outside closes and returns focus to the name button. Name and role are text, not items.
- Screen reader: Button "Dr. Sample User", with its open or closed state. Menu "Dr. Sample User, Clinician", item "Sign out". After sign-in the dialog closes and focus goes to the name button, which announces it.
- Sent: Nothing when the menu opens. Name and role come from the sign-in and GET /me.
- Removed: Nothing.

### 5a. Sign out with unsaved work

![5a. Sign out with unsaved work, light theme, 1440 by 900](05a-sign-out-unsaved-1440.png)

![5a. Sign out with unsaved work, light theme, 1024 by 700](05a-sign-out-unsaved-1024.png)

- When: Only with unsaved work of a local study or sample (APP-08). This is the existing question; "sign out" is what waits. With nothing unsaved, sign-out runs at once.
- Focus and keys: "Cancel" has the focus. Esc is "Cancel": the user stays signed in and nothing changes. "Discard and continue" signs out.
- Screen reader: As today: dialog "Unsaved measurements", its sentence, "Cancel, button".
- Sent: Nothing until "Discard and continue".
- Removed: Nothing until "Discard and continue".

### 5b. After sign-out

![5b. After sign-out, light theme, 1440 by 900](05b-signed-out-1440.png)

![5b. After sign-out, light theme, 1024 by 700](05b-signed-out-1024.png)

- Layout: The start page, signed out. An open study is closed.
- Focus and keys: Focus on the top bar "Sign in".
- Screen reader: The status bar message is announced once.
- Sent: The main process asks the identity provider to end the session and revoke the tokens. Requests with the old session are refused (AUTH-03). If the identity provider cannot be reached, the local removal still happens.
- Removed: Tokens, name and role, institute images in memory, the cache of institute images and its key, and the list of recent local folders (IMP-11: paths can hold patient names). Settings and theme stay.

### 6. Idle lock

![6. Idle lock, light theme, 1440 by 900](06-locked-1440.png)

![6. Idle lock, light theme, 1024 by 700](06-locked-1024.png)

- When: Signed in, and no key or pointer use in Basira for 15 minutes. The lock does not wait for the unsaved question (APP-08).
- Layout: **new**: the whole window is covered, menu bar and status bar too. No study data is visible, also not in the window title. Open menus and dialogs are closed.
- Focus and keys: "Sign in again" has the focus. Tab moves between the two buttons. Esc does nothing. Menus and shortcuts are off.
- Screen reader: Alert dialog "Basira is locked", then the sentence, then "Sign in again, button".
- Sent: The same as sign-out (5b). "Sign in again" opens the waiting dialog (screen 2) over the lock; the request asks for the password again (prompt=login). Cancel returns to the lock.
- Removed: As at sign-out (5b): tokens, name and role, institute images in memory, the cache of institute images and its key, and the list of recent local folders.
- Kept: An open local study and its unsaved measurements, hidden until the user is back.
- After the lock: After "Sign in again" or "Work on without signing in" the local study is as it was left. With none open, the start page follows: signed in after "Sign in again", signed out after "Work on without signing in".
