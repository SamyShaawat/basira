// The Ollama provider and the Local models window. No Ollama and no outside address is contacted:
// the fixed address leads to a fake on a free loopback port, and no other name resolves.
import type { Page } from '@playwright/test'
import { once } from 'node:events'
import { createServer, type IncomingHttpHeaders, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { appDir, expect, launch, lowContrast, test as base } from './app'
import { serve } from './servers'

const ADDRESS = 'http://127.0.0.1:11434'
const GB = 1e9

/** Replaces the switch of app.ts: the last one counts. */
const hosts = (target: string, keep?: number) =>
  `--host-resolver-rules=MAP 127.0.0.1:11434 ${target}, ` +
  // A test's own proxy stays reachable.
  (keep ? `MAP 127.0.0.1:${keep} 127.0.0.1:${keep}, ` : '') +
  'MAP * ~NOTFOUND'

type Seen = { method: string; url: string; headers: IncomingHttpHeaders; body: string }
type Model = { name: string; size?: unknown; remote_host?: unknown; remote_model?: unknown }

async function fakeOllama() {
  const fake = {
    port: 0,
    seen: [] as Seen[],
    connections: 0,
    /** Requests are dropped without an answer, as if nothing ran. */
    off: false,
    /** The answer to /api/tags: models, or a status and a text. */
    tags: [] as Model[] | [number, string],
    /** What /api/show says of a model: a body, or a status. Others read images. */
    show: {} as Record<string, object | number>,
    /** While set, answers of /api/tags and /api/show wait here. */
    held: undefined as (() => void)[] | undefined,
    release() {
      for (const answer of fake.held!) answer()
      fake.held = undefined
    },
    redirect: false,
    /** The answers of /api/pull, which the test writes; how many were cut off. */
    pulls: [] as ServerResponse[],
    cut: 0,
    pullStatus: 200,
    /** Writes to the newest download, one string a piece of the stream. */
    write: (text: string) => void fake.pulls.at(-1)!.write(text),
    line: (event: object) => fake.write(`${JSON.stringify(event)}\n`),
    end: () => void fake.pulls.at(-1)!.end(),
  }
  const server = createServer((request, response) => {
    let body = ''
    request.on('data', (chunk) => (body += String(chunk)))
    request.on('end', () => {
      const { method, url, headers } = request
      fake.seen.push({ method: method!, url: url!, headers, body })
      if (fake.off) return void request.socket.destroy()
      // A page of another origin, for the test of callers.
      if (url === '/') return void response.end('<title>x</title>')
      if (fake.redirect)
        return void response.writeHead(307, { location: `${ADDRESS}/elsewhere` }).end()
      if (url === '/api/pull') {
        response.writeHead(fake.pullStatus, { 'content-type': 'application/x-ndjson' })
        response.flushHeaders()
        response.on('close', () => response.writableFinished || fake.cut++)
        return void fake.pulls.push(response)
      }
      const answer = () => {
        const [status, text] = ((): [number, string] => {
          if (url === '/api/tags') {
            const { tags } = fake
            return typeof tags[0] === 'number'
              ? (tags as [number, string])
              : [200, JSON.stringify({ models: tags })]
          }
          const { model } = JSON.parse(body) as { model: string }
          const shown = fake.show[model] ?? { capabilities: ['completion', 'vision'] }
          return typeof shown === 'number'
            ? [shown, '{"error":"words of Ollama"}']
            : [200, JSON.stringify(shown)]
        })()
        response
          .writeHead(status, { 'content-type': 'application/json', 'set-cookie': 'a=b' })
          .end(text)
      }
      if (fake.held) fake.held.push(answer)
      else answer()
    })
  }).listen(0, '127.0.0.1')
  server.on('connection', () => fake.connections++)
  await once(server, 'listening')
  fake.port = (server.address() as AddressInfo).port
  return Object.assign(fake, {
    close: () => {
      server.closeAllConnections()
      server.close()
    },
  })
}
type Fake = Awaited<ReturnType<typeof fakeOllama>>

const test = base.extend<{ fake: Fake }>({
  // Playwright requires a destructuring pattern, even an empty one.
  // eslint-disable-next-line no-empty-pattern
  fake: async ({}, use) => {
    const fake = await fakeOllama()
    await use(fake)
    fake.close()
  },
  app: async ({ userData, env, fake }, use) => {
    const app = await launch(userData, env, [hosts(`127.0.0.1:${fake.port}`)])
    await use(app)
    await app.close()
  },
})

const installed = (name: string, size = 2.7 * GB) => ({ name, size })

const settings = (page: Page) => page.getByRole('dialog', { name: 'Settings' })
const local = (page: Page) => page.getByRole('dialog', { name: 'Local models' })
const opener = (page: Page) => settings(page).getByRole('button', { name: 'Local models...' })
const provider = (page: Page) => settings(page).getByLabel('Provider:')
const model = (page: Page) => settings(page).getByLabel('Default model:')
const modelId = (page: Page) => settings(page).locator('.model-id')
const status = (page: Page) => local(page).getByRole('status')
const said = (page: Page) => local(page).locator('[aria-live]')
const alert = (page: Page) => local(page).getByRole('alert')
const cards = (page: Page) => local(page).getByRole('list', { name: 'Models' }).locator('li')
const card = (page: Page, name: string) =>
  cards(page).filter({ has: page.getByText(new RegExp(`^${name.replace('.', '\\.')} · `)) })
const act = (page: Page, name: string) => card(page, name).getByRole('button')
const others = (page: Page) => local(page).getByRole('listbox', { name: 'Other installed models' })
const button = (page: Page, name: string) =>
  local(page).getByRole('button', { name, exact: true })
const running = (count: number) => `Ollama is running at ${ADDRESS}. ${count} model(s) installed.`
const OFFLINE =
  `Ollama is not running at ${ADDRESS}. Install it from ollama.com/download, start it, ` +
  'then click Refresh.'
const FAILED =
  'The download did not finish. Check the internet connection and the free disk space, then ' +
  'click Download again: it continues where it stopped.'

async function show(page: Page) {
  await expect(page.getByRole('menubar')).toBeVisible()
  await page.keyboard.press('Control+Comma')
  await expect(settings(page)).toBeVisible()
}

async function open(page: Page) {
  await show(page)
  await provider(page).selectOption('Ollama')
  await opener(page).click()
  await expect(local(page)).toBeVisible()
}

const save = async (page: Page) => {
  await settings(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

const requests = (fake: Fake, url: string) => fake.seen.filter((seen) => seen.url === url)
const download = (page: Page) => page.evaluate(() => window.basira.localState())

/** Clicks Download and waits until the fake has the request. */
async function start(page: Page, fake: Fake, name: string) {
  const before = fake.pulls.length
  await act(page, name).click()
  await expect.poll(() => fake.pulls.length).toBe(before + 1)
  await expect(act(page, name)).toHaveText('Cancel')
}

test('asks Ollama nothing until the Local models window opens', async ({ page, fake }) => {
  await show(page)
  await expect(provider(page).locator('option')).toHaveText([
    'OpenAI',
    'Gemini',
    'Claude',
    'OpenRouter',
    'Ollama',
  ])
  await provider(page).selectOption('Ollama')
  await expect(settings(page).getByRole('group')).toHaveCount(3)
  await expect(settings(page).getByRole('group', { name: 'Ollama', exact: true })).toHaveText(
    'OllamaRuns on this PC with Ollama. Images stay on this computer. No API key is needed.' +
      'Local models...',
  )
  await expect(settings(page).getByRole('group', { name: 'Privacy' })).toHaveText(
    'PrivacyNothing of a study leaves this computer.',
  )
  // No key and no address can be entered.
  await expect(settings(page).locator('input:visible:not([type=checkbox])')).toHaveCount(0)
  await expect(model(page).locator('option')).toHaveCount(12)
  await expect(model(page).locator('option:checked')).toHaveText('Qwen 3.5 2B (2.7 GB)')
  await expect(modelId(page)).toHaveText('qwen3.5:2b')
  await expect(settings(page)).not.toContainText('newest version')
  await model(page).selectOption('gemma4:12b')
  await expect(modelId(page)).toHaveText('gemma4:12b')
  await save(page)
  await show(page)
  await expect(provider(page)).toHaveValue('ollama')
  await expect(modelId(page)).toHaveText('gemma4:12b')
  expect([fake.seen.length, fake.connections]).toEqual([0, 0])

  await opener(page).click()
  await expect(status(page)).toHaveText(running(0))
  expect(fake.seen).toHaveLength(1)
  const [{ method, url, headers, body }] = fake.seen as [Seen]
  expect([method, url, body]).toEqual(['GET', '/api/tags', ''])
  expect(headers.host).toBe('127.0.0.1:11434')
  expect([headers.origin, headers.cookie, headers.referer]).toEqual([
    undefined,
    undefined,
    undefined,
  ])
})

test('shows the window as recorded', async ({ page, fake }) => {
  fake.tags = [installed('qwen3.5:2b'), installed('llava:7b', 4.7 * GB)]
  await open(page)
  await expect(local(page).getByRole('heading', { level: 3 })).toHaveText([
    'Run a model on this PC with Ollama',
    'Other installed models',
  ])
  await expect(local(page)).toContainText(
    'Local models keep images on this computer and need no API key. Each download is a one-time ' +
      'step. Smaller models are quicker but describe less detail. Ollama downloads models from ' +
      'the internet; nothing of a study is sent.',
  )
  await expect(status(page)).toHaveText(running(2))
  await expect(cards(page).locator('strong')).toHaveText([
    'Qwen 3.5 2B · 2.7 GB',
    'LFM3-VL 2B · 1.5 GB',
    'Qwen 3.5 4B · 3.3 GB',
    'Gemma 4 E2B · 4.6 GB',
    'Ministral 3 8B · 6.0 GB',
    'Gemma 4 E4B · 6.6 GB',
    'Qwen 3.5 9B · 6.6 GB',
    'Nemotron 3.5 Bolt E4B · 7.9 GB',
    'Gemma 4 12B · 8.0 GB',
    'Qwen 3.8 27B · 17.7 GB',
    'Qwen3-VL 8B · 6.2 GB',
    'Llama 3.2 Vision 11B · 7.8 GB',
  ])
  await expect(cards(page).locator('p')).toContainText([
    'Small and dependable. Works on most PCs with 8 GB of memory.',
    'The smallest and quickest choice, built for on-device image questions.',
    'More detail than 2B on similar hardware.',
  ])
  await expect(card(page, 'Qwen 3.5 2B')).toContainText('Installed')
  await expect(act(page, 'Qwen 3.5 2B')).toHaveText('Use')
  await expect(cards(page).getByRole('button', { name: 'Download' })).toHaveCount(11)
  await expect(act(page, 'LFM3-VL 2B')).toHaveAccessibleDescription('LFM3-VL 2B · 1.5 GB')
  // Only what the list above does not have.
  await expect(others(page).locator('option')).toHaveText(['llava:7b · 4.7 GB'])
  // None is chosen until the user chooses.
  await expect(others(page)).toHaveJSProperty('selectedIndex', -1)
  await expect(local(page).locator('.dialog-actions button')).toHaveText([
    'Refresh',
    'Use selected',
    'Close',
  ])
  await expect(button(page, 'Use selected')).toHaveAttribute('aria-disabled', 'true')
  // Refresh drops the choice with the old rows.
  await others(page).selectOption('llava:7b')
  await button(page, 'Refresh').click()
  await expect(status(page)).toHaveText(running(2))
  await expect(button(page, 'Use selected')).toHaveAttribute('aria-disabled', 'true')
})

test('works by the keyboard and gives the focus back', async ({ page, fake }) => {
  fake.tags = [installed('llava:7b')]
  await open(page)
  await expect(status(page)).toHaveText(running(1))
  await expect(button(page, 'Refresh')).toBeFocused()
  // Escape closes the top window only.
  await page.keyboard.press('Escape')
  await expect(local(page)).toHaveCount(0)
  await expect(settings(page)).toBeVisible()
  await expect(opener(page)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(status(page)).toHaveText(running(1))
  await others(page).focus()
  await page.keyboard.press('ArrowDown')
  await expect(button(page, 'Use selected')).toHaveAttribute('aria-disabled', 'false')
  await button(page, 'Use selected').press('Enter')
  await expect(local(page)).toHaveCount(0)
  await expect(opener(page)).toBeFocused()
  await expect(modelId(page)).toHaveText('llava:7b')
  await expect(model(page)).toHaveValue('llava:7b')
  await opener(page).press('Enter')
  await button(page, 'Close').click()
  await expect(opener(page)).toBeFocused()
})

test('says what it finds at the address', async ({ app, page, fake }) => {
  fake.held = []
  await open(page)
  await expect(status(page)).toHaveText('Checking Ollama...')
  // As recorded: not greyed yet.
  await expect(act(page, 'Qwen 3.5 2B')).toHaveAttribute('aria-disabled', 'false')
  fake.release()
  await expect(status(page)).toHaveText(running(0))

  async function refresh(words: string, greyed: boolean) {
    await button(page, 'Refresh').click()
    await expect(status(page)).toHaveText(words)
    await expect(act(page, 'Qwen 3.5 2B')).toHaveAttribute('aria-disabled', String(greyed))
  }
  const other = `The program at ${ADDRESS} does not answer like Ollama.`
  fake.off = true
  await refresh(OFFLINE, true)
  // Greyed, but it keeps the focus; a click does nothing.
  await act(page, 'Qwen 3.5 2B').click({ force: true })
  await expect(act(page, 'Qwen 3.5 2B')).toBeFocused()
  expect(await download(page)).toBeNull()
  expect(requests(fake, '/api/pull')).toEqual([])
  fake.off = false
  const tooLarge = JSON.stringify({ models: [], more: 'x'.repeat(8 * 1024 * 1024) })
  for (const answer of [
    [500, 'words of Ollama'],
    [200, 'words of Ollama'],
    [200, '{"models":{}}'],
    [200, tooLarge],
  ] as [number, string][]) {
    fake.tags = answer
    await refresh(other, true)
    await expect(local(page)).not.toContainText('words of Ollama')
  }
  fake.tags = []
  await refresh(running(0), false)

  // A redirect is not followed.
  fake.redirect = true
  await refresh(OFFLINE, true)
  expect(requests(fake, '/elsewhere')).toEqual([])
  fake.redirect = false

  await refresh(running(0), false)
  // The link opens the system's browser at a fixed address.
  fake.off = true
  await refresh(OFFLINE, true)
  await app.evaluate(({ shell }) => {
    const opened: string[] = []
    Object.assign(globalThis, { opened })
    shell.openExternal = async (url) => void opened.push(url)
  })
  await button(page, 'ollama.com/download').click()
  await expect
    .poll(() => app.evaluate(() => (globalThis as unknown as { opened: string[] }).opened))
    .toEqual(['https://ollama.com/download'])
})

test('says that Ollama is not running when nothing answers', async ({ userData }) => {
  const app = await launch(userData, undefined, [hosts('~NOTFOUND')])
  try {
    const page = await app.firstWindow()
    await open(page)
    await expect(status(page)).toHaveText(OFFLINE)
    await expect(cards(page).locator('button[aria-disabled=true]')).toHaveCount(12)
  } finally {
    await app.close()
  }
})

test('leaves out the models that run in the cloud', async ({ page, fake }) => {
  fake.tags = [
    { ...installed('qwen3.5:4b'), remote_host: 'https://ollama.example' },
    { ...installed('far-a:1b'), remote_model: 'far' },
    installed('far-b:120b-cloud'),
    installed('far-c:cloud'),
    { ...installed('near:1b'), remote_host: '' },
    installed('bad name'),
    installed('no-size', -1),
    { name: 'no-size-at-all' },
  ]
  await open(page)
  await expect(status(page)).toHaveText(
    `${running(1)} 4 model(s) that run in Ollama's cloud are left out.`,
  )
  await expect(others(page).locator('option')).toHaveText(['near:1b · 2.7 GB'])
  await expect(local(page)).not.toContainText('far-')
  await expect(act(page, 'Qwen 3.5 4B')).toHaveText('Download')
})

test('checks a model before it takes it', async ({ page, fake }) => {
  const names = ['qwen3.5:2b', 'far:1b', 'far:2b', 'blind:1b', 'odd:1b', 'gone:1b', 'broken:1b']
  fake.tags = names.map((name) => installed(name))
  const can = { capabilities: ['vision'] }
  fake.show = {
    'far:1b': { ...can, remote_host: 'https://ollama.example' },
    'far:2b': { ...can, remote_model: 'far' },
    'blind:1b': { capabilities: ['completion'] },
    'odd:1b': { capabilities: 'vision' },
    'gone:1b': 404,
    'broken:1b': 500,
  }
  await open(page)
  const cloud = (name: string) => `${name} runs in Ollama's cloud, so Basira does not use it.`
  for (const [name, words] of [
    ['far:1b', cloud('far:1b')],
    ['far:2b', cloud('far:2b')],
    ['blind:1b', 'blind:1b cannot read images.'],
    ['odd:1b', 'odd:1b cannot read images.'],
    ['gone:1b', 'gone:1b is not installed any more. Click Refresh.'],
    ['broken:1b', 'Ollama could not check broken:1b. Try again.'],
  ] as const) {
    await others(page).selectOption(name)
    await button(page, 'Use selected').click()
    await expect(alert(page)).toHaveText(words)
  }
  await expect(local(page)).not.toContainText('words of Ollama')
  fake.off = true
  await act(page, 'Qwen 3.5 2B').click()
  await expect(alert(page)).toHaveText('Ollama does not answer. Start it, then try again.')
  fake.off = false

  // An answer that comes after the window closed changes nothing.
  fake.held = []
  await others(page).selectOption('far:1b')
  fake.show['far:1b'] = can
  await button(page, 'Use selected').click()
  await expect.poll(() => fake.held!.length).toBe(1)
  await button(page, 'Close').click()
  fake.release()
  // Asked after it, so answered after it: by then the late answer has arrived.
  await page.evaluate(() => window.basira.localCheck('gone:1b'))
  await expect(local(page)).toHaveCount(0)
  await expect(modelId(page)).toHaveText('qwen3.5:2b')

  // The one before the last: the last is the test's own.
  const asked = requests(fake, '/api/show').at(-2)!
  expect([asked.method, asked.body]).toEqual(['POST', '{"model":"far:1b"}'])
  expect([asked.headers.origin, asked.headers.cookie]).toEqual([undefined, undefined])
})

test('keeps the chosen model with Save, and drops it with Cancel', async ({ userData, fake }) => {
  fake.tags = [installed('lfm3-vl:2b'), installed('llava:7b')]
  const run = async (steps: (page: Page) => Promise<void>) => {
    const app = await launch(userData, undefined, [hosts(`127.0.0.1:${fake.port}`)])
    try {
      await steps(await app.firstWindow())
    } finally {
      await app.close()
    }
  }
  await run(async (page) => {
    await open(page)
    await act(page, 'LFM3-VL 2B').click()
    await expect(local(page)).toHaveCount(0)
    await expect(modelId(page)).toHaveText('lfm3-vl:2b')
    await settings(page).getByRole('button', { name: 'Cancel' }).click()
    await show(page)
    await expect(provider(page)).toHaveValue('openai')
    await provider(page).selectOption('Ollama')
    await expect(modelId(page)).toHaveText('qwen3.5:2b')
    await opener(page).click()
    await others(page).selectOption('llava:7b')
    await button(page, 'Use selected').click()
    await save(page)
  })
  await run(async (page) => {
    await show(page)
    await expect(provider(page)).toHaveValue('ollama')
    await expect(model(page).locator('option:checked')).toHaveText('llava:7b')
    // A stored name of a cloud model is not taken.
    await page.evaluate(() =>
      localStorage.setItem('settings', '{"provider":"ollama","local":"far:1b-cloud"}'),
    )
  })
  await run(async (page) => {
    await show(page)
    await expect(modelId(page)).toHaveText('qwen3.5:2b')
  })
})

test('downloads with its progress, which stays when the window is closed', async ({
  page,
  fake,
}) => {
  await open(page)
  await expect(status(page)).toHaveText(running(0))
  await start(page, fake, 'LFM3-VL 2B')
  await expect(act(page, 'LFM3-VL 2B')).toBeFocused()
  const [asked] = requests(fake, '/api/pull')
  expect([asked!.method, asked!.body]).toEqual(['POST', '{"model":"lfm3-vl:2b"}'])
  expect([asked!.headers.origin, asked!.headers.cookie]).toEqual([undefined, undefined])
  await expect(said(page)).toHaveText('Downloading LFM3-VL 2B.')
  await expect(card(page, 'LFM3-VL 2B')).toContainText('Starting...')
  // The others are greyed while one downloads.
  await expect(cards(page).locator('button[aria-disabled=true]')).toHaveCount(11)

  const bar = card(page, 'LFM3-VL 2B').getByRole('progressbar', { name: 'Downloading LFM3-VL 2B' })
  // Several lines in one piece, and a line in two pieces.
  const line = (digest: string, total: number, completed?: number) =>
    JSON.stringify({ status: 'pulling', digest, total, completed })
  fake.write(`{"status":"pulling manifest"}\n${line('a', GB)}\n${line('a', GB, 1e8).slice(0, 20)}`)
  await expect(card(page, 'LFM3-VL 2B')).toContainText('0 KB of 1.0 GB')
  fake.write(`${line('a', GB, 1e8).slice(20)}\n\n`)
  await expect(card(page, 'LFM3-VL 2B')).toContainText('100 MB of 1.0 GB')
  // Two parts add up. The last line is shown although nothing follows it.
  fake.write(`${line('b', GB / 2, 2e8)}\n${line('a', GB, 4e8)}\n`)
  await expect(card(page, 'LFM3-VL 2B')).toContainText(
    /600 MB of 1\.5 GB · [\d.]+ (KB|MB|GB)\/s · (less than 1|about \d+) min left/,
  )
  await expect(bar).toHaveJSProperty('value', 6e8)
  await expect(bar).toHaveJSProperty('max', 1.5e9)
  // Progress is not announced.
  await expect(said(page)).toHaveText('Downloading LFM3-VL 2B.')
  await expect(status(page)).toHaveText(running(0))

  await button(page, 'Close').click()
  fake.line({ status: 'pulling', digest: 'a', total: GB, completed: 5e8 })
  await expect.poll(() => download(page)).toMatchObject({ done: 7e8 })
  // Its event, a quarter of a second later at most, finds no window.
  await page.waitForTimeout(500)
  await opener(page).click()
  // Without any new line from Ollama.
  await expect(bar).toHaveJSProperty('value', 7e8)
  await expect(act(page, 'LFM3-VL 2B')).toHaveText('Cancel')

  await expect(status(page)).toHaveText(running(0))
  await act(page, 'LFM3-VL 2B').focus()
  fake.tags = [installed('lfm3-vl:2b', 1.5 * GB)]
  fake.line({ status: 'success' })
  fake.end()
  await expect(said(page)).toHaveText('LFM3-VL 2B: download finished.')
  await expect(status(page)).toHaveText(running(1))
  await expect(act(page, 'LFM3-VL 2B')).toHaveText('Use')
  await expect(act(page, 'LFM3-VL 2B')).toBeFocused()
  await expect(bar).toHaveCount(0)
  expect(await download(page)).toBeNull()
  expect(fake.cut).toBe(0)
})

test('downloads one at a time, and Cancel stops it', async ({ page, fake }) => {
  await open(page)
  await expect(status(page)).toHaveText(running(0))
  // A double click does not cancel what its first click began.
  // Held long enough for the card to say Cancel between the two clicks.
  await act(page, 'Qwen 3.5 2B').dblclick({ delay: 200 })
  await expect(act(page, 'Qwen 3.5 2B')).toHaveText('Cancel')
  await expect.poll(() => fake.pulls.length).toBe(1)
  expect(await page.evaluate(() => window.basira.localDownload('lfm3-vl:2b'))).toBe(false)
  await act(page, 'LFM3-VL 2B').click({ force: true })
  fake.line({ status: 'pulling', digest: 'a', total: GB, completed: 1e8 })
  await expect(card(page, 'Qwen 3.5 2B')).toContainText('100 MB of 1.0 GB')
  expect(requests(fake, '/api/pull')).toHaveLength(1)

  await act(page, 'Qwen 3.5 2B').click()
  await expect.poll(() => fake.cut).toBe(1)
  await expect(act(page, 'Qwen 3.5 2B')).toHaveText('Download')
  await expect(act(page, 'Qwen 3.5 2B')).toBeFocused()
  await expect(said(page)).toHaveText('Qwen 3.5 2B: download cancelled.')
  await expect(card(page, 'Qwen 3.5 2B').getByRole('progressbar')).toHaveCount(0)
  await expect(local(page)).not.toContainText(FAILED)
  expect(await download(page)).toBeNull()
  expect(requests(fake, '/api/tags')).toHaveLength(1)

  // It goes on where it stopped: what was there does not count for the speed.
  await start(page, fake, 'Qwen 3.5 2B')
  fake.line({ status: 'pulling', digest: 'a', total: GB, completed: 9e8 })
  await expect(card(page, 'Qwen 3.5 2B')).toContainText('900 MB of 1.0 GB')
  await expect(card(page, 'Qwen 3.5 2B')).not.toContainText('/s')
  await page.waitForTimeout(1000)
  fake.line({ status: 'pulling', digest: 'a', total: GB, completed: 9.01e8 })
  await expect(card(page, 'Qwen 3.5 2B')).toContainText(
    /901 MB of 1\.0 GB · (\d{3} KB|1 MB)\/s · (less than 1|about [23]) min left/,
  )
  // A late answer for the cancelled one does not end this one.
  await expect(act(page, 'Qwen 3.5 2B')).toHaveText('Cancel')
})

test('says when a download fails', async ({ page, fake }) => {
  await open(page)
  await expect(status(page)).toHaveText(running(0))
  const failing: (() => void)[] = [
    () => fake.line({ error: 'words of Ollama' }),
    () => fake.end(),
    () => {
      fake.line({ status: 'pulling', digest: 'a', total: GB, completed: GB })
      fake.line({ status: 'verifying sha256 digest' })
      fake.end()
    },
    () => fake.write('words of Ollama\n'),
    () => fake.write('x'.repeat(1024 * 1024 + 1)),
  ]
  for (const [at, fail] of failing.entries()) {
    await start(page, fake, 'Qwen 3.5 2B')
    await expect(said(page)).toHaveText('Downloading Qwen 3.5 2B.')
    fail()
    await expect(card(page, 'Qwen 3.5 2B')).toContainText(FAILED)
    await expect(said(page)).toHaveText(`Qwen 3.5 2B: ${FAILED}`)
    await expect(act(page, 'Qwen 3.5 2B')).toHaveText('Download')
    await expect(act(page, 'Qwen 3.5 2B')).toHaveAttribute('aria-disabled', 'false')
    expect(await download(page), String(at)).toEqual({ model: 'qwen3.5:2b', state: 'failed' })
  }
  // The transfer is ended where the answer was given up half way.
  await expect.poll(() => fake.cut).toBe(3)
  // It is shown again when the window is opened.
  await button(page, 'Close').click()
  await opener(page).click()
  await expect(card(page, 'Qwen 3.5 2B')).toContainText(FAILED)
  // A bad status fails too.
  fake.pullStatus = 500
  await act(page, 'LFM3-VL 2B').click()
  await expect(card(page, 'LFM3-VL 2B')).toContainText(FAILED)
  await expect(local(page)).not.toContainText('words of Ollama')
})

test('sends nothing of it through the proxy', async ({ userData, fake }) => {
  const proxy = await serve()
  const app = await launch(userData, { HTTPS_PROXY: proxy.url, HTTP_PROXY: proxy.url }, [
    hosts(`127.0.0.1:${fake.port}`, proxy.port),
  ])
  try {
    const page = await app.firstWindow()
    await open(page)
    await expect(status(page)).toHaveText(running(0))
    await start(page, fake, 'Qwen 3.5 2B')
    fake.line({ status: 'success' })
    await expect(said(page)).toHaveText('Qwen 3.5 2B: download finished.')
    expect(await page.evaluate(() => window.basira.localCheck('a:1b'))).toBe('ok')
    expect([proxy.seen, proxy.tunnels]).toEqual([{ requests: 0, connections: 0 }, []])
  } finally {
    await app.close()
    proxy.close()
  }
})

test('reaches Ollama from main only, and nothing else from there', async ({ app, page, fake }) => {
  await expect(page).toHaveTitle('Basira')
  const elsewhere = await serve()
  try {
    expect(
      await page.evaluate(
        (url) => fetch(url, { mode: 'no-cors' }).then(String, () => 'no'),
        `${ADDRESS}/api/tags`,
      ),
    ).toBe('no')
    const results = await app.evaluate(
      async ({ session }, [address, other]) => {
        const attempt = (from: Electron.Session, url: string) =>
          from.fetch(url).then(
            (response) => String(response.status),
            (error: Error) => error.message,
          )
        const ollama = session.fromPartition('ollama')
        return [
          await attempt(session.defaultSession, `${address}/api/tags`),
          await attempt(session.fromPartition('server'), `${address}/api/tags`),
          await attempt(session.fromPartition('providers'), `${address}/api/tags`),
          await attempt(ollama, other!),
          await attempt(ollama, 'http://127.0.0.1:11435/api/tags'),
          await attempt(ollama, 'http://localhost:11434/api/tags'),
          await attempt(ollama, 'https://127.0.0.1:11434/api/tags'),
          await attempt(ollama, 'https://example.test/'),
        ]
      },
      [ADDRESS, elsewhere.url],
    )
    expect(results).toEqual(Array(8).fill('net::ERR_BLOCKED_BY_CLIENT'))
    expect([fake.seen.length, elsewhere.seen.requests]).toEqual([0, 0])
  } finally {
    elsewhere.close()
  }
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
      const invoke = (args: string) =>
        attempt(raw, `require('electron').ipcRenderer.invoke(${args})`)
      const results = {
        other: await Promise.all(
          [
            'localList()',
            "localCheck('a')",
            "localDownload('qwen3.5:2b')",
            'localCancel()',
            'localState()',
            'localGet()',
          ].map((call) => attempt(other, `window.basira.${call}`)),
        ),
        refused: await Promise.all(
          [
            "'local:list', 'http://other.test'",
            "'local:check'",
            "'local:check', 7",
            "'local:check', 'a b'",
            "'local:check', 'far:1b-cloud'",
            "'local:check', 'far:cloud'",
            `'local:check', '${'a'.repeat(129)}'`,
            "'local:check', 'a', 'b'",
            "'local:download'",
            "'local:download', 'llava:7b'",
            "'local:download', 'qwen3.5:2b', 'x'",
            "'local:cancel', 1",
            "'local:state', 1",
            "'local:get', 'https://other.test'",
          ].map(invoke),
        ),
      }
      other.destroy()
      raw.destroy()
      return results
    },
    { preload: join(appDir, 'out', 'preload', 'index.cjs'), url: `${ADDRESS}/` },
  )
  expect(results.other).toEqual(Array(6).fill('refused'))
  expect(results.refused).toEqual(Array(14).fill('refused'))
  // Only the other origin's own page was fetched.
  expect(fake.seen.filter((seen) => seen.url.startsWith('/api/'))).toEqual([])
})

test('stays readable and fits in both themes, also when zoomed', async ({ app, page, fake }) => {
  const long = `${'w'.repeat(125)}:9b`
  fake.tags = [installed('qwen3.5:2b'), installed(long), installed('far:cloud')]
  fake.show = { [long]: {} }
  await expect(page).toHaveTitle('Basira')
  const requested: string[] = []
  page.on('request', (request) => requested.push(request.url()))
  for (const theme of ['light', 'dark']) {
    for (const [width, height, zoom] of [
      [1440, 900, 1],
      [1024, 700, 1],
      [1024, 700, 1.5],
    ] as const) {
      await app.evaluate(
        ({ BrowserWindow }, [width, height, zoom]) => {
          const window = BrowserWindow.getAllWindows()[0]!
          window.setContentSize(width!, height!)
          window.webContents.setZoomFactor(zoom!)
        },
        [width, height, zoom],
      )
      await expect.poll(() => page.evaluate(() => innerWidth)).toBe(Math.round(width / zoom))
      await page.evaluate((theme) => (document.documentElement.dataset['theme'] = theme), theme)
      await open(page)
      await others(page).selectOption(long)
      await button(page, 'Use selected').click()
      await expect(alert(page)).toBeVisible()
      const at = `${theme} ${width} ${zoom}`
      expect(await page.evaluate(lowContrast), at).toEqual([])
      const fits = await page.evaluate(() =>
        [...document.querySelectorAll('dialog[open]')].map((dialog) => {
          const { top, bottom, left, right } = dialog.getBoundingClientRect()
          const body = dialog.querySelector('.local')
          return (
            top >= 0 &&
            left >= 0 &&
            bottom <= innerHeight &&
            right <= innerWidth &&
            (!body || body.scrollWidth <= body.clientWidth)
          )
        }),
      )
      expect(fits, at).toEqual([true, true])
      // Nothing of it is cut off at the bottom.
      const cut = await local(page).evaluate((dialog) => {
        const close = dialog.querySelector('.dialog-actions button:last-child')!
        return [
          dialog.scrollHeight - dialog.clientHeight,
          dialog.getBoundingClientRect().bottom - close.getBoundingClientRect().bottom,
        ] as const
      })
      expect(cut[0], at).toBeLessThanOrEqual(0)
      expect(cut[1], at).toBeGreaterThanOrEqual(8)
      // The buttons stay, and the last card can be reached.
      await expect(button(page, 'Close')).toBeInViewport({ ratio: 1 })
      await act(page, 'Llama 3.2 Vision 11B').scrollIntoViewIfNeeded()
      await expect(act(page, 'Llama 3.2 Vision 11B')).toBeInViewport({ ratio: 1 })
      await button(page, 'Close').click()
      await settings(page).getByRole('button', { name: 'Cancel' }).click()
    }
  }
  // The page itself asked for nothing.
  expect(requested.filter((url) => !/^(app|data|blob|dicom):/.test(url))).toEqual([])
})
