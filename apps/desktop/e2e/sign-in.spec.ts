// Sign-in at the institute's servers, against the synthetic ones of identity.ts: what is sent, what
// is accepted, and every way it does not work.
import type { ElectronApplication, Page } from '@playwright/test'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { readdir, readFile } from 'node:fs/promises'
import { request as httpRequest } from 'node:http'
import { connect } from 'node:net'
import { join } from 'node:path'
import { expect, lowContrast, resize, SIZES } from './app'
import {
  NAME,
  browse,
  callback,
  failBrowser,
  type Fault,
  type Identity,
  later,
  opened,
  request,
  signIn,
  signInDialog,
  test,
  topSignIn,
  userButton,
} from './identity'
import { open, series } from './drawing'
import { item, menu, ready } from './locators'
import { serve } from './servers'

const card = (page: Page) => page.getByRole('region', { name: 'Institute studies' })
const closeButton = (page: Page) => signInDialog(page).getByRole('button', { name: 'Close', exact: true })
const NOT_SET_UP =
  'Sign-in is for institutes that run their own Basira servers. None is set up on this computer. ' +
  'Everything in Basira works without signing in.'

/** The controls of the top bar that end beyond its padding: the window clips them. */
const spilled = (page: Page) =>
  page.locator('.topbar').evaluate((bar) => {
    const edge = bar.getBoundingClientRect().right - parseFloat(getComputedStyle(bar).paddingRight)
    return [...bar.querySelectorAll('button, .study')]
      .filter((control) => control.getBoundingClientRect().right > edge + 0.1)
      .map((control) => control.textContent)
  })
const fits = (page: Page) => expect.poll(() => spilled(page)).toEqual([])

test('signs in with PKCE and a fresh password, and shows the name and role', async ({ app, page, idp }) => {
  await expect(card(page)).toContainText("Sign in to search the institute's studies.")
  await ready(page)
  // Nothing leaves before "Sign in" is pressed.
  expect(idp.provider.seen.requests + idp.server.seen.requests).toBe(0)
  await signIn(app, page)

  const [asked] = idp.authorizations
  expect(asked).toMatchObject({
    client_id: 'basira-desktop',
    response_type: 'code',
    scope: 'openid',
    code_challenge_method: 'S256',
    prompt: 'login',
  })
  expect(asked!['redirect_uri']).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/callback$/)
  for (const name of ['state', 'nonce', 'code_challenge']) expect(asked![name]).toHaveLength(43)
  const exchange = idp.calls.find(({ route }) => route === 'token')!.form
  expect(createHash('sha256').update(exchange['code_verifier']!).digest('base64url')).toBe(
    asked!['code_challenge'],
  )
  expect(idp.routes()).toEqual(['discovery', 'token', 'me'])
  expect(idp.calls.at(-1)!.authorization).toMatch(/^Bearer MARKER-ACCESS-/)
  expect(idp.calls.map(({ cookie }) => cookie)).toEqual([undefined, undefined, undefined])

  await expect(signInDialog(page)).toHaveCount(0)
  await expect(card(page)).toContainText('Study search is not built yet.')
  await page.keyboard.press('Enter')
  const menu = page.getByRole('menu', { name: `${NAME}, Clinician` })
  await expect(menu).toContainText('Clinician')
  await expect(menu.getByRole('menuitem')).toHaveText(['Sign out'])
  await expect(item(page, 'Sign out')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await expect(userButton(page)).toBeFocused()
})

test('keeps tokens, code and name out of the page, its storage, the profile and the log', async ({
  app,
  page,
  idp,
  userData,
}) => {
  let log = ''
  app.process().stdout!.on('data', (chunk) => (log += String(chunk)))
  app.process().stderr!.on('data', (chunk) => (log += String(chunk)))
  await signIn(app, page)
  expect(idp.secrets.length).toBeGreaterThan(5)
  // The viewer takes this store from the page; no study is open here, so the real one is read.
  expect(await page.evaluate(() => sessionStorage instanceof Storage)).toBe(true)

  const held = await page.evaluate(async () =>
    JSON.stringify([
      document.documentElement.outerHTML,
      { ...localStorage },
      { ...sessionStorage },
      await window.basira.signInState(),
      (await indexedDB.databases()).length,
    ]),
  )
  const files = await readdir(userData, { recursive: true, withFileTypes: true })
  const profile = await Promise.all(
    files
      .filter((file) => file.isFile())
      .map((file) => readFile(join(file.parentPath, file.name), 'latin1').catch(() => '')),
  )
  for (const secret of idp.secrets) {
    expect(held).not.toContain(secret)
    expect(profile.join('\n')).not.toContain(secret)
    expect(log).not.toContain(secret)
  }
  expect(profile.join('\n')).not.toContain(NAME)
  expect(log).not.toContain(NAME)
})

for (const [missing, env] of [
  ['both', {}],
  ['the identity provider', { BASIRA_ORCHESTRATOR_URL: 'http://127.0.0.1:9' }],
  ['the institute server', { BASIRA_IDENTITY_PROVIDER_URL: 'http://127.0.0.1:9' }],
] as const)
  test.describe(`without ${missing}`, () => {
    test.use({ env })
    test('has the button, says that no server is set up, and sends nothing', async ({ app, page, idp }) => {
      await ready(page)
      await expect(card(page)).toHaveCount(0)
      await topSignIn(page).click()
      await expect(signInDialog(page)).toContainText(NOT_SET_UP)
      await expect(closeButton(page)).toBeFocused()
      // Close and ×, and no picture of a warning.
      await expect(signInDialog(page).getByRole('button')).toHaveCount(2)
      await expect(signInDialog(page).locator('svg')).toHaveCount(0)
      expect(await page.evaluate(() => window.basira.signInState())).toEqual({ state: 'off' })
      expect(await page.evaluate(() => window.basira.signIn())).toBe('refused')
      expect(await opened(app)).toEqual([])
      expect(idp.calls).toEqual([])
    })
  })

test.describe('without servers', () => {
  test.use({ env: {} })

  test('opens and closes by keyboard and pointer, and gives the focus back', async ({ page }) => {
    await ready(page)
    const ways = [
      () => page.keyboard.press('Escape'),
      () => page.keyboard.press('Enter'),
      () => signInDialog(page).getByRole('button', { name: 'Close dialog' }).click(),
    ]
    await topSignIn(page).focus()
    for (const [i, closeIt] of ways.entries()) {
      await page.keyboard.press(i % 2 ? 'Space' : 'Enter')
      await expect(closeButton(page)).toBeFocused()
      await closeIt()
      await expect(signInDialog(page)).toHaveCount(0)
      await expect(topSignIn(page)).toBeFocused()
    }
  })

  for (const [width, height, zoom] of SIZES)
    for (const theme of ['Light', 'Dark'])
      test(`reads well at ${width}x${height}, zoom ${zoom}, ${theme}`, async ({ app, page }) => {
        await resize(app, page, width, height, zoom)
        if (theme === 'Dark') await page.locator('.topbar').getByRole('button', { name: 'Dark mode' }).click()
        await fits(page)
        expect(await page.evaluate(lowContrast)).toEqual([])
        await topSignIn(page).click()
        await expect(signInDialog(page)).toBeInViewport({ ratio: 1 })
        expect(await page.evaluate(lowContrast)).toEqual([])
      })
})

// The page's first guess is that there is no server: a click before main's state must not act on it.
test('takes the state anew when "Sign in" is pressed before it has arrived', async ({ app, page }) => {
  await ready(page)
  await app.evaluate(({ ipcMain }) => {
    let asked = 0
    ipcMain.removeHandler('sign-in:state')
    ipcMain.handle('sign-in:state', () =>
      asked++ ? { state: 'signed-out' } : new Promise(() => {}),
    )
  })
  await page.reload()
  await topSignIn(page).click()
  await expect(signInDialog(page)).toContainText('Your browser has opened.')
})

/** An answer that waits until the test lets it go. */
function gate() {
  let open = () => {}
  const opened = new Promise<void>((resolve) => (open = resolve))
  return { open, opened }
}

const FAILURES = {
  cancelled: 'Sign-in was cancelled in the browser.',
  timeout: 'No answer came from the browser in time.',
  unreachable: 'The sign-in service cannot be reached.',
  'no-browser': 'Your browser could not be opened.',
  refused: 'The answer from the sign-in service was refused.',
  'no-role': 'Your account has no access to Basira. Ask your administrator.',
}

/** The dialog says why, nobody is signed in, and it is closed again. */
async function fails(page: Page, outcome: keyof typeof FAILURES) {
  await expect(signInDialog(page)).toContainText(FAILURES[outcome])
  await expect(signInDialog(page).getByRole('button', { name: 'Try again' })).toBeFocused()
  expect(await page.evaluate(() => window.basira.signInState())).toEqual({ state: 'signed-out' })
  await page.keyboard.press('Escape')
  await expect(signInDialog(page)).toHaveCount(0)
}

/** Presses "Sign in" and lets the browser answer. */
async function attempt(app: ElectronApplication, page: Page, change?: (answer: URL) => void) {
  const before = (await opened(app)).length
  await topSignIn(page).click()
  await request(app, before + 1)
  await browse(app, change)
}

const ended = (idp: Identity) =>
  expect.poll(() => idp.routes().filter((route) => route === 'logout' || route === 'revoke'))

const elsewhere = (idp: Identity, path: string) => `${idp.server.url}${path}`

const discoveryFaults: [string, (idp: Identity) => Fault, keyof typeof FAILURES][] = [
  ['another issuer', () => ({ body: { issuer: 'https://other.invalid' } }), 'refused'],
  ['no S256', () => ({ body: { code_challenge_methods_supported: ['plain'] } }), 'refused'],
  ['no PKCE methods', () => ({ body: { code_challenge_methods_supported: undefined } }), 'refused'],
  ['not found', () => ({ status: 404 }), 'refused'],
  ['a server error', () => ({ status: 503 }), 'unreachable'],
  ['a redirect', (idp) => ({ redirect: elsewhere(idp, 'discovery') }), 'unreachable'],
  // Past the time limit of a request.
  ['no answer', () => ({ hold: new Promise(() => {}) }), 'unreachable'],
  ['no JSON', () => ({ raw: '<html>' }), 'refused'],
  ['a huge answer', () => ({ body: { padding: 'x'.repeat(70_000) } }), 'refused'],
  // The other configured origin, which the session would let through.
  ...['authorization', 'token', 'end_session', 'revocation'].map(
    (name): [string, (idp: Identity) => Fault, 'refused'] => [
      `a foreign ${name} endpoint`,
      (idp) => ({ body: { [`${name}_endpoint`]: elsewhere(idp, name) } }),
      'refused',
    ],
  ),
]

for (const [name, fault, outcome] of discoveryFaults)
  test(`does not open the browser after discovery with ${name}`, async ({ app, page, idp }) => {
    idp.faults.discovery = fault(idp)
    await topSignIn(page).click()
    await fails(page, outcome)
    expect(await opened(app)).toEqual([])
    expect(idp.routes()).toEqual(['discovery'])
    expect(idp.server.seen.requests).toBe(0)
  })

const tokenFaults: [string, Fault, keyof typeof FAILURES][] = [
  ['the code refused', { status: 400 }, 'refused'],
  ['a server error', { status: 500 }, 'unreachable'],
  ['another token type', { body: { token_type: 'mac' } }, 'refused'],
  ['no refresh token', { body: { refresh_token: undefined } }, 'refused'],
  ['no access token', { body: { access_token: undefined } }, 'refused'],
  ['no lifetime', { body: { expires_in: 0 } }, 'refused'],
  ['a huge answer', { body: { padding: 'x'.repeat(70_000) } }, 'refused'],
]

for (const [name, fault, outcome] of tokenFaults)
  test(`does not sign in with ${name} at the token endpoint`, async ({ app, page, idp }) => {
    idp.faults.token = fault
    await attempt(app, page)
    await fails(page, outcome)
    expect(idp.routes()).toEqual(['discovery', 'token'])
  })

const badClaims: [string, Record<string, unknown>][] = [
  ['of another issuer', { iss: 'https://other.invalid' }],
  ['for another client', { aud: 'other' }],
  ['for two clients', { aud: ['basira-desktop', 'other'] }],
  ['authorised for another client', { azp: 'other' }],
  ['that has run out', { exp: 1 }],
  ['without an end', { exp: undefined }],
  ['of another request', { nonce: 'other' }],
]

for (const [name, claims] of badClaims)
  test(`refuses an ID token ${name}, and ends its tokens`, async ({ app, page, idp }) => {
    Object.assign(idp.claims, claims)
    await attempt(app, page)
    await fails(page, 'refused')
    await ended(idp).toEqual(['logout', 'revoke'])
    // The name was not asked for.
    expect(idp.routes()).not.toContain('me')
  })

test('refuses an answer without a readable ID token', async ({ app, page, idp }) => {
  idp.faults.token = { body: { id_token: 'not-a-token' } }
  await attempt(app, page)
  await fails(page, 'refused')
  await ended(idp).toEqual(['logout', 'revoke'])
})

const meFaults: [string, (idp: Identity) => Fault, keyof typeof FAILURES][] = [
  ['no_role', () => ({ status: 403, body: { code: 'no_role' } }), 'no-role'],
  ['no known role', () => ({ body: { roles: ['nurse'] } }), 'no-role'],
  ['no roles at all', () => ({ body: { roles: [] } }), 'no-role'],
  ['not_allowed', () => ({ status: 403, body: { code: 'not_allowed' } }), 'refused'],
  ['a refused token', () => ({ status: 401 }), 'refused'],
  ['no keys to check with', () => ({ status: 503 }), 'unreachable'],
  ['another error', () => ({ status: 500 }), 'refused'],
  ['a name that is no text', () => ({ body: { name: 7 } }), 'refused'],
  ['a redirect', (idp) => ({ redirect: `${idp.server.url}elsewhere` }), 'unreachable'],
  ['a huge answer', () => ({ body: { padding: 'x'.repeat(70_000) } }), 'refused'],
]

for (const [name, fault, outcome] of meFaults)
  test(`does not sign in when the institute server answers with ${name}`, async ({
    app,
    page,
    idp,
  }) => {
    idp.faults.me = fault(idp)
    await attempt(app, page)
    await fails(page, outcome)
    // The session of the browser's answer ends, so that another account can be used.
    await ended(idp).toEqual(['logout', 'revoke'])
    await expect(card(page)).toContainText('Sign in to search')
  })

test('shows every known role, and a name as text, cut and without control characters', async ({
  app,
  page,
  idp,
}) => {
  const name = `<img src=x>\u202e${'n'.repeat(300)}`
  idp.faults.me = { body: { name, roles: ['auditor', 'nurse', 'administrator'] } }
  await attempt(app, page)
  await expect(page.locator('.topbar .user')).toBeFocused()
  const state = await page.evaluate(() => window.basira.signInState())
  expect(state).toEqual({
    state: 'signed-in',
    name: `<img src=x> ${'n'.repeat(188)}`,
    roles: ['administrator', 'auditor'],
  })
  await page.locator('.topbar .user').click()
  await expect(page.locator('.who')).toContainText('<img src=x>')
  await expect(page.locator('.who')).toContainText('Administrator, Auditor')
  await expect(page.locator('.topbar img, .who img')).toHaveCount(0)
})

const answers: [string, (answer: URL) => void, keyof typeof FAILURES][] = [
  ['another state', (url) => url.searchParams.set('state', 'other'), 'refused'],
  ['no state', (url) => url.searchParams.delete('state'), 'refused'],
  ['another issuer', (url) => url.searchParams.set('iss', 'https://other.invalid'), 'refused'],
  ['no code', (url) => url.searchParams.delete('code'), 'refused'],
  ['another error', (url) => url.searchParams.set('error', 'server_error'), 'refused'],
  ['a refusal by the user', (url) => url.searchParams.set('error', 'access_denied'), 'cancelled'],
]

for (const [name, change, outcome] of answers)
  test(`ends the attempt on an answer with ${name}`, async ({ app, page, idp }) => {
    await attempt(app, page, change)
    await fails(page, outcome)
    expect(idp.routes()).toEqual(['discovery'])
  })

test('takes an answer that does not name its issuer', async ({ app, page }) => {
  await attempt(app, page, (url) => url.searchParams.delete('iss'))
  await expect(userButton(page)).toBeVisible()
})

/** A request to the listener as anything on this PC could send it. */
function call(url: URL, options: { method?: string; host?: string } = {}) {
  return new Promise<{ status: number; headers: Record<string, unknown>; body: string }>(
    (resolve, reject) => {
      const headers = options.host ? { host: options.host } : {}
      httpRequest(url, { method: options.method ?? 'GET', headers, agent: false }, (response) => {
        let body = ''
        response.on('data', (chunk) => (body += String(chunk)))
        response.on('end', () => resolve({ status: response.statusCode!, headers: response.headers, body }))
      })
        .on('error', reject)
        .end()
    },
  )
}

const refusedConnection = (url: URL) => expect(call(url)).rejects.toThrow('ECONNREFUSED')

test('listens for one right answer only, and says nothing of it', async ({ app, page }) => {
  await topSignIn(page).click()
  const back = await callback(await request(app))
  const elsewhere = new URL('/other', back)
  elsewhere.search = back.search
  for (const answer of [
    call(elsewhere),
    call(back, { method: 'POST' }),
    call(back, { host: `localhost:${back.port}` }),
    call(back, { host: 'attacker.invalid' }),
  ])
    expect(await answer).toMatchObject({ status: 404, body: '' })
  await expect(signInDialog(page)).toContainText('Your browser has opened.')

  // A connection that is held open must not keep the listener.
  const idle = connect(Number(back.port), '127.0.0.1')
  const closed = once(idle, 'close')
  await once(idle, 'connect')
  back.searchParams.set('extra', 'MARKER-ECHO')
  const answer = await call(back)
  expect(answer.status).toBe(200)
  expect(answer.body).toContain('You can close this tab and go back to Basira.')
  expect(answer.body).not.toContain('MARKER')
  expect(answer.headers).toMatchObject({
    'content-security-policy': "default-src 'none'",
    'cache-control': 'no-store',
  })
  await closed
  await refusedConnection(back)
  await expect(userButton(page)).toBeVisible()
})

test('says in the browser that a refused sign-in did not finish', async ({ app, page }) => {
  await topSignIn(page).click()
  const back = await callback(await request(app))
  back.searchParams.set('state', 'other')
  expect((await call(back)).body).toContain('Sign-in did not finish.')
})

test('stops waiting after five minutes', async ({ app, page }) => {
  await topSignIn(page).click()
  const back = await callback(await request(app))
  await later(app, 5)
  await fails(page, 'timeout')
  await refusedConnection(back)
})

test('opens the same request again, and says when no browser opens', async ({ app, page }) => {
  await failBrowser(app)
  await topSignIn(page).click()
  await fails(page, 'no-browser')
  await failBrowser(app, false)
  await topSignIn(page).click()
  const first = await request(app, 2)
  await signInDialog(page).getByRole('button', { name: 'Open the browser again' }).click()
  expect(await request(app, 3)).toBe(first)
  await failBrowser(app)
  await signInDialog(page).getByRole('button', { name: 'Open the browser again' }).click()
  await fails(page, 'no-browser')
  await refusedConnection(await callback(first))
})

test('follows the wireframe: words, focus, keys and where the focus returns', async ({
  app,
  page,
  idp,
}) => {
  const waiting = signInDialog(page)
  const button = (name: string) => waiting.getByRole('button', { name, exact: true })
  const fromCard = card(page).getByRole('button', { name: 'Sign in' })
  for (const [from, close] of [
    [topSignIn(page), () => page.keyboard.press('Escape')],
    [fromCard, () => button('Cancel').click()],
    [fromCard, () => button('Close dialog').click()],
  ] as const) {
    await from.press('Enter')
    await expect(waiting).toContainText('Your browser has opened. Sign in there, then come back to Basira.')
    await expect(button('Cancel')).toBeFocused()
    await expect(button('Open the browser again')).toBeVisible()
    await close()
    await expect(waiting).toHaveCount(0)
    await expect(from).toBeFocused()
  }
  // The top bar's button comes after the theme button.
  await page.locator('.topbar').getByRole('button', { name: /mode/ }).focus()
  await page.keyboard.press('Tab')
  await expect(topSignIn(page)).toBeFocused()

  idp.faults.discovery = { status: 500 }
  await topSignIn(page).press(' ')
  for (const name of ['Try again', 'Close', 'Close dialog', 'Try again']) {
    if (name !== 'Try again') await page.keyboard.press(name === 'Close' ? 'Tab' : 'Shift+Tab')
    await expect(button(name)).toBeVisible()
  }
  delete idp.faults.discovery
  await button('Try again').click()
  await request(app, 4)
  await browse(app)
  await expect(userButton(page)).toBeFocused()
})

test('ignores the browser once the wait was cancelled', async ({ app, page, idp }) => {
  await topSignIn(page).click()
  const back = await callback(await request(app))
  await signInDialog(page).getByRole('button', { name: 'Cancel' }).click()
  await refusedConnection(back)
  expect(idp.routes()).toEqual(['discovery'])
  await expect(topSignIn(page)).toBeVisible()
})

test('opens no browser when cancelled during discovery', async ({ app, page, idp }) => {
  const held = gate()
  idp.faults.discovery = { hold: held.opened }
  await topSignIn(page).click()
  await expect.poll(() => idp.routes()).toEqual(['discovery'])
  await page.keyboard.press('Escape')
  held.open()
  // A second attempt passes the first, whose end has come by then.
  delete idp.faults.discovery
  await signIn(app, page)
  expect(await opened(app)).toHaveLength(1)
})

for (const route of ['token', 'me'] as const)
  test(`ends the tokens that arrive after Cancel, held at ${route}`, async ({ app, page, idp }) => {
    const held = gate()
    idp.faults[route] = { hold: held.opened }
    await attempt(app, page)
    await expect.poll(() => idp.routes()).toContain(route)
    await page.keyboard.press('Escape')
    await expect(signInDialog(page)).toHaveCount(0)
    held.open()
    await ended(idp).toEqual(['logout', 'revoke'])
    expect(await page.evaluate(() => window.basira.signInState())).toEqual({ state: 'signed-out' })
    await expect(topSignIn(page)).toBeVisible()
  })

test('gives the user button the focus although the answer comes while the dialog is still open', async ({
  app,
  page,
}) => {
  // React yields once it has drawn the user button, and its next task, which acts on that drawing,
  // comes late.
  await page.addInitScript(() => {
    let skew = 0
    let late = false
    const now = performance.now.bind(performance)
    performance.now = () => now() + skew
    window.MessageChannel = class extends MessageChannel {
      constructor() {
        super()
        const send = this.port2.postMessage.bind(this.port2)
        this.port2.postMessage = (message: unknown) => {
          if (late) setTimeout(() => send(message), 500)
          else send(message)
          late = false
        }
      }
    }
    for (const method of ['appendChild', 'insertBefore'] as const) {
      const real = Node.prototype[method] as (this: Node, ...args: Node[]) => Node
      Node.prototype[method] = function (this: Node, ...args: Node[]) {
        if (args[0] instanceof Element && args[0].querySelector('.user')) {
          skew += 100
          late = true
        }
        return real.apply(this, args)
      } as never
    }
  })
  await page.reload()
  // Main's answer leaves in between: after the drawing and before that task.
  await app.evaluate(({ BrowserWindow }) => {
    const contents = BrowserWindow.getAllWindows()[0]!.webContents
    const send = contents.send.bind(contents)
    contents.send = (channel: string, ...args: unknown[]) => {
      send(channel, ...args)
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250)
    }
  })
  await signIn(app, page)
})

test('keeps only the newer of two attempts', async ({ app, page, idp }) => {
  const outcomes = page.evaluate(async () => {
    const first = window.basira.signIn()
    // Asked once the first has its browser.
    await new Promise<void>((done) => addEventListener('second', () => done(), { once: true }))
    return Promise.all([first, window.basira.signIn()])
  })
  const old = await callback(await request(app))
  await page.evaluate(() => dispatchEvent(new Event('second')))
  await request(app, 2)
  await refusedConnection(old)
  await browse(app)
  expect(await outcomes).toEqual(['cancelled', 'signed-in'])
  expect(idp.routes().filter((route) => route === 'token')).toHaveLength(1)
})

test('signs in after the page was loaded again during the wait', async ({ app, page }) => {
  await topSignIn(page).click()
  await request(app)
  await page.reload()
  await expect(topSignIn(page)).toBeVisible()
  await expect(signInDialog(page)).toHaveCount(0)
  await browse(app)
  await expect(userButton(page)).toBeVisible()
  await page.reload()
  await expect(userButton(page)).toBeVisible()
})

test('lets the sign-in session reach the two configured servers only', async ({ app, idp }) => {
  const other = await serve()
  const reach = (url: string) =>
    app.evaluate(
      ({ session }, url) =>
        session
          .fromPartition('server')
          .fetch(url)
          .then(
            () => 'reached',
            () => 'blocked',
          ),
      url,
    )
  expect(await reach(`${idp.provider.url}x`)).toBe('reached')
  expect(await reach(`${idp.server.url}x`)).toBe('reached')
  expect(await reach(other.url)).toBe('blocked')
  expect(other.seen.requests).toBe(0)
  other.close()
})

for (const [width, height, zoom] of SIZES)
  for (const theme of ['Light', 'Dark'])
    test(`reads well at ${width}x${height}, zoom ${zoom}, ${theme}`, async ({ app, page, idp }) => {
      await resize(app, page, width, height, zoom)
      if (theme === 'Dark') await page.locator('.topbar').getByRole('button', { name: 'Dark mode' }).click()
      const readable = async () => expect(await page.evaluate(lowContrast)).toEqual([])
      await expect(card(page)).toBeVisible()
      await fits(page)
      await readable()
      idp.faults.me = { status: 401 }
      await topSignIn(page).click()
      await expect(signInDialog(page)).toContainText('Your browser has opened.')
      await expect(signInDialog(page)).toBeInViewport({ ratio: 1 })
      await readable()
      await request(app)
      await browse(app)
      await expect(signInDialog(page)).toContainText(FAILURES.refused)
      await readable()
      delete idp.faults.me
      await signInDialog(page).getByRole('button', { name: 'Try again' }).click()
      await request(app, 2)
      await browse(app)
      await userButton(page).click()
      await expect(page.getByRole('menu')).toBeInViewport({ ratio: 1 })
      await readable()
    })

for (const [width, height, zoom] of SIZES)
  for (const theme of ['Light', 'Dark'])
    test(`keeps the longest name in the top bar at ${width}x${height}, zoom ${zoom}, ${theme}`, async ({
      app,
      page,
      idp,
      data,
    }) => {
      const name = 'n'.repeat(200)
      idp.faults.me = { body: { name } }
      const user = page.locator('.topbar .user')
      await resize(app, page, width, height, zoom)
      if (theme === 'Dark') await page.locator('.topbar').getByRole('button', { name: 'Dark mode' }).click()
      await open(app, page, data, { a: series(1, {}) })
      await fits(page)
      await attempt(app, page)
      await expect(user).toBeFocused()
      await fits(page)
      await user.click()
      await expect(page.getByRole('menu')).toBeInViewport({ ratio: 1 })
      await expect(page.locator('.who')).toContainText(name)
      await page.keyboard.press('Escape')
      await menu(page, 'File', 'Close study')
      await expect(card(page)).toBeVisible()
      await fits(page)
      await expect(user).toHaveAccessibleName(name)
    })
