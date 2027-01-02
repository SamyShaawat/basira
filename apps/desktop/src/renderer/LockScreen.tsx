// Covers the whole window after idle time. A modal dialog: everything else is inert.
import { useRef } from 'react'
import { IDLE_MINUTES } from '../core/limits'
import { useModal } from './useModal'

export function LockScreen({ onSignIn, onWorkOn }: { onSignIn: () => void; onWorkOn: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useModal(dialog, '.primary', () => {})
  return (
    <dialog
      ref={dialog}
      className="lock"
      role="alertdialog"
      aria-labelledby="lock-title"
      aria-describedby="lock-text"
      onCancel={(event) => event.preventDefault()}
      onKeyDown={(event) => event.key === 'Escape' && event.preventDefault()}
    >
      <h2 id="lock-title">Basira is locked</h2>
      <p id="lock-text">
        You were away for {IDLE_MINUTES} minutes. The institute&apos;s images were removed from this
        computer.
      </p>
      <button type="button" className="primary" onClick={onSignIn}>
        Sign in again
      </button>
      <button type="button" className="link" onClick={onWorkOn}>
        Work on without signing in
      </button>
    </dialog>
  )
}
