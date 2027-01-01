// The Custom provider: a model on a server of the user's own, against a fake that speaks OpenAI's
// chat completions on a loopback port. The host rule of app.ts lets loopback addresses through.
import type { Page } from '@playwright/test'
import type { ServerResponse } from 'node:http'
import { expect, launch, lowContrast, openFolder, test as base, write } from './app'
import { panel, tab } from './chatting'
import { slices } from './drawing'
import { serve } from './servers'

type Seen = { url: string; headers: Record<string, unknown>; body: string }
type Own = { url: string; seen: Seen[]; answer: (response: ServerResponse) => void; cut: number }

const line = (event: object) => `data: ${JSON.stringify(event)}\n\n`
const text = (content: string, finish_reason: string | null = null) =>
  line({ choices: [{ delta: { content }, finish_reason }] })
const say = (words: string) => (response: ServerResponse) => {
  response.writeHead(200, { 'content-type': 'text/event-stream' })
  response.end(text(words) + text('', 'stop') + 'data: [DONE]\n\n')
}

const test = base.extend<{ own: Own }>({
  // eslint-disable-next-line no-empty-pattern
  own: async ({}, use) => {
    const own: Own = { url: '', seen: [], answer: say('Pale.'), cut: 0 }
    const server = await serve((request, response) => {
      let body = ''
      request.on('data', (chunk) => (body += String(chunk)))
      request.on('end', () => {
        own.seen.push({ url: request.url!, headers: request.headers, body })
        response.on('close', () => response.writableFinished || own.cut++)
        own.answer(response)
      })
    })
    own.url = `${server.url}v1`
    await use(own)
    server.close()
  },
})

const settings = (page: Page) => page.getByRole('dialog', { name: 'Settings' })
const form = (page: Page) => page.getByRole('dialog', { name: /custom model$/ })
const provider = (page: Page) => panel(page).getByLabel('Provider')
const model = (page: Page) => panel(page).getByLabel('Model', { exact: true })
const start = (page: Page) => panel(page).getByRole('button', { name: 'Start analysis' })
const note = (page: Page) => panel(page).locator('.note').first()
const status = (page: Page) => page.locator('.statusbar [role=status]')
const badge = (page: Page) => page.locator('.topbar .model')

async function add(page: Page, url: string, name = 'Mine', id = 'own-model') {
  await page.keyboard.press('Control+,')
  await settings(page).getByRole('checkbox', { name: 'Show advanced settings' }).check()
  await settings(page).getByRole('tab', { name: 'Custom models' }).click()
  await settings(page).getByRole('button', { name: 'Add custom model' }).click()
  await expect(form(page).getByLabel('API endpoint:')).toHaveCount(0)
  await form(page).getByLabel('Display name:').fill(name)
  await form(page).getByLabel('Model ID:').fill(id)
  await form(page).getByLabel('Provider:').selectOption({ label: 'Other endpoint' })
  await form(page).getByLabel('API endpoint:').fill(url)
  await expect(form(page).getByLabel('Display name:')).toHaveValue(name)
  await form(page).getByRole('button', { name: 'Add model' }).click()
}
const save = async (page: Page) => {
  await settings(page).getByRole('button', { name: 'Save' }).click()
  await expect(settings(page)).toHaveCount(0)
}

const study = slices(1, { patient: 'ZEBRA^QUOKKA', studyDescription: 'OCELOT', annotation: 'NO' })

test('analyzes, chats, summarizes and tests with a model of the own server', async ({ app, page, data, own }) => {
  test.slow()
  await write(data, study)
  await openFolder(app, page, data)
  await provider(page).selectOption('custom')
  // Without a model, as recorded.
  await expect(model(page).getByRole('option')).toHaveText(['No models configured'])
  await expect(badge(page)).toHaveText('No models configured')
  await expect(note(page)).toHaveText('Images are sent to the endpoint saved with your custom model.')
  await expect(panel(page).getByRole('button', { name: 'Test model' })).toHaveAttribute('aria-disabled', 'true')
  await start(page).click()
  const needs = page.getByRole('dialog', { name: 'Provider Configuration' })
  await expect(needs).toContainText('Please add a custom model in Settings first.')
  await needs.getByRole('button', { name: 'OK' }).click()

  await add(page, `${own.url}/`)
  await expect(settings(page).getByRole('cell')).toHaveText(['Mine', 'own-model', 'Custom', /Edit/])
  await save(page)
  await expect(model(page).getByRole('option')).toHaveText(['[Custom] Mine'])
  await expect(badge(page)).toHaveText('[Custom] Mine')
  await expect(panel(page).locator('.sent')).toHaveText('1 image will be sent to your custom endpoint.')
  expect(own.seen).toEqual([])

  own.answer = say('Ready.')
  await panel(page).getByRole('button', { name: 'Test model' }).click()
  await expect(note(page)).toContainText(/The model works \([\d.]+ s\)\. It replied: Ready\./)
  expect(own.seen[0]!.body).not.toContain('image')

  own.answer = say('A rib.')
  await start(page).click()
  await expect(status(page)).toHaveText('Analysis finished')
  const { url, headers, body } = own.seen[1]!
  expect(url).toBe('/v1/chat/completions')
  expect(headers.authorization).toBeUndefined()
  expect(headers.cookie).toBeUndefined()
  const sent = JSON.parse(body) as {
    model: string
    stream: boolean
    max_tokens: number
    messages: { role: string; content: string | { type: string; image_url?: { url: string } }[] }[]
  }
  expect(Object.keys(sent).sort()).toEqual(['max_tokens', 'messages', 'model', 'stream'])
  expect([sent.model, sent.stream, sent.max_tokens]).toEqual(['own-model', true, 4096])
  const parts = sent.messages[1]!.content as { type: string; image_url?: { url: string } }[]
  expect(parts.map(({ type }) => type)).toEqual(['text', 'image_url'])
  expect(parts[1]!.image_url!.url).toMatch(/^data:image\/png;base64,iVBOR/)

  own.answer = say('Bone.')
  await tab(page, 'Chat').click()
  await expect(panel(page).locator('#chat-reason')).toHaveText('Your questions will be sent to your custom endpoint.')
  await panel(page).getByRole('textbox').fill('What is it?')
  await panel(page).getByRole('textbox').press('Enter')
  await expect(panel(page).getByText('Bone.')).toBeVisible()

  own.answer = say('One rib.')
  await tab(page, 'Summary').click()
  await panel(page).getByRole('button', { name: 'Create summary' }).click()
  await expect(page.getByRole('textbox', { name: 'Summary text' })).toHaveValue(/One rib\./)
  expect(own.seen).toHaveLength(4)
  expect(JSON.stringify(own.seen)).not.toMatch(/ZEBRA|QUOKKA|OCELOT|1\.2\.3/)
})

test('takes only a server on this PC or in the own network', async ({ page, own }) => {
  await expect(page.getByRole('menubar')).toBeVisible()
  const words = 'Enter the address of a server on this PC or in your own network by its number'
  await add(page, '')
  await expect(form(page).getByRole('alert')).toContainText(words)
  const address = form(page).getByLabel('API endpoint:')
  await expect(address).toBeFocused()
  for (const wrong of ['https://example.com/v1', 'http://8.8.8.8/v1', 'nothing']) {
    await address.fill(wrong)
    await expect(form(page).getByRole('alert')).toHaveCount(0)
    await address.press('Enter')
    await expect(form(page).getByRole('alert')).toContainText(words)
  }
  expect(await page.evaluate(lowContrast)).toEqual([])
  await address.fill(own.url)
  await address.press('Enter')
  await expect(form(page)).toHaveCount(0)
  // The page itself cannot name another server either.
  const asked = await page.evaluate(() =>
    window.basira
      .localTest('a https://example.com/v1', 'custom')
      .then(() => 'sent', () => 'refused'),
  )
  expect(asked).toBe('refused')
  expect(own.seen).toEqual([])
})

test('says why the server gave no answer, and stops one', async ({ app, page, data, own }) => {
  test.slow()
  await write(data, study)
  await openFolder(app, page, data)
  await add(page, own.url)
  await save(page)
  await provider(page).selectOption('custom')
  const testModel = panel(page).getByRole('button', { name: 'Test model' })
  const code = (number: number) => (response: ServerResponse) =>
    void response.writeHead(number).end('SERVERWORDS')
  const stream = (body: string) => (response: ServerResponse) =>
    void response.writeHead(200, { 'content-type': 'text/event-stream' }).end(body)
  for (const [answer, words] of [
    [code(401), 'Your custom endpoint wants an API key, which Basira cannot send to it.'],
    [code(404), 'Your custom endpoint does not have this model or address.'],
    [code(429), 'Your custom endpoint is busy. Try again later.'],
    [code(500), 'Your custom endpoint could not answer. Try again.'],
    [stream(line({ error: { message: 'SERVERWORDS' } })), 'Your custom endpoint could not answer.'],
    [stream(text('half')), 'Your custom endpoint could not answer.'],
    [stream(text('', 'content_filter')), 'its safety rules refused the request.'],
  ] as const) {
    own.answer = answer
    const before = own.seen.length
    await testModel.click()
    await expect.poll(() => own.seen.length).toBe(before + 1)
    await expect(note(page)).toContainText(words)
    await expect(page.getByText('SERVERWORDS')).toHaveCount(0)
    // The result goes with another choice.
    await provider(page).selectOption('ollama')
    await provider(page).selectOption('custom')
  }
  // A redirect is not followed, not even on the same server.
  own.answer = (response) =>
    own.seen.at(-1)!.url === '/elsewhere'
      ? say('REDIRECTED')(response)
      : void response.writeHead(307, { location: '/elsewhere' }).end()
  await testModel.click()
  await expect(note(page)).toContainText('No answer from your custom endpoint.')
  expect(own.seen.map(({ url }) => url)).not.toContain('/elsewhere')

  own.answer = stream(text('Long', 'length'))
  await testModel.click()
  await expect(note(page)).toContainText('The reply was cut off.')

  own.answer = (response) => {
    response.writeHead(200, { 'content-type': 'text/event-stream' })
    response.write(text('Writing'))
  }
  const cut = own.cut
  await start(page).click()
  const card = panel(page).getByRole('group', { name: 'Analysis progress' })
  await expect(card).toContainText('7 characters')
  await card.getByRole('button', { name: 'Stop' }).click()
  await expect(status(page)).toHaveText('Analysis cancelled')
  await expect.poll(() => own.cut).toBe(cut + 1)
})

test('keeps the choice after a restart, and follows an edit and a removal', async ({ app, page, userData, env, own }) => {
  await expect(page.getByRole('menubar')).toBeVisible()
  await add(page, own.url)
  await add2(page, own.url)
  await settings(page).getByRole('tab', { name: 'AI providers' }).click()
  await settings(page).getByLabel('Provider:').selectOption('custom')
  await settings(page).getByLabel('Default model:').selectOption({ label: '[Custom] Second' })
  await expect(settings(page).locator('.model-id')).toHaveText('second')
  await save(page)
  await expect(badge(page)).toHaveText('[Custom] Second')
  await app.close()

  const again = await launch(userData, env)
  const next = await again.firstWindow()
  await expect(badge(next)).toHaveText('[Custom] Second')
  await next.keyboard.press('Control+,')
  await settings(next).getByRole('tab', { name: 'Custom models' }).click()
  await settings(next).getByRole('button', { name: 'Edit Second' }).click()
  await expect(form(next).getByLabel('API endpoint:')).toHaveValue(own.url)
  await form(next).getByLabel('Display name:').fill('Renamed')
  await form(next).getByLabel('Model ID:').fill('third')
  await form(next).getByRole('button', { name: 'Save model' }).click()
  await save(next)
  await expect(badge(next)).toHaveText('[Custom] Renamed')
  await next.keyboard.press('Control+,')
  await settings(next).getByRole('tab', { name: 'Custom models' }).click()
  await settings(next).getByRole('button', { name: 'Remove Renamed' }).click()
  await save(next)
  await expect(badge(next)).toHaveText('[Custom] Mine')
  await again.close()
})
/** A second model, with Settings open already. */
async function add2(page: Page, url: string) {
  await settings(page).getByRole('button', { name: 'Add custom model' }).click()
  await form(page).getByLabel('Display name:').fill('Second')
  await form(page).getByLabel('Model ID:').fill('second')
  await form(page).getByLabel('Provider:').selectOption('custom')
  await form(page).getByLabel('API endpoint:').fill(url)
  await form(page).getByRole('button', { name: 'Add model' }).click()
}

const what = (page: Page) => panel(page).getByRole('combobox', { name: '2. Choose what to analyze' })
const planner = (page: Page) => page.getByRole('dialog', { name: 'AI Planner' })
const ENDPOINT = 'the endpoint saved with your custom model'

test('lets a model of the own server choose the series, and shows the list first', async ({ app, page, data, own }) => {
  await write(data, study)
  await openFolder(app, page, data)
  await provider(page).selectOption('custom')
  await what(page).selectOption('ai')
  await start(page).click()
  const needs = page.getByRole('dialog', { name: 'Provider Configuration' })
  await expect(needs).toContainText('Please add a custom model in Settings first.')
  await needs.getByRole('button', { name: 'OK' }).click()
  await add(page, own.url)
  await save(page)

  // From the menu with another choice selected: the list is shown, not sent.
  await what(page).selectOption('sample')
  await page.getByRole('menuitem', { name: 'Analyze', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Let AI choose the series...' }).click()
  await expect(what(page)).toHaveValue('ai')
  await expect(panel(page).locator('.burned')).toHaveText(
    `Only this list is sent to ${ENDPOINT} first. Descriptions are free text and can hold names, and they leave this PC.`,
  )
  await expect(panel(page).locator('.sent')).toHaveText(
    `The list of series is sent to ${ENDPOINT} first. You approve the plan before any images are sent.`,
  )
  await page.waitForTimeout(500)
  expect(own.seen).toEqual([])

  own.answer = say('{"series": [1]}')
  await start(page).click()
  await expect(planner(page).locator('p')).toHaveText([
    'The model suggests these series:',
    `1 image, a quick sample of each, will be sent to ${ENDPOINT}.`,
  ])
  expect(own.seen).toHaveLength(1)
  expect(own.seen[0]!.body).toContain('[CT]')
  expect(own.seen[0]!.body).not.toMatch(/image_url|ZEBRA|QUOKKA|OCELOT|1\.2\.3/)
  own.answer = say('Pale.')
  await planner(page).getByRole('button', { name: 'Start analysis' }).click()
  await expect(status(page)).toHaveText('Analysis finished')
  expect(own.seen[1]!.body).toContain('image_url')

  // Stop ends the transfer.
  own.answer = (response) => response.writeHead(200, { 'content-type': 'text/event-stream' }).flushHeaders()
  await tab(page, 'Analyze').click()
  await start(page).click()
  await expect.poll(() => own.seen.length).toBe(3)
  await panel(page).getByRole('group', { name: 'Planning progress' }).getByRole('button', { name: 'Stop' }).click()
  await expect.poll(() => own.cut).toBe(1)
})

test('asks after an open before anything goes to the own server', async ({ app, page, data, own }) => {
  await write(data, study)
  await add(page, own.url)
  await save(page)
  await page.evaluate(() => {
    const now = JSON.parse(localStorage.getItem('settings')!) as object
    localStorage.setItem('settings', JSON.stringify({ ...now, provider: 'custom', auto: true }))
  })
  await page.reload()
  await openFolder(app, page, data)
  const offer = page.getByRole('dialog', { name: 'Analyze this study?' })
  await expect(offer.locator('p')).toHaveText([`1 image of this series will be sent to ${ENDPOINT}.`])
  expect(own.seen).toEqual([])
  await offer.getByRole('button', { name: 'Start analysis' }).click()
  await expect(status(page)).toHaveText('Analysis finished')
  expect(own.seen).toHaveLength(1)
})
