// The test side of identity-server.ts, with the system's browser as a stub whose address the test
// opens itself.
import type { ElectronApplication, Fixtures, Page } from '@playwright/test'
import { expect, test as base } from './app'
import { identity, type Identity, NAME } from './identity-server'

export { type Fault, identity, type Identity, NAME, type Route } from './identity-server'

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
