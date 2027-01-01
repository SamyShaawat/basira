// The wait for the browser, and the ways sign-in can fail.
import { Dialog, Warning } from './Dialog'
import { LockScreen } from './LockScreen'
import type { Phase, useSignIn } from './useSignIn'

const failures: Record<Exclude<Phase, 'waiting'>, string> = {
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
  return (
    <Dialog
      title="Sign in"
      onClose={onClose}
      focus={waiting ? '.dialog-actions button:last-child' : undefined}
      actions={
        <>
          {waiting ? button('Open the browser again', onReopen) : button('Try again', onRetry)}
          {button(waiting ? 'Cancel' : 'Close', onClose)}
        </>
      }
    >
      <div className="dialog-body">
        {!waiting && <Warning />}
        <p className="dialog-text">
          {waiting
            ? 'Your browser has opened. Sign in there, then come back to Basira.'
            : failures[phase]}
        </p>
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
