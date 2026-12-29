// The panel beside the viewer and "Test model", against the fake of ollama.ts.
import type { ElectronApplication, Page } from '@playwright/test'
import { join } from 'node:path'
import { appDir, expect, launch, lowContrast, prepared, resize } from './app'
import { type Fake, hosts, installed, requests, test } from './ollama'

const HERE = 'Runs on this PC with Ollama. Images stay on this computer.'
const TESTING = 'Testing the model... The first answer can take minutes while Ollama loads the model.'
const STOPPED = 'The test was stopped.'
const BODY = {
  model: 'qwen3.5:2b',
  messages: [{ role: 'user', content: 'Reply with one short sentence to say that you are ready.' }],
  stream: true,
  options: { num_predict: 200 },
}

const panel = (page: Page) => page.getByRole('complementary', { name: 'AI' })
const note = (page: Page) => panel(page).locator('.note')
const said = (page: Page) => panel(page).locator('[aria-live]')
const choice = (page: Page) => panel(page).getByLabel('Model', { exact: true })
const link = (page: Page, name: string) => panel(page).getByRole('button', { name, exact: true })
const test_ = (page: Page) => panel(page).locator('.links button').nth(1)
const piece = (content: string) => ({ message: { role: 'assistant', content }, done: false })
const end = (reason = 'stop') => ({ message: { content: '' }, done: true, done_reason: reason })

const chooser = (page: Page) => panel(page).getByLabel('Provider')
const top = (page: Page) => page.locator('.topbar .model')
const settings = (page: Page) => page.getByRole('dialog', { name: 'Settings' })

/** Opens the sample study and, unless told otherwise, chooses Ollama. */
async function study(page: Page, provider = 'ollama') {
  await page.getByRole('button', { name: 'Open the sample study' }).click()
  await prepared(page)
  await chooser(page).selectOption(provider)
}

/** Clicks Test model and waits until the fake has the request. */
async function begin(page: Page, fake: Fake) {
  const before = fake.chats.length
  await link(page, 'Test model').click()
  await expect.poll(() => fake.chats.length).toBe(before + 1)
  await expect(test_(page)).toHaveText('Stop test')
}

/** Writes the last lines of the newest answer and ends it. */
function finish(fake: Fake, ...lines: (object | string)[]) {
  for (const line of lines) fake.say(line)
  fake.chats.at(-1)!.end()
}

test('shows the panel beside a study and asks Ollama nothing', async ({ page, fake }) => {
  await expect(page.getByRole('menubar')).toBeVisible()
  await expect(panel(page)).toHaveCount(0)
  await study(page)
  await expect(panel(page).getByRole('tab')).toHaveText(['Analyze', 'Observations', 'Chat', 'Summary'])
  await expect(panel(page).getByRole('tab', { name: 'Summary' })).toHaveAttribute(
    'aria-disabled',
    'true',
  )
  await expect(panel(page).getByRole('heading')).toHaveText([
    '1. Choose an AI model',
    '2. Choose what to analyze',
  ])
  await expect(chooser(page).locator('option')).toHaveText([
    'OpenAI',
    'Gemini',
    'Claude',
    'OpenRouter',
    'Ollama',
  ])
  await expect(choice(page).locator('option')).toHaveCount(12)
  await expect(choice(page).locator('option:checked')).toHaveText('Qwen 3.5 2B (2.7 GB)')
  await expect(note(page)).toHaveText(HERE)
  await expect(said(page)).toHaveText('')
  await expect(panel(page).locator('.links button')).toHaveText([
    'API keys and models...',
    'Test model',
    'Local models...',
  ])
  await expect(panel(page)).toContainText(
    'Educational use only. AI output can be wrong and is not a diagnosis.',
  )
  // By the keyboard the greyed tabs are not reached, and the keys of the tabs move no image.
  const tab = (name: string) => panel(page).getByRole('tab', { name })
  await tab('Analyze').focus()
  for (const [key, name] of [
    ['ArrowRight', 'Observations'],
    ['ArrowRight', 'Chat'],
    ['ArrowRight', 'Analyze'],
    ['ArrowLeft', 'Chat'],
    ['Home', 'Analyze'],
    ['End', 'Chat'],
  ] as const) {
    await page.keyboard.press(key)
    await expect(tab(name)).toBeFocused()
  }
  // The number follows once an image is drawn: a moved one gets the time to show.
  await page.waitForTimeout(500)
  await expect(page.getByText('Image 1 of 12')).toBeVisible()
  await page.keyboard.press('Home')
  await page.keyboard.press('Tab')
  await expect(chooser(page)).toBeFocused()
  // The start page has no panel.
  await page.getByRole('menuitem', { name: 'View' }).click()
  await page.getByRole('menuitem', { name: 'Start page' }).click()
  await expect(panel(page)).toHaveCount(0)
  expect([fake.seen.length, fake.connections]).toEqual([0, 0])
})

test('sends the model one message with nothing of the study, and checks it each time', async ({
  page,
  fake,
}) => {
  const ids: string[] = []
  page.on('request', (request) => {
    const id = /^dicom:\/\/instance\/(.+)$/.exec(request.url())?.[1]
    if (id) ids.push(id)
  })
  await study(page)
  // The viewer asks for the image after the study shows; its ID is one of the markers below.
  await expect.poll(() => ids.length).toBeGreaterThan(0)
  await begin(page, fake)
  finish(fake, piece('Ready.'), end())
  await expect(note(page)).toContainText('It replied: Ready.')
  fake.show['qwen3.5:2b'] = { capabilities: ['completion', 'vision', 'thinking'] }
  await begin(page, fake)
  finish(fake, piece('Ready.'), end())
  await expect(note(page)).toContainText('It replied: Ready.')
  expect(fake.seen.map(({ method, url }) => `${method} ${url}`)).toEqual([
    'POST /api/show',
    'POST /api/chat',
    'POST /api/show',
    'POST /api/chat',
  ])
  expect(fake.seen.map(({ body }) => JSON.parse(body) as unknown)).toEqual([
    { model: 'qwen3.5:2b' },
    BODY,
    { model: 'qwen3.5:2b' },
    { ...BODY, think: false },
  ])
  for (const { headers, body } of fake.seen) {
    expect([headers.origin, headers.cookie, headers.referer]).toEqual([
      undefined,
      undefined,
      undefined,
    ])
    for (const text of ['SAMPLE', 'SYNTHETIC', 'chest', 'Axial', 'MRI', '2026', '1.2.', ...ids])
      expect(JSON.stringify(headers) + body).not.toContain(text)
  }
})

test('shows the answer as it is written, and what it ends with', async ({ page, fake }) => {
  await study(page)
  await begin(page, fake)
  await expect(note(page)).toHaveText(TESTING)
  await expect(said(page)).toHaveText(TESTING)
  // A line in two pieces, and a letter of two bytes split between them.
  const line = Buffer.from(`${JSON.stringify(piece('Prêt'))}\n`)
  const half = line.indexOf(Buffer.from('ê')) + 1
  fake.say({ message: { thinking: 'hidden thought', content: '' }, done: false })
  fake.say(line.subarray(0, half))
  await page.waitForTimeout(100)
  fake.say(line.subarray(half))
  await expect(note(page)).toHaveText(`${TESTING}\nPrêt`)
  fake.say(piece(' now.'))
  await expect(note(page)).toHaveText(`${TESTING}\nPrêt now.`)
  // Only the start and the end are announced.
  await expect(said(page)).toHaveText(TESTING)
  finish(fake, end())
  await expect(note(page)).toHaveText(/^The model works \(\d+\.\d s\)\. It replied: Prêt now\.$/)
  await expect(said(page)).toHaveText(/^The model works .* Prêt now\.$/)
  await expect(test_(page)).toHaveText('Test model')
  await expect(test_(page)).toBeFocused()
  await expect(note(page)).not.toContainText('hidden')

  // A long reply is shortened, and what was cut off at the limit of tokens says so.
  await begin(page, fake)
  finish(fake, piece('w'.repeat(300)), end('length'))
  await expect(note(page)).toContainText(`It replied: ${'w'.repeat(200)}... The reply was cut off.`)
  expect(await note(page).evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0)

  // Over the limit of characters the transfer ends.
  await begin(page, fake)
  fake.say(piece('x'.repeat(64 * 1024 + 1)))
  await expect(note(page)).toContainText('The reply was cut off.')
  await expect.poll(() => fake.chatsCut).toBe(1)
  // One character less is not over it.
  await begin(page, fake)
  finish(fake, piece('x'.repeat(64 * 1024)), end())
  await expect(note(page)).toContainText('The model works')
  await expect(note(page)).not.toContainText('cut off')

  await begin(page, fake)
  finish(fake, end())
  await expect(note(page)).toContainText('It replied with no text.')
})

test('says why a test failed', async ({ page, fake }) => {
  await study(page)
  const failed = (why: string) => `The test failed: ${why}`
  const error = failed('Ollama could not answer with Qwen 3.5 2B. Try again.')
  for (const lines of [
    // Ends without `done: true`, also with a status of 200.
    [piece('Half')],
    [{ error: 'words of Ollama' }, end()],
    ['words of Ollama\n', end()],
  ]) {
    await begin(page, fake)
    finish(fake, ...lines)
    await expect(note(page)).toHaveText(error)
    await expect(said(page)).toHaveText(error)
  }
  // The transfer is ended where the answer was given up half way.
  await begin(page, fake)
  fake.say({ error: 'words of Ollama' })
  await expect(note(page)).toHaveText(error)
  await expect.poll(() => fake.chatsCut).toBe(1)
  fake.chatStatus = 500
  await link(page, 'Test model').click()
  await expect(note(page)).toHaveText(error)
  fake.chatStatus = 404
  await link(page, 'Test model').click()
  await expect(note(page)).toHaveText(
    failed('Qwen 3.5 2B is not installed. Open Local models to download it.'),
  )

  // Refused before anything is sent to the model.
  fake.chatStatus = 200
  const chats = fake.chats.length
  for (const [shown, why] of [
    [{ capabilities: ['vision'], remote_host: 'h' }, "Qwen 3.5 2B runs in Ollama's cloud, so Basira does not use it."],
    [{ capabilities: ['vision'], remote_model: 'm' }, "Qwen 3.5 2B runs in Ollama's cloud, so Basira does not use it."],
    [{ capabilities: ['completion'] }, 'Qwen 3.5 2B cannot read images.'],
    [404, 'Qwen 3.5 2B is not installed. Open Local models to download it.'],
    [500, 'Ollama could not answer with Qwen 3.5 2B. Try again.'],
  ] as const) {
    fake.show['qwen3.5:2b'] = shown
    await link(page, 'Test model').click()
    await expect(note(page)).toHaveText(failed(why))
  }
  fake.off = true
  await link(page, 'Test model').click()
  await expect(note(page)).toHaveText(failed('Ollama does not answer. Start it, then try again.'))
  await expect(page.locator('body')).not.toContainText('words of Ollama')
  expect(fake.chats).toHaveLength(chats)
})

test('Stop ends the transfer, and there is one test at a time', async ({ page, fake }) => {
  await study(page)
  await begin(page, fake)
  // The second click of a double click does not stop what the first began. Dispatched: the note
  // grows with the first click, so where a real second click lands depends on the font.
  await test_(page).dispatchEvent('click', { detail: 2 })
  await expect(test_(page)).toHaveText('Stop test')
  await expect(
    page.evaluate(() => window.basira.localTest('qwen3.5:2b')),
  ).rejects.toThrow('refused')
  expect(requests(fake, '/api/show')).toHaveLength(1)
  fake.say(piece('Half an answer'))
  await expect(note(page)).toContainText('Half an answer')
  await link(page, 'Stop test').click()
  await expect.poll(() => fake.chatsCut).toBe(1)
  await expect(note(page)).toHaveText(STOPPED)
  await expect(said(page)).toHaveText(STOPPED)
  await expect(test_(page)).toHaveText('Test model')
  await expect(test_(page)).toBeFocused()

  // Also while the model is still being checked: nothing is sent to it.
  fake.held = []
  await link(page, 'Test model').click()
  await expect.poll(() => fake.held!.length).toBe(1)
  await link(page, 'Stop test').click()
  await expect(note(page)).toHaveText(STOPPED)
  fake.release()
  // A new one can start at once.
  await begin(page, fake)
  expect(fake.chats).toHaveLength(2)
  finish(fake, piece('Ready.'), end())
  await expect(note(page)).toContainText('It replied: Ready.')

  // Main tells the answer's end before the result.
  await page.evaluate(() => {
    const told: string[] = []
    Object.assign(window, { told })
    window.basira.onLocalTestText((text) => told.push(text))
  })
  const result = page.evaluate(async () => {
    const answer = await window.basira.localTest('qwen3.5:2b')
    return [answer.state, (window as unknown as { told: string[] }).told.at(-1)]
  })
  await expect.poll(() => fake.chats.length).toBe(3)
  finish(fake, piece('a'), piece('b'), end())
  expect(await result).toEqual(['done', 'ab'])
})

test('a test ends when its model, its study or its page goes away', async ({ page, fake }) => {
  fake.tags = [installed('llava:7b')]
  await study(page)
  const cut = async (count: number) => {
    await expect.poll(() => fake.chatsCut).toBe(count)
  }

  // Another model in the list: stopped, and its result dropped.
  await begin(page, fake)
  await choice(page).selectOption('gemma4:12b')
  await cut(1)
  await expect(note(page)).toHaveText(HERE)
  await expect(test_(page)).toHaveText('Test model')

  // Another model by Local models, opened from the panel: stored at once.
  await begin(page, fake)
  await link(page, 'Local models...').click()
  const local = page.getByRole('dialog', { name: 'Local models' })
  await local.getByRole('listbox').selectOption('llava:7b')
  await local.getByRole('button', { name: 'Use selected' }).click()
  await expect(local).toHaveCount(0)
  await expect(link(page, 'Local models...')).toBeFocused()
  await cut(2)
  await expect(note(page)).toHaveText(HERE)
  await expect(choice(page).locator('option:checked')).toHaveText('llava:7b')
  await expect(choice(page).locator('option')).toHaveCount(13)

  // A closed study.
  await begin(page, fake)
  await page.keyboard.press('Control+w')
  await expect(panel(page)).toHaveCount(0)
  await cut(3)
  await study(page)
  await expect(note(page)).toHaveText(HERE)

  // A page that is loaded again.
  await begin(page, fake)
  await page.reload()
  await cut(4)
})

test('a closed window ends the transfer', async ({ app, page, fake }) => {
  await study(page)
  await begin(page, fake)
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.close()).catch(() => {})
  await expect.poll(() => fake.chatsCut).toBe(1)
})

test('keeps one choice for the panel, the top bar and Settings', async ({ userData, fake }) => {
  fake.tags = [installed('lfm3-vl:2b')]
  const run = async (steps: (app: ElectronApplication, page: Page) => Promise<void>) => {
    const app = await launch(userData, undefined, [hosts(`127.0.0.1:${fake.port}`)])
    try {
      await steps(app, await app.firstWindow())
    } finally {
      await app.close()
    }
  }
  const save = async (page: Page) => {
    await settings(page).getByRole('button', { name: 'Save', exact: true }).click()
    await expect(settings(page)).toHaveCount(0)
  }
  await run(async (_app, page) => {
    // On the start page: the button opens Settings with every provider, and gets the focus back.
    await expect(top(page)).toHaveText('Needs key · GPT-6.3 Astra')
    await expect(top(page)).toHaveAccessibleName('Needs key · GPT-6.3 Astra')
    await expect(top(page)).toHaveAttribute(
      'title',
      `OpenAI: ${standing('OpenAI')} Click to change the model.`,
    )
    await expect(top(page)).toHaveAccessibleDescription(/^OpenAI: .* Click to change the model\.$/)
    await top(page).click()
    await expect(settings(page).getByRole('tab', { name: 'AI providers' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await expect(settings(page).getByLabel('Provider:').locator('option')).toHaveCount(5)
    await page.keyboard.press('Escape')
    await expect(top(page)).toBeFocused()
    await top(page).press('Enter')
    await settings(page).getByLabel('Provider:').selectOption('Ollama')
    await save(page)
    await expect(top(page)).toHaveText('Qwen 3.5 2B')
    await expect(top(page)).toBeFocused()
    await expect(top(page)).toHaveAccessibleName('Qwen 3.5 2B')
    await expect(top(page)).toHaveAccessibleDescription(`Ollama: ${HERE} Click to change the model.`)
    // With a study open it does the same.
    await study(page)
    await top(page).click()
    await expect(settings(page).getByLabel('Provider:')).toHaveValue('ollama')
    await settings(page).getByLabel('Default model:').selectOption('qwen3.5:4b')
    await save(page)
    await expect(top(page)).toHaveText('Qwen 3.5 4B')
    await expect(top(page)).toBeFocused()
    await expect(choice(page)).toHaveValue('qwen3.5:4b')
    // The panel's choice is Settings' own, stored at once.
    await choice(page).selectOption('gemma4:12b')
    await expect(top(page)).toHaveText('Gemma 4 12B')
    await chooser(page).selectOption('claude')
    await choice(page).selectOption('opus')
    await expect(top(page)).toHaveText('Needs key · Claude Opus 5.6')
    await link(page, 'API keys and models...').click()
    await expect(settings(page).getByLabel('Provider:')).toHaveValue('claude')
    await expect(settings(page).getByLabel('Default model:')).toHaveValue('opus')
    await save(page)
    await expect(link(page, 'API keys and models...')).toBeFocused()
    await chooser(page).selectOption('ollama')
    await expect(choice(page)).toHaveValue('gemma4:12b')
    await link(page, 'Local models...').click()
    const local = page.getByRole('dialog', { name: 'Local models' })
    await local.locator('li', { hasText: 'LFM3-VL 2B' }).getByRole('button').click()
    await expect(local).toHaveCount(0)
    await expect(top(page)).toHaveText('LFM3-VL 2B')
  })
  await run(async (_app, page) => {
    await expect(top(page)).toHaveText('LFM3-VL 2B')
    await study(page, 'claude')
    await expect(choice(page)).toHaveValue('opus')
    await chooser(page).selectOption('ollama')
    await expect(choice(page)).toHaveValue('lfm3-vl:2b')
  })
})

const CLOUD = [
  ['openai', 'OpenAI', ['GPT-6.3 Astra (recommended)', 'GPT-6.2 Sol', 'GPT-6 Luna']],
  ['gemini', 'Gemini', ['Gemini 3.8 Flash (recommended)', 'Gemini 4 Carbon', 'Gemini 3.5 Flash-Lite']],
  ['claude', 'Claude', ['Claude Sonnet 5.6 (recommended)', 'Claude Opus 5.6', 'Claude Haiku 5.5']],
  [
    'openrouter',
    'OpenRouter',
    ['GPT-6.2 Sol (OpenRouter)', 'Claude Sonnet 5.6 (OpenRouter)', 'Gemini 3.8 Flash (OpenRouter)'],
  ],
] as const
const standing = (name: string) =>
  `Basira sends no study data to ${name}. To analyze images, choose Ollama.`

/** Answers in place of the providers, and notes every address that main asks. */
async function watchProviders(app: ElectronApplication) {
  await app.evaluate(({ session }) => {
    const asked: { url: string; method: string; body: string }[] = []
    Object.assign(globalThis, { asked, status: 200, held: undefined })
    session.fromPartition('providers').fetch = async (url, init) => {
      const set = globalThis as unknown as { status: number; held?: Promise<void> }
      asked.push({ url: String(url), method: init?.method ?? 'GET', body: String(init?.body ?? '') })
      await set.held
      return new Response('{}', { status: set.status })
    }
  })
  return () =>
    app.evaluate(() =>
      (globalThis as unknown as { asked: { url: string; method: string; body: string }[] }).asked.splice(0),
    )
}

test('offers every provider as recorded, and asks none by showing or choosing', async ({
  app,
  page,
  fake,
}) => {
  const asked = await watchProviders(app)
  await study(page, 'openai')
  for (const [id, name, models] of CLOUD) {
    await chooser(page).selectOption(id)
    await expect(
      choice(page).locator('optgroup[label="Always the newest"] option'),
    ).toHaveText([...models])
    await expect(note(page)).toHaveText(standing(name))
    await expect(panel(page).locator('.links button')).toHaveText([
      'API keys and models...',
      'Test model',
    ])
    await expect(top(page)).toHaveText(`Needs key · ${models[0].replace(' (recommended)', '')}`)
    // As recorded for a missing key.
    await link(page, 'Test model').click()
    const failed = `The test failed: Please configure your ${name} API key in Settings.`
    await expect(note(page)).toHaveText(`${failed}\n${standing(name)}`)
    await expect(said(page)).toHaveText(failed)
  }
  await chooser(page).selectOption('ollama')
  await expect(note(page)).toHaveText(HERE)
  await expect(panel(page).locator('.links button')).toHaveText([
    'API keys and models...',
    'Test model',
    'Local models...',
  ])
  expect(await asked()).toEqual([])
  expect([fake.seen.length, fake.connections]).toEqual([0, 0])
})

test('tests a cloud provider by its key alone, with nothing of the study', async ({
  app,
  page,
  fake,
}) => {
  const asked = await watchProviders(app)
  await study(page, 'openai')
  for (const [id] of CLOUD)
    expect(await page.evaluate((id) => window.basira.saveKey(id, 'sk-synthetic-key'), id)).not.toBe(
      'failed',
    )
  // Storing a key asks for the model list, as before this panel.
  const lists: string[] = []
  await expect
    .poll(async () => lists.push(...(await asked()).map(({ url }) => url)))
    .toBeGreaterThanOrEqual(3)
  await page.waitForTimeout(500)
  await asked()
  // Settings closed: the page reads which keys there are.
  await page.keyboard.press('Control+Comma')
  await settings(page).getByRole('button', { name: 'Cancel' }).click()
  // Opening Settings may fetch the lists too.
  await page.waitForTimeout(500)
  await asked()

  const TESTS = {
    openai: 'https://api.openai.com/v1/models',
    gemini: 'https://generativelanguage.googleapis.com/v1beta/models',
    claude: 'https://api.anthropic.com/v1/models',
    openrouter: 'https://openrouter.ai/api/v1/key',
  }
  for (const [id, name, models] of CLOUD) {
    await chooser(page).selectOption(id)
    await expect(top(page)).toHaveText(models[0].replace(' (recommended)', ''))
    expect(await asked()).toEqual([])
    await link(page, 'Test model').click()
    await expect(note(page)).toHaveText(`${name} accepted the key.\n${standing(name)}`)
    const seen = await asked()
    expect(seen.map(({ method, body }) => [method, body])).toEqual([['GET', '']])
    expect(seen[0]!.url).toBe(TESTS[id])
    expect(seen[0]!.url).not.toMatch(/chat|completions|responses|messages|generateContent/)
    for (const text of ['SAMPLE', 'SYNTHETIC', 'chest', 'Axial', '1.2.', 'sk-synthetic'])
      expect(seen[0]!.url).not.toContain(text)
  }

  // Greyed while it runs, with no Stop; the focus stays.
  await app.evaluate(() => {
    const set = globalThis as unknown as { held?: Promise<void>; release?: () => void; status: number }
    set.status = 401
    set.held = new Promise((resolve) => (set.release = resolve))
  })
  await chooser(page).selectOption('openai')
  await link(page, 'Test model').click()
  await expect(link(page, 'Test model')).toHaveAttribute('aria-disabled', 'true')
  await expect(note(page)).toHaveText(`Testing the key...\n${standing('OpenAI')}`)
  await link(page, 'Test model').click({ force: true })
  await expect(link(page, 'Test model')).toBeFocused()
  const release = () =>
    app.evaluate(() => (globalThis as unknown as { release: () => void }).release())
  await release()
  await expect(note(page)).toHaveText(`OpenAI refused this key.\n${standing('OpenAI')}`)
  expect(await asked()).toHaveLength(1)

  // Another provider meanwhile: the late result is dropped.
  await app.evaluate(() => {
    const set = globalThis as unknown as { held?: Promise<void>; release?: () => void }
    set.held = new Promise((resolve) => (set.release = resolve))
  })
  await link(page, 'Test model').click()
  await chooser(page).selectOption('gemini')
  await release()
  // Asked after it, so answered after it.
  await page.evaluate(() => window.basira.testKey('claude'))
  await expect(note(page)).toHaveText(standing('Gemini'))
  await asked()

  // A removed key shows at once in the top bar.
  await link(page, 'API keys and models...').click()
  await settings(page).getByRole('button', { name: 'Remove key' }).click()
  await settings(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(top(page)).toHaveText('Needs key · Gemini 3.8 Flash')
  expect([fake.seen.length, fake.connections]).toEqual([0, 0])
})

test('a test of a local model ends when the provider changes', async ({ page, fake }) => {
  await study(page)
  await begin(page, fake)
  await chooser(page).selectOption('openai')
  await expect.poll(() => fake.chatsCut).toBe(1)
  await expect(note(page)).toHaveText(standing('OpenAI'))
  await chooser(page).selectOption('ollama')
  await expect(note(page)).toHaveText(HERE)
  await expect(test_(page)).toHaveText('Test model')
})

test('refuses other callers and other arguments', async ({ app, page, fake }) => {
  await expect(page).toHaveTitle('Basira')
  const results = await app.evaluate(
    async ({ BrowserWindow }, { preload, url }) => {
      const attempt = (window: Electron.BrowserWindow, script: string) =>
        window.webContents.executeJavaScript(
          `${script}.then(() => 'answered', (error) => error.message.split(': ').pop())`,
        ) as Promise<string>
      const other = new BrowserWindow({
        show: false,
        webPreferences: { preload, partition: 'other' },
      })
      await other.loadURL(url)
      const raw = new BrowserWindow({
        show: false,
        webPreferences: { nodeIntegration: true, contextIsolation: false, sandbox: false },
      })
      await raw.loadURL('app://basira/')
      const results = [
        await attempt(other, "window.basira.localTest('a')"),
        await attempt(other, 'window.basira.localStopTest()'),
      ]
      for (const args of [
        "'local:test'",
        "'local:test', 7",
        "'local:test', 'a b'",
        "'local:test', 'far:cloud'",
        "'local:test', 'a', 'words of the page'",
        "'local:stop-test', 1",
      ])
        results.push(await attempt(raw, `require('electron').ipcRenderer.invoke(${args})`))
      other.destroy()
      raw.destroy()
      return results
    },
    { preload: join(appDir, 'out', 'preload', 'index.cjs'), url: 'http://127.0.0.1:11434/' },
  )
  expect(results).toEqual(Array(8).fill('refused'))
  expect(fake.seen.filter((seen) => seen.url.startsWith('/api/'))).toEqual([])
})

test('fits and stays readable at both sizes and themes, also zoomed', async ({ app, page, fake }) => {
  const long = `${'w'.repeat(125)}:9b`
  await page.evaluate(
    (long) => localStorage.setItem('settings', JSON.stringify({ provider: 'ollama', local: long })),
    long,
  )
  await page.reload()
  await study(page)
  await expect(page.getByRole('main').locator('.window')).toHaveText(/^W /)
  const widths: Record<string, number> = {}
  for (const theme of ['light', 'dark']) {
    await page.evaluate((theme) => (document.documentElement.dataset['theme'] = theme), theme)
    for (const [width, height, zoom] of [
      [1440, 900, 1],
      [1024, 700, 1],
      [1024, 700, 1.5],
    ] as const) {
      await resize(app, page, width, height, zoom)
      const at = `${theme} ${width} ${zoom}`
      await begin(page, fake)
      fake.say(piece(`${'z'.repeat(300)} ${'many words '.repeat(100)}`))
      await expect(note(page)).toContainText('many words')
      expect(await page.evaluate(lowContrast), at).toEqual([])
      finish(fake, end())
      await expect(note(page)).toContainText('The model works')
      expect(await page.evaluate(lowContrast), at).toEqual([])
      // The amber note of a cloud provider, also.
      await chooser(page).selectOption('openrouter')
      await link(page, 'Test model').click()
      await expect(note(page)).toContainText('The test failed')
      expect(await page.evaluate(lowContrast), at).toEqual([])
      await chooser(page).selectOption('ollama')
      const layout = await page.evaluate(() => {
        const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect()
        const tools = [...document.querySelectorAll('[aria-label="Image tools"] > *:not(.divider)')]
        return {
          page: document.documentElement.scrollWidth - innerWidth,
          viewer: box('.viewer').width,
          panel: box('.analyze').width,
          right: innerWidth - box('.analyze').right,
          image: [box('.image').width, box('.image').height],
          rows: new Set(tools.map((tool) => Math.round(tool.getBoundingClientRect().top))).size,
          // Sideways nothing of the panel or the viewer is cut off.
          cut: [...document.querySelectorAll('.analyze *:not(option, .announce), .viewer .bar')]
            .filter((e) => e.clientWidth > 0 && e.scrollWidth > e.clientWidth && e.tagName !== 'SELECT')
            .map((e) => `${e.tagName}.${e.className}`),
        }
      })
      widths[`${width}@${zoom}`] = layout.viewer
      // A model's name that does not fit ends with "...", not in the middle of a letter.
      await expect(choice(page)).toHaveCSS('text-overflow', 'ellipsis')
      expect(layout.page, at).toBe(0)
      expect(layout.cut, at).toEqual([])
      expect(layout.right, at).toBeGreaterThanOrEqual(0)
      expect(layout.panel, at).toBe(zoom === 1 ? 340 : 220)
      expect(Math.min(...layout.image), at).toBeGreaterThanOrEqual(width / zoom > 1000 ? 300 : 100)
      if (width === 1440) expect(layout.rows, at).toBe(1)
      // Every control of the panel and of the viewer can be reached.
      for (const control of await page
        .locator('.analyze button:not([aria-disabled=true]), .analyze select, .viewer .bar button')
        .all()) {
        await control.scrollIntoViewIfNeeded()
        await expect(control, at).toBeInViewport({ ratio: 1 })
      }
    }
  }
  console.log('viewer widths', JSON.stringify(widths))
})

test('shows the recommended model names in full', async ({ page }) => {
  await study(page, 'openai')
  for (const [id] of CLOUD) {
    await chooser(page).selectOption(id)
    const { text, box, label } = await choice(page).evaluate((select: HTMLSelectElement) => {
      const context = document.createElement('canvas').getContext('2d')!
      context.font = getComputedStyle(select).font
      return {
        text: context.measureText(select.selectedOptions[0]!.textContent!).width,
        box: select.getBoundingClientRect().width,
        label: document.querySelector('label[for=ai-provider]')!.getBoundingClientRect().width,
      }
    })
    // The arrow, padding and border take 29; the 340px panel leaves 292 beside the label. With a
    // wider font a name cannot fit, and ends with "...".
    if (text + 29 <= 292 - label) expect(box, id).toBeGreaterThanOrEqual(text + 29)
  }
})

const CATALOGUE = [
  'Qwen 3.5 2B (2.7 GB)',
  'LFM3-VL 2B (1.5 GB, smallest)',
  'Qwen 3.5 4B (3.3 GB)',
  'Gemma 4 E2B (4.6 GB)',
  'Ministral 3 8B (6.0 GB)',
  'Gemma 4 E4B (6.6 GB)',
  'Qwen 3.5 9B (6.6 GB)',
  'Nemotron 3.5 Bolt E4B (7.9 GB)',
  'Gemma 4 12B (8.0 GB)',
  'Qwen 3.8 27B (17.7 GB, graphics card)',
  'Qwen3-VL 8B (6.2 GB)',
  'Llama 3.2 Vision 11B (7.8 GB)',
]

test('lists the recorded local models and every other installed one', async ({ page, fake }) => {
  const own = Array.from({ length: 200 }, (_, i) => installed(`own-${i + 1}:7b`))
  fake.tags = [installed('lfm3-vl:2b'), ...own, installed('other:1b-cloud')]
  await study(page)
  // Nothing is asked until the list is used.
  await expect(choice(page).locator('option')).toHaveText(CATALOGUE)
  expect(fake.seen).toEqual([])
  await choice(page).focus()
  const others = choice(page).locator('optgroup[label="Other installed models"] option')
  await expect(others).toHaveText(own.map(({ name }) => name))
  await expect(choice(page).locator('option')).toHaveText([...CATALOGUE, ...own.map((m) => m.name)])
  expect(fake.seen.map(({ method, url }) => `${method} ${url}`)).toEqual(['GET /api/tags'])
  await page.keyboard.press('End')
  await expect(choice(page)).toHaveValue('own-200:7b')
  await expect(top(page)).toHaveText('own-200:7b')

  // Settings has the same list, with the choice in it also before Ollama has answered.
  await link(page, 'API keys and models...').click()
  const model = settings(page).getByLabel('Default model:')
  await expect(model.locator('option')).toHaveText([...CATALOGUE, 'own-200:7b'])
  await model.focus()
  await expect(model.locator('option')).toHaveCount(212)
  await expect(model).toHaveValue('own-200:7b')
  await page.keyboard.press('Escape')

  // A list that cannot be read: the recorded models and the choice stay.
  for (const tags of [[500, 'no'], [200, 'not a list']] as [number, string][]) {
    fake.tags = tags
    await link(page, 'API keys and models...').focus()
    await choice(page).focus()
    await expect(choice(page).locator('option')).toHaveText([...CATALOGUE, 'own-200:7b'])
    await expect(choice(page)).toHaveValue('own-200:7b')
  }
  fake.tags = own
  await link(page, 'API keys and models...').focus()
  await choice(page).focus()
  await expect(choice(page).locator('option')).toHaveCount(212)
  fake.off = true
  await link(page, 'API keys and models...').focus()
  await choice(page).focus()
  await expect(choice(page).locator('option')).toHaveCount(13)
})
