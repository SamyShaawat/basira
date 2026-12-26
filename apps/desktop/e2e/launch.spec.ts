import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { NOTICE, appDir, appEnv, expect, test } from './app'

test('opens a locked-down window with the title and notice', async ({ app, page, userData }) => {
  expect(await app.evaluate(({ app }) => app.getPath('userData'))).toBe(userData)
  expect(await app.evaluate(() => process.argv)).not.toContain('--no-sandbox')

  await expect(page).toHaveTitle('Baseerah')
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
  await expect(page).toHaveTitle('Baseerah')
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
  await expect(page).toHaveTitle('Baseerah')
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
  await expect(page).toHaveTitle('Baseerah')
  const closed = app.waitForEvent('close', { timeout: 10_000 })
  await page.close()
  await closed
})
