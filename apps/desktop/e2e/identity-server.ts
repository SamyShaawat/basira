// A synthetic identity provider and institute server on 127.0.0.1, with every fault as a setting.
// No Playwright: tools/video/stand-ins.ts runs it too.
import { createHash } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { serve } from './servers.ts'

export const NAME = 'Dr. Sample User'

/** Where an answer can be changed. */
export type Route = 'discovery' | 'token' | 'me' | 'end' | 'logout' | 'revoke'

export type Fault = {
  status?: number
  /** Merged into the usual answer; a field set to undefined is left out. */
  body?: Record<string, unknown>
  /** In place of the answer. */
  raw?: string
  redirect?: string
  /** The answer waits for this. */
  hold?: Promise<unknown>
}

const paths: Record<string, Route> = {
  '/realms/synthetic/.well-known/openid-configuration': 'discovery',
  '/realms/synthetic/protocol/openid-connect/token': 'token',
  '/me': 'me',
  '/session/end': 'end',
  '/realms/synthetic/protocol/openid-connect/logout': 'logout',
  '/realms/synthetic/protocol/openid-connect/revoke': 'revoke',
}

const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')

async function text(request: IncomingMessage) {
  let body = ''
  for await (const chunk of request) body += chunk
  return body
}

/** The sign-in page a viewer of the video sees: nothing to type, one button. */
const consentPage = (url: URL) =>
  '<!doctype html><title>Test sign-in (simulated)</title>' +
  '<body style="font:20px sans-serif;text-align:center;margin-top:20vh">' +
  '<h1>Test sign-in</h1><p>A simulated identity provider on this computer. No real account.</p>' +
  `<p><a href="${(url.pathname + url.search).replaceAll('&', '&amp;').replaceAll('"', '&quot;')}">Sign in as ${NAME}</a></p>`

type Called = { route: Route; form: Record<string, string>; authorization?: string; cookie?: string }

/** `consent` shows a page with a button first; `ports` are those of the provider and the server. */
export async function identity({ consent = false, ports = [0, 0] } = {}) {
  const faults: Partial<Record<Route, Fault>> = {}
  /** Changes of the ID token. */
  const claims: Record<string, unknown> = {}
  const calls: Called[] = []
  /** Authorization requests, as the browser made them. */
  const authorizations: Record<string, string>[] = []
  /** Everything secret that was ever given out or received. */
  const secrets: string[] = []
  const codes = new Map<string, Record<string, string>>()
  let issued = 0
  let issuer = ''

  const secret = (kind: string) => {
    const value = `MARKER-${kind}-${++issued}`
    secrets.push(value)
    return value
  }

  function tokens(nonce?: string) {
    const now = Math.floor(Date.now() / 1000)
    // Long-lived, so that a test can move the application's clock.
    const id = { iss: issuer, aud: 'basira-desktop', azp: 'basira-desktop', exp: now + 86_400, nonce }
    return {
      access_token: secret('ACCESS'),
      refresh_token: secret('REFRESH'),
      id_token: `${part({ alg: 'RS256' })}.${part({ ...id, ...claims })}.${secret('ID')}`,
      token_type: 'Bearer',
      expires_in: 300,
    }
  }

  function grant(form: Record<string, string>): [number, Record<string, unknown>] {
    if (form['grant_type'] === 'refresh_token') return [200, tokens()]
    const asked = codes.get(form['code'] ?? '')
    codes.delete(form['code'] ?? '')
    secrets.push(form['code_verifier'] ?? '')
    const challenge = createHash('sha256').update(form['code_verifier'] ?? '').digest('base64url')
    const right =
      asked &&
      challenge === asked['code_challenge'] &&
      form['redirect_uri'] === asked['redirect_uri'] &&
      form['client_id'] === 'basira-desktop'
    return right ? [200, tokens(asked['nonce'])] : [400, { error: 'invalid_grant' }]
  }

  function usual(route: Route, form: Record<string, string>): [number, Record<string, unknown>] {
    const at = `${issuer}/protocol/openid-connect`
    if (route === 'discovery')
      return [
        200,
        {
          issuer,
          authorization_endpoint: `${at}/auth`,
          token_endpoint: `${at}/token`,
          end_session_endpoint: `${at}/logout`,
          revocation_endpoint: `${at}/revoke`,
          code_challenge_methods_supported: ['plain', 'S256'],
        },
      ]
    if (route === 'token') return grant(form)
    if (route === 'me') return [200, { name: NAME, roles: ['clinician'] }]
    return [route === 'revoke' ? 200 : 204, {}]
  }

  function authorize(url: URL, response: ServerResponse) {
    if (consent && !url.searchParams.has('approve')) {
      url.searchParams.set('approve', 'yes')
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      return void response.end(consentPage(url))
    }
    const asked = Object.fromEntries(url.searchParams)
    authorizations.push(asked)
    secrets.push(asked['state']!, asked['nonce']!)
    const code = secret('CODE')
    codes.set(code, asked)
    const back = new URL(asked['redirect_uri']!)
    back.search = String(new URLSearchParams({ code, state: asked['state']!, iss: issuer }))
    response.writeHead(302, { location: back.href }).end()
  }

  async function answer(request: IncomingMessage, response: ServerResponse) {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1')
    if (url.pathname.endsWith('/auth')) return authorize(url, response)
    const route = paths[url.pathname]
    if (!route) return void response.writeHead(404).end()
    const form = Object.fromEntries(new URLSearchParams(await text(request)))
    const { authorization, cookie } = request.headers
    calls.push({ route, form, authorization, cookie })
    const fault = faults[route] ?? {}
    await fault.hold
    if (fault.redirect) return void response.writeHead(302, { location: fault.redirect }).end()
    const [status, body] = usual(route, form)
    response.writeHead(fault.status ?? status, { 'content-type': 'application/json' })
    response.end(fault.raw ?? JSON.stringify({ ...body, ...fault.body }))
  }

  const provider = await serve((request, response) => void answer(request, response), ports[0])
  const server = await serve((request, response) => void answer(request, response), ports[1])
  issuer = `${provider.url}realms/synthetic`

  return {
    issuer,
    provider,
    server,
    faults,
    claims,
    calls,
    authorizations,
    secrets,
    /** The routes called, in order. */
    routes: () => calls.map(({ route }) => route),
    env: { BASIRA_ORCHESTRATOR_URL: server.url, BASIRA_IDENTITY_PROVIDER_URL: issuer },
    reset() {
      for (const key of Object.keys(faults)) delete faults[key as Route]
      for (const key of Object.keys(claims)) delete claims[key]
      calls.length = 0
    },
    close() {
      provider.close()
      server.close()
    },
  }
}
export type Identity = Awaited<ReturnType<typeof identity>>
