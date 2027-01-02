// One attempt to sign in: discovery, the browser, the code, the tokens and who that is.
import { randomBytes } from 'node:crypto'
import type { SignInOutcome, User } from '../shared/ipc'
import { listen } from './callback'
import { authorizationUrl, checkIdToken, discover, grant } from './identity'
import { endSignIn, type Held, whoAmI } from './institute'
import { type Fetch, SignInFailure } from './server-fetch'

export type Servers = { fetch: Fetch; issuer: URL; orchestrator: URL }
export type Result =
  | { outcome: 'signed-in'; user: User; held: Held }
  | { outcome: Exclude<SignInOutcome, 'signed-in'> }

const random = () => randomBytes(32).toString('base64url')

/** After `cancel` the caller ignores what `run` answers, and ends the tokens of a sign-in. */
export function signInAttempt(
  { fetch, issuer, orchestrator }: Servers,
  browse: (url: string) => Promise<void>,
) {
  let cancelled = false
  let listener: Awaited<ReturnType<typeof listen>> | undefined
  let url: string | undefined
  function open() {
    if (url) browse(url).catch(() => listener?.end('no-browser'))
  }

  async function run(): Promise<Result> {
    let held: Held | undefined
    try {
      const provider = await discover(fetch, issuer)
      const [state, nonce, verifier] = [random(), random(), random()]
      listener = await listen(state, provider.issuer)
      const { redirect } = listener
      if (cancelled) listener.end('cancelled')
      else {
        url = authorizationUrl(provider, { redirect, state, nonce, verifier })
        open()
      }
      const answer = await listener.answer
      if (typeof answer === 'string') return { outcome: answer }
      const { tokens, idToken } = await grant(fetch, provider, {
        grant_type: 'authorization_code',
        code: answer.code,
        redirect_uri: redirect,
        code_verifier: verifier,
      })
      held = { ...tokens, provider }
      checkIdToken(idToken, provider.issuer, nonce)
      const user = await whoAmI(fetch, orchestrator, held.access)
      return { outcome: 'signed-in', user, held }
    } catch (error) {
      // Tokens that will not be used are ended at once.
      if (held) void endSignIn(fetch, orchestrator, held)
      return { outcome: error instanceof SignInFailure ? error.outcome : 'refused' }
    }
  }

  return {
    run,
    reopen: open,
    cancel() {
      cancelled = true
      listener?.end('cancelled')
    },
  }
}
