// The AI panel and its Chat tab, as the specs reach them.
import type { Page } from '@playwright/test'
import { prepared } from './app'

export const ASKING = 'Ask a question about the images...'

export const panel = (page: Page) => page.getByRole('complementary', { name: 'AI' })
export const tab = (page: Page, name: string | RegExp) => panel(page).getByRole('tab', { name })
export const provider = (page: Page) => panel(page).getByLabel('Provider')
export const field = (page: Page) => panel(page).getByRole('textbox', { name: ASKING })
export const send = (page: Page) => panel(page).locator('.send')
export const box = (page: Page) =>
  panel(page).getByRole('checkbox', { name: 'Include the image on screen' })
export const list = (page: Page) => panel(page).getByRole('region', { name: 'Conversation' })
export const bubbles = (page: Page) => list(page).getByRole('listitem')
export const last = (page: Page) => bubbles(page).last()

/** Opens the sample study on the Chat tab, with Ollama unless told otherwise. */
export async function study(page: Page, chosen = 'ollama') {
  await page.getByRole('button', { name: 'Open the sample study' }).click()
  await prepared(page)
  await provider(page).selectOption(chosen)
  await tab(page, 'Chat').click()
}

/** Sends a question by the key. */
export async function ask(page: Page, text: string) {
  await field(page).fill(text)
  await field(page).press('Enter')
}
