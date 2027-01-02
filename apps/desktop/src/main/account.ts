// Who is signed in: the tokens, held in memory only, their end, and the lock after idle time.
import { IDLE_MINUTES } from '../core/limits'
import type { SignInOutcome, SignInState } from '../shared/ipc'
import { endSignIn, type Held } from './institute'
import { type Result, type Servers, signInAttempt } from './sign-in'

type Dependencies = {
  /** Absent while no institute server is set up. */
  servers?: Servers
  browse: (url: string) => Promise<void>
  /** Removes what is on this PC and belongs to the user: the list of recent folders. */
  forget: () => void
  changed: (state: SignInState) => void
}

type Session = { held: Held; user: Extract<Result, { outcome: 'signed-in' }>['user'] }

export function account({ servers, browse, forget, changed }: Dependencies) {
  let session: Session | undefined
  let locked = false
  let attempt: ReturnType<typeof signInAttempt> | undefined
  let lastUse = 0
  let timer: ReturnType<typeof setInterval> | undefined

  function state(): SignInState {
    if (!servers) return { state: 'off' }
    if (session) return { state: 'signed-in', ...session.user }
    return { state: locked ? 'locked' : 'signed-out' }
  }

  /** First and at once what is on this PC; the servers hear of it afterwards. */
  function remove() {
    const ended = session
    session = undefined
    clearInterval(timer)
    forget()
    // M1-4: the institute's images in memory and their cache are removed here too.
    changed(state())
    if (ended && servers) void endSignIn(servers.fetch, servers.orchestrator, ended.held)
  }

  const idle = () => Date.now() - lastUse >= IDLE_MINUTES * 60_000

  function lockIfIdle() {
    if (!session || !idle()) return false
    locked = true
    remove()
    return true
  }

  function cancel() {
    attempt?.cancel()
    attempt = undefined
  }

  return {
    state,
    cancel,
    reopen: () => attempt?.reopen(),
    /** A key or the pointer was used in the window. Asked first: sleep does not extend the time. */
    used() {
      if (!lockIfIdle()) lastUse = Date.now()
    },
    async signIn(): Promise<SignInOutcome> {
      if (!servers || session) return 'refused'
      cancel()
      const mine = (attempt = signInAttempt(servers, browse))
      const result = await mine.run()
      // Cancelled, or replaced, while its answer was on the way.
      if (attempt !== mine) {
        if (result.outcome === 'signed-in')
          void endSignIn(servers.fetch, servers.orchestrator, result.held)
        return 'cancelled'
      }
      attempt = undefined
      if (result.outcome === 'no-role') remove()
      if (result.outcome !== 'signed-in') return result.outcome
      session = result
      locked = false
      lastUse = Date.now()
      timer = setInterval(lockIfIdle, 1000)
      changed(state())
      return result.outcome
    },
    signOut() {
      if (session) remove()
    },
    workSignedOut() {
      if (!locked) return
      cancel()
      locked = false
      changed(state())
    },
  }
}
