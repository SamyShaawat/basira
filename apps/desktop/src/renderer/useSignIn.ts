// Sign-in as the page sees it: the state that main keeps, the dialog, and where the focus goes.
import { useEffect, useRef, useState } from 'react'
import type { SignInOutcome, SignInState } from '../shared/ipc'
import { useSaid } from './useSaid'
import type { useStudies } from './useStudies'

/** What the dialog shows: the wait for the browser, or why there is no sign-in. */
export type Phase = 'waiting' | 'not-set-up' | Exclude<SignInOutcome, 'signed-in'>

const SIGNED_OUT = "Signed out. The institute's images were removed from this computer."
const SIGN_IN = '.topbar .sign-in'

export function useSignIn(
  page: ReturnType<typeof useStudies>,
  /** Asks first, if work would be lost. */
  guard: (action: () => void) => void,
  status: string,
) {
  const [state, setState] = useState<SignInState>({ state: 'off' })
  const [phase, setPhase] = useState<Phase>()
  const [said, say] = useSaid(status)
  // Per attempt: the answer to one that was cancelled is ignored.
  const attempt = useRef(0)
  /** What gets the focus once it is on the page. */
  const next = useRef<string>(undefined)

  useEffect(() => {
    const unsubscribe = window.basira.onSignInState(setState)
    void window.basira.signInState().then(setState)
    return unsubscribe
  }, [])
  useEffect(() => {
    const element = next.current && document.querySelector<HTMLElement>(next.current)
    if (!element) return
    element.focus()
    // A modal dialog or the lock refuses the focus: tried again at the next render.
    if (document.activeElement === element) next.current = undefined
  })

  async function start() {
    const mine = ++attempt.current
    // Until main's state has arrived, 'off' is only the page's first guess: asked again.
    if (state.state === 'off') {
      const now = await window.basira.signInState()
      if (mine !== attempt.current) return
      if (now.state === 'off') return setPhase('not-set-up')
    }
    setPhase('waiting')
    const outcome = await window.basira.signIn().catch(() => 'refused' as const)
    if (mine !== attempt.current) return
    if (outcome !== 'signed-in') return setPhase(outcome)
    setPhase(undefined)
    next.current = '.topbar .user'
  }

  /** Cancel of the wait, or Close of what the dialog says. */
  function close() {
    attempt.current++
    if (phase === 'waiting') void window.basira.cancelSignIn()
    setPhase(undefined)
  }

  const signOut = () =>
    guard(() => {
      void window.basira.signOut()
      page.discardStudy()
      say(SIGNED_OUT)
      next.current = SIGN_IN
    })

  /** Leaves the lock: back to the open study, or to the start page. */
  function workSignedOut() {
    void window.basira.workSignedOut()
    next.current = page.series && !page.onStart ? '.image' : SIGN_IN
  }

  return {
    state,
    locked: state.state === 'locked',
    phase,
    status: said,
    start: () => void start(),
    close,
    reopen: () => void window.basira.reopenSignIn(),
    signOut,
    workSignedOut,
  }
}
