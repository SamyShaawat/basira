// The top bar's end: "Sign in", or the signed-in user with the menu to sign out.
import type { Role, SignInState } from '../shared/ipc'
import { Menu, type Open } from './Menu'

const roleNames: Record<Role, string> = {
  clinician: 'Clinician',
  administrator: 'Administrator',
  auditor: 'Auditor',
}

export type Account = {
  state: SignInState
  start: () => void
  signOut: () => void
}

type Props = Account & { open: Open; setOpen: (open: Open) => void }

export function UserMenu({ state, start, signOut, open, setOpen }: Props) {
  if (state.state === 'off') return null
  if (state.state !== 'signed-in')
    return (
      <button type="button" className="button sign-in" onClick={start}>
        Sign in
      </button>
    )
  const name = state.name || 'Signed in'
  const role = state.roles.map((one) => roleNames[one]).join(', ')
  return (
    <Menu
      name="User"
      label={`${name}, ${role}`}
      head={
        <div className="who" aria-hidden>
          <strong>{name}</strong>
          <span>{role}</span>
        </div>
      }
      entries={['-', { label: 'Sign out', run: signOut }]}
      open={open}
      setOpen={setOpen}
      className="button user"
    >
      <span className="name">{name}</span>
      <span aria-hidden> ▾</span>
    </Menu>
  )
}
