// Temporary: the slice's screenshots. Not committed.
import { join } from 'node:path'
import { appDir, expect, prepared, resize } from './app'
import { KEY, test } from './fake-provider'

const shot = (name: string) => join(appDir, '..', '..', 'docs', 'screenshots', 'R6-5', `${name}.png`)
const data = (event: object) => `data: ${JSON.stringify(event)}\n\n`
const delta = (text: string) => data({ type: 'response.output_text.delta', delta: text })

test('screenshots', async ({ app, page, fake }) => {
  fake.post = (_seen, response) => {
    response.writeHead(200, { 'content-type': 'text/event-stream' })
    response.end(
      delta('A made-up answer of the test: a round body with a pale rim.') +
        data({ type: 'response.completed' }),
    )
  }
  await expect(page.getByRole('menubar')).toBeVisible()
  await resize(app, page, 1440, 900)
  await page.getByRole('button', { name: 'Open the sample study' }).click()
  await prepared(page)
  await expect(page.getByRole('main').locator('.window')).toHaveText(/^W /)
  await page.waitForTimeout(500)
  const panel = page.getByRole('complementary', { name: 'AI' })
  await panel.getByLabel('Provider').selectOption('openai')
  await panel.getByRole('button', { name: 'Start analysis' }).click()
  await expect(page.getByRole('dialog', { name: 'Provider Configuration' })).toBeVisible()
  await page.screenshot({ path: shot('no-key') })
  await page.keyboard.press('Escape')
  await page.evaluate((key) => window.basira.saveKey('openai', key), KEY)
  await page.reload()
  await page.getByRole('button', { name: 'Open the sample study' }).click()
  await prepared(page)
  await expect(panel.locator('.note').first()).toContainText('under your own API key')
  await page.screenshot({ path: shot('panel-openai') })
  await panel.getByRole('button', { name: 'Start analysis' }).click()
  await expect(page.locator('.statusbar [role=status]')).toHaveText('Analysis finished')
  await panel.getByRole('list', { name: 'Observations' }).getByRole('button').first().click()
  await page.screenshot({ path: shot('observations') })
  await page.getByRole('button', { name: 'Dark mode' }).click()
  await panel.getByRole('tab', { name: 'Chat' }).click()
  const field = panel.getByRole('textbox', { name: 'Ask a question about the images...' })
  await field.fill('What is in this picture?')
  await panel.getByRole('checkbox', { name: 'Include the image on screen' }).check()
  await field.press('Enter')
  await expect(panel.getByRole('region', { name: 'Conversation' })).toContainText('made-up answer')
  await page.screenshot({ path: shot('chat-dark') })
})
