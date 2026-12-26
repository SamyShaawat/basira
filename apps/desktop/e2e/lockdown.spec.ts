import { once } from 'node:events'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { NOTICE, expect, test } from './app'

type Attempt = { url: string; prevented: boolean }

test('refuses to leave the page', async ({ app, page }) => {
  await expect(page).toHaveTitle('Baseerah')
  let requests = 0
  const server = createServer((_request, response) => {
    requests++
    response.end()
  }).listen(0, '127.0.0.1')
  try {
    await once(server, 'listening')
    const target = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
    const start = page.url()
    // Added after the app's own listener, so it sees what that one decided.
    await app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0]!.webContents.on('will-navigate', (event) => {
        Object.assign(globalThis, {
          attempt: { url: event.url, prevented: event.defaultPrevented },
        })
      })
    })
    await page.evaluate((url) => {
      location.href = url
    }, target)

    await expect
      .poll(() => app.evaluate(() => (globalThis as unknown as { attempt?: Attempt }).attempt))
      .toEqual({ url: target, prevented: true })
    expect(page.url()).toBe(start)
    expect(requests).toBe(0)
  } finally {
    server.close()
  }
})

test('allows a reload of the current page', async ({ page }) => {
  await expect(page).toHaveTitle('Baseerah')
  await page.evaluate(() => {
    Object.assign(window, { marker: true })
    location.reload()
  })
  await page.waitForFunction(() => !('marker' in window), undefined, { timeout: 10_000 })
  await expect(page.getByText(NOTICE, { exact: true })).toBeVisible()
})

test('denies permissions', async ({ page }) => {
  await expect(page).toHaveTitle('Baseerah')
  expect(await page.evaluate(() => Notification.requestPermission())).toBe('denied')
  const code = await page.evaluate(
    () =>
      new Promise<number>((resolve) =>
        navigator.geolocation.getCurrentPosition(
          () => resolve(0),
          (error) => resolve(error.code),
        ),
      ),
  )
  expect(code).toBe(1)
  const state = await page.evaluate(
    async () => (await navigator.permissions.query({ name: 'geolocation' })).state,
  )
  expect(state).toBe('denied')
})
