// OpenID Connect with the identity provider: discovery, the authorization request, the tokens and
// the check of the ID token.
import { createHash } from 'node:crypto'
import { ask, failed, type Fetch, SignInFailure, under } from './server-fetch'

export const CLIENT_ID = 'basira-desktop'

const endpoints = {
  authorization: 'authorization_endpoint',
  token: 'token_endpoint',
  endSession: 'end_session_endpoint',
  revocation: 'revocation_endpoint',
} as const

export type Provider = Record<'issuer' | keyof typeof endpoints, string>
export type Tokens = { access: string; refresh: string; expires: number }

const refused = () => new SignInFailure('refused')

const text = (value: unknown): string => {
  if (typeof value !== 'string' || !value) throw refused()
  return value
}

export async function discover(fetch: Fetch, issuer: URL): Promise<Provider> {
  const { status, body } = await ask(fetch, under(issuer, '/.well-known/openid-configuration'))
  if (status !== 200) throw failed(status)
  const named = text(body['issuer'])
  const methods = body['code_challenge_methods_supported']
  if (!URL.canParse(named) || new URL(named).href !== issuer.href) throw refused()
  if (!Array.isArray(methods) || !methods.includes('S256')) throw refused()
  const found = Object.entries(endpoints).map(([name, field]) => {
    const address = text(body[field])
    // An address elsewhere would get the code, the verifier or the tokens.
    if (!URL.canParse(address) || new URL(address).origin !== issuer.origin) throw refused()
    return [name, address]
  })
  return { issuer: named, ...Object.fromEntries(found) } as Provider
}

type Request = { redirect: string; state: string; nonce: string; verifier: string }

export function authorizationUrl(provider: Provider, request: Request): string {
  const url = new URL(provider.authorization)
  const query = {
    client_id: CLIENT_ID,
    response_type: 'code',
    scope: 'openid',
    redirect_uri: request.redirect,
    state: request.state,
    nonce: request.nonce,
    code_challenge: createHash('sha256').update(request.verifier).digest('base64url'),
    code_challenge_method: 'S256',
    // PCs are shared: nobody gets in with the browser session of someone else.
    prompt: 'login',
  }
  for (const [name, value] of Object.entries(query)) url.searchParams.set(name, value)
  return url.href
}

export const post = (fetch: Fetch, url: string, form: Record<string, string>) =>
  ask(fetch, url, { method: 'POST', body: new URLSearchParams({ client_id: CLIENT_ID, ...form }) })

/** One call of the token endpoint. */
export async function grant(fetch: Fetch, provider: Provider, form: Record<string, string>) {
  const { status, body } = await post(fetch, provider.token, form)
  if (status !== 200) throw failed(status)
  const lasts = body['expires_in']
  if (text(body['token_type']).toLowerCase() !== 'bearer') throw refused()
  if (typeof lasts !== 'number' || !(lasts > 0)) throw refused()
  const tokens: Tokens = {
    access: text(body['access_token']),
    refresh: text(body['refresh_token']),
    expires: Date.now() + lasts * 1000,
  }
  return { tokens, idToken: body['id_token'] }
}

function claims(token: unknown): Record<string, unknown> {
  try {
    const part = Buffer.from(text(token).split('.')[1] ?? '', 'base64url').toString('utf8')
    const value: unknown = JSON.parse(part)
    if (typeof value === 'object' && value) return value as Record<string, unknown>
  } catch {
    // Not a token: refused below.
  }
  throw refused()
}

/**
 * The signature is not checked: the token came straight from the token endpoint, which OpenID
 * Connect Core 3.1.3.7 rule 6 allows.
 */
export function checkIdToken(token: unknown, issuer: string, nonce: string): void {
  const { iss, aud, azp, exp, nonce: answered } = claims(token)
  const audiences: unknown[] = Array.isArray(aud) ? aud : [aud]
  const ours =
    iss === issuer &&
    audiences.length === 1 &&
    audiences[0] === CLIENT_ID &&
    (azp === undefined || azp === CLIENT_ID)
  if (!ours || typeof exp !== 'number' || exp * 1000 <= Date.now() || answered !== nonce)
    throw refused()
}
