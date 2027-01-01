// The institute server: who signed in, and the end of a sign-in there and at the identity provider.
import type { components } from 'contracts'
import { clean } from '../core/text'
import { type Role, roles, type User } from '../shared/ipc'
import { grant, post, type Provider, type Tokens } from './identity'
import { ask, type Fetch, SignInFailure, under } from './server-fetch'

const MAX_NAME = 200

const bearer = (access: string) => ({ authorization: `Bearer ${access}` })

export async function whoAmI(fetch: Fetch, server: URL, access: string): Promise<User> {
  const { status, body } = await ask(fetch, under(server, '/me'), { headers: bearer(access) })
  if (status === 503) throw new SignInFailure('unreachable')
  if (status === 403 && body['code'] === 'no_role') throw new SignInFailure('no-role')
  const me = body as Partial<components['schemas']['Me']>
  if (status !== 200 || typeof me.name !== 'string' || !Array.isArray(me.roles))
    throw new SignInFailure('refused')
  const known = roles.filter((role: Role) => me.roles!.includes(role))
  if (!known.length) throw new SignInFailure('no-role')
  return { name: clean(me.name).slice(0, MAX_NAME), roles: known }
}

/** What the end of a sign-in needs. */
export type Held = Tokens & { provider: Provider }

/**
 * Ends a sign-in at both servers, as far as they can be reached. The local removal has happened
 * before, so a failure has nothing to tell the user, and nothing is logged.
 */
export async function endSignIn(fetch: Fetch, server: URL, held: Held): Promise<void> {
  const attempt = (call: Promise<unknown>) => call.catch(() => undefined)
  const { provider } = held
  let { access, refresh } = held
  if (Date.now() >= held.expires) {
    const renewed = await grant(fetch, provider, {
      grant_type: 'refresh_token',
      refresh_token: refresh,
    }).catch(() => undefined)
    if (renewed) ({ access, refresh } = renewed.tokens)
  }
  await attempt(ask(fetch, under(server, '/session/end'), { method: 'POST', headers: bearer(access) }))
  // Keycloak ends the whole session for the client's refresh token. It goes before the revocation,
  // after which the token would no longer name a session.
  await attempt(post(fetch, provider.endSession, { refresh_token: refresh }))
  await attempt(post(fetch, provider.revocation, { token: refresh, token_type_hint: 'refresh_token' }))
}
