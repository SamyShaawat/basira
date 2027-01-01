import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { join } from 'node:path'
import type { ElectronApplication } from '@playwright/test'
import { NOTICE, appDir, appEnv, expect, prepared, start, test, welcome } from './app'

// Not launch(): with the fault there may be no menus to wait for.
const startBroken = (userData: string, mode: 'once' | 'always') =>
  start(userData, { NO_PERFORMANCE: mode }, [], join(import.meta.dirname, 'no-performance.cjs'))

const failedLoads = (app: ElectronApplication) =>
  app.evaluate(() => (globalThis as unknown as { failedLoads: number[] }).failedLoads)

test('opens a locked-down window with the title and notice', async ({ app, page, userData }) => {
  expect(await app.evaluate(({ app }) => app.getPath('userData'))).toBe(userData)
  expect(await app.evaluate(() => process.argv)).not.toContain('--no-sandbox')

  await expect(page).toHaveTitle('Basira')
  await expect(page.getByText(NOTICE, { exact: true })).toBeVisible()
  expect(await page.evaluate(() => [typeof require, typeof process])).toEqual([
    'undefined',
    'undefined',
  ])
  expect(await page.evaluate(() => window.open('about:blank'))).toBeNull()
  expect(app.windows()).toHaveLength(1)
  expect(await app.evaluate(({ Menu }) => Menu.getApplicationMenu() === null)).toBe(true)
})

test('shows the window at its size, with a minimum size', async ({ app, page }) => {
  await expect(page).toHaveTitle('Basira')
  const sizes = await app.evaluate(({ BrowserWindow }) => {
    const [window] = BrowserWindow.getAllWindows()
    return [window!.getSize(), window!.getMinimumSize()]
  })
  expect(sizes).toEqual([
    [1440, 900],
    [1024, 700],
  ])
  await expect
    .poll(() => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.isVisible()))
    .toBe(true)
})

test('a second launch exits and brings the first window back', async ({ app, page, userData }) => {
  await expect(page).toHaveTitle('Basira')
  // Stand-ins: a window manager may refuse real focus, and CI has none.
  await app.evaluate(({ BrowserWindow }) => {
    const [window] = BrowserWindow.getAllWindows()
    const calls: string[] = []
    Object.assign(globalThis, { calls })
    window!.isMinimized = () => true
    window!.restore = () => void calls.push('restore')
    window!.focus = () => void calls.push('focus')
  })

  // Rejects unless the second process exits with code 0 in time.
  const execPath = await app.evaluate(() => process.execPath)
  await promisify(execFile)(execPath, [appDir, `--user-data-dir=${userData}`], {
    env: appEnv(),
    timeout: 15_000,
    // Electron exits with code 0 on SIGTERM, which would pass for a normal exit.
    killSignal: 'SIGKILL',
  })

  await expect
    .poll(() => app.evaluate(() => (globalThis as unknown as { calls: string[] }).calls))
    .toEqual(['restore', 'focus'])
  expect(app.windows()).toHaveLength(1)
})

test('closing the last window quits the app', async ({ app, page }) => {
  await expect(page).toHaveTitle('Basira')
  const closed = app.waitForEvent('close', { timeout: 10_000 })
  await page.close()
  await closed
})

test('shows the page also when its first load fails', async ({ userData }) => {
  const app = await startBroken(userData, 'once')
  try {
    const page = await app.firstWindow()
    await expect(page.getByRole('menubar', { includeHidden: true })).toBeAttached()
    // Without this the test would prove nothing.
    expect(await failedLoads(app)).toHaveLength(1)
    await welcome(page).getByRole('button', { name: 'Not now' }).click()
    await page.getByRole('button', { name: 'Open the sample study' }).click()
    await prepared(page)
  } finally {
    await app.close()
  }
})

test('gives up on a page that fails each time', async ({ userData }) => {
  const app = await startBroken(userData, 'always')
  try {
    // The first load and three more.
    await expect.poll(async () => (await failedLoads(app)).length).toBe(4)
    // Time for a fifth, which must not come: the four before it took far less.
    await new Promise((resolve) => setTimeout(resolve, 2000))
    expect(await failedLoads(app)).toHaveLength(4)
  } finally {
    await app.close()
  }
})

test('does not load again for an aborted load or a frame', async ({ app, page }) => {
  await expect(page.getByRole('menubar', { includeHidden: true })).toBeAttached()
  // Stand-ins: the events as Electron sends them, which the page cannot cause on purpose.
  const loads = await app.evaluate(async ({ BrowserWindow }) => {
    const { webContents } = BrowserWindow.getAllWindows()[0]!
    let loads = 0
    webContents.on('did-start-loading', () => loads++)
    const fail = (code: number, isMainFrame: boolean) =>
      webContents.emit('did-fail-load', {}, code, '', 'app://basira/', isMainFrame)
    fail(-3, true)
    fail(-9, false)
    await new Promise((resolve) => setTimeout(resolve, 500))
    return loads
  })
  expect(loads).toBe(0)
})
