// The lock over work that is under way: an analysis, a summary and a reading go on behind it, and no
// window of theirs comes over it.
import type { ElectronApplication, Page } from '@playwright/test'
import { join } from 'node:path'
import { appDir, expect, launch, openFolder } from './app'
import { open, slices } from './drawing'
import { fixtures, later, lockScreen, signIn, stubBrowser } from './identity'
import {
  cards,
  create,
  panel,
  provider,
  start,
  status,
  summaryText,
  summaryWindow,
  tab,
  what,
} from './locators'
import { chat, end, type Fake, finish, hosts, said, test as ollama } from './ollama'

const test = ollama.extend(fixtures).extend({
  app: async ({ userData, env, fake, idp }, use) => {
    const rules = hosts(`127.0.0.1:${fake.port}`, idp.provider.port, idp.server.port)
    const app = await launch(userData, env, [rules])
    await stubBrowser(app)
    await use(app)
    await app.close()
  },
})

/** The page behind the lock, and what is mounted on it. */
const hidden = (page: Page, name: string) => page.getByRole('dialog', { name, includeHidden: true })
const onlyTheLock = async (page: Page) => {
  await expect(page.locator('dialog[open]')).toHaveCount(1)
  await expect(lockScreen(page)).toBeVisible()
}

async function lock(app: ElectronApplication, page: Page) {
  await later(app, 15)
  await onlyTheLock(page)
}

const workOn = (page: Page) =>
  page.getByRole('button', { name: 'Work on without signing in' }).click()

/** A study of two images with Ollama chosen, signed in, and one image being analyzed. */
async function analyzing(app: ElectronApplication, page: Page, data: string, fake: Fake) {
  await open(app, page, data, slices(2))
  await provider(page).selectOption('ollama')
  await signIn(app, page)
  await what(page).selectOption('image')
  await start(page).click()
  await chat(fake, 1)
}

async function answer(fake: Fake, number: number, words: string) {
  await chat(fake, number)
  finish(fake, said(words), end())
}

test('lets an analysis finish behind the lock and keeps what it wrote', async ({
  app,
  page,
  data,
  fake,
}) => {
  await analyzing(app, page, data, fake)
  await lock(app, page)
  await answer(fake, 1, 'A rib.')
  await expect(page.locator('.statusbar .count')).toHaveText('Observations: 1')
  await onlyTheLock(page)
  expect(fake.chatsCut).toBe(0)
  await workOn(page)
  await expect(cards(page)).toHaveCount(1)
  await expect(status(page)).toHaveText('Analysis finished')
})

test('opens the summary window that was made behind the lock only after it', async ({
  app,
  page,
  data,
  fake,
}) => {
  await analyzing(app, page, data, fake)
  await answer(fake, 1, 'A rib.')
  await expect(status(page)).toHaveText('Analysis finished')
  await tab(page, 'Summary').click()
  await create(page).click()
  await chat(fake, 2)
  await lock(app, page)
  await answer(fake, 2, 'One rib is seen.')
  await expect(hidden(page, 'Summary')).toHaveCount(1)
  await onlyTheLock(page)
  await workOn(page)
  await expect(summaryText(page)).toBeFocused()
  await expect(summaryText(page)).toHaveValue(/One rib is seen\./)
})

test('closes the summary window at the lock and keeps the typed text', async ({
  app,
  page,
  data,
  fake,
}) => {
  await analyzing(app, page, data, fake)
  await answer(fake, 1, 'A rib.')
  await tab(page, 'Summary').click()
  await create(page).click()
  await answer(fake, 2, 'One rib is seen.')
  await summaryText(page).fill('Typed by the user.')
  await lock(app, page)
  await expect(hidden(page, 'Summary')).toHaveCount(0)
  await workOn(page)
  await expect(summaryWindow(page)).toHaveCount(0)
  await panel(page).getByRole('button', { name: 'Open the summary' }).click()
  await expect(summaryText(page)).toHaveValue('Typed by the user.')
})

/** Thousands of real files that are there already, none of them DICOM: reading takes a while. */
const packages = join(appDir, '../../node_modules/.pnpm')

test('reads on behind the lock, and says what it found only after it', async ({ app, page }) => {
  test.slow()
  await signIn(app, page)
  await openFolder(app, page, packages)
  await expect(page.getByRole('dialog', { name: 'Reading files' })).toBeVisible()
  await lock(app, page)
  await expect(hidden(page, 'No DICOM Files')).toHaveCount(1, { timeout: 60_000 })
  await onlyTheLock(page)
  await workOn(page)
  await expect(page.getByRole('dialog', { name: 'No DICOM Files' })).toBeVisible()
})
