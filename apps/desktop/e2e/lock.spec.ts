// The end of a sign-in: "Sign out", and the lock after 15 minutes without a key or the pointer. What
// leaves this PC, what is removed from it, and what of a local study stays.
import type { ElectronApplication, Page } from '@playwright/test'
import { join } from 'node:path'
import { drop, expect, lowContrast, resize, SIZES } from './app'
import { company } from './company'
import { area, discard, labels, measure, open, series } from './drawing'
import {
  browse,
  idleThenKey,
  later,
  lockScreen,
  NAME,
  opened,
  request,
  signIn,
  signInDialog,
  test,
  topSignIn,
  userButton,
} from './identity'
import { answer, dialog, item, question, ready, status } from './locators'

const SIGNED_OUT = "Signed out. The institute's images were removed from this computer."
const LOCKED_TEXT =
  "You were away for 15 minutes. The institute's images were removed from this computer."

const state = (page: Page) => page.evaluate(async () => (await window.basira.signInState()).state)
const recent = (page: Page) => page.evaluate(async () => (await window.basira.recent()).length)
const lockButton = (page: Page, name: string) =>
  lockScreen(page).getByRole('button', { name, exact: true })
const ENDING = ['end', 'logout', 'revoke']
const endings = (routes: string[]) => routes.filter((route) => ENDING.includes(route))

async function signOut(page: Page) {
  await userButton(page).click()
  await item(page, 'Sign out').click()
}

async function lock(app: ElectronApplication, page: Page) {
  await later(app, 15)
  await expect(lockScreen(page)).toBeVisible()
  await expect(lockButton(page, 'Sign in again')).toBeFocused()
}

async function workOn(page: Page) {
  await lockButton(page, 'Work on without signing in').click()
  await expect(lockScreen(page)).toHaveCount(0)
}

/** A local study with one measurement, its folder in the recent list, and signed in. */
async function working(app: ElectronApplication, page: Page, data: string) {
  await open(app, page, data, { a: series(1, {}) })
  await measure(page)
  await signIn(app, page)
}

/** The measurement of the study that was open is there. */
async function kept(page: Page) {
  await expect(labels(page)).toHaveCount(1)
}

test('signs out: the study closes, the recent list goes, and the servers are told', async ({
  app,
  page,
  idp,
  data,
}) => {
  await signIn(app, page)
  await open(app, page, data, { a: series(1, {}) })
  expect(await recent(page)).toBeGreaterThan(0)
  await signOut(page)

  await expect(topSignIn(page)).toBeFocused()
  await expect(status(page)).toHaveText(SIGNED_OUT)
  await expect(page.getByText('No study open')).toBeVisible()
  await expect(labels(page)).toHaveCount(0)
  expect(await recent(page)).toBe(0)
  await item(page, 'File').click()
  await expect(item(page, 'Open recent')).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect.poll(() => endings(idp.routes())).toEqual(ENDING)
  const [end, logout, revoke] = idp.calls.slice(-3)
  expect(end!.authorization).toMatch(/^Bearer MARKER-ACCESS-/)
  expect(logout!.form).toMatchObject({ client_id: 'basira-desktop' })
  expect(logout!.form['refresh_token']).toMatch(/^MARKER-REFRESH-/)
  expect(revoke!.form).toEqual({
    client_id: 'basira-desktop',
    token: logout!.form['refresh_token'],
    token_type_hint: 'refresh_token',
  })
  // The next status takes the message's place.
  await page.getByRole('button', { name: 'Open the sample study' }).click()
  await expect(status(page)).toHaveText('Loaded 12 images', { timeout: 20_000 })
})

test('renews a token that has run out before it ends the session', async ({ app, page, idp }) => {
  await signIn(app, page)
  const first = idp.calls.at(-1)!.authorization
  idp.reset()
  await later(app, 6)
  await signOut(page)
  await expect.poll(() => idp.routes()).toEqual(['token', ...ENDING])
  expect(idp.calls[0]!.form['grant_type']).toBe('refresh_token')
  expect(idp.calls[1]!.authorization).not.toBe(first)
})

test('goes on to end the sign-in when the token cannot be renewed', async ({ app, page, idp }) => {
  await signIn(app, page)
  idp.reset()
  idp.faults.token = { status: 400 }
  await later(app, 6)
  await signOut(page)
  await expect.poll(() => idp.routes()).toEqual(['token', ...ENDING])
})

for (const [name, broken] of [
  ['answer with errors', { status: 500 }],
  ['do not answer', { hold: new Promise(() => {}) }],
] as const)
  test(`removes everything here at once when the servers ${name}`, async ({ app, page, idp }) => {
    await signIn(app, page)
    idp.faults.end = idp.faults.logout = idp.faults.revoke = broken
    await signOut(page)
    await expect(topSignIn(page)).toBeFocused()
    await expect(status(page)).toHaveText(SIGNED_OUT)
    expect(await state(page)).toBe('signed-out')
    // Each is tried, each with its time limit, and nothing is said of it.
    await expect.poll(() => endings(idp.routes()), { timeout: 20_000 }).toEqual(ENDING)
    await expect(dialog(page)).toHaveCount(0)
  })

test('asks before a sign-out loses work, and Cancel stays signed in', async ({
  app,
  page,
  idp,
  data,
}) => {
  await working(app, page, data)
  idp.reset()
  await signOut(page)
  await expect(question(page)).toContainText('1 measurement')
  await expect(answer(page, 'Cancel')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(question(page)).toHaveCount(0)
  expect(await state(page)).toBe('signed-in')
  await kept(page)
  expect(idp.calls).toEqual([])

  await signOut(page)
  await discard(page)
  await expect(topSignIn(page)).toBeFocused()
  await expect(labels(page)).toHaveCount(0)
  await expect.poll(() => endings(idp.routes())).toEqual(ENDING)
})

test('locks after 15 minutes without use, not after 14', async ({ app, page, idp }) => {
  await signIn(app, page)
  idp.reset()
  await idleThenKey(app, 14)
  expect(await state(page)).toBe('signed-in')
  await lock(app, page)
  await expect(lockScreen(page)).toContainText(LOCKED_TEXT)
  await expect(lockScreen(page).getByRole('heading', { name: 'Basira is locked' })).toBeVisible()
  await expect.poll(() => endings(idp.routes())).toEqual(ENDING)
  expect(await state(page)).toBe('locked')
})

test('counts the time from the last key or pointer use', async ({ app, page }) => {
  await signIn(app, page)
  for (const use of [
    () => page.keyboard.press('Shift'),
    () => page.mouse.move(300, 300),
    () => page.mouse.wheel(0, 100),
    () => page.mouse.click(5, 300),
  ]) {
    await later(app, 10)
    await use()
    // Without the reset above this one finds 20 minutes, and locks.
    await later(app, 10)
    await page.keyboard.press('Shift')
    expect(await state(page)).toBe('signed-in')
  }
})

test('is locked by the first key after the computer slept', async ({ app, page }) => {
  await signIn(app, page)
  await idleThenKey(app, 60)
  expect(await state(page)).toBe('locked')
  await expect(lockScreen(page)).toBeVisible()
})

test('leaves nothing but the lock to see or to use', async ({ app, page, data }) => {
  await working(app, page, data)
  await lock(app, page)
  const tree = await page.locator('body').ariaSnapshot()
  expect(tree.split('\n').map((line) => line.trim())).toEqual([
    '- alertdialog "Basira is locked":',
    '- heading "Basira is locked" [level=2]',
    '- paragraph: ' + LOCKED_TEXT,
    '- button "Sign in again"',
    '- button "Work on without signing in"',
  ])
  await expect(page.locator('.app')).toBeHidden()
  await expect(page).toHaveTitle('Basira')
  await expect(page.getByRole('status')).toHaveCount(0)

  // Esc, also after a click beside the buttons, where the dialog does not hear the key.
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape')
  await page.mouse.click(5, 5)
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape')
  await expect(lockScreen(page)).toBeVisible()

  await lockButton(page, 'Sign in again').focus()
  await page.keyboard.press('Tab')
  await expect(lockButton(page, 'Work on without signing in')).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(lockButton(page, 'Sign in again')).toBeFocused()

  await app.evaluate(({ dialog }) => {
    dialog.showOpenDialog = () => {
      Object.assign(globalThis, { askedLocked: true })
      return new Promise(() => {})
    }
  })
  for (const key of ['Control+o', 'Control+w', 'Alt+f', 'F1', 'Control+Comma', 'm', 'Delete'])
    await page.keyboard.press(key)
  await drop(page, [join(data, 'a')])
  await workOn(page)
  expect(await app.evaluate(() => 'askedLocked' in globalThis)).toBe(false)
  await expect(dialog(page)).toHaveCount(0)
  await expect(page.getByRole('menu')).toHaveCount(0)
  await kept(page)
})

test('keeps the local study for the way on without signing in', async ({ app, page, data }) => {
  await working(app, page, data)
  await lock(app, page)
  expect(await recent(page)).toBe(0)
  await workOn(page)
  await kept(page)
  await expect(page.locator('.image')).toBeFocused()
  await expect(topSignIn(page)).toBeVisible()
  expect(await state(page)).toBe('signed-out')
  // Signed out, nothing locks.
  await idleThenKey(app, 60)
  await expect(lockScreen(page)).toHaveCount(0)
})

test('gives the image the focus although the page is drawn again before the lock is gone', async ({
  app,
  page,
  data,
}) => {
  await working(app, page, data)
  await lock(app, page)
  // The change of state is held back, and one more "locked" draws the page once in between.
  await app.evaluate(({ BrowserWindow }) => {
    const contents = BrowserWindow.getAllWindows()[0]!.webContents
    const send = contents.send.bind(contents)
    contents.send = (channel: string) => {
      send(channel, { state: 'locked' })
      Object.assign(globalThis, { release: () => send(channel, { state: 'signed-out' }) })
    }
  })
  await lockButton(page, 'Work on without signing in').click()
  await expect.poll(() => app.evaluate(() => 'release' in globalThis)).toBe(true)
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done))))
  await app.evaluate(() => (globalThis as unknown as { release: () => void }).release())
  await expect(lockScreen(page)).toHaveCount(0)
  await expect(page.locator('.image')).toBeFocused()
})

test('keeps the local study for the way on by signing in again', async ({ app, page, idp, data }) => {
  await working(app, page, data)
  await lock(app, page)
  await lockButton(page, 'Sign in again').click()
  await expect(signInDialog(page)).toContainText('Your browser has opened.')
  await request(app, 2)
  await page.keyboard.press('Escape')
  await expect(signInDialog(page)).toHaveCount(0)
  await expect(lockButton(page, 'Sign in again')).toBeFocused()
  expect(await state(page)).toBe('locked')

  idp.faults.discovery = { status: 500 }
  await lockButton(page, 'Sign in again').click()
  await expect(signInDialog(page)).toContainText('The sign-in service cannot be reached.')
  await expect(signInDialog(page).getByRole('button', { name: 'Try again' })).toBeFocused()
  await signInDialog(page).getByRole('button', { name: 'Close', exact: true }).click()
  await expect(lockScreen(page)).toBeVisible()

  delete idp.faults.discovery
  await lockButton(page, 'Sign in again').click()
  await request(app, 3)
  await browse(app)
  await expect(lockScreen(page)).toHaveCount(0)
  await expect(userButton(page)).toBeFocused()
  expect(idp.authorizations.at(-1)!['prompt']).toBe('login')
  await kept(page)
})

test('shows the start page after the lock when no study was open', async ({ app, page }) => {
  await signIn(app, page)
  await expect(company(page)).toBeVisible()
  await lock(app, page)
  // Behind the lock as the rest of the page is.
  await expect(company(page)).toHaveCount(0)
  await workOn(page)
  await expect(page.getByText('No study open')).toBeVisible()
  await expect(topSignIn(page)).toBeFocused()
  await expect(company(page)).toBeVisible()
})

test('stays locked when the page is loaded again', async ({ app, page }) => {
  await signIn(app, page)
  await lock(app, page)
  await page.reload()
  await expect(lockButton(page, 'Sign in again')).toBeFocused()
  await expect(page.locator('.app')).toBeHidden()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await workOn(page)
  await page.reload()
  await ready(page)
  await expect(lockScreen(page)).toHaveCount(0)
  expect(await state(page)).toBe('signed-out')
})

test('closes a menu, a window of settings and the tour at the lock', async ({ app, page, data }) => {
  await open(app, page, data, { a: series(1, {}) })
  await signIn(app, page)
  const again = async () => {
    await workOn(page)
    await signIn(app, page)
  }

  await page.locator('.topbar .open').hover()
  await expect(page.getByRole('tooltip', { includeHidden: true })).toBeVisible()
  await lock(app, page)
  await expect(page.getByRole('tooltip', { includeHidden: true })).toHaveCount(0)
  await again()

  await item(page, 'File').click()
  await expect(page.getByRole('menu')).toBeVisible()
  await lock(app, page)
  await expect(page.getByRole('menu', { includeHidden: true })).toHaveCount(0)
  await again()

  await userButton(page).click()
  await lock(app, page)
  await expect(page.getByRole('menu', { includeHidden: true })).toHaveCount(0)
  await again()

  await page.keyboard.press('Control+Comma')
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible()
  await lock(app, page)
  await expect(page.getByRole('dialog', { includeHidden: true, name: 'Settings' })).toHaveCount(0)
  await again()

  await page.keyboard.press('F1')
  await expect(page.getByRole('dialog', { name: 'Interactive tour' })).toBeVisible()
  await lock(app, page)
  await expect(page.locator('dialog.tour')).toHaveCount(0)
  await workOn(page)
  await expect(page.locator('dialog[open]')).toHaveCount(0)
})

test('takes the lock as Cancel for the question about unsaved measurements', async ({
  app,
  page,
  data,
}) => {
  await working(app, page, data)
  await page.keyboard.press('Control+w')
  await expect(question(page)).toBeVisible()
  await lock(app, page)
  await expect(page.locator('dialog[open]')).toHaveCount(1)
  await workOn(page)
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await kept(page)

  // The same for the question before a sign-out.
  await signIn(app, page)
  await signOut(page)
  await expect(question(page)).toBeVisible()
  await lock(app, page)
  await workOn(page)
  await expect(question(page)).toHaveCount(0)
  await kept(page)
  await expect(status(page)).not.toHaveText(SIGNED_OUT)
})

test('asks about leaving only once the lock is gone', async ({ app, page, data }) => {
  await working(app, page, data)
  await lock(app, page)
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.close())
  await expect(page.getByRole('dialog', { includeHidden: true, name: 'Unsaved work' })).toHaveCount(1)
  await expect(question(page)).toHaveCount(0)
  await expect(lockScreen(page)).toBeVisible()
  await workOn(page)
  await expect(question(page)).toBeVisible()
  await answer(page, 'Cancel').click()
  await kept(page)
})

test('does nothing for calls that do not fit the state', async ({ app, page, idp }) => {
  await signIn(app, page)
  expect(await page.evaluate(() => window.basira.signIn())).toBe('refused')
  await page.evaluate(async () => {
    await window.basira.workSignedOut()
    await window.basira.cancelSignIn()
    await window.basira.reopenSignIn()
  })
  expect(await state(page)).toBe('signed-in')
  expect(await opened(app)).toHaveLength(1)
  await signOut(page)
  await expect.poll(() => endings(idp.routes())).toEqual(ENDING)
  idp.reset()
  await page.evaluate(() => window.basira.signOut())
  expect(await state(page)).toBe('signed-out')
  expect(idp.calls).toEqual([])
})

test('removes the recent list when the account turns out to have no role', async ({
  app,
  page,
  idp,
  data,
}) => {
  await open(app, page, data, { a: series(1, {}) })
  expect(await recent(page)).toBe(1)
  idp.faults.me = { body: { roles: [] } }
  await topSignIn(page).click()
  await request(app)
  await browse(app)
  await expect(signInDialog(page)).toContainText('Your account has no access to Basira.')
  expect(await recent(page)).toBe(0)
  await expect(area(page)).toBeVisible()
})

for (const [width, height, zoom] of SIZES)
  for (const theme of ['Light', 'Dark'])
    test(`lock reads well at ${width}x${height}, zoom ${zoom}, ${theme}`, async ({ app, page }) => {
      await resize(app, page, width, height, zoom)
      if (theme === 'Dark') await page.locator('.topbar').getByRole('button', { name: 'Dark mode' }).click()
      await signIn(app, page)
      await lock(app, page)
      await expect(lockScreen(page)).toBeInViewport({ ratio: 1 })
      expect(await page.evaluate(lowContrast)).toEqual([])
      await expect(page.getByText(NAME)).toHaveCount(0)
    })
