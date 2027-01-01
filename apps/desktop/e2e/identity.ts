// A synthetic identity provider and institute server on 127.0.0.1, with every fault as a setting,
// and the system's browser as a stub whose address the test opens itself.
import type { ElectronApplication, Fixtures, Page } from '@playwright/test'
import { createHash } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { expect, test as base } from './app'
import { serve } from './servers'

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

type Called = { route: Route; form: Record<string, string>; authorization?: string; cookie?: string }

export async function identity() {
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

  const provider = await serve((request, response) => void answer(request, response))
  const server = await serve((request, response) => void answer(request, response))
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

type Stubbed = { opened: string[]; browserFails?: boolean; skew?: number }

/** The system's browser is not started: main's call is noted here. */
export const stubBrowser = (app: ElectronApplication) =>
  app.evaluate(({ shell }) => {
    const global = Object.assign(globalThis, { opened: [] as string[] }) as unknown as Stubbed
    shell.openExternal = async (url) => {
      global.opened.push(url)
      if (global.browserFails) throw new Error('no browser')
    }
  })

export const opened = (app: ElectronApplication) =>
  app.evaluate(() => (globalThis as unknown as Stubbed).opened)

export const failBrowser = (app: ElectronApplication, fails = true) =>
  app.evaluate((_electron, fails) => {
    ;(globalThis as unknown as Stubbed).browserFails = fails
  }, fails)

/** Moves the clock of the main process on, as time asleep does. */
export const later = (app: ElectronApplication, minutes: number) =>
  app.evaluate((_electron, ms) => {
    const global = globalThis as unknown as Stubbed
    if (global.skew === undefined) {
      const real = Date.now.bind(Date)
      Date.now = () => real() + global.skew!
      global.skew = 0
    }
    global.skew += ms
  }, minutes * 60_000)

/** The clock moves on, and before the application can look at it, a key is pressed. */
export async function idleThenKey(app: ElectronApplication, minutes: number) {
  await later(app, 0)
  await app.evaluate(({ BrowserWindow }, ms) => {
    ;(globalThis as unknown as Stubbed).skew! += ms
    BrowserWindow.getAllWindows()[0]!.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Shift' })
  }, minutes * 60_000)
}

/** The address that was opened, once there are `count` of them. */
export async function request(app: ElectronApplication, count = 1): Promise<string> {
  await expect.poll(async () => (await opened(app)).length).toBeGreaterThanOrEqual(count)
  return (await opened(app))[count - 1]!
}

/** What the identity provider answers the browser with: the address of the listener. */
export async function callback(url: string): Promise<URL> {
  const response = await fetch(url, { redirect: 'manual' })
  return new URL(response.headers.get('location')!)
}

/** The browser's whole part, for the newest request; `change` spoils the answer. */
export async function browse(app: ElectronApplication, change: (answer: URL) => void = () => {}) {
  await expect.poll(async () => (await opened(app)).length).toBeGreaterThan(0)
  const url = await callback((await opened(app)).at(-1)!)
  change(url)
  return fetch(url)
}

export const topSignIn = (page: Page) => page.locator('.topbar').getByRole('button', { name: 'Sign in' })
export const userButton = (page: Page) => page.getByRole('button', { name: NAME, exact: true })
export const signInDialog = (page: Page) => page.getByRole('dialog', { name: 'Sign in' })
export const lockScreen = (page: Page) => page.getByRole('alertdialog', { name: 'Basira is locked' })

export async function signIn(app: ElectronApplication, page: Page) {
  const before = (await opened(app)).length
  await topSignIn(page).click()
  await request(app, before + 1)
  await browse(app)
  await expect(userButton(page)).toBeFocused()
}

/** With both institute addresses set and the browser stubbed; for any `test` with an app. */
export const fixtures: Fixtures<
  { idp: Identity },
  object,
  { env: Record<string, string>; app: ElectronApplication }
> = {
  // Playwright requires a destructuring pattern, even an empty one.
  // eslint-disable-next-line no-empty-pattern
  idp: async ({}, use) => {
    const idp = await identity()
    await use(idp)
    idp.close()
  },
  env: async ({ idp }, use) => use(idp.env),
  app: async ({ app }, use) => {
    await stubBrowser(app)
    await use(app)
  },
}
export const test = base.extend(fixtures)
