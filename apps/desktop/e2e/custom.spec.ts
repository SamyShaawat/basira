// The Custom provider: a model on a server the user names, against a fake that speaks OpenAI's
// chat completions on a loopback port, and for a name on the internet against the fake HTTPS server
// of fake-provider.ts. Nothing outside is reached, and no keyring is touched.
import type { ElectronApplication, Page } from '@playwright/test'
import { mkdir, readdir, readFile } from 'node:fs/promises'
import type { ServerResponse } from 'node:http'
import { join } from 'node:path'
import { expect, launch, lowContrast, openFolder, write } from './app'
import { panel, tab } from './chatting'
import { slices } from './drawing'
import { type Fake, hosts, KEY, OWN_HOST, seal, test as base, trust } from './fake-provider'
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

/** Opens the study from its own folder: `data` also holds the certificate of the fake. */
async function open(app: ElectronApplication, page: Page, data: string) {
  const folder = join(data, 'study')
  await mkdir(folder)
  await write(folder, study)
  await openFolder(app, page, folder)
  // Shown: a progress dialog of the reading can no longer come over what is clicked next.
  await expect(page.locator('.study')).toHaveText('OCELOT')
}

test('analyzes, chats, summarizes and tests with a model of the own server', async ({ app, page, data, own }) => {
  test.slow()
  await open(app, page, data)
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

test('takes https anywhere, and http only on this PC or in the own network', async ({ page, own }) => {
  await expect(page.getByRole('menubar')).toBeVisible()
  const words =
    'Enter an https address, or an http address of a server on this PC or in your own network by its number'
  await add(page, '')
  await expect(form(page).getByRole('alert')).toContainText(words)
  const address = form(page).getByLabel('API endpoint:')
  await expect(address).toBeFocused()
  for (const wrong of [
    'http://example.com/v1',
    'http://8.8.8.8/v1',
    `https://user:pass@${OWN_HOST}/v1`,
    'nothing',
  ]) {
    await address.fill(wrong)
    await expect(form(page).getByRole('alert')).toHaveCount(0)
    await address.press('Enter')
    await expect(form(page).getByRole('alert')).toContainText(words)
  }
  expect(await page.evaluate(lowContrast)).toEqual([])
  await address.fill(`https://${OWN_HOST}/v1`)
  await address.press('Enter')
  await expect(form(page)).toHaveCount(0)
  // The page itself cannot name another server either, nor give a key to one.
  const asked = await page.evaluate(async (url) => {
    const { localTest, saveKey, testKey, providerKeys } = window.basira
    const wrong = 'a http://example.com/v1'
    const tried = [
      () => localTest(wrong, 'custom'),
      () => saveKey('custom', 'k'),
      () => saveKey('custom', 'k', wrong),
      () => saveKey('custom', ' ', url),
      () => saveKey('openai', 'k', url),
      () => testKey('custom', 'k'),
      () => testKey('custom', 'k', wrong),
      () => testKey('openai', 'k', url),
      () => providerKeys(wrong),
    ]
    return Promise.all(tried.map((call) => call().then(() => 'taken', () => 'refused')))
  }, `a ${own.url}`)
  expect(asked).toEqual(asked.map(() => 'refused'))
  expect(own.seen).toEqual([])
})

test('says why the server gave no answer, and stops one', async ({ app, page, data, own }) => {
  test.slow()
  await open(app, page, data)
  await add(page, own.url)
  await save(page)
  await provider(page).selectOption('custom')
  const testModel = panel(page).getByRole('button', { name: 'Test model' })
  const code = (number: number) => (response: ServerResponse) =>
    void response.writeHead(number).end('SERVERWORDS')
  const stream = (body: string) => (response: ServerResponse) =>
    void response.writeHead(200, { 'content-type': 'text/event-stream' }).end(body)
  for (const [answer, words] of [
    [code(401), 'Your custom endpoint refused your API key or wants one.'],
    [code(403), 'Enter it in Settings > AI providers, with Custom chosen.'],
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
  await open(app, page, data)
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
  // A server near this PC: nothing claims that the list leaves it.
  await expect(panel(page).locator('.plan-list p')).toHaveText(
    `Only this list is sent to ${ENDPOINT} first. Descriptions are free text and can hold names.`,
  )
  await expect(panel(page).locator('.plan-list p')).toHaveClass('hint-text')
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
  await add(page, own.url)
  await save(page)
  await page.evaluate(() => {
    const now = JSON.parse(localStorage.getItem('settings')!) as object
    localStorage.setItem('settings', JSON.stringify({ ...now, provider: 'custom', auto: true }))
  })
  await page.reload()
  await open(app, page, data)
  const offer = page.getByRole('dialog', { name: 'Analyze this study?' })
  await expect(offer.locator('p')).toHaveText([`1 image of this series will be sent to ${ENDPOINT}.`])
  expect(own.seen).toEqual([])
  await offer.getByRole('button', { name: 'Start analysis' }).click()
  await expect(status(page)).toHaveText('Analysis finished')
  expect(own.seen).toHaveLength(1)
})

const PUBLIC = `https://${OWN_HOST}/v1`
const keyField = (page: Page) => settings(page).getByLabel('API key:')
const keyButton = (page: Page, name: string) => settings(page).getByRole('button', { name })
const keyStatus = (page: Page) => settings(page).locator('.key [role=status]')

/** Settings on the AI providers tab with Custom chosen. */
async function keys(page: Page) {
  if (!(await settings(page).count())) await page.keyboard.press('Control+,')
  await settings(page).getByRole('tab', { name: 'AI providers' }).click()
  await settings(page).getByLabel('Provider:').selectOption('custom')
}
const choose = (page: Page, name: string) =>
  settings(page).getByLabel('Default model:').selectOption({ label: `[Custom] ${name}` })

/** The fake on the internet answers a chat completion as the near one does. */
const answers = (fake: Fake, words: string) =>
  (fake.post = (_request, response) => say(words)(response))

/** Everything the application writes to its own output from now on. */
function output(app: ElectronApplication) {
  const written: string[] = []
  for (const stream of [app.process().stdout!, app.process().stderr!])
    stream.on('data', (chunk) => written.push(String(chunk)))
  return written
}

/** What is in the files of the profile, as text: the settings and the keys among them. */
async function profile(folder: string): Promise<string> {
  let all = ''
  for (const entry of await readdir(folder, { withFileTypes: true, recursive: true })) {
    if (entry.isFile())
      all += await readFile(join(entry.parentPath, entry.name), 'latin1').catch(() => '')
  }
  return all
}

test('asks a server on the internet over https, and says that images leave this PC', async ({
  app,
  page,
  data,
  own,
  fake,
}) => {
  test.slow()
  await open(app, page, data)
  await add(page, PUBLIC)
  await save(page)
  await provider(page).selectOption('custom')
  const away = `Images leave this PC and go to ${OWN_HOST}.`
  await expect(note(page)).toHaveText(away)
  await expect(panel(page).locator('p.note')).toHaveClass('note warn')
  await expect(badge(page)).toHaveAttribute('data-tip', new RegExp(`Custom: ${away}`))
  await expect(panel(page).locator('.sent')).toHaveText(
    `1 image will be sent to your custom endpoint at ${OWN_HOST}.`,
  )
  expect(await page.evaluate(lowContrast)).toEqual([])

  answers(fake, 'A rib.')
  await start(page).click()
  await expect(status(page)).toHaveText('Analysis finished')
  expect(fake.seen).toHaveLength(1)
  const { url, headers, body } = fake.seen[0]!
  expect([headers.host, url]).toEqual([OWN_HOST, '/v1/chat/completions'])
  expect(headers.authorization).toBeUndefined()
  expect(headers.cookie).toBeUndefined()
  expect(body).toContain('data:image/png;base64,')
  expect(body).not.toMatch(/ZEBRA|QUOKKA|OCELOT|1\.2\.3/)
  await tab(page, 'Chat').click()
  await expect(panel(page).locator('#chat-reason')).toHaveText(
    `Your questions will be sent to your custom endpoint at ${OWN_HOST}.`,
  )
  await keys(page)
  await expect(settings(page)).toContainText(`the list of series are sent to ${OWN_HOST} on the internet.`)
  expect(own.seen).toEqual([])
})

test('sends the stored key to its own server only, and never shows or logs it', async ({
  app,
  page,
  data,
  userData,
  env,
  own,
  fake,
}) => {
  test.slow()
  const written = output(app)
  await open(app, page, data)
  await keys(page)
  // Without a model there is no server that a key could be for.
  await expect(keyField(page)).toBeDisabled()
  await expect(keyButton(page, 'Test key')).toBeDisabled()
  await expect(keyButton(page, 'Show')).toBeDisabled()
  await expect(settings(page)).toContainText('Add a custom model first')
  await keyButton(page, 'Cancel').click()

  await add(page, PUBLIC)
  await add2(page, own.url)
  await keys(page)
  await choose(page, 'Mine')
  await expect(keyField(page)).toHaveAttribute('placeholder', 'No key stored for this server')
  await expect(keyField(page)).toHaveAttribute('type', 'password')
  await keyField(page).fill(KEY)
  await keyButton(page, 'Test key').click()
  await expect(keyStatus(page)).toHaveText('Your custom endpoint accepted the key.')
  expect(fake.seen.map(({ method, url }) => `${method} ${url}`)).toEqual(['GET /v1/models'])
  expect(fake.seen[0]!.headers.authorization).toBe(`Bearer ${KEY}`)
  // Typed for one server: it does not stay for another.
  await choose(page, 'Second')
  await expect(keyField(page)).toHaveValue('')
  // Nor does Save give it to the server that is chosen now.
  await save(page)
  await keys(page)
  for (const name of ['Second', 'Mine']) {
    await choose(page, name)
    await expect(keyField(page)).toHaveAttribute('placeholder', 'No key stored for this server')
  }
  await keyField(page).fill(KEY)
  await save(page)

  answers(fake, 'Ready.')
  await provider(page).selectOption('custom')
  await panel(page).getByRole('button', { name: 'Test model' }).click()
  await expect(note(page)).toContainText('The model works')
  expect(fake.seen.at(-1)!.headers.authorization).toBe(`Bearer ${KEY}`)

  // Another server gets no key, and the settings say that none is stored for it.
  await keys(page)
  await expect(keyField(page)).toHaveValue('')
  await expect(keyField(page)).toHaveAttribute('placeholder', 'A key is stored. Type to replace it.')
  await choose(page, 'Second')
  await expect(keyField(page)).toHaveAttribute('placeholder', 'No key stored for this server')
  await expect(keyButton(page, 'Remove key')).toHaveCount(0)
  await keyButton(page, 'Test key').click()
  await expect(keyStatus(page)).toHaveText('Enter an API key first.')
  await save(page)
  await panel(page).getByRole('button', { name: 'Test model' }).click()
  await expect.poll(() => own.seen.length).toBe(1)
  expect(own.seen[0]!.headers.authorization).toBeUndefined()

  // Neither the page, what it keeps, the files of the profile nor the output hold the key.
  expect(await page.content()).not.toContain(KEY)
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(KEY)
  await app.close()
  expect(await profile(userData)).toContain(OWN_HOST)
  expect(await profile(userData)).not.toContain(KEY)
  expect(written.join('')).not.toContain(KEY)

  // Kept over a restart, then removed.
  const again = await launch(userData, env, [hosts(fake.port)])
  await trust(again)
  await seal(again)
  const next = await again.firstWindow()
  await keys(next)
  await choose(next, 'Mine')
  await expect(keyField(next)).toHaveAttribute('placeholder', 'A key is stored. Type to replace it.')
  await keyButton(next, 'Test key').click()
  await expect(keyStatus(next)).toHaveText('Your custom endpoint accepted the key.')
  expect(fake.seen.at(-1)!.headers.authorization).toBe(`Bearer ${KEY}`)
  await keyButton(next, 'Remove key').click()
  await expect(keyField(next)).toBeFocused()
  await keyButton(next, 'Test key').click()
  await expect(keyStatus(next)).toHaveText('Enter an API key first.')
  await save(next)
  await keys(next)
  await expect(keyField(next)).toHaveAttribute('placeholder', 'No key stored for this server')
  const asked = fake.seen.length
  expect(await next.evaluate((url) => window.basira.testKey('custom', undefined, url), `own-model ${PUBLIC}`)).toBe('no-key')
  expect(fake.seen).toHaveLength(asked)
  await again.close()
})

test('says each outcome of the key test, and follows no redirect with the key', async ({
  app,
  page,
  data,
  own,
}) => {
  test.slow()
  await open(app, page, data)
  const other = await serve((request, response) => {
    own.seen.push({ url: 'OTHER', headers: request.headers, body: '' })
    response.end()
  })
  await add(page, own.url)
  await keys(page)
  await keyField(page).fill(KEY)
  const outcome = async (words: string) => {
    await keyButton(page, 'Test key').click()
    await expect(keyStatus(page)).toHaveText(words)
    await keyField(page).fill('')
    await keyField(page).fill(KEY)
  }
  for (const [code, words] of [
    [200, 'Your custom endpoint accepted the key.'],
    [401, 'Your custom endpoint refused this key.'],
    [403, 'Your custom endpoint refused this key.'],
    [404, 'Your custom endpoint cannot check the key. Use Test model instead.'],
    [429, 'Your custom endpoint says a limit is reached. Try again later.'],
    [500, 'Your custom endpoint could not check the key. Try again later.'],
  ] as const) {
    own.answer = (response) => void response.writeHead(code).end('SERVERWORDS')
    await outcome(words)
    expect(own.seen.at(-1)!.headers.authorization).toBe(`Bearer ${KEY}`)
    await expect(page.getByText('SERVERWORDS')).toHaveCount(0)
  }
  const offline =
    'No answer from your custom endpoint. Check that it runs, and its address in Settings > Custom models.'
  own.answer = (response) => void response.writeHead(307, { location: other.url }).end()
  await outcome(offline)
  expect(other.seen.connections).toBe(0)
  // The answer of a model goes by the same rule.
  await save(page)
  await provider(page).selectOption('custom')
  await keys(page)
  await keyField(page).fill(KEY)
  await save(page)
  await panel(page).getByRole('button', { name: 'Test model' }).click()
  await expect(note(page)).toContainText('No answer from your custom endpoint.')
  expect(own.seen.at(-1)!.headers.authorization).toBe(`Bearer ${KEY}`)
  expect(other.seen.connections).toBe(0)
  // Nobody answers at all.
  await keys(page)
  own.answer = (response) => void response.destroy()
  await keyButton(page, 'Test key').click()
  await expect(keyStatus(page)).toHaveText(offline)
  other.close()
})

test('lets through only what is asked, and gives the proxy to names on the internet only', async ({
  userData,
  env,
  data,
  own,
  fake,
}) => {
  test.slow()
  const proxy = await serve()
  const other = await serve()
  const app = await launch(userData, { ...env, HTTPS_PROXY: proxy.url }, [hosts(fake.port)])
  await trust(app)
  await seal(app)
  const page = await app.firstWindow()
  /** What a session of the application makes of an address. */
  const attempt = (partition: string, url: string) =>
    app.evaluate(
      ({ session }, [partition, url]) =>
        session
          .fromPartition(partition!)
          .fetch(url!)
          .then(() => 'sent', () => 'stopped'),
      [partition, url],
    )
  // Nothing is being asked: nothing goes.
  expect(await attempt('custom', own.url)).toBe('stopped')
  expect(await attempt('custom-public', PUBLIC)).toBe('stopped')

  // While one request waits, its own origin goes through its own session and nothing else.
  await open(app, page, data)
  await add(page, own.url)
  await save(page)
  await provider(page).selectOption('custom')
  let waiting: ServerResponse | undefined
  own.answer = (response) => {
    if (waiting) return void response.end()
    waiting = response
  }
  // The headers of the answer are held, so the request stays on its way.
  await panel(page).getByRole('button', { name: 'Test model' }).click()
  await expect.poll(() => own.seen.length).toBe(1)
  expect(await attempt('custom', other.url)).toBe('stopped')
  expect(await attempt('custom-public', own.url)).toBe('stopped')
  expect(await attempt('custom', own.url)).toBe('sent')
  say('Ready.')(waiting!)
  await expect(note(page)).toContainText('The model works')
  await expect.poll(() => attempt('custom', own.url)).toBe('stopped')
  expect(other.seen.connections).toBe(0)

  const via = await app.evaluate(({ session }) =>
    Promise.all([
      session.fromPartition('custom').resolveProxy('https://10.1.2.3/v1'),
      session.fromPartition('custom-public').resolveProxy('https://llm.example.test/v1'),
    ]),
  )
  expect(via).toEqual(['DIRECT', `PROXY 127.0.0.1:${proxy.port}`])
  expect(proxy.tunnels).toEqual([])
  // A name on the internet goes to the proxy, and is not tried directly when that refuses.
  await page.keyboard.press('Control+,')
  await settings(page).getByRole('tab', { name: 'Custom models' }).click()
  await settings(page).getByRole('button', { name: 'Edit Mine' }).click()
  await form(page).getByLabel('API endpoint:').fill(PUBLIC)
  await form(page).getByRole('button', { name: 'Save model' }).click()
  await save(page)
  await panel(page).getByRole('button', { name: 'Test model' }).click()
  await expect(note(page)).toContainText('No answer from your custom endpoint.')
  expect(proxy.tunnels).toEqual([`${OWN_HOST}:443`])
  expect(fake.seen).toEqual([])
  expect(proxy.seen.requests).toBe(0)
  await app.close()
  proxy.close()
  other.close()
})

test('treats a server on the internet as a cloud provider, for the list and both questions', async ({
  app,
  page,
  data,
  fake,
}) => {
  test.slow()
  await open(app, page, data)
  await add(page, PUBLIC)
  await save(page)
  await provider(page).selectOption('custom')
  const to = `your custom endpoint at ${OWN_HOST}`
  // The key of a custom server is optional: no claim of one.
  const leave = `They leave this PC and go to ${to}.`

  await what(page).selectOption('ai')
  await expect(panel(page).locator('.plan-list p')).toHaveText(
    `Only this list is sent to ${to} first. Descriptions are free text and can hold names, and they leave this PC.`,
  )
  await expect(panel(page).locator('.plan-list p')).toHaveClass('burned')
  await expect(panel(page).locator('.sent')).toHaveText(
    `The list of series is sent to ${to} first. You approve the plan before any images are sent.`,
  )
  expect(fake.seen).toEqual([])

  answers(fake, '{"series": [1]}')
  await start(page).click()
  await expect(planner(page).locator('p')).toHaveText([
    'The model suggests these series:',
    `1 image, a quick sample of each, will be sent to ${to}.`,
    leave,
  ])
  expect(fake.seen).toHaveLength(1)
  expect(fake.seen[0]!.body).not.toContain('image_url')
  await planner(page).getByRole('button', { name: 'Cancel' }).click()

  await page.evaluate(() => {
    const now = JSON.parse(localStorage.getItem('settings')!) as object
    localStorage.setItem('settings', JSON.stringify({ ...now, auto: true }))
  })
  await page.reload()
  await openFolder(app, page, join(data, 'study'))
  const offer = page.getByRole('dialog', { name: 'Analyze this study?' })
  await expect(offer.locator('p')).toHaveText([`1 image of this series will be sent to ${to}.`, leave])
  expect(fake.seen).toHaveLength(1)
  answers(fake, 'Pale.')
  await offer.getByRole('button', { name: 'Start analysis' }).click()
  await expect(status(page)).toHaveText('Analysis finished')
  expect(fake.seen).toHaveLength(2)
  expect(fake.seen[1]!.headers.host).toBe(OWN_HOST)
  expect(fake.seen[1]!.body).toContain('image_url')
})
