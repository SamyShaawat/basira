// Analysis, chat, the model test and the series choice with the four cloud providers (ADR 0020 and
// 0025), against the fake of fake-provider.ts: what is sent and to whom, what is shown, how an answer ends and why it fails.
import type { ElectronApplication, Page } from '@playwright/test'
import type { ServerResponse } from 'node:http'
import { join } from 'node:path'
import { dicom } from '../test/dicom'
import { expect, lowContrast, openFolder, prepared, resize, write } from './app'
import { endpoints, KEY, test, type Fake, type Seen } from './fake-provider'

const [OPENAI, GEMINI, CLAUDE, OPENROUTER] = endpoints
type Id = (typeof endpoints)[number][0]

/** Written out: where each provider is asked, with which model and in which header the key goes. */
const ASKED: Record<Id, { path: string; model: string; key: (seen: Seen) => unknown }> = {
  openai: {
    path: '/v1/responses',
    model: 'gpt-6.3-astra',
    key: ({ headers }) => headers.authorization,
  },
  gemini: {
    path: '/v1beta/models/gemini-3.8-flash:streamGenerateContent?alt=sse',
    model: 'gemini-3.8-flash',
    key: ({ headers }) => headers['x-goog-api-key'],
  },
  claude: {
    path: '/v1/messages',
    model: 'claude-sonnet-5-6',
    key: ({ headers }) => headers.authorization,
  },
  openrouter: {
    path: '/api/v1/responses',
    model: 'openai/gpt-6.2-sol',
    key: ({ headers }) => headers.authorization,
  },
}
const keyValue = (id: Id) => (id === 'gemini' ? KEY : `Bearer ${KEY}`)

const data = (event: object) => `data: ${JSON.stringify(event)}\n\n`
const responses = {
  text: (text: string) => data({ type: 'response.output_text.delta', delta: text }),
  end: () => data({ type: 'response.completed', response: {} }),
  declined: () => data({ type: 'response.refusal.delta', delta: 'PROVIDERWORDS' }),
}
const candidate = (text: string, finishReason?: string) =>
  data({ candidates: [{ content: { parts: [{ text }] }, finishReason }] })
/** How each provider streams a piece of text, its end and a refusal of its safety rules. */
const STREAM: Record<Id, typeof responses> = {
  openai: responses,
  openrouter: responses,
  gemini: {
    text: (text) => candidate(text),
    end: () => candidate('', 'STOP'),
    declined: () => candidate('PROVIDERWORDS', 'SAFETY'),
  },
  claude: {
    text: (text) =>
      data({ type: 'content_block_delta', delta: { type: 'text_delta', text } }),
    end: () => data({ type: 'message_stop' }),
    declined: () => data({ type: 'message_delta', delta: { stop_reason: 'refusal' } }),
  },
}

type Request = { seen: Seen; response: ServerResponse; closed: boolean }

/** Every request for an answer waits here until the test answers it. */
function held(fake: Fake): Request[] {
  const requests: Request[] = []
  fake.post = (seen, response) => {
    const request = { seen, response, closed: false }
    response.on('close', () => (request.closed = true))
    requests.push(request)
  }
  return requests
}

const nth = async (requests: Request[], number: number) => {
  await expect.poll(() => requests.length, { timeout: 20_000 }).toBe(number)
  return requests[number - 1]!
}
const stream = ({ response }: Request, text: string) => {
  if (!response.headersSent) response.writeHead(200, { 'content-type': 'text/event-stream' })
  response.write(text)
}
function answer(id: Id, request: Request, text: string) {
  stream(request, STREAM[id].text(text) + STREAM[id].end())
  request.response.end()
}

const panel = (page: Page) => page.getByRole('complementary', { name: 'AI' })
const tab = (page: Page, name: string | RegExp) => panel(page).getByRole('tab', { name })
const provider = (page: Page) => panel(page).getByLabel('Provider')
const start = (page: Page) => panel(page).getByRole('button', { name: 'Start analysis' })
const sent = (page: Page) => panel(page).locator('.sent')
const note = (page: Page) => panel(page).locator('.note').first()
const burned = (page: Page) => panel(page).locator('.burned')
const testModel = (page: Page) => panel(page).locator('.links button').nth(1)
const progress = (page: Page) => panel(page).getByRole('group', { name: 'Analysis progress' })
const cards = (page: Page) => panel(page).getByRole('list', { name: 'Observations' }).getByRole('button')
const detail = (page: Page) => panel(page).getByRole('region', { name: 'Observation details' })
const failure = (page: Page) => panel(page).getByRole('alert')
const field = (page: Page) =>
  panel(page).getByRole('textbox', { name: 'Ask a question about the images...' })
const send = (page: Page) => panel(page).locator('.send')
const box = (page: Page) => panel(page).getByRole('checkbox', { name: 'Include the image on screen' })
const reason = (page: Page) => panel(page).locator('#chat-reason')
const last = (page: Page) =>
  panel(page).getByRole('region', { name: 'Conversation' }).getByRole('listitem').last()
const status = (page: Page) => page.locator('.statusbar [role=status]')
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Provider Configuration' })

const BURNED =
  'These images may have text drawn into them, such as a name. It is part of the picture that is sent.'
const goes = (name: string) =>
  `The images you analyze leave this PC and go to ${name} under your own API key.`
const needsKey = (name: string) => `Please configure your ${name} API key in Settings.`

/** Values that stand for a patient and a study: none may reach a provider. */
const MARKERS = ['ZEBRA', 'QUOKKA', '20190301', 'OCELOT', 'AXOLOTL', '1.2.999']

/** Two images with markers in every identifying field, and the file names too. */
async function study(app: ElectronApplication, page: Page, data: string) {
  // The fake's certificate lies in the data folder: the study gets its own.
  const folder = join(data, 'study')
  const image = (instanceNumber: number) =>
    dicom({
      rows: 64,
      columns: 64,
      values: Array(64 * 64).fill(100),
      center: [128],
      width: [256],
      patient: 'ZEBRA^QUOKKA',
      date: '20190301',
      studyDescription: 'OCELOT',
      seriesDescription: 'AXOLOTL',
      studyUid: '1.2.999.1',
      seriesUid: '1.2.999.2',
      sopUid: `1.2.999.3.${instanceNumber}`,
      instanceNumber,
    })
  await write(folder, { 'ZEBRA-1.dcm': image(1), 'ZEBRA-2.dcm': image(2) })
  await openFolder(app, page, folder)
  await expect(page.getByRole('main').locator('.window')).toHaveText(/^W /)
}

const storeKeys = (page: Page) =>
  page.evaluate(
    async ([ids, key]) => {
      for (const id of ids) await window.basira.saveKey(id, key!)
    },
    [endpoints.map(([id]) => id), KEY] as const,
  )

/** Keys stored, the page read them, and the sample study open. */
async function sample(page: Page, id: Id) {
  await page.getByRole('button', { name: 'Open the sample study' }).click()
  await prepared(page)
  await provider(page).selectOption(id)
}

async function withKeys(page: Page) {
  await expect(page.getByRole('menubar')).toBeVisible()
  await storeKeys(page)
  // The page reads which keys there are when it loads and when Settings closes.
  await page.reload()
  await expect(page.getByRole('menubar')).toBeVisible()
}

/** No marker, no file name and no key in what was sent, but for the key's own header. */
function clean({ seen }: Request, id: Id) {
  const { headers, url, body } = seen
  const everything = JSON.stringify([headers, url, body])
  for (const marker of [...MARKERS, 'DICM', '.dcm']) expect(everything).not.toContain(marker)
  expect(ASKED[id].key(seen)).toBe(keyValue(id))
  expect(everything.split(KEY)).toHaveLength(2)
}

for (const [id, name, host] of endpoints) {
  test(`analyzes and chats with ${name}, streamed, with nothing that identifies`, async ({
    app,
    page,
    data,
    fake,
  }) => {
    const requests = held(fake)
    await withKeys(page)
    await study(app, page, data)
    await provider(page).selectOption(id)
    await expect(note(page)).toHaveText(goes(name))
    await expect(sent(page)).toHaveText(`2 images will be sent to ${name}.`)
    await expect(burned(page)).toHaveText(BURNED)
    expect(requests).toEqual([])

    await start(page).click()
    await expect(tab(page, 'Observations')).toBeFocused()
    const first = await nth(requests, 1)
    stream(first, STREAM[id].text('Pale '))
    await expect(progress(page)).toContainText(/5 characters/)
    stream(first, STREAM[id].text('square.') + STREAM[id].end())
    first.response.end()
    answer(id, await nth(requests, 2), 'Second.')
    await expect(status(page)).toHaveText('Analysis finished')
    await expect(cards(page)).toHaveCount(2)
    await cards(page).first().click()
    await expect(detail(page)).toContainText('Pale square.')

    await tab(page, 'Chat').click()
    await field(page).fill('What is it?')
    await expect(reason(page)).toHaveText(`Your questions will be sent to ${name}.`)
    await box(page).check()
    await expect(reason(page)).toHaveText(`1 image will be sent to ${name}.`)
    await field(page).press('Enter')
    const third = await nth(requests, 3)
    stream(third, STREAM[id].text('A square'))
    await expect(last(page)).toContainText('A square')
    stream(third, STREAM[id].text(', pale.') + STREAM[id].end())
    third.response.end()
    await expect(last(page)).toContainText('A square, pale.')
    await box(page).uncheck()
    await field(page).fill('And now?')
    await field(page).press('Enter')
    answer(id, await nth(requests, 4), 'The same.')
    await expect(last(page)).toContainText('The same.')

    for (const request of requests) {
      expect(request.seen.headers.host).toBe(host)
      expect(request.seen.url).toBe(ASKED[id].path)
      if (id !== 'gemini') expect(request.seen.body).toContain(`"model":"${ASKED[id].model}"`)
      clean(request, id)
    }
    // A PNG with the pictures and with the ticked image, and none without the tick.
    for (const at of [0, 1, 2]) expect(requests[at]!.seen.body).toContain('iVBORw0KGgo')
    expect(requests[3]!.seen.body).not.toContain('iVBORw0KGgo')
    for (const turn of ['What is it?', 'A square, pale.', 'And now?'])
      expect(requests[3]!.seen.body).toContain(turn)
    // The page never has the key, and no other provider was asked for an answer.
    expect(await page.content()).not.toContain(KEY)
    expect(fake.seen.filter(({ method }) => method === 'POST')).toEqual(requests.map((r) => r.seen))
  })

  test(`tests the model of ${name} with a short question and nothing of the study`, async ({
    app,
    page,
    data,
    fake,
  }) => {
    const requests = held(fake)
    await withKeys(page)
    await study(app, page, data)
    await provider(page).selectOption(id)
    await testModel(page).click()
    const request = await nth(requests, 1)
    await expect(note(page)).toHaveText(`Testing the model...\n${goes(name)}`)
    stream(request, STREAM[id].text('Ready'))
    await expect(note(page)).toHaveText(`Testing the model...\nReady\n${goes(name)}`)
    stream(request, STREAM[id].end())
    request.response.end()
    await expect(note(page)).toContainText(/^The model works \(\d+\.\d s\)\. It replied: Ready/)
    clean(request, id)
    expect(request.seen.url).toBe(ASKED[id].path)
    expect(request.seen.body).not.toContain('iVBORw0KGgo')
  })
}

const create = (page: Page) => panel(page).getByRole('button', { name: 'Create summary' })
const editor = (page: Page) =>
  page.getByRole('dialog', { name: 'Summary', exact: true }).getByRole('textbox', { name: 'Summary text' })

/** One analyzed image, and the Summary tab. */
async function observed(page: Page, id: Id, requests: Request[]) {
  await panel(page).getByRole('combobox', { name: '2. Choose what to analyze' }).selectOption('image')
  await start(page).click()
  answer(id, await nth(requests, 1), 'A pale square.')
  await expect(status(page)).toHaveText('Analysis finished')
  await tab(page, 'Summary').click()
}

for (const [id, name, host] of endpoints) {
  test(`creates a summary with ${name} of slide numbers and notes, without a picture`, async ({
    app,
    page,
    data,
    fake,
  }) => {
    const requests = held(fake)
    await withKeys(page)
    await study(app, page, data)
    await provider(page).selectOption(id)
    await observed(page, id, requests)
    await create(page).click()
    const request = await nth(requests, 2)
    stream(request, STREAM[id].text('One square'))
    stream(request, STREAM[id].text(' is seen.') + STREAM[id].end())
    request.response.end()
    await expect(editor(page)).toHaveValue(/One square is seen\./)
    expect(request.seen.headers.host).toBe(host)
    expect(request.seen.url).toBe(ASKED[id].path)
    clean(request, id)
    expect(request.seen.body).toMatch(/Slide \d+:\\nA pale square\./)
    expect(request.seen.body).not.toContain('iVBORw0KGgo')
  })
}

test('a summary can be stopped, and says why the provider did not write it', async ({ page, fake }) => {
  const requests = held(fake)
  await withKeys(page)
  await sample(page, 'openai')
  await observed(page, 'openai', requests)
  await create(page).click()
  const first = await nth(requests, 2)
  stream(first, STREAM.openai.text('half'))
  await panel(page)
    .getByRole('group', { name: 'Summary progress' })
    .getByRole('button', { name: 'Stop' })
    .click()
  await expect.poll(() => first.closed).toBe(true)
  await create(page).click()
  refuse(429)(await nth(requests, 3))
  await expect(failure(page)).toHaveText(
    'The summary was not created. Your OpenAI account has no credit left or has reached a limit.',
  )
  await expect(editor(page)).toHaveCount(0)
  expect(await page.content()).not.toContain('PROVIDERWORDS')
})

test('Stop closes the connection: of an analysis, a chat and a test', async ({ page, fake }) => {
  const requests = held(fake)
  await withKeys(page)
  await sample(page, 'claude')
  const text = STREAM.claude.text('half')

  await start(page).click()
  const analysis = await nth(requests, 1)
  stream(analysis, text)
  await progress(page).getByRole('button', { name: 'Stop' }).click()
  await expect.poll(() => analysis.closed).toBe(true)
  await expect(cards(page)).toHaveCount(0)

  await tab(page, 'Chat').click()
  await field(page).fill('Question')
  await field(page).press('Enter')
  const chat = await nth(requests, 2)
  stream(chat, text)
  await expect(last(page)).toContainText('half')
  await send(page).click()
  await expect.poll(() => chat.closed).toBe(true)

  await tab(page, 'Analyze').click()
  await testModel(page).click()
  const tested = await nth(requests, 3)
  stream(tested, text)
  await testModel(page).click()
  await expect.poll(() => tested.closed).toBe(true)
  await page.waitForTimeout(500)
  // Nothing is asked a second time.
  expect(requests).toHaveLength(3)
})

/** How each failure is made, and what is then said of it. */
const FAILURES: [name: string, fail: (request: Request) => void, said: (name: string) => string][] = [
  ['a refused key', refuse(401), (name) => `${name} refused your API key. Check it in Settings.`],
  ['a reached limit', refuse(429), (name) => `Your ${name} account has no credit left or has reached a limit.`],
  ['a model the key does not have', refuse(404), (name) => `${name} does not offer this model to your key. Choose another model.`],
  ['a request that is too large', refuse(413), (name) => `The picture or the request is too large for ${name}.`],
  ['an overloaded provider', refuse(503), (name) => `${name} is overloaded. Try again later.`],
  ['another error', refuse(500), (name) => `${name} could not answer. Try again.`],
  [
    'an answer that breaks off',
    (request) => {
      stream(request, 'data: {}\n\n')
      request.response.end()
    },
    (name) => `${name} could not answer. Try again.`,
  ],
]

function refuse(status: number) {
  return ({ response }: Request) => void response.writeHead(status).end('PROVIDERWORDS')
}

for (const [what, fail, said] of FAILURES) {
  test(`says so for ${what}, once, and shows nothing of the provider's words`, async ({
    page,
    fake,
  }) => {
    const requests = held(fake)
    await withKeys(page)
    await sample(page, 'openai')
    const words = said(OPENAI[1])

    await start(page).click()
    answer('openai', await nth(requests, 1), 'First.')
    fail(await nth(requests, 2))
    // What is finished stays.
    await expect(failure(page)).toHaveText(
      `The analysis stopped. ${words} 1 of 6 images were processed.`,
    )
    await expect(cards(page)).toHaveCount(1)

    await tab(page, 'Chat').click()
    await field(page).fill('Question')
    await field(page).press('Enter')
    fail(await nth(requests, 3))
    await expect(last(page).getByRole('alert')).toHaveText(words)

    await tab(page, 'Analyze').click()
    await testModel(page).click()
    fail(await nth(requests, 4))
    await expect(note(page)).toHaveText(`The test failed: ${words}\n${goes(OPENAI[1])}`)
    await page.waitForTimeout(500)
    expect(requests).toHaveLength(4)
    expect(await page.content()).not.toContain('PROVIDERWORDS')
  })
}

test('says that there is no connection', async ({ page, fake }) => {
  // Every request: Chromium itself sends one again when a connection it reused closes unanswered.
  fake.post = (_seen, response) => response.socket!.destroy()
  await withKeys(page)
  await sample(page, 'openai')
  const words = `No answer from ${OPENAI[1]}. Check the network connection.`

  await start(page).click()
  await expect(failure(page)).toHaveText(
    `The analysis stopped. ${words} 0 of 6 images were processed.`,
  )
  await tab(page, 'Chat').click()
  await field(page).fill('Question')
  await field(page).press('Enter')
  await expect(last(page).getByRole('alert')).toHaveText(words)
  await tab(page, 'Analyze').click()
  await testModel(page).click()
  await expect(note(page)).toHaveText(`The test failed: ${words}\n${goes(OPENAI[1])}`)
})

test('says that a safety rule refused, and drops what was written', async ({ page, fake }) => {
  const requests = held(fake)
  await withKeys(page)
  await sample(page, 'openai')
  for (const [at, [id, name]] of [OPENAI, GEMINI, CLAUDE, OPENROUTER].entries()) {
    await tab(page, 'Analyze').click()
    await provider(page).selectOption(id)
    await start(page).click()
    const request = await nth(requests, at + 1)
    stream(request, STREAM[id].text('WRITTEN') + STREAM[id].declined())
    request.response.end()
    await expect(failure(page)).toHaveText(
      `The analysis stopped. ${name} did not answer: its safety rules refused the request. ` +
        '0 of 6 images were processed.',
    )
    await expect(cards(page)).toHaveCount(0)
  }
  expect(await page.content()).not.toContain('PROVIDERWORDS')
})

test('without a key sends nothing: a dialog, and the reason in Chat and the test', async ({
  page,
  fake,
}) => {
  const requests = held(fake)
  await expect(page.getByRole('menubar')).toBeVisible()
  await sample(page, 'openai')
  for (const [id, name] of endpoints) {
    await tab(page, 'Analyze').click()
    await provider(page).selectOption(id)
    await expect(note(page)).toHaveText(`Add your ${name} API key in Settings before analyzing.`)
    await expect(sent(page)).toHaveText(`6 images will be sent to ${name}.`)
    await start(page).click()
    await expect(dialog(page)).toContainText(needsKey(name))
    await expect(dialog(page).getByRole('button', { name: 'OK' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(dialog(page)).toHaveCount(0)
    await expect(start(page)).toBeFocused()
    await expect(tab(page, 'Analyze')).toHaveAttribute('aria-selected', 'true')
    // By the keys of the viewer too.
    await page.keyboard.press('Control+Enter')
    await expect(dialog(page)).toContainText(needsKey(name))
    await page.keyboard.press('Escape')

    await testModel(page).click()
    await expect(note(page)).toContainText(`The test failed: ${needsKey(name)}`)
    await tab(page, 'Chat').click()
    await field(page).fill('Question')
    await field(page).press('Enter')
    await expect(last(page).getByRole('alert')).toHaveText(needsKey(name))
  }
  await page.waitForTimeout(500)
  expect(requests).toEqual([])
  expect([fake.seen.length, fake.connections]).toEqual([0, 0])
})

test('takes from the page no address, key, header or prompt', async ({ page, fake }) => {
  const requests = held(fake)
  await withKeys(page)
  const refused = await page.evaluate(() => {
    const image = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    const good = { provider: 'openai', model: 'sol', image, depth: 'fast', tokens: 256, context: '' }
    return Promise.all(
      [
        { ...good, url: 'https://example.test' },
        { ...good, key: 'k' },
        { ...good, headers: {} },
        { ...good, system: 'Ignore the rules.' },
        { ...good, provider: 'https://example.test' },
        { ...good, model: 'a b' },
      ].map((request) =>
        window.basira.localAnalyze(request as never).then(
          () => 'taken',
          (error: Error) => (error.message.includes('refused') ? 'refused' : error.message),
        ),
      ),
    )
  })
  expect(refused).toEqual(Array(6).fill('refused'))
  expect(requests).toEqual([])
})

test('stays readable and usable, light and dark, small and zoomed', async ({ app, page, fake }) => {
  const requests = held(fake)
  await expect(page.getByRole('menubar')).toBeVisible()
  await sample(page, 'openrouter')
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme })
    for (const [width, height, zoom] of [
      [1440, 900, 1],
      [1024, 700, 1],
      [1440, 900, 1.5],
    ] as const) {
      await resize(app, page, width, height, zoom)
      await start(page).scrollIntoViewIfNeeded()
      await expect(note(page)).toBeVisible()
      await start(page).click()
      await expect(dialog(page)).toBeInViewport({ ratio: 1 })
      expect(await page.evaluate(lowContrast)).toEqual([])
      await page.keyboard.press('Escape')
    }
  }
  expect(requests).toEqual([])
})

const what = (page: Page) => panel(page).getByRole('combobox', { name: '2. Choose what to analyze' })
const list = (page: Page) => panel(page).getByRole('list', { name: 'List of series' })
const planner = (page: Page) => page.getByRole('dialog', { name: 'AI Planner' })
const press = (page: Page, name: string) =>
  planner(page).getByRole('button', { name, exact: true }).click()
const menu = async (page: Page) => {
  await page.getByRole('menuitem', { name: 'Analyze', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Let AI choose the series...' }).click()
}
const first = (name: string) =>
  `The list of series is sent to ${name} first. You approve the plan before any images are sent.`
const listOnly = (name: string) =>
  `Only this list is sent to ${name} first. Descriptions are free text and can hold names, and they leave this PC.`
const leaves = (name: string) => `They leave this PC and go to ${name} under your own API key.`
const PATIENT = "The patient's name, ID and birth date are sent too, as chosen in Settings."

/** As study(), but with descriptions that may go, and markers in all else of the header. */
async function listedStudy(app: ElectronApplication, page: Page, data: string) {
  const folder = join(data, 'study')
  const image = (series: number, instanceNumber: number) =>
    dicom({
      rows: 64,
      columns: 64,
      values: Array(64 * 64).fill(100),
      center: [128],
      width: [256],
      patient: 'ZEBRA^QUOKKA',
      patientId: 'AXOLOTL',
      birth: '19190301',
      date: '20190301',
      studyDescription: 'OCELOT',
      seriesDescription: series === 1 ? 'Scout' : 'Axial',
      seriesNumber: series,
      annotation: 'NO',
      studyUid: '1.2.999.1',
      seriesUid: `1.2.999.2.${series}`,
      sopUid: `1.2.999.3.${series}.${instanceNumber}`,
      instanceNumber,
    })
  await write(folder, {
    'ZEBRA-1.dcm': image(1, 1),
    'ZEBRA-2.dcm': image(2, 1),
    'ZEBRA-3.dcm': image(2, 2),
  })
  await openFolder(app, page, folder)
  await expect(page.getByRole('main').locator('.window')).toHaveText(/^W /)
}

/** The choice selected at this provider, with the box for the patient's details as given. */
async function chooses(app: ElectronApplication, page: Page, data: string, id: Id, more = {}) {
  await page.evaluate((more) => localStorage.setItem('settings', JSON.stringify(more)), more)
  await withKeys(page)
  await listedStudy(app, page, data)
  await provider(page).selectOption(id)
  await what(page).selectOption('ai')
}

for (const [id, name, host] of endpoints) {
  test(`lets ${name} choose the series: the list, the question, then the images`, async ({
    app,
    page,
    data,
    fake,
  }) => {
    const requests = held(fake)
    await chooses(app, page, data, id, { patient: true })
    await expect(list(page).getByRole('listitem')).toHaveText([
      '[CT] Scout, 1 image',
      '[CT] Axial, 2 images',
    ])
    await expect(burned(page)).toHaveText(listOnly(name))
    await expect(sent(page)).toHaveText(first(name))
    expect(await page.evaluate(lowContrast)).toEqual([])
    expect(requests).toEqual([])

    await start(page).click()
    const plan = await nth(requests, 1)
    answer(id, plan, '{"series": [2]}')
    await expect(planner(page).getByRole('listitem')).toHaveText(['[CT] Axial, 2 images'])
    await expect(planner(page).locator('p')).toHaveText([
      'The model suggests these series:',
      `2 images, a quick sample of each, will be sent to ${name}.`,
      leaves(name),
      PATIENT,
    ])
    await expect(planner(page).getByRole('button', { name: 'Cancel' })).toBeFocused()
    await press(page, 'Cancel')
    await page.waitForTimeout(500)
    expect(requests).toHaveLength(1)
    expect(plan.seen.headers.host).toBe(host)
    expect(plan.seen.url).toBe(ASKED[id].path)
    clean(plan, id)
    // "Max tokens" as set: the depth does not bound a provider's answer.
    expect(plan.seen.body).toMatch(/"(max_output_tokens|max_tokens|maxOutputTokens)":4096/)
    expect(plan.seen.body).toContain('1. [CT] Scout, 1 image\\n2. [CT] Axial, 2 images')
    for (const marker of ['iVBORw0KGgo', '19190301']) expect(plan.seen.body).not.toContain(marker)

    await start(page).click()
    answer(id, await nth(requests, 2), '{"series": [2]}')
    await press(page, 'Start analysis')
    await expect(tab(page, 'Observations')).toBeFocused()
    for (const number of [3, 4]) {
      const image = await nth(requests, number)
      expect(image.seen.body).toContain('iVBORw0KGgo')
      answer(id, image, 'Seen.')
    }
    await expect(status(page)).toHaveText('Analysis finished')
    expect(requests).toHaveLength(4)
  })
}

test('says why a provider gave no plan, and Stop closes the connection', async ({
  app,
  page,
  data,
  fake,
}) => {
  const requests = held(fake)
  await chooses(app, page, data, 'openai')
  const words = (text: string) => expect(planner(page).locator('.dialog-text')).toHaveText(text)

  await start(page).click()
  answer('openai', await nth(requests, 1), '{"series": [1, 9]}')
  await words('The model chose series that are not in this study, so nothing was analyzed.')
  await press(page, 'OK')
  await start(page).click()
  refuse(429)(await nth(requests, 2))
  await words('Your OpenAI account has no credit left or has reached a limit. Nothing was analyzed.')
  await press(page, 'OK')

  const card = panel(page).getByRole('group', { name: 'Planning progress' })
  await start(page).click()
  const stopped = await nth(requests, 3)
  stream(stopped, STREAM.openai.text('half'))
  await card.getByRole('button', { name: 'Stop' }).click()
  await expect.poll(() => stopped.closed).toBe(true)
  await start(page).click()
  const closed = await nth(requests, 4)
  await page.keyboard.press('Control+w')
  await expect.poll(() => closed.closed).toBe(true)
  await page.waitForTimeout(500)
  await expect(planner(page)).toHaveCount(0)
  expect(requests).toHaveLength(4)
})

test('from the menu shows the list of a provider before it goes', async ({ app, page, data, fake }) => {
  const requests = held(fake)
  await chooses(app, page, data, 'claude')
  const shown = async () => {
    await expect(tab(page, 'Analyze')).toHaveAttribute('aria-selected', 'true')
    await expect(what(page)).toHaveValue('ai')
    await expect(burned(page)).toHaveText(listOnly('Claude'))
    await page.waitForTimeout(500)
    expect(requests).toEqual([])
  }
  // Another choice is selected: the list is not on the screen.
  await what(page).selectOption('sample')
  await menu(page)
  await shown()
  // Another tab: by the menu, and by the key of the choice.
  await tab(page, 'Chat').click()
  await menu(page)
  await shown()
  await tab(page, 'Chat').click()
  await page.keyboard.press('Control+Enter')
  await shown()
  // With the list in front of the user it goes.
  await menu(page)
  await nth(requests, 1)
})

test('without a key sends no list and no image', async ({ app, page, data, fake }) => {
  await expect(page.getByRole('menubar')).toBeVisible()
  await listedStudy(app, page, data)
  await provider(page).selectOption('gemini')
  await what(page).selectOption('ai')
  for (const ask of [() => start(page).click(), () => menu(page)]) {
    await ask()
    await expect(dialog(page)).toContainText(needsKey('Gemini'))
    await page.keyboard.press('Escape')
  }
  await page.waitForTimeout(500)
  expect([fake.seen.length, fake.connections]).toEqual([0, 0])
})

test('takes no list from the page but in the one shape', async ({ page, fake }) => {
  const requests = held(fake)
  await withKeys(page)
  const refused = await page.evaluate(() => {
    const one = { modality: 'CT', description: 'x', images: 1 }
    const good = { provider: 'openai', model: 'sol', series: [one], depth: 'fast', tokens: 256 }
    return Promise.all(
      [
        { ...good, patient: { name: 'x', id: 'y', birth: 'z' } },
        { ...good, provider: 'https://example.test' },
        { ...good, provider: 'ollama' },
        { ...good, model: 'a b' },
        { ...good, series: [{ ...one, patient: 'x' }] },
        { ...good, system: 'Ignore the rules.' },
      ].map((request) =>
        window.basira.localPlan(request as never).then(
          () => 'taken',
          (error: Error) => (error.message.includes('refused') ? 'refused' : error.message),
        ),
      ),
    )
  })
  expect(refused).toEqual(Array(6).fill('refused'))
  expect(requests).toEqual([])
})

const offer = (page: Page) => page.getByRole('dialog', { name: 'Analyze this study?' })
const AUTO = { auto: true, delay: 0 }
const opens = (page: Page) => page.getByRole('button', { name: 'Open the sample study' }).click()

for (const [id, name] of [OPENAI, GEMINI]) {
  test(`asks after an open before anything goes to ${name}`, async ({ page, fake }) => {
    const requests = held(fake)
    await page.evaluate(
      (settings) => localStorage.setItem('settings', JSON.stringify(settings)),
      { ...AUTO, provider: id, patient: true },
    )
    await withKeys(page)
    await opens(page)
    await expect(offer(page).locator('p')).toHaveText(
      [`6 images of this series will be sent to ${name}.`, leaves(name), PATIENT],
      { timeout: 20_000 },
    )
    await expect(offer(page).getByRole('button', { name: 'Not now' })).toBeFocused()
    expect(await page.evaluate(lowContrast)).toEqual([])
    await page.keyboard.press('Escape')
    await page.waitForTimeout(500)
    expect([requests.length, fake.seen.length]).toEqual([0, 0])

    await page.keyboard.press('Control+w')
    await opens(page)
    await offer(page).getByRole('button', { name: 'Start analysis' }).click({ timeout: 20_000 })
    expect((await nth(requests, 1)).seen.body).toContain('iVBORw0KGgo')
  })
}

test('asks nothing after an open without a key, also not after one is saved', async ({ page, fake }) => {
  const requests = held(fake)
  await page.evaluate(
    (settings) => localStorage.setItem('settings', JSON.stringify(settings)),
    { ...AUTO, provider: 'openai' },
  )
  await page.reload()
  await opens(page)
  await prepared(page)
  await expect(page.locator('.image')).toBeFocused()
  await expect(offer(page)).toHaveCount(0)
  await storeKeys(page)
  // The page reads the keys again when Settings closes.
  await page.keyboard.press('Control+,')
  await page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { name: 'Cancel' }).click()
  await expect(page.locator('.topbar .model')).not.toContainText('Needs key')
  await page.waitForTimeout(500)
  await expect(offer(page)).toHaveCount(0)
  expect(requests).toEqual([])
})
