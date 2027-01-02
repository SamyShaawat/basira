// "Powered by" and the maker's logo, on the start page and in Help > About.
import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { expect } from './app'

// Written out, as the notice: a changed address in the app fails here.
export const COMPANY = 'https://www.linkedin.com/company/smart-scientific-solutions-3s/'

/** The logo within the start page or the About dialog. */
export const company = (within: Page | Locator) =>
  within.getByRole('button', { name: 'Smart Scientific Solutions (3S) on LinkedIn', exact: true })

/** No test opens a real browser: what main would hand to the system is kept instead. */
export const standIn = (app: ElectronApplication) =>
  app.evaluate(({ shell }) => {
    const opened: string[] = []
    Object.assign(globalThis, { opened })
    shell.openExternal = async (url) => void opened.push(url)
  })
export const opened = (app: ElectronApplication) =>
  app.evaluate(() => (globalThis as unknown as { opened: string[] }).opened)

export const noBrowser = (app: ElectronApplication) =>
  app.evaluate(({ shell }) => {
    shell.openExternal = () => Promise.reject(new Error('words of the system'))
  })

/** The picture and tooltip are there, nothing is opened before a press, and a click opens once. */
export async function showsAndOpens(app: ElectronApplication, page: Page, within: Locator) {
  await standIn(app)
  await expect(within.getByText('Powered by', { exact: true })).toBeVisible()
  const logo = company(within).locator('img')
  await expect.poll(() => logo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBe(200)
  expect(await logo.getAttribute('src')).not.toMatch(/^https?:/)
  await company(within).hover()
  await expect(page.getByRole('tooltip', { includeHidden: true })).toHaveText('Open their LinkedIn page in your browser')
  expect(await opened(app)).toEqual([])
  await company(within).click()
  await expect.poll(() => opened(app)).toEqual([COMPANY])
  await expect(within.getByRole('alert')).toHaveCount(0)
}

/** Enter and Space on the focused logo each open once. `reach` moves the focus to it. */
export async function opensByKeys(
  app: ElectronApplication,
  page: Page,
  within: Locator,
  reach: () => Promise<unknown>,
) {
  for (const key of ['Enter', 'Space']) {
    await standIn(app)
    await reach()
    await expect(company(within)).toBeFocused()
    await expect(company(within)).toHaveCSS('outline-style', 'solid')
    expect(await opened(app)).toEqual([])
    await page.keyboard.press(key)
    await expect.poll(() => opened(app)).toEqual([COMPANY])
  }
}

/** The message with the address, beside the logo; a later try that works takes it away. */
export async function saysWhereToGo(app: ElectronApplication, within: Locator) {
  await noBrowser(app)
  await company(within).click()
  const alert = within.getByRole('alert')
  await expect(alert).toHaveText(`Your browser could not be opened. Go to ${COMPANY} there.`)
  await expect(within).not.toContainText('words of the system')
  const [logo, said] = [(await company(within).boundingBox())!, (await alert.boundingBox())!]
  expect(said.x).toBeGreaterThanOrEqual(logo.x + logo.width)
  await standIn(app)
  await company(within).click()
  await expect.poll(() => opened(app)).toEqual([COMPANY])
  await expect(alert).toHaveCount(0)
}

/** On its own white ground in every theme, and a large enough target. */
export async function onWhite(within: Locator, at: string) {
  await expect(company(within), at).toBeInViewport({ ratio: 1 })
  await expect(company(within), at).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  const box = (await company(within).boundingBox())!
  expect(Math.min(box.width, box.height), at).toBeGreaterThanOrEqual(44)
}
