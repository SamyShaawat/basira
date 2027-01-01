// The Chat tab of the AI panel, as the specs reach it.
import type { Page } from '@playwright/test'
import { panel, sampleStudy, tab } from './locators'

export const ASKING = 'Ask a question about the images...'

export const field = (page: Page) => panel(page).getByRole('textbox', { name: ASKING })
export const list = (page: Page) => panel(page).getByRole('region', { name: 'Conversation' })
export const bubbles = (page: Page) => list(page).getByRole('listitem')
export const last = (page: Page) => bubbles(page).last()

/** Opens the sample study on the Chat tab, with Ollama unless told otherwise. */
export async function study(page: Page, chosen = 'ollama') {
  await sampleStudy(page, chosen)
  await tab(page, 'Chat').click()
}

/** Sends a question by the key. */
export async function ask(page: Page, text: string) {
  await field(page).fill(text)
  await field(page).press('Enter')
}
