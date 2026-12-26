import { _electron, test as base, type ElectronApplication, type Page } from '@playwright/test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export { expect } from '@playwright/test'

export const appDir = join(import.meta.dirname, '..')

export const test = base.extend<{ userData: string; app: ElectronApplication; page: Page }>({
  // Playwright requires a destructuring pattern, even an empty one.
  // eslint-disable-next-line no-empty-pattern
  userData: async ({}, use) => {
    const userData = await mkdtemp(join(tmpdir(), 'desktop-e2e-'))
    await use(userData)
    // Windows holds files for a moment after the app exits.
    await rm(userData, { recursive: true, force: true, maxRetries: 10 })
  },
  app: async ({ userData }, use) => {
    const app = await _electron.launch({
      args: [appDir, `--user-data-dir=${userData}`],
      // Without this Playwright adds --no-sandbox on Linux.
      chromiumSandbox: true,
    })
    await use(app)
    await app.close()
  },
  page: async ({ app }, use) => {
    await use(await app.firstWindow())
  },
})
