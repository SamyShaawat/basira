import { _electron, test as base, type ElectronApplication, type Page } from '@playwright/test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export { expect } from '@playwright/test'

export const appDir = join(import.meta.dirname, '..')

// Written out, not imported from the app, so a changed text there fails here.
export const NOTICE = 'Non-Diagnostic Viewer — For Educational & Reference Use Only'

/** The environment of a launch: nothing about servers is inherited from the shell. */
export function appEnv(env: Record<string, string> = {}): Record<string, string> {
  const inherited = Object.entries(process.env).filter(
    ([name]) => !/^(https?|all|no)_proxy$/i.test(name) && !name.startsWith('BASEERAH_') && name !== 'ELECTRON_RENDERER_URL',
  ) as [string, string][]
  return { ...Object.fromEntries(inherited), HTTPS_PROXY: '', ...env }
}

// No name resolves, so a broken guard or a stray download reaches nothing outside.
export const offline = '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'

export function launch(userData: string, env?: Record<string, string>, args: string[] = []) {
  return _electron.launch({
    args: [appDir, `--user-data-dir=${userData}`, offline, ...args],
    env: appEnv(env),
    // Without this Playwright adds --no-sandbox on Linux.
    chromiumSandbox: true,
  })
}

export const test = base.extend<{
  env: Record<string, string>
  userData: string
  app: ElectronApplication
  page: Page
}>({
  // Playwright requires a destructuring pattern, even an empty one.
  // eslint-disable-next-line no-empty-pattern
  env: async ({}, use) => use({}),
  // Playwright requires a destructuring pattern, even an empty one.
  // eslint-disable-next-line no-empty-pattern
  userData: async ({}, use) => {
    const userData = await mkdtemp(join(tmpdir(), 'desktop-e2e-'))
    await use(userData)
    // Windows holds files for a moment after the app exits.
    await rm(userData, { recursive: true, force: true, maxRetries: 10 })
  },
  app: async ({ userData, env }, use) => {
    const app = await launch(userData, env)
    await use(app)
    await app.close()
  },
  page: async ({ app }, use) => {
    await use(await app.firstWindow())
  },
})
