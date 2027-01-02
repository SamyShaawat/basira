// The wait for the browser, the ways sign-in can fail, and that no server is set up.
import { Dialog, Warning } from './Dialog'
import { LockScreen } from './LockScreen'
import type { Phase, useSignIn } from './useSignIn'

const texts: Record<Phase, string> = {
  waiting: 'Your browser has opened. Sign in there, then come back to Basira.',
  'not-set-up':
    'Sign-in is for institutes that run their own Basira servers. None is set up on this computer. Everything in Basira works without signing in.',
  cancelled: 'Sign-in was cancelled in the browser.',
  timeout: 'No answer came from the browser in time.',
  unreachable: 'The sign-in service cannot be reached.',
  'no-browser': 'Your browser could not be opened.',
  refused: 'The answer from the sign-in service was refused.',
  'no-role': 'Your account has no access to Basira. Ask your administrator.',
}

type Props = {
  phase: Phase
  onClose: () => void
  onRetry: () => void
  onReopen: () => void
}

const button = (label: string, onClick: () => void) => (
  <button type="button" className="button" onClick={onClick}>
    {label}
  </button>
)

function SignInDialog({ phase, onClose, onRetry, onReopen }: Props) {
  const waiting = phase === 'waiting'
  // Without a server nothing failed and there is nothing to try again.
  const off = phase === 'not-set-up'
  return (
    <Dialog
      title="Sign in"
      onClose={onClose}
      focus={waiting ? '.dialog-actions button:last-child' : undefined}
      actions={
        <>
          {waiting && button('Open the browser again', onReopen)}
          {!waiting && !off && button('Try again', onRetry)}
          {button(waiting ? 'Cancel' : 'Close', onClose)}
        </>
      }
    >
      <div className="dialog-body">
        {!waiting && !off && <Warning />}
        <p className="dialog-text">{texts[phase]}</p>
      </div>
    </Dialog>
  )
}

/** What sign-in puts over the page: the lock, and above it the dialog. */
export function SignInScreens({ signIn }: { signIn: ReturnType<typeof useSignIn> }) {
  const { locked, phase, start, close, reopen, workSignedOut } = signIn
  return (
    <>
      {locked && <LockScreen onSignIn={start} onWorkOn={workSignedOut} />}
      {phase && (
        // A new dialog for each: it takes the focus anew.
        <SignInDialog key={phase} phase={phase} onClose={close} onRetry={start} onReopen={reopen} />
      )}
    </>
  )
}
