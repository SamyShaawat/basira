// Locators and small page actions that several specs use.
import type { ElectronApplication, Page } from '@playwright/test'
import { expect, prepared } from './app'

// The window around the study.
export const status = (page: Page) => page.locator('.statusbar [role=status]')
export const anyStatus = (page: Page) => page.getByRole('status')
export const dialog = (page: Page) => page.getByRole('dialog')
export const html = (page: Page) => page.locator('html')
export const studyTitle = (page: Page) => page.locator('.study')
export const badge = (page: Page) => page.locator('.topbar .model')
export const topButton = (page: Page, name: string) =>
  page.locator('.topbar').getByRole('button', { name, exact: true })
export const rows = (page: Page) => page.getByRole('complementary', { name: 'Series' }).locator('.row')
export const imageNumber = (page: Page) => page.getByText(/^Image \d+ of \d+$/)
export const windowCount = (app: ElectronApplication) =>
  app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)

// The menus.
export const item = (page: Page, name: string) => page.getByRole('menuitem', { name, exact: true })
export async function menu(page: Page, name: string, entry: string) {
  await item(page, name).click()
  await item(page, entry).click()
}
/** The menus answer: keys can be pressed. */
export const ready = (page: Page) => expect(item(page, 'File')).toBeVisible()

// The dialogs.
export const question = (page: Page) => page.getByRole('dialog', { name: 'Unsaved work' })
export const answer = (page: Page, name: string) =>
  question(page).getByRole('button', { name, exact: true })
export const offer = (page: Page) => page.getByRole('dialog', { name: 'Analyze this study?' })
export const tour = (page: Page) => page.getByRole('dialog', { name: 'Interactive tour' })
export const localModels = (page: Page) => page.getByRole('dialog', { name: 'Local models' })
export const configuration = (page: Page) =>
  page.getByRole('dialog', { name: 'Provider Configuration' })
export const planner = (page: Page) => page.getByRole('dialog', { name: 'AI Planner' })
export const press = (page: Page, name: string) =>
  planner(page).getByRole('button', { name, exact: true }).click()
export const summaryWindow = (page: Page) => page.getByRole('dialog', { name: 'Summary', exact: true })
export const closeSummary = (page: Page) =>
  summaryWindow(page).getByRole('button', { name: 'Close', exact: true })
export const summaryText = (page: Page) =>
  summaryWindow(page).getByRole('textbox', { name: 'Summary text' })

// The Settings dialog.
export const settings = (page: Page) => page.getByRole('dialog', { name: 'Settings' })
export const settingsButton = (page: Page, name: string) =>
  settings(page).getByRole('button', { name, exact: true })
export const settingsTab = (page: Page, name: string) => settings(page).getByRole('tab', { name })
export const settingsProvider = (page: Page) => settings(page).getByLabel('Provider:')
export const defaultModel = (page: Page) => settings(page).getByLabel('Default model:')
export const apiKey = (page: Page) => settings(page).getByLabel('API key:')
export const modelId = (page: Page) => settings(page).locator('.model-id')
export const storedSettings = (page: Page) => page.evaluate(() => localStorage.getItem('settings'))
export async function showSettings(page: Page) {
  await expect(page.getByRole('menubar')).toBeVisible()
  await page.keyboard.press('Control+Comma')
  await expect(settings(page)).toBeVisible()
}
export async function saveSettings(page: Page) {
  await settingsButton(page, 'Save').click()
  await expect(dialog(page)).toHaveCount(0)
}

// The AI panel.
export const panel = (page: Page) => page.getByRole('complementary', { name: 'AI' })
export const tab = (page: Page, name: string | RegExp) => panel(page).getByRole('tab', { name })
export const provider = (page: Page) => panel(page).getByLabel('Provider')
export const model = (page: Page) => panel(page).getByLabel('Model', { exact: true })
export const depth = (page: Page) => panel(page).getByLabel('Depth')
export const what = (page: Page) =>
  panel(page).getByRole('combobox', { name: '2. Choose what to analyze' })
export const start = (page: Page) => panel(page).getByRole('button', { name: 'Start analysis' })
export const create = (page: Page) => panel(page).getByRole('button', { name: 'Create summary' })
export const testModel = (page: Page) => panel(page).locator('.links button').nth(1)
export const send = (page: Page) => panel(page).locator('.send')
export const box = (page: Page) =>
  panel(page).getByRole('checkbox', { name: 'Include the image on screen' })
export const reason = (page: Page) => panel(page).locator('#chat-reason')
export const note = (page: Page) => panel(page).locator('.note').first()
export const sent = (page: Page) => panel(page).locator('.sent')
export const failure = (page: Page) => panel(page).getByRole('alert')
export const progress = (page: Page) => panel(page).getByRole('group', { name: 'Analysis progress' })
export const cards = (page: Page) =>
  panel(page).getByRole('list', { name: 'Observations' }).getByRole('button')
export const detail = (page: Page) => panel(page).getByRole('region', { name: 'Observation details' })
export const seriesList = (page: Page) => panel(page).getByRole('list', { name: 'List of series' })

// The sample study.
export const openSample = (page: Page) =>
  page.getByRole('button', { name: 'Open the sample study' }).click()
/** Opens the sample study and chooses a provider, Ollama unless told otherwise. */
export async function sampleStudy(page: Page, chosen = 'ollama') {
  await openSample(page)
  await prepared(page)
  await provider(page).selectOption(chosen)
}

// The dialog of a custom model.
export const customForm = (page: Page) => page.getByRole('dialog', { name: /custom model$/ })

export async function addCustomModel(page: Page, url: string, name = 'Mine', id = 'own-model') {
  await page.keyboard.press('Control+,')
  await settings(page).getByRole('checkbox', { name: 'Show advanced settings' }).check()
  await settings(page).getByRole('tab', { name: 'Custom models' }).click()
  await settings(page).getByRole('button', { name: 'Add custom model' }).click()
  await expect(customForm(page).getByLabel('API endpoint:')).toHaveCount(0)
  await customForm(page).getByLabel('Display name:').fill(name)
  await customForm(page).getByLabel('Model ID:').fill(id)
  await customForm(page).getByLabel('Provider:').selectOption({ label: 'Other endpoint' })
  await customForm(page).getByLabel('API endpoint:').fill(url)
  await expect(customForm(page).getByLabel('Display name:')).toHaveValue(name)
  await customForm(page).getByRole('button', { name: 'Add model' }).click()
}
