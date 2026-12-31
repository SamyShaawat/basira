// The AI providers tab, the stored keys and the key test. No provider is contacted: their host
// names lead to a fake server on loopback, whose certificate only the test accepts.
import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { execFileSync, spawn } from 'node:child_process'
import type { IncomingHttpHeaders, ServerResponse } from 'node:http'
import { createServer } from 'node:https'
import type { AddressInfo } from 'node:net'
import { once } from 'node:events'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { appDir, expect, launch, lowContrast, prepared, resize, test as base } from './app'
import { serve } from './servers'

// Plainly fake: nothing a secret scanner could take for a key.
const KEY = 'not-a-real-key'

const endpoints = [
  ['openai', 'OpenAI', 'api.openai.com', '/v1/models'],
  ['gemini', 'Gemini', 'generativelanguage.googleapis.com', '/v1beta/models'],
  ['claude', 'Claude', 'api.anthropic.com', '/v1/models'],
  ['openrouter', 'OpenRouter', 'openrouter.ai', '/api/v1/key'],
] as const

type Seen = { method: string; url: string; headers: IncomingHttpHeaders; body: string }
type Answer = (url: URL, response: ServerResponse) => void

async function fakeProvider(folder: string) {
  const [key, cert] = [join(folder, 'key.pem'), join(folder, 'cert.pem')]
  // Made for this run and deleted with its folder.
  execFileSync(
    'openssl',
    ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=fake'].concat(
      ['-keyout', key, '-out', cert],
    ),
    { stdio: 'ignore' },
  )
  const fake = {
    /** Requests of the key test. */
    seen: [] as Seen[],
    /** Requests for a model list, kept apart, and what answers them. */
    listed: [] as Seen[],
    lists: {} as Partial<Record<string, Answer>>,
    port: 0,
    connections: 0,
    status: 200,
    headers: {} as Record<string, string>,
    /** While set, requests wait here. */
    held: undefined as ServerResponse[] | undefined,
    release() {
      for (const response of fake.held!) response.writeHead(fake.status).end()
      fake.held = undefined
    },
  }
  const server = createServer(
    { key: await readFile(key), cert: await readFile(cert) },
    (request, response) => {
      let body = ''
      request.on('data', (chunk) => (body += String(chunk)))
      request.on('end', () => {
        const { method, url, headers } = request
        const seen = { method: method!, url: url!, headers, body }
        const list = /\/models\?|^\/api\/v1\/models$/.test(url!)
        ;(list ? fake.listed : fake.seen).push(seen)
        const answer = list && fake.lists[headers.host!]
        if (answer) return answer(new URL(url!, `https://${headers.host}`), response)
        if (!list && fake.held) return void fake.held.push(response)
        response
          .writeHead(fake.status, {
            // Neither may make a difference to the next test.
            'set-cookie': 'a=b; Secure; SameSite=None',
            'cache-control': 'max-age=60',
            ...fake.headers,
          })
          .end('words of the provider')
      })
    },
  ).listen(0, '127.0.0.1')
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
type Fake = Awaited<ReturnType<typeof fakeProvider>>

/** Replaces the switch of app.ts: the last one counts. */
const hosts = (port: number) =>
  '--host-resolver-rules=' +
  endpoints.map(([, , host]) => `MAP ${host} 127.0.0.1:${port}`).join(', ') +
  ', MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'

/** Accepts the fake's certificate on the providers' session. */
async function trust(app: ElectronApplication) {
  // Sessions exist only from 'ready', which the first window is after.
  await app.firstWindow()
  await app.evaluate(({ session }) =>
    session.fromPartition('providers').setCertificateVerifyProc((_request, done) => done(0)),
  )
}

/**
 * Replaces the system's encryption, so that no keyring is touched. 'sealed' is text reversed;
 * every call is noted.
 */
const seal = (
  app: ElectronApplication,
  how: { backend?: string; available?: boolean; broken?: boolean } = {},
) =>
  app.evaluate(
    ({ safeStorage }, { backend = 'gnome_libsecret', available = true, broken = false }) => {
      const calls: string[] = []
      Object.assign(globalThis, { calls })
      const flip = (text: string) => [...text].reverse().join('')
      Object.assign(safeStorage, {
        getSelectedStorageBackend: () => backend,
        isAsyncEncryptionAvailable: async () => (calls.push('available'), available),
        encryptStringAsync: async (text: string) => {
          calls.push('encrypt')
          if (broken) throw new Error(text)
          return Buffer.from(`sealed ${flip(text)}`)
        },
        decryptStringAsync: async (sealed: Buffer) => {
          calls.push('decrypt')
          const text = String(sealed)
          if (!text.startsWith('sealed ')) throw new Error('not ours')
          return { result: flip(text.slice(7)), shouldReEncrypt: false }
        },
      })
    },
    how,
  )
const calls = (app: ElectronApplication) =>
  app.evaluate(() => (globalThis as unknown as { calls: string[] }).calls)

const test = base.extend<{ fake: Fake }>({
  fake: async ({ data }, use) => {
    const fake = await fakeProvider(data)
    await use(fake)
    fake.close()
  },
  app: async ({ userData, env, fake }, use) => {
    const app = await launch(userData, env, [hosts(fake.port)])
    await trust(app)
    await seal(app)
    await use(app)
    await app.close()
  },
})

const dialog = (page: Page) => page.getByRole('dialog', { name: 'Settings' })
const button = (page: Page, name: string) =>
  dialog(page).getByRole('button', { name, exact: true })
const provider = (page: Page) => dialog(page).getByLabel('Provider:')
const key = (page: Page) => dialog(page).getByLabel('API key:')
const model = (page: Page) => dialog(page).getByLabel('Default model:')
const modelId = (page: Page) => dialog(page).locator('.model-id')
const result = (page: Page) => dialog(page).getByRole('status')
const alert = (page: Page) => dialog(page).getByRole('alert')
const privacy = (page: Page) => dialog(page).getByRole('group', { name: 'Privacy' })
const STORED = 'A key is stored. Type to replace it.'
const EMPTY = 'Enter your API key'
const newestOf = (page: Page) => model(page).locator('optgroup[label="Always the newest"] option')
const versionsOf = (page: Page) => model(page).locator('optgroup[label="All versions"] option')
const MEMORY = 'kept only until Basira closes'

async function show(page: Page) {
  await expect(page.getByRole('menubar')).toBeVisible()
  await page.keyboard.press('Control+Comma')
  await expect(dialog(page)).toBeVisible()
}

async function save(page: Page) {
  await button(page, 'Save').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

async function store(page: Page, name: string, value: string) {
  await show(page)
  await provider(page).selectOption(name)
  await key(page).fill(value)
  await save(page)
}

/** Clicks Test key and waits for the given words. */
async function expectResult(page: Page, words: string, timeout = 5000) {
  await button(page, 'Test key').click()
  await expect(result(page)).toHaveText(words, { timeout })
}

const keys = (page: Page) => page.evaluate(() => window.basira.providerKeys())
/** The model of each line, after every fetch that is due or running has ended. */
const current = (page: Page) => page.evaluate(() => window.basira.providerModels(true))
const file = (userData: string) => join(userData, 'provider-keys.json')
const onDisk = (userData: string) => readFile(file(userData), 'utf8').catch(() => '')

/** Every file the application has written that holds the text. */
async function holding(folder: string, text: string): Promise<string[]> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true })
  const found = await Promise.all(
    entries
      .filter((entry) => entry.isFile())
      .map(async (entry) => {
        const path = join(entry.parentPath, entry.name)
        const content = await readFile(path).catch(() => Buffer.alloc(0))
        // Chromium keeps local storage as one byte or two bytes a character.
        return content.includes(text) || content.includes(Buffer.from(text, 'utf16le')) ? path : ''
      }),
  )
  return found.filter(Boolean)
}

test('shows the providers first, as recorded, and works by the keyboard', async ({
  app,
  page,
  fake,
}) => {
  await show(page)
  await expect(dialog(page).getByRole('tab')).toHaveText(['AI providers', 'Appearance'])
  await expect(dialog(page).getByRole('tab', { name: 'AI providers' })).toBeFocused()
  await expect(provider(page).locator('option')).toHaveText([
    'OpenAI',
    'Gemini',
    'Claude',
    'OpenRouter',
    'Ollama',
  ])
  await expect(dialog(page).getByRole('group')).toHaveCount(3)
  for (const name of ['API key', 'Model', 'Privacy'])
    await expect(dialog(page).getByRole('group', { name, exact: true })).toBeVisible()
  // No switch for identifiers: they are never sent.
  await expect(privacy(page).getByRole('checkbox')).toHaveCount(0)
  await expect(privacy(page)).toHaveText(
    'PrivacyNothing of a study is sent to a provider. ' +
      'API keys are encrypted by your operating system.',
  )
  await expect(button(page, 'Remove key')).toHaveCount(0)
  await expect(key(page)).toHaveAttribute('placeholder', EMPTY)
  await expect(key(page)).toHaveAttribute('type', 'password')
  await expect(key(page)).toHaveValue('')

  for (const next of [
    provider(page),
    key(page),
    button(page, 'Show'),
    button(page, 'Test key'),
    model(page),
  ]) {
    await page.keyboard.press('Tab')
    await expect(next).toBeFocused()
  }
  await key(page).fill(KEY)
  await button(page, 'Show').press('Enter')
  await expect(key(page)).toHaveAttribute('type', 'text')
  await button(page, 'Hide').press('Space')
  await expect(key(page)).toHaveAttribute('type', 'password')
  // What is shown for one provider is not shown for the next, nor its key.
  await button(page, 'Show').click()
  await provider(page).selectOption('Gemini')
  await expect(key(page)).toHaveAttribute('type', 'password')
  await expect(key(page)).toHaveValue('')
  await provider(page).selectOption('OpenAI')
  await expect(key(page)).toHaveValue(KEY)
  // Enter on the focused button tests, and the focus stays.
  await button(page, 'Test key').press('Enter')
  await expect(result(page)).toHaveText('OpenAI accepted the key.')
  await expect(button(page, 'Test key')).toBeFocused()
  expect(fake.seen).toHaveLength(1)
  // Without stored keys, only the typed ones are used: the encryption is not asked for.
  expect(await calls(app)).toEqual([])
})

test('offers each provider its models, and keeps the choice over a restart', async ({
  userData,
}) => {
  const run = async (act: (page: Page) => Promise<void>) => {
    const app = await launch(userData)
    try {
      const page = await app.firstWindow()
      await page.waitForLoadState('domcontentloaded')
      await show(page)
      await act(page)
    } finally {
      await app.close()
    }
  }
  const expectModel = async (page: Page, name: string, id: string) => {
    await expect(model(page).locator('option:checked')).toHaveText(name)
    await expect(modelId(page)).toHaveText(id)
  }
  await run(async (page) => {
    for (const [name, label, id] of [
      ['OpenAI', 'GPT-6.3 Astra (recommended)', 'gpt-6.3-astra'],
      ['Gemini', 'Gemini 3.8 Flash (recommended)', 'gemini-3.8-flash'],
      ['Claude', 'Claude Sonnet 5.6 (recommended)', 'claude-sonnet-5-6'],
      ['OpenRouter', 'GPT-6.2 Sol (OpenRouter)', 'openai/gpt-6.2-sol'],
    ] as const) {
      await provider(page).selectOption(name)
      await expectModel(page, label, id)
      await expect(newestOf(page)).toHaveCount(3)
    }
    await provider(page).selectOption('Gemini')
    await model(page).selectOption('carbon')
    await provider(page).selectOption('Claude')
    await model(page).selectOption('haiku')
    await expectModel(page, 'Claude Haiku 5.5', 'claude-haiku-5-5')
    await save(page)
  })
  await run(async (page) => {
    await expect(provider(page)).toHaveValue('claude')
    await expectModel(page, 'Claude Haiku 5.5', 'claude-haiku-5-5')
    await provider(page).selectOption('Gemini')
    await expectModel(page, 'Gemini 4 Carbon', 'gemini-4-carbon')
    // Reset is for the settings; Cancel discards it.
    await button(page, 'Reset to defaults').click()
    await expect(provider(page)).toHaveValue('openai')
    await provider(page).selectOption('Claude')
    await expectModel(page, 'Claude Sonnet 5.6 (recommended)', 'claude-sonnet-5-6')
    await button(page, 'Cancel').click()
    await show(page)
    await expectModel(page, 'Claude Haiku 5.5', 'claude-haiku-5-5')
  })
})

test('tests each key by one request that holds the key and nothing of a study', async ({
  app,
  page,
  fake,
}) => {
  await page.getByRole('button', { name: 'Open the sample study' }).click()
  await prepared(page)
  await show(page)
  for (const [id, name, host, path] of endpoints) {
    const secret = `${KEY}-${id}`
    await provider(page).selectOption(name)
    await key(page).fill(`  ${secret}  `)
    // Twice: a cookie the provider set must not come back.
    for (let time = 0; time < 2; time++) {
      fake.seen.length = 0
      await expectResult(page, `${name} accepted the key.`)
      await expect.poll(() => fake.seen.length).toBe(1)
      const { method, url, headers, body } = fake.seen[0]!
      expect([method, headers.host, url, body]).toEqual(['GET', host, path, ''])
      expect(headers['authorization']).toBe(id === 'gemini' ? undefined : `Bearer ${secret}`)
      expect(headers['x-goog-api-key']).toBe(id === 'gemini' ? secret : undefined)
      expect(headers['anthropic-version']).toBe(id === 'claude' ? '2026-10-21' : undefined)
      expect(headers['cookie']).toBeUndefined()
      expect(JSON.stringify(headers)).not.toMatch(/sample|synthetic|patient/i)
      // The result of the first is cleared, so that the second is waited for.
      await key(page).fill(`${secret} `)
    }
  }
  expect(fake.listed).toEqual([])
  expect(await calls(app)).toEqual([])
})

test('says in its own words what the answer was, and follows no redirect', async ({
  page,
  fake,
}) => {
  await show(page)
  const cases = [
    ['OpenAI', 200, 'OpenAI accepted the key.'],
    ['OpenAI', 401, 'OpenAI refused this key.'],
    ['OpenAI', 403, 'OpenAI refused this key.'],
    ['OpenAI', 429, 'OpenAI says a limit is reached. Try again later.'],
    ['OpenAI', 500, 'OpenAI could not check the key. Try again later.'],
    ['OpenAI', 503, 'OpenAI could not check the key. Try again later.'],
    ['OpenAI', 400, 'OpenAI could not check the key. Try again later.'],
    ['Gemini', 400, 'Gemini refused this key.'],
    ['Claude', 529, 'Claude could not check the key. Try again later.'],
    ['Claude', 400, 'This key covers a whole organization. Use a key made for one workspace.'],
    ['OpenRouter', 401, 'OpenRouter refused this key.'],
  ] as const
  for (const [name, status, words] of cases) {
    await provider(page).selectOption(name)
    fake.status = status
    await key(page).fill(`${KEY}-${status}`)
    await expectResult(page, words)
  }
  await expect(dialog(page)).not.toContainText('words of the provider')

  // The target is one of the four origins, so only the redirect rule keeps it untouched.
  fake.status = 302
  fake.headers = { location: 'https://api.openai.com/elsewhere' }
  fake.seen.length = 0
  await key(page).fill(`${KEY}-redirect`)
  await expectResult(page, 'No answer from OpenRouter. Check the network connection.')
  expect(fake.seen.map(({ url }) => url)).toEqual(['/api/v1/key'])

  fake.close()
  await key(page).fill(`${KEY}-closed`)
  await expectResult(page, 'No answer from OpenRouter. Check the network connection.')
})

test('gives up after ten seconds', async ({ page, fake }) => {
  fake.held = []
  await show(page)
  await key(page).fill(KEY)
  const from = Date.now()
  await expectResult(page, 'No answer from OpenAI. Check the network connection.', 20_000)
  expect(Date.now() - from).toBeGreaterThan(9000)
  expect(Date.now() - from).toBeLessThan(15_000)
})

test('runs one test at a time, and drops a late answer', async ({ page, fake }) => {
  await show(page)
  const test = button(page, 'Test key')
  for (const change of [
    () => provider(page).selectOption('Claude'),
    () => key(page).fill(`${KEY}-other`),
  ]) {
    await provider(page).selectOption('OpenAI')
    await key(page).fill(KEY)
    fake.held = []
    fake.seen.length = 0
    await test.click()
    await expect(result(page)).toHaveText('Testing the key...')
    await expect(test).toHaveAttribute('aria-disabled', 'true')
    // A second click, which the button's state does not stop by itself.
    await test.click({ force: true })
    await expect.poll(() => fake.held!.length).toBe(1)
    await change()
    await expect(result(page)).toHaveText('')
    await test.click({ force: true })
    fake.release()
    await expect(test).toHaveAttribute('aria-disabled', 'false')
    await expect(result(page)).toHaveText('')
    expect(fake.seen).toHaveLength(1)
  }
  // Closed with a test running: the next window knows nothing of it.
  fake.held = []
  await test.click()
  await expect.poll(() => fake.held!.length).toBe(1)
  await page.keyboard.press('Escape')
  await show(page)
  fake.release()
  await expectResult(page, 'Enter an API key first.')
  await expect(result(page)).toHaveText('Enter an API key first.')
})

test('makes no connection without a key', async ({ page, fake }) => {
  await show(page)
  for (const [id, name] of endpoints) {
    await provider(page).selectOption(name)
    await key(page).fill('   ')
    await expectResult(page, 'Enter an API key first.')
    expect(await page.evaluate((id) => window.basira.testKey(id), id)).toBe('no-key')
  }
  // Nor with a key that cannot be sent.
  await key(page).fill('clé')
  await expectResult(page, 'Use at most 512 characters, without accents or other special letters.')
  await button(page, 'Save').click()
  await expect(alert(page)).toHaveText(
    'Use at most 512 characters, without accents or other special letters.',
  )
  await expect(key(page)).toBeFocused()
  expect(fake.seen).toEqual([])
  await current(page)
  expect(fake.listed).toEqual([])
})

test('tests the typed key, or else the stored one, and shows only what is typed', async ({
  page,
  fake,
}) => {
  const sent = () => fake.seen.at(-1)!.headers['authorization']
  await store(page, 'OpenAI', `${KEY}-old`)
  await show(page)
  await expect(key(page)).toHaveValue('')
  await expect(key(page)).toHaveAttribute('placeholder', STORED)
  await button(page, 'Show').click()
  await expect(key(page)).toHaveValue('')
  await expectResult(page, 'OpenAI accepted the key.')
  expect(sent()).toBe(`Bearer ${KEY}-old`)
  await key(page).fill(`${KEY}-new`)
  await expect(result(page)).toHaveText('')
  await expectResult(page, 'OpenAI accepted the key.')
  expect(sent()).toBe(`Bearer ${KEY}-new`)
  await button(page, 'Cancel').click()
  await show(page)
  await expectResult(page, 'OpenAI accepted the key.')
  expect(sent()).toBe(`Bearer ${KEY}-old`)
})

test('stores and removes keys at Save only', async ({ page, userData, fake }) => {
  await show(page)
  for (const close of [
    () => page.keyboard.press('Escape'),
    () => button(page, 'Cancel').click(),
    () => button(page, 'Close dialog').click(),
  ]) {
    await key(page).fill(KEY)
    await close()
    expect(await keys(page)).toEqual({ keys: [], memory: false })
    expect(await onDisk(userData)).toBe('')
    await show(page)
    await expect(key(page)).toHaveValue('')
  }
  // Two providers at once, one with advanced settings changed too.
  await key(page).fill(`${KEY}-openai`)
  await provider(page).selectOption('Claude')
  await key(page).fill(`${KEY}-claude`)
  await save(page)
  expect(await keys(page)).toEqual({ keys: ['openai', 'claude'], memory: false })
  expect(Object.keys(JSON.parse(await onDisk(userData)) as object).sort()).toEqual([
    'claude',
    'openai',
  ])

  const remove = async () => {
    await show(page)
    await provider(page).selectOption('OpenAI')
    await button(page, 'Remove key').click()
    await expect(button(page, 'Remove key')).toHaveCount(0)
    await expect(key(page)).toBeFocused()
    await expect(key(page)).toHaveAttribute('placeholder', EMPTY)
  }
  await remove()
  // A key that is to be removed is not tested.
  await expectResult(page, 'Enter an API key first.')
  expect(fake.seen).toEqual([])
  await button(page, 'Cancel').click()
  expect((await keys(page)).keys).toEqual(['openai', 'claude'])

  // Reset leaves the keys, also the removal that waits for Save.
  await show(page)
  await button(page, 'Reset to defaults').click()
  await save(page)
  expect((await keys(page)).keys).toEqual(['openai', 'claude'])

  await remove()
  await button(page, 'Reset to defaults').click()
  await save(page)
  expect((await keys(page)).keys).toEqual(['claude'])
  expect(Object.keys(JSON.parse(await onDisk(userData)) as object)).toEqual(['claude'])
})

test('keeps a key over a restart, sealed', async ({ userData, fake }) => {
  const run = async (act: (page: Page) => Promise<void>) => {
    const app = await launch(userData, {}, [hosts(fake.port)])
    try {
      await trust(app)
      await seal(app)
      const page = await app.firstWindow()
      await page.waitForLoadState('domcontentloaded')
      await act(page)
    } finally {
      await app.close()
    }
  }
  await run((page) => store(page, 'Claude', KEY))
  expect(await onDisk(userData)).toContain('claude')
  expect(await holding(userData, KEY)).toEqual([])
  await run(async (page) => {
    await show(page)
    await provider(page).selectOption('Claude')
    await expect(key(page)).toHaveAttribute('placeholder', STORED)
    await expectResult(page, 'Claude accepted the key.')
  })
  expect(fake.seen.at(-1)!.headers['authorization']).toBe(`Bearer ${KEY}`)
})

test('keeps a key over a restart with the real encryption of Windows', async ({
  userData,
  fake,
}) => {
  // Nothing is replaced: DPAPI seals. Elsewhere it would be a keyring of the user.
  test.skip(process.platform !== 'win32', 'the real encryption is used on Windows only')
  const run = async (act: (page: Page) => Promise<void>) => {
    const app = await launch(userData, {}, [hosts(fake.port)])
    try {
      await trust(app)
      const page = await app.firstWindow()
      await page.waitForLoadState('domcontentloaded')
      await act(page)
    } finally {
      await app.close()
    }
  }
  await run(async (page) => {
    await store(page, 'OpenAI', KEY)
    expect(await keys(page)).toEqual({ keys: ['openai'], memory: false })
  })
  expect(await onDisk(userData)).toContain('openai')
  expect(await holding(userData, KEY)).toEqual([])
  await run(async (page) => {
    await expect(page).toHaveTitle('Basira')
    expect(await keys(page)).toEqual({ keys: ['openai'], memory: false })
    await show(page)
    await expect(key(page)).toHaveAttribute('placeholder', STORED)
    await expectResult(page, 'OpenAI accepted the key.')
  })
  expect(fake.seen.at(-1)!.headers['authorization']).toBe(`Bearer ${KEY}`)
})

test('writes no key without a protected store, and says so', async ({ userData, fake }) => {
  // The real encryption here: --password-store=basic gives the basic_text backend.
  test.skip(process.platform !== 'linux', 'only Linux has such a backend')
  const run = async (act: (app: ElectronApplication, page: Page) => Promise<void>) => {
    const app = await launch(userData, {}, [hosts(fake.port)])
    try {
      await trust(app)
      const page = await app.firstWindow()
      await page.waitForLoadState('domcontentloaded')
      expect(await app.evaluate(({ safeStorage }) => safeStorage.getSelectedStorageBackend())).toBe(
        'basic_text',
      )
      await act(app, page)
    } finally {
      await app.close()
    }
  }
  await run(async (_app, page) => {
    await show(page)
    await expect(privacy(page)).toContainText(MEMORY)
    await expect(privacy(page)).not.toContainText('encrypted')
    await key(page).fill(KEY)
    await save(page)
    await show(page)
    await expect(key(page)).toHaveAttribute('placeholder', STORED)
    await expectResult(page, 'OpenAI accepted the key.')
    expect(await keys(page)).toEqual({ keys: ['openai'], memory: true })
  })
  expect(await holding(userData, KEY)).toEqual([])
  expect(['', '{}']).toContain(await onDisk(userData))
  await run(async (_app, page) => {
    expect((await keys(page)).keys).toEqual([])
  })
})

test('stays open once when a key cannot be sealed after all', async ({ app, page, userData }) => {
  await seal(app, { available: false })
  await show(page)
  await expect(privacy(page)).not.toContainText(MEMORY)
  await provider(page).selectOption('Gemini')
  await key(page).fill(KEY)
  await button(page, 'Save').click()
  await expect(privacy(page)).toContainText(MEMORY)
  await expect(provider(page)).toHaveValue('gemini')
  await expect(key(page)).toHaveValue('')
  await expect(key(page)).toHaveAttribute('placeholder', STORED)
  expect(await holding(userData, KEY)).toEqual([])
  await save(page)
})

test('stays open with the typed key when storing fails', async ({ app, page, userData }) => {
  await seal(app, { broken: true })
  await show(page)
  await provider(page).selectOption('Claude')
  await key(page).fill(KEY)
  await dialog(page).getByRole('tab', { name: 'Appearance' }).click()
  await dialog(page).getByLabel('Application theme:').selectOption('dark')
  await button(page, 'Save').click()
  await expect(alert(page)).toHaveText('The key could not be stored. Try again, or choose Cancel.')
  await expect(dialog(page).getByRole('tab', { name: 'AI providers' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await expect(key(page)).toBeFocused()
  await expect(key(page)).toHaveValue(KEY)
  // Nothing else was applied.
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  expect(await onDisk(userData)).toBe('')
  await seal(app)
  await save(page)
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  expect((await keys(page)).keys).toEqual(['claude'])
})

test('keeps the window while a key is being stored', async ({ app, page }) => {
  await app.evaluate(({ safeStorage }) => {
    const { encryptStringAsync } = safeStorage
    const waiting: (() => void)[] = []
    Object.assign(globalThis, { waiting })
    safeStorage.encryptStringAsync = async (text) => {
      await new Promise<void>((resolve) => waiting.push(resolve))
      return encryptStringAsync(text)
    }
  })
  const waiting = () =>
    app.evaluate(() => (globalThis as unknown as { waiting: unknown[] }).waiting.length)
  await show(page)
  await key(page).fill(KEY)
  await button(page, 'Save').click()
  await expect.poll(waiting).toBe(1)
  await button(page, 'Save').click()
  await page.keyboard.press('Escape')
  await button(page, 'Cancel').click()
  await button(page, 'Close dialog').click()
  await expect(dialog(page)).toBeVisible()
  expect(await waiting()).toBe(1)
  await app.evaluate(() => (globalThis as unknown as { waiting: (() => void)[] }).waiting[0]!())
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect((await keys(page)).keys).toEqual(['openai'])
})

test('is readable with its messages, and fits a narrow window', async ({ app, page }) => {
  await seal(app, { broken: true })
  await expect(page).toHaveTitle('Basira')
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]!.setContentSize(1024, 700),
  )
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(1024)
  for (const theme of ['light', 'dark']) {
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await show(page)
    await provider(page).selectOption('OpenRouter')
    await key(page).fill(KEY)
    await expectResult(page, 'OpenRouter accepted the key.')
    await button(page, 'Save').click()
    await expect(alert(page)).toBeVisible()
    expect(await page.evaluate(lowContrast), theme).toEqual([])
    const box = (await dialog(page).boundingBox())!
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.y + box.height).toBeLessThanOrEqual(700)
    // Nothing is cut off inside it.
    expect(
      await dialog(page).evaluate((element) => [
        element.scrollHeight - element.clientHeight,
        element.scrollWidth - element.clientWidth,
      ]),
    ).toEqual([0, 0])
    await page.keyboard.press('Escape')
    await page.keyboard.press('Control+Shift+L')
  }
})

test('takes a damaged file, or an entry it cannot open, as no key', async ({ page, userData }) => {
  await expect(page).toHaveTitle('Basira')
  for (const content of ['{', 'null', '{"openai":"AAAA","claude":7}']) {
    await writeFile(file(userData), content)
    expect((await keys(page)).keys, content).toEqual([])
    await show(page)
    await expect(key(page)).toHaveAttribute('placeholder', EMPTY)
    await expectResult(page, 'Enter an API key first.')
    await page.keyboard.press('Escape')
  }
  await store(page, 'Gemini', KEY)
  expect((await keys(page)).keys).toEqual(['gemini'])
})

test('refuses other callers and other arguments', async ({ app, page, userData }) => {
  await expect(page).toHaveTitle('Basira')
  const elsewhere = await serve((_request, response) => response.end('<title>x</title>'))
  try {
    const results = await app.evaluate(
      async ({ BrowserWindow }, { preload, url }) => {
        const attempt = (window: Electron.BrowserWindow, script: string) =>
          window.webContents.executeJavaScript(
            `${script}.then(() => 'answered', (error) => error.message.split(': ').pop())`,
          ) as Promise<string>
        // Another origin with the same preload.
        const other = new BrowserWindow({
          show: false,
          webPreferences: { preload, partition: 'other' },
        })
        await other.loadURL(url)
        // Our origin, but able to send anything.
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
              'providerKeys()',
              "saveKey('openai', 'k')",
              "removeKey('openai')",
              "testKey('openai', 'k')",
              'providerModels(true)',
            ].map((call) => attempt(other, `window.basira.${call}`)),
          ),
          refused: await Promise.all(
            [
              "'providers:keys', 'openai'",
              "'providers:save', 'openai'",
              "'providers:save', 'other', 'k'",
              "'providers:save', 'openai', ''",
              "'providers:save', 'openai', '  '",
              "'providers:save', 'openai', 'a\\nb'",
              "'providers:save', 'openai', 'é'",
              "'providers:save', 'openai', 'k'.repeat(513)",
              "'providers:save', 'openai', 7",
              "'providers:save', 'openai', ['k']",
              "'providers:save', 'openai', 'k', 'k'",
              "'providers:remove'",
              "'providers:remove', '__proto__'",
              "'providers:remove', 'openai', 'openai'",
              "'providers:test'",
              "'providers:test', 'other', 'k'",
              "'providers:test', 'openai', ''",
              "'providers:test', 'openai', 7",
              "'providers:test', 'openai', 'k', 'k'",
              "'providers:models'",
              "'providers:models', 'true'",
              "'providers:models', 1",
              "'providers:models', true, 'gpt-9-sol'",
            ].map(invoke),
          ),
          allowed: await invoke("'providers:save', 'openai', ' ' + 'k'.repeat(512) + ' '"),
        }
        other.destroy()
        raw.destroy()
        return results
      },
      { preload: join(appDir, 'out', 'preload', 'index.cjs'), url: elsewhere.url },
    )
    expect(results.other).toEqual(Array(5).fill('refused'))
    expect(results.refused).toEqual(Array(23).fill('refused'))
    expect(results.allowed).toBe('answered')
    const stored = JSON.parse(await onDisk(userData)) as { openai: string }
    expect(String(Buffer.from(stored.openai, 'base64'))).toBe(`sealed ${'k'.repeat(512)}`)
  } finally {
    elsewhere.close()
  }
})

test('lets only the key test reach a provider', async ({ app, page, fake }) => {
  await expect(page).toHaveTitle('Basira')
  const urls = endpoints.map(([, , host, path]) => `https://${host}${path}`)
  expect(
    await page.evaluate(
      (urls) =>
        Promise.all(urls.map((url) => fetch(url, { mode: 'no-cors' }).then(String, () => 'no'))),
      urls,
    ),
  ).toEqual(Array(4).fill('no'))
  const results = await app.evaluate(async ({ session }, urls) => {
    const attempt = (from: Electron.Session, url: string) =>
      from.fetch(url).then(
        (response) => String(response.status),
        (error: Error) => error.message,
      )
    return [
      await attempt(session.defaultSession, urls[0]!),
      await attempt(session.fromPartition('server'), urls[0]!),
      // The providers' session reaches nothing else, in the clear or on another port.
      await attempt(session.fromPartition('providers'), 'https://example.test/'),
      await attempt(session.fromPartition('providers'), 'http://api.openai.com/v1/models'),
      await attempt(session.fromPartition('providers'), 'https://api.openai.com:8443/v1/models'),
    ]
  }, urls)
  expect(results).toEqual(Array(5).fill('net::ERR_BLOCKED_BY_CLIENT'))
  expect([...fake.seen, ...fake.listed]).toEqual([])
})

test('sends the test through the fixed proxy, with no direct retry', async ({
  userData,
  fake,
}) => {
  const proxy = await serve()
  try {
    const app = await launch(userData, { HTTPS_PROXY: proxy.url }, [hosts(fake.port)])
    try {
      await trust(app)
      await seal(app)
      const page = await app.firstWindow()
      await page.waitForLoadState('domcontentloaded')
      await show(page)
      await key(page).fill(KEY)
      await expectResult(page, 'No answer from OpenAI. Check the network connection.')
    } finally {
      await app.close()
    }
    expect(proxy.tunnels).toEqual(['api.openai.com:443'])
    expect(fake.seen).toEqual([])
  } finally {
    proxy.close()
  }
})

test('puts no key in its output, the page, its storage or its title', async ({
  app,
  page,
  userData,
  fake,
}) => {
  let output = ''
  for (const stream of [app.process().stdout!, app.process().stderr!])
    stream.on('data', (chunk) => (output += String(chunk)))
  page.on('console', (message) => (output += message.text()))
  await show(page)
  await key(page).fill(KEY)
  for (const status of [200, 401, 500]) {
    fake.status = status
    await button(page, 'Test key').click()
    await expect(result(page)).toContainText('OpenAI')
    await expect(button(page, 'Test key')).toHaveAttribute('aria-disabled', 'false')
    await key(page).fill(`${KEY} `)
  }
  await seal(app, { broken: true })
  await button(page, 'Save').click()
  await expect(alert(page)).toBeVisible()
  // A refused call with the key in it: Electron reports the error of a handler.
  await page.evaluate(
    (key) => window.basira.saveKey('other' as 'openai', key).catch(() => {}),
    KEY,
  )
  await expect.poll(() => output).toContain('refused')
  await seal(app)
  await save(page)
  await show(page)
  await expectResult(page, 'OpenAI could not check the key. Try again later.')
  expect(output).not.toContain(KEY)
  expect(await page.title()).toBe('Basira')
  expect(await page.content()).not.toContain(KEY)
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(KEY)
  expect(await holding(userData, KEY)).toEqual([])
})

// The model lists (docs/slices/R5-3-model-updates.md).

type Id = (typeof endpoints)[number][0]
const hostOf = Object.fromEntries(endpoints.map(([id, , host]) => [id, host])) as Record<Id, string>
const image = { input_modalities: ['text', 'image'], output_modalities: ['text'] }

/** A list of usable models, as each provider writes it. */
const listOf: Record<Id, (ids: string[]) => object> = {
  openai: (ids) => ({ data: ids.map((id) => ({ id })) }),
  gemini: (ids) => ({
    models: ids.map((id) => ({
      name: `models/${id}`,
      supportedGenerationMethods: ['generateContent'],
    })),
  }),
  claude: (ids) => ({
    data: ids.map((id) => ({ id, capabilities: { image_input: { supported: true } } })),
    has_more: false,
  }),
  openrouter: (ids) => ({ data: ids.map((id) => ({ id, architecture: image })) }),
}

const reply =
  (body: unknown, status = 200): Answer =>
  (_url, response) =>
    void response
      .writeHead(status)
      .end(typeof body === 'string' ? body : JSON.stringify(body))
const offer = (fake: Fake, id: Id, ...ids: string[]) => {
  fake.lists[hostOf[id]] = reply(listOf[id](ids))
}

/** Stores a key as Save does, which asks for the list, and waits for it. */
async function addKey(page: Page, id: Id, value = KEY) {
  await page.evaluate(([id, value]) => window.basira.saveKey(id, value), [id, value] as const)
  return (await current(page))[id]
}

const modelsFile = (userData: string) => join(userData, 'provider-models.json')
type Stored = Record<Id, { at: number; models: Record<string, string>; others: string[] }>
const storedModels = async (userData: string) =>
  JSON.parse(await readFile(modelsFile(userData), 'utf8')) as Stored

/** Makes every stored list this old, in hours. Less than 0 is in the future. */
async function age(userData: string, hours: number) {
  const stored = await storedModels(userData)
  for (const entry of Object.values(stored))
    if (entry.at) entry.at = Date.now() - hours * 3_600_000
  await writeFile(modelsFile(userData), JSON.stringify(stored))
}

/** Lets the lists age past a day and waits for the new ones. */
async function nextDay(page: Page, userData: string, id: Id) {
  await age(userData, 25)
  return (await current(page))[id]
}

const chosen = (page: Page) => model(page).locator('option:checked')
const others = (page: Page) => model(page).locator('optgroup[label^="Also offered"] option')
const groups = (page: Page) =>
  model(page)
    .locator('optgroup')
    .evaluateAll((all) => all.map((group) => (group as HTMLOptGroupElement).label))
const NEWEST = 'Basira uses the newest version of the model you choose.'
const unchecked = (page: Page) =>
  dialog(page).getByText('Not checked by Basira: this model may not accept images.')
const gone = (page: Page) => dialog(page).getByText('does not list the model you chose now')

test('asks for each list with its key, after Save and when a day old', async ({
  page,
  userData,
  fake,
}) => {
  await page.getByRole('button', { name: 'Open the sample study' }).click()
  await prepared(page)
  for (const [id] of endpoints) offer(fake, id)
  // Without a key there is nothing to ask.
  await show(page)
  await current(page)
  expect([...fake.seen, ...fake.listed]).toEqual([])
  for (const [id, name] of endpoints) {
    await provider(page).selectOption(name)
    await key(page).fill(`${KEY}-${id}`)
  }
  await save(page)
  await current(page)

  const paths: Record<Id, string> = {
    openai: '/v1/models?limit=10000',
    gemini: '/v1beta/models?pageSize=1000',
    claude: '/v1/models?limit=1000',
    openrouter: '/api/v1/models',
  }
  const check = () => {
    expect(fake.listed.map(({ headers }) => headers.host).sort()).toEqual(
      Object.values(hostOf).sort(),
    )
    for (const { method, url, headers, body } of fake.listed) {
      const [id] = endpoints.find(([, , host]) => host === headers.host)!
      const secret = `${KEY}-${id}`
      expect([method, url, body]).toEqual(['GET', paths[id], ''])
      expect(headers['authorization']).toBe(id === 'gemini' ? undefined : `Bearer ${secret}`)
      expect(headers['x-goog-api-key']).toBe(id === 'gemini' ? secret : undefined)
      expect(headers['anthropic-version']).toBe(id === 'claude' ? '2026-10-21' : undefined)
      expect(headers['cookie']).toBeUndefined()
      expect(JSON.stringify(headers)).not.toMatch(/sample|synthetic|patient/i)
    }
    fake.listed.length = 0
  }
  check()
  // Not again within a day.
  // Not 0: the app's clock can be a little behind ours, and a time in the future is asked again.
  for (const hours of [1, 23]) {
    await age(userData, hours)
    await current(page)
    expect(fake.listed, `${hours} hours`).toEqual([])
  }
  // A day old, or a time in the future: opening Settings asks again.
  for (const hours of [25, -1]) {
    await age(userData, hours)
    await show(page)
    await expect.poll(() => fake.listed.length).toBe(4)
    await current(page)
    check()
    await page.keyboard.press('Escape')
  }
  // A new key is asked about although the list is fresh.
  await store(page, 'Claude', `${KEY}-claude`)
  await current(page)
  expect(fake.listed.map(({ headers }) => headers.host)).toEqual([hostOf.claude])
  expect(fake.seen).toEqual([])
})

test('asks nothing at the start, also with stored keys and an old list', async ({
  userData,
  fake,
}) => {
  // The key must be one that the application can open by itself, so the system's own sealing is
  // used here: never a keyring, since every launch has --password-store=basic.
  const run = async (act: (app: ElectronApplication, page: Page) => Promise<void>) => {
    const app = await launch(userData, {}, [hosts(fake.port)])
    try {
      const page = await app.firstWindow()
      await page.waitForLoadState('domcontentloaded')
      await act(app, page)
    } finally {
      await app.close()
    }
  }
  await run(async (app) => {
    const sealed = await app.evaluate(
      async ({ safeStorage }, key) =>
        (await safeStorage.encryptStringAsync(key)).toString('base64'),
      KEY,
    )
    await writeFile(file(userData), JSON.stringify({ openai: sealed }))
  })
  await writeFile(modelsFile(userData), '{}')
  await run(async (_app, page) => {
    await page.getByRole('button', { name: 'Open the sample study' }).click()
    await prepared(page)
    expect(fake.connections).toBe(0)
    // The key does open: asked now, the list is fetched.
    expect((await keys(page)).keys).toEqual(['openai'])
    await current(page)
    expect(fake.connections).toBeGreaterThan(0)
  })
})

test('uses the newest version of the chosen line, and keeps the choice', async ({
  page,
  userData,
  fake,
}) => {
  offer(fake, 'openai', 'gpt-6.9-sol', 'gpt-6.10-sol', 'gpt-6.3-astra', 'gpt-6.1-sol', 'gpt-7-sol-preview', 'gpt-7-sol-2026-12-01', 'gpt-7-sol-latest', 'ft:gpt-7-sol', 'gpt-7-sol:free', 'gpt-7-sol-audio', 'gpt-7-sol-pro')
  await addKey(page, 'openai')
  await show(page)
  await model(page).selectOption('sol')
  await expect(chosen(page)).toHaveText('GPT-6.10 Sol')
  await expect(modelId(page)).toHaveText('gpt-6.10-sol')
  await expect(dialog(page).getByText(NEWEST)).toBeVisible()
  // Besides the built-in ones: the versions of the list, and of the variants only the other
  // family, the snapshot that has no base and the preview.
  await expect(others(page)).toHaveText([
    'gpt-6.9-sol',
    'gpt-6.10-sol',
    'gpt-7-sol-2026-12-01',
    'gpt-7-sol-pro',
    'gpt-7-sol-preview (preview)',
  ])
  await save(page)

  // An older one than the built-in wins too: the key may not have the newer.
  offer(fake, 'openai', 'gpt-6-sol')
  expect((await nextDay(page, userData, 'openai'))['sol']).toBe('gpt-6-sol')
  await show(page)
  await expect(model(page)).toHaveValue('sol')
  await expect(chosen(page)).toHaveText('GPT-6 Sol')
  await page.keyboard.press('Escape')

  // A list without the line keeps what it had; a line never listed keeps the built-in one.
  offer(fake, 'openai', 'gpt-6-luna')
  expect(await nextDay(page, userData, 'openai')).toEqual({
    astra: 'gpt-6.3-astra',
    sol: 'gpt-6-sol',
    luna: 'gpt-6-luna',
  })
})

test('takes only models that read images and write text, where the list says', async ({
  page,
  fake,
}) => {
  const claude = (id: string, supported: unknown) => ({
    id,
    capabilities: supported === null ? null : { image_input: { supported } },
  })
  fake.lists[hostOf.claude] = reply({
    data: [
      claude('claude-sonnet-6', false),
      claude('claude-sonnet-7', null),
      claude('claude-sonnet-8', 'true'),
      claude('claude-sonnet-20260101', true),
      claude('claude-sonnet-5-7-20261201', true),
      claude('claude-opus-6', true),
      claude('claude-fable-5-2', true),
      claude('claude-text-1', false),
      claude('claude-nova-1', true),
    ],
  })
  expect(await addKey(page, 'claude')).toEqual({
    sonnet: 'claude-sonnet-5-6',
    opus: 'claude-opus-6',
    haiku: 'claude-haiku-5-5',
    '+claude-fable-%': 'claude-fable-5-2',
    '+claude-nova-%': 'claude-nova-1',
    // One model each: snapshots with no base in the list, and the version of a line.
    '@claude-opus-6': 'claude-opus-6',
    '@claude-sonnet-20260101': 'claude-sonnet-20260101',
    '@claude-sonnet-5-7-20261201': 'claude-sonnet-5-7-20261201',
  })
  const routed = (id: string, input: string[], output: string[]) => ({
    id,
    architecture: { input_modalities: input, output_modalities: output },
  })
  fake.lists[hostOf.openrouter] = reply({
    data: [
      routed('openai/gpt-7-sol', ['text'], ['text']),
      routed('google/gemini-9-flash', ['text', 'image'], ['text', 'image']),
      routed('anthropic/claude-sonnet-6', ['text', 'image'], ['text']),
      routed('maker/words-1', ['text'], ['text']),
      routed('maker/painter-1', ['text', 'image'], ['image']),
      routed('maker/seer-2', ['text', 'image'], ['text']),
      routed('maker/seer-2:free', ['text', 'image'], ['text']),
      routed('maker/seer-1', ['text', 'image'], ['text']),
      routed('maker/deaf-1', ['text'], ['text']),
    ],
  })
  expect(await addKey(page, 'openrouter')).toEqual({
    'gpt-sol': 'openai/gpt-6.2-sol',
    'claude-sonnet': 'anthropic/claude-sonnet-6',
    'gemini-flash': 'google/gemini-3.8-flash',
    '+maker/seer-%': 'maker/seer-2',
    '@anthropic/claude-sonnet-6': 'anthropic/claude-sonnet-6',
    '@maker/seer-1': 'maker/seer-1',
  })
  fake.lists[hostOf.gemini] = reply({
    models: [
      { name: 'models/gemini-9-flash', supportedGenerationMethods: ['embedContent'] },
      { name: 'models/gemini-9-carbon' },
      { name: 'models/gemini-5-flash-lite', supportedGenerationMethods: ['generateContent'] },
    ],
  })
  expect(await addKey(page, 'gemini')).toEqual({
    flash: 'gemini-3.8-flash',
    carbon: 'gemini-4-carbon',
    'flash-lite': 'gemini-5-flash-lite',
    '@gemini-5-flash-lite': 'gemini-5-flash-lite',
  })
  // Claude's and OpenRouter's lists say it, so no line about it, also for another family.
  await show(page)
  await provider(page).selectOption('Claude')
  await model(page).selectOption({ label: 'claude-nova-1' })
  await expect(unchecked(page)).toHaveCount(0)
})

test('offers a new family, follows its versions and says when it has gone', async ({
  page,
  userData,
  fake,
}) => {
  offer(fake, 'gemini', 'gemini-4-quartz', 'gemma-4-31b-it', 'gemini-embedding-2', 'gemini-3.8-flash')
  await addKey(page, 'gemini')
  await show(page)
  await provider(page).selectOption('Gemini')
  // Ours first and selected; a new family is never selected by itself.
  await expect(newestOf(page)).toHaveText([
    'Gemini 3.8 Flash (recommended)',
    'Gemini 4 Carbon',
    'Gemini 3.5 Flash-Lite',
  ])
  await expect(others(page)).toHaveText(['gemini-4-quartz', 'gemma-4-31b-it'])
  expect(await groups(page)).toEqual(['Always the newest', 'All versions', 'Also offered by Gemini'])
  await expect(model(page)).toHaveValue('flash')
  await expect(unchecked(page)).toHaveCount(0)
  await model(page).selectOption({ label: 'gemini-4-quartz' })
  await expect(modelId(page)).toHaveText('gemini-4-quartz')
  await expect(unchecked(page)).toBeVisible()
  await save(page)

  offer(fake, 'gemini', 'gemini-4-quartz', 'gemini-4.10-quartz', 'gemini-4.9-quartz')
  await nextDay(page, userData, 'gemini')
  await show(page)
  await expect(model(page)).toHaveValue('+gemini-%-quartz')
  await expect(modelId(page)).toHaveText('gemini-4.10-quartz')
  await expect(gone(page)).toHaveCount(0)
  await page.keyboard.press('Escape')

  offer(fake, 'gemini', 'gemini-3.8-flash')
  await nextDay(page, userData, 'gemini')
  await show(page)
  await expect(model(page)).toHaveValue('flash')
  await expect(modelId(page)).toHaveText('gemini-3.8-flash')
  await expect(gone(page)).toHaveText(
    'Gemini does not list the model you chose now. Basira uses Gemini 3.8 Flash (recommended).',
  )
  await expect(unchecked(page)).toHaveCount(0)
  expect(await groups(page)).toEqual(['Always the newest', 'All versions'])
  // Saving something else does not lose the choice: it is used again when it comes back.
  await save(page)
  offer(fake, 'gemini', 'gemini-5-quartz')
  await nextDay(page, userData, 'gemini')
  await show(page)
  await expect(modelId(page)).toHaveText('gemini-5-quartz')
  await expect(gone(page)).toHaveCount(0)
  await page.keyboard.press('Escape')
  // With no list at all it is not offered either.
  await writeFile(modelsFile(userData), '{')
  offer(fake, 'gemini')
  fake.lists[hostOf.gemini] = reply('', 500)
  await show(page)
  await expect(gone(page)).toBeVisible()
  await expect(model(page)).toHaveValue('flash')
})

test('follows the pages of a list, five at most', async ({ page, fake }) => {
  const asked: string[] = []
  const pages = (id: Id, answer: (url: URL, n: number) => object) => {
    fake.lists[hostOf[id]] = (url, response) => {
      asked.push(url.search)
      reply(answer(url, asked.length))(url, response)
    }
  }
  pages('claude', (_url, n) => ({
    ...listOf.claude([`claude-opus-${n + 5}`]),
    has_more: n < 2,
    last_id: `claude-opus-${n + 5}`,
  }))
  expect((await addKey(page, 'claude'))['opus']).toBe('claude-opus-7')
  expect(asked.splice(0)).toEqual(['?limit=1000', '?limit=1000&after_id=claude-opus-6'])

  pages('openai', (_url, n) => ({
    ...listOf.openai([`gpt-${n + 6}-sol`]),
    has_more: n < 2,
    last_id: 'a b&limit=1',
  }))
  expect((await addKey(page, 'openai'))['sol']).toBe('gpt-8-sol')
  expect(asked.splice(0)).toEqual(['?limit=10000', '?limit=10000&after=a+b%26limit%3D1'])

  // A provider that never ends is left after five pages, with what they held.
  pages('gemini', (_url, n) => ({
    ...listOf.gemini([`gemini-${n + 4}-flash`]),
    nextPageToken: `page${n}`,
  }))
  expect((await addKey(page, 'gemini'))['flash']).toBe('gemini-9-flash')
  expect(asked.splice(0)).toHaveLength(5)

  // OpenRouter gives an address: only further pages of the same list are followed.
  for (const [next, requests] of [
    ['/api/v1/models?offset=1', 2],
    ['https://api.openai.com/v1/models?limit=10000', 1],
    ['/api/v1/key?x=1', 1],
    ['https://example.test/api/v1/models?offset=1', 1],
  ] as const) {
    fake.listed.length = 0
    fake.lists[hostOf.openrouter] = (url, response) =>
      reply({
        ...listOf.openrouter([url.search ? 'openai/gpt-9-sol' : 'openai/gpt-8-sol']),
        links: { next: url.search ? null : next },
      })(url, response)
    expect((await addKey(page, 'openrouter'))['gpt-sol'], next).toBe(
      `openai/gpt-${7 + requests}-sol`,
    )
    expect(fake.listed, next).toHaveLength(requests)
    expect(fake.seen).toEqual([])
  }
})

test('keeps the last good list through every failure, and says nothing', async ({
  page,
  userData,
  fake,
}) => {
  offer(fake, 'openai', 'gpt-7-sol', 'gpt-7-nova')
  const good = await addKey(page, 'openai')
  expect(good).toMatchObject({ sol: 'gpt-7-sol', '+gpt-%-nova': 'gpt-7-nova' })
  const better = JSON.stringify(listOf.openai(['gpt-9-sol']))
  const failures: [string, Answer][] = [
    ['an error', reply(better, 500)],
    ['a refused key', reply(better, 401)],
    ['no JSON', reply('<html>')],
    ['half an answer', reply(better.slice(0, -2))],
    ['null', reply('null')],
    ['no list', reply({ data: 'gpt-9-sol' })],
    ['too large', reply(`${better.slice(0, -1)},"x":"${'a'.repeat(9 * 1024 * 1024)}"}`)],
    [
      'a redirect',
      (_url, response) =>
        void response.writeHead(302, { location: '/v1/models?limit=2' }).end(),
    ],
    ['no connection', (_url, response) => void response.destroy()],
    // Ten seconds.
    ['no answer', () => {}],
  ]
  for (const [what, answer] of failures) {
    fake.lists[hostOf.openai] = answer
    fake.listed.length = 0
    expect(await nextDay(page, userData, 'openai'), what).toEqual(good)
    // Chromium itself sends a GET again when a connection it had open is reset.
    if (what !== 'no connection') expect(fake.listed, what).toHaveLength(1)
  }
  await show(page)
  await expect(dialog(page).getByRole('alert')).toHaveCount(0)
  await expect(result(page)).toHaveText('')
  await expect(others(page)).toHaveText(['gpt-7-nova', 'gpt-7-sol'])
  await expect(versionsOf(page)).toHaveCount(19)
})

test('takes no id but its own kind from a provider, and no name', async ({
  page,
  userData,
  fake,
}) => {
  const long = `maker/${'a'.repeat(120)}-1`
  fake.lists[hostOf.openrouter] = reply({
    data: [
      '<img src=x onerror=alert(1)>',
      'maker/two words-1',
      'maker/line\nbreak-1',
      'maker/é-1',
      `${long}0`,
      7,
      null,
      { toString: 'x' },
      '__proto__',
      long,
    ].map((id) => ({ id, name: 'HOSTILE', display_name: 'HOSTILE', architecture: image })),
  })
  const models = await addKey(page, 'openrouter')
  expect(long).toHaveLength(128)
  expect(Object.keys(models).filter((line) => line.startsWith('+'))).toEqual([
    '+__proto__',
    `+${long.slice(0, -1)}%`,
  ])
  expect((await storedModels(userData)).openrouter.others).toEqual(['__proto__', long])
  // More families than are offered are cut.
  // Names of letters only: a number of four digits would be a snapshot.
  const letters = (i: number) => [i % 26, Math.floor(i / 26) % 26, Math.floor(i / 676)]
  const many = Array.from(
    { length: 1100 },
    (_, i) => `maker/q${String.fromCharCode(...letters(i).map((n) => 97 + n))}q-1`,
  )
  offer(fake, 'openrouter', ...many)
  expect(Object.keys(await addKey(page, 'openrouter'))).toHaveLength(3 + 1000)
  await show(page)
  await provider(page).selectOption('OpenRouter')
  await expect(dialog(page)).not.toContainText('HOSTILE')
})

test('reads a damaged or changed list file as no list', async ({ page, userData, fake }) => {
  await expect(page).toHaveTitle('Basira')
  const builtIn = { astra: 'gpt-6.3-astra', sol: 'gpt-6.2-sol', luna: 'gpt-6-luna' }
  for (const content of [
    '{',
    'null',
    '7',
    '{"openai":{"at":"now","models":[],"others":7}}',
    '{"openai":{"at":1,"models":{"sol":"claude-sonnet-9","astra":7},"others":["<b>",7,"a b"]}}',
  ]) {
    await writeFile(modelsFile(userData), content)
    expect((await current(page)).openai, content).toEqual(builtIn)
  }
  // The next list repairs it.
  offer(fake, 'openai', 'gpt-7-sol')
  await writeFile(modelsFile(userData), '{')
  expect(await addKey(page, 'openai')).toEqual({
    ...builtIn,
    sol: 'gpt-7-sol',
    '@gpt-7-sol': 'gpt-7-sol',
  })
  expect((await storedModels(userData)).openai.models).toEqual({ sol: 'gpt-7-sol' })
})

test('shows the last good list after a restart without a network', async ({ userData, fake }) => {
  const run = async (args: string[], act: (page: Page) => Promise<void>) => {
    const app = await launch(userData, {}, args)
    try {
      await trust(app)
      await seal(app)
      const page = await app.firstWindow()
      await page.waitForLoadState('domcontentloaded')
      await act(page)
    } finally {
      await app.close()
    }
  }
  offer(fake, 'claude', 'claude-sonnet-6-1')
  await run([hosts(fake.port)], async (page) => void (await addKey(page, 'claude')))
  await age(userData, 100)
  // No name resolves now.
  await run([], async (page) => {
    expect((await current(page)).claude['sonnet']).toBe('claude-sonnet-6-1')
    await show(page)
    await provider(page).selectOption('Claude')
    await expect(chosen(page)).toHaveText('Claude Sonnet 6.1 (recommended)')
  })
})

test('reads the exact model of the release before as its line', async ({ page }) => {
  await expect(page).toHaveTitle('Basira')
  await page.evaluate(() =>
    localStorage.setItem(
      'settings',
      JSON.stringify({
        provider: 'claude',
        models: { openai: 'gpt-6.2-sol', claude: 'claude-opus-5-6', gemini: 'something-else' },
      }),
    ),
  )
  await page.reload()
  await show(page)
  await expect(model(page)).toHaveValue('opus')
  await expect(chosen(page)).toHaveText('Claude Opus 5.6')
  await provider(page).selectOption('OpenAI')
  await expect(model(page)).toHaveValue('sol')
  await provider(page).selectOption('Gemini')
  await expect(model(page)).toHaveValue('flash')
  await expect(gone(page)).toHaveCount(0)
})

// An open list is a window of its own, which any app that another test starts would close: the
// test that holds one open runs on a screen of its own.
const onOwnScreen = test.extend({
  // Playwright requires a destructuring pattern, even an empty one.
  // eslint-disable-next-line no-empty-pattern
  env: async ({}, use) => {
    if (process.platform !== 'linux') return use({})
    // It writes the number of the display it took to the fourth pipe.
    const server = spawn('Xvfb', ['-displayfd', '3', '-nolisten', 'tcp'], {
      stdio: ['ignore', 'ignore', 'ignore', 'pipe'],
    })
    const [number] = (await Promise.race([
      once(server.stdio[3]!, 'data'),
      once(server, 'exit').then(() => Promise.reject(new Error('Xvfb did not start'))),
    ])) as [Buffer]
    await use({ DISPLAY: `:${String(number).trim()}` })
    server.kill()
  },
})

onOwnScreen('takes a list that arrives late without touching what the user does', async ({
  page,
  userData,
  fake,
}) => {
  offer(fake, 'openai', 'gpt-7-sol')
  await addKey(page, 'openai')
  const held: ServerResponse[] = []
  fake.lists[hostOf.openai] = (_url, response) => void held.push(response)
  const arrive = (id: string) => held.pop()!.end(JSON.stringify(listOf.openai([id])))
  const open = () => model(page).evaluate((element) => element.matches(':open'))
  await age(userData, 25)
  await show(page)
  await expect.poll(() => held.length).toBe(1)
  // What is known shows at once.
  await model(page).selectOption('sol')
  await expect(chosen(page)).toHaveText('GPT-7 Sol')
  await key(page).fill('typed')
  await model(page).focus()
  await model(page).click()
  await expect.poll(open).toBe(true)
  arrive('gpt-8-sol')
  await expect(modelId(page)).toHaveText('gpt-8-sol')
  expect(await open()).toBe(true)
  await page.keyboard.press('Escape')
  await expect(model(page)).toBeFocused()
  await expect(model(page)).toHaveValue('sol')
  await expect(key(page)).toHaveValue('typed')
  await page.keyboard.press('Escape')

  // The window is closed before the list arrives.
  await age(userData, 25)
  await show(page)
  await expect.poll(() => held.length).toBe(1)
  await page.keyboard.press('Escape')
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  arrive('gpt-9-sol')
  expect((await current(page)).openai['sol']).toBe('gpt-9-sol')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await show(page)
  await model(page).selectOption('sol')
  await expect(modelId(page)).toHaveText('gpt-9-sol')
  expect(errors).toEqual([])
})

test('asks once more for a key saved while a list is on its way', async ({ page, fake }) => {
  const held: ServerResponse[] = []
  fake.lists[hostOf.openai] = (_url, response) => void held.push(response)
  const add = (value: string) =>
    page.evaluate((value) => window.basira.saveKey('openai', value), value)
  await add(`${KEY}-old`)
  await expect.poll(() => held.length).toBe(1)
  // Opening the window meanwhile starts no second fetch.
  const opened = [current(page), current(page)]
  await add(`${KEY}-new`)
  // One at a time: the second waits for the first.
  const done = current(page)
  held[0]!.end(JSON.stringify(listOf.openai(['gpt-7-sol'])))
  await expect.poll(() => held.length).toBe(2)
  held[1]!.end(JSON.stringify(listOf.openai(['gpt-8-sol'])))
  await Promise.all([done, ...opened])
  expect(fake.listed.map(({ headers }) => headers['authorization'])).toEqual([
    `Bearer ${KEY}-old`,
    `Bearer ${KEY}-new`,
  ])
  expect((await current(page)).openai['sol']).toBe('gpt-8-sol')
})

test('works by the keyboard and fits 1024 pixels with the longest ids', async ({
  app,
  page,
  fake,
}) => {
  const long = `maker/${'w'.repeat(120)}-1`
  offer(fake, 'openrouter', long)
  await addKey(page, 'openrouter')
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]!.setContentSize(1024, 700),
  )
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(1024)
  await show(page)
  await provider(page).selectOption('OpenRouter')
  await model(page).focus()
  await page.keyboard.press('End')
  await expect(model(page)).toHaveValue(`+${long.slice(0, -1)}%`)
  await expect(modelId(page)).toHaveText(long)
  expect(
    await dialog(page).evaluate((element) => [
      element.scrollHeight - element.clientHeight,
      element.scrollWidth - element.clientWidth,
    ]),
  ).toEqual([0, 0])
  const box = (await dialog(page).boundingBox())!
  const select = (await model(page).boundingBox())!
  expect(select.x + select.width).toBeLessThanOrEqual(box.x + box.width)
  expect(await page.evaluate(lowContrast)).toEqual([])
  await page.keyboard.press('Home')
  await expect(model(page)).toHaveValue('gpt-sol')
})

// Every model (docs/slices/R5-5-all-models.md).

const VERSIONS = {
  OpenAI: [
    'GPT-6.3 Astra (most capable)',
    'GPT-6.2 Astra',
    'GPT-6.2 Sol',
    'GPT-6.1 Terra (fast)',
    'GPT-6.1 Sol',
    'GPT-6 Luna (most efficient)',
    'GPT-6 Sol',
    'GPT-6 Astra',
    'GPT-5.6 Sol',
    'GPT-5.6 Terra',
    'GPT-5.6 Luna',
    'GPT-5.5',
    'GPT-5.5 Pro',
    'GPT-5.4 mini',
    'GPT-5.4',
    'GPT-5.4 Pro',
    'GPT-5.2',
    'GPT-5.2 Pro',
    'GPT-4.1',
  ],
  Gemini: [
    'Gemini Helium',
    'Gemini 4 Neon',
    'Gemini 4 Hydrogen',
    'Gemini 4 Carbon (most capable)',
    'Gemini 3.8 Flash',
    'Gemini 3.6 Flash',
    'Gemini 3.5 Flash-Lite (fastest)',
    'Gemini 3.1 Flash-Lite',
    'Gemini 3.1 Pro (preview)',
    'Gemini 3 Flash (preview)',
    'Gemini 2.5 Flash-Lite',
  ],
  Claude: [
    'Claude Opus 5.6',
    'Claude Sonnet 5.6',
    'Claude Fable 5.2',
    'Claude Haiku 5.5 (fastest)',
    'Claude Sonnet 5.5',
    'Claude Opus 5.5',
    'Claude Fable 5.1',
    'Claude Opus 5',
    'Claude Sonnet 5',
    'Claude Fable 5',
    'Claude Opus 4.8',
    'Claude Opus 4.7',
    'Claude Sonnet 4.6',
    'Claude Opus 4.6',
    'Claude Haiku 4.5',
  ],
}
const RECORDED_ROUTED = [
  'GPT-6.2 Sol', 'GPT-6.2 Astra', 'GPT-6.2 Sol Pro', 'Claude Sonnet 5.5', 'Claude Opus 5.5',
  'Claude Fable 5.2', 'Claude Haiku 5.5', 'Gemini 4 Neon', 'Gemini 4 Hydrogen', 'Gemini 3.6 Flash',
  'Grok 4.7', 'Qwen4 Max', 'Qwen3.8 Flash', 'Kimi K3.1 Pro', 'Mistral Large 4', 'GLM 5.3 Flash',
  'DeepSeek V4.1 Flash', 'Llama 4 Maverick',
]

test('offers every built-in model without a key, chosen by the keyboard and kept', async ({
  page,
  fake,
}) => {
  await show(page)
  for (const [name, versions] of Object.entries(VERSIONS)) {
    await provider(page).selectOption(name)
    await expect(versionsOf(page), name).toHaveText(versions)
    expect(await groups(page)).toEqual(['Always the newest', 'All versions'])
  }
  await provider(page).selectOption('OpenRouter')
  await expect(versionsOf(page)).toHaveCount(201)
  const routed = await versionsOf(page).allTextContents()
  expect(routed).toEqual(
    expect.arrayContaining(RECORDED_ROUTED.map((name) => `${name} (OpenRouter)`)),
  )

  // The keyboard alone: the last entry of the long list, then one step up.
  await model(page).focus()
  await page.keyboard.press('End')
  await expect(chosen(page)).toHaveText(routed.at(-1)!)
  await page.keyboard.press('ArrowUp')
  await expect(chosen(page)).toHaveText(routed.at(-2)!)
  // A version stays: there is no newest one to follow.
  await expect(dialog(page).getByText(NEWEST)).toHaveCount(0)
  await expect(unchecked(page)).toHaveCount(0)
  await provider(page).selectOption('OpenAI')
  await model(page).selectOption({ label: 'GPT-5.5' })
  await expect(modelId(page)).toHaveText('gpt-5.5')
  await save(page)
  await page.reload()
  await show(page)
  await expect(model(page)).toHaveValue('@gpt-5.5')
  await expect(chosen(page)).toHaveText('GPT-5.5')
  await expect(gone(page)).toHaveCount(0)
  expect(fake.connections).toBe(0)
})

test('offers every model of a key list, and a chosen one stays as it is', async ({
  page,
  userData,
  fake,
}) => {
  const list = [
    'gpt-5.5',
    'gpt-5.5-2026-04-23',
    'gpt-5.1',
    'gpt-5.1-2025-11-13',
    'gpt-4o-2024-05-13',
    'gpt-8-sol-preview',
    'gpt-4o-mini',
    'chatgpt-4o-latest',
    'gpt-image-2',
    'o3',
    'o4',
  ]
  offer(fake, 'openai', ...list)
  await addKey(page, 'openai')
  await show(page)
  await expect(others(page)).toHaveText([
    'gpt-4o-2024-05-13',
    'gpt-4o-mini',
    'gpt-5.1',
    'o3',
    'o4',
    'gpt-8-sol-preview (preview)',
  ])
  await expect(versionsOf(page)).toHaveCount(19)
  await model(page).selectOption({ label: 'o3' })
  await expect(modelId(page)).toHaveText('o3')
  await expect(unchecked(page)).toBeVisible()
  await expect(dialog(page).getByText(NEWEST)).toHaveCount(0)
  await save(page)

  // A newer one does not move the choice; one that leaves the list is said to be gone.
  offer(fake, 'openai', ...list, 'o5')
  await nextDay(page, userData, 'openai')
  await show(page)
  await expect(model(page)).toHaveValue('@o3')
  await expect(modelId(page)).toHaveText('o3')
  await page.keyboard.press('Escape')
  // Also when it becomes the newest of its family, and is listed as that: it still does not move.
  offer(fake, 'openai', 'gpt-5.5', 'o3')
  await nextDay(page, userData, 'openai')
  await show(page)
  await expect(chosen(page)).toHaveText('o3')
  await expect(gone(page)).toHaveCount(0)
  await expect(dialog(page).getByText(NEWEST)).toHaveCount(0)
  await page.keyboard.press('Escape')
  offer(fake, 'openai', 'gpt-5.5')
  await nextDay(page, userData, 'openai')
  await show(page)
  await expect(gone(page)).toBeVisible()
  await expect(model(page)).toHaveValue('astra')
  await expect(dialog(page).getByText(NEWEST)).toBeVisible()
})

test('stays usable with hundreds of models in a list', async ({ app, page, fake }) => {
  const many = Array.from({ length: 600 }, (_, i) => `maker/seer-${i + 1}`)
  offer(fake, 'openrouter', ...many)
  await addKey(page, 'openrouter')
  await resize(app, page, 1024, 700)
  await show(page)
  await provider(page).selectOption('OpenRouter')
  await expect(others(page)).toHaveCount(600)
  await model(page).focus()
  await page.keyboard.press('End')
  await expect(modelId(page)).toHaveText('maker/seer-600')
  await expect(dialog(page).getByText(NEWEST)).toBeVisible()
  await page.keyboard.press('ArrowUp')
  await expect(modelId(page)).toHaveText('maker/seer-599')
  await expect(model(page)).toHaveValue('@maker/seer-599')
  expect(
    await dialog(page).evaluate((element) => [
      element.scrollHeight - element.clientHeight,
      element.scrollWidth - element.clientWidth,
    ]),
  ).toEqual([0, 0])
  await expect(button(page, 'Save')).toBeInViewport({ ratio: 1 })
})

test('keeps a choice of the release before after the update', async ({ page, userData, fake }) => {
  // What that release left: its choices and, of each family, the newest id.
  await page.evaluate(() =>
    localStorage.setItem(
      'settings',
      JSON.stringify({
        provider: 'claude',
        models: { openai: 'sol', claude: '+claude-fable-%', gemini: 'gemini-4-carbon' },
      }),
    ),
  )
  await writeFile(
    modelsFile(userData),
    JSON.stringify({
      claude: { at: Date.now(), models: {}, others: ['claude-fable-5-2'] },
    }),
  )
  await page.reload()
  await show(page)
  // The family's newest model is built in: it is shown there, and still follows the family.
  await expect(chosen(page)).toHaveText('Claude Fable 5.2')
  await expect(modelId(page)).toHaveText('claude-fable-5-2')
  await expect(dialog(page).getByText(NEWEST)).toBeVisible()
  await expect(gone(page)).toHaveCount(0)
  await expect(others(page)).toHaveCount(0)
  await provider(page).selectOption('OpenAI')
  await expect(model(page)).toHaveValue('sol')
  await provider(page).selectOption('Gemini')
  await expect(model(page)).toHaveValue('carbon')
  await provider(page).selectOption('Claude')
  await save(page)

  offer(fake, 'claude', 'claude-fable-5-2', 'claude-fable-5-3')
  await addKey(page, 'claude')
  await show(page)
  await expect(model(page)).toHaveValue('+claude-fable-%')
  await expect(modelId(page)).toHaveText('claude-fable-5-3')
  await expect(chosen(page)).toHaveText('claude-fable-5-3')
})

// Custom models (docs/slices/R5-2-custom-models.md).

const panel = (page: Page) => dialog(page).getByRole('tabpanel', { name: 'Custom models' })
const form = (page: Page) => page.getByRole('dialog', { name: /^(Add|Edit) custom model$/ })
const inForm = (page: Page, name: string) =>
  form(page).getByRole('button', { name, exact: true })
const nameField = (page: Page) => form(page).getByLabel('Display name:')
const idField = (page: Page) => form(page).getByLabel('Model ID:')
const providerField = (page: Page) => form(page).getByLabel('Provider:')
const addButton = (page: Page) => button(page, 'Add custom model')
const rows = (page: Page) => panel(page).locator('tbody tr')
const cells = (page: Page) =>
  rows(page).evaluateAll((all) =>
    all.map((row) => [...row.querySelectorAll('td')].slice(0, 3).map((cell) => cell.textContent)),
  )
const tab = (page: Page, name: string) => dialog(page).getByRole('tab', { name })

async function showCustom(page: Page) {
  await show(page)
  await dialog(page).getByRole('checkbox', { name: 'Show advanced settings' }).check()
  await tab(page, 'Custom models').click()
}

async function fill(page: Page, name: string, id: string, provider = 'OpenAI') {
  await nameField(page).fill(name)
  await idField(page).fill(id)
  await providerField(page).selectOption(provider)
}

async function add(page: Page, name: string, id: string, provider = 'OpenAI') {
  await addButton(page).click()
  await fill(page, name, id, provider)
  await inForm(page, 'Add model').click()
  await expect(form(page)).toHaveCount(0)
}

/** The AI providers tab's choice for a provider; chooses first when a name is given. */
async function choice(page: Page, name: string, pick?: string) {
  await tab(page, 'AI providers').click()
  await provider(page).selectOption(name)
  if (pick) await model(page).selectOption({ label: pick })
  const id = await modelId(page).textContent()
  await tab(page, 'Custom models').click()
  return id
}

test('adds a custom model in a second window, as recorded, by the keyboard alone', async ({
  page,
}) => {
  await show(page)
  await dialog(page).getByRole('checkbox', { name: 'Show advanced settings' }).check()
  await expect(dialog(page).getByRole('tab')).toHaveText([
    'AI providers',
    'Custom models',
    'Analysis',
    'Viewer',
    'Summary',
    'Appearance',
  ])
  await tab(page, 'AI providers').focus()
  await page.keyboard.press('ArrowRight')
  await expect(panel(page)).toContainText(
    'Add models that are not in the built-in catalog. Each model appears immediately under the ' +
      'provider selected here. For OpenRouter, use the full model path ' +
      "(e.g., 'anthropic/claude-sonnet-5.6').",
  )
  await expect(panel(page).getByRole('columnheader')).toHaveText([
    'Display name',
    'Model ID',
    'Provider',
    'Actions',
  ])
  await expect(rows(page)).toHaveCount(0)
  await page.keyboard.press('Tab')
  await expect(panel(page).getByRole('group', { name: 'Custom models' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(addButton(page)).toBeFocused()

  await page.keyboard.press('Enter')
  await expect(form(page)).toHaveAccessibleName('Add custom model')
  await expect(nameField(page)).toBeFocused()
  await expect(form(page)).toContainText(
    'Add a custom model by providing its display name and API model ID. For OpenRouter, use ' +
      "the full path (e.g., 'anthropic/claude-sonnet-5.6').",
  )
  await expect(nameField(page)).toHaveAttribute('placeholder', 'e.g., My Custom Model')
  await expect(idField(page)).toHaveAttribute('placeholder', 'e.g., gpt-6.2-sol')
  await expect(providerField(page)).toHaveValue('openai')
  await expect(providerField(page).locator('option')).toHaveText([
    'OpenAI',
    'Gemini',
    'Claude',
    'OpenRouter',
  ])
  await expect(form(page).getByRole('group', { name: 'Model ID examples' }).locator('li')).toHaveText(
    [
      'OpenAI: gpt-6.3-astra, gpt-6.2-sol',
      'Gemini: gemini-3.8-flash, gemini-4-carbon',
      'Claude: claude-sonnet-5-6, claude-opus-5-6',
      'OpenRouter: openai/gpt-6.2-sol, anthropic/claude-sonnet-5.6',
    ],
  )
  for (const next of [
    idField(page),
    providerField(page),
    inForm(page, 'Cancel'),
    inForm(page, 'Add model'),
  ]) {
    await page.keyboard.press('Tab')
    await expect(next).toBeFocused()
  }
  await nameField(page).focus()
  await page.keyboard.type('My Model')
  await page.keyboard.press('Tab')
  await page.keyboard.type('gpt-7-mine')
  await page.keyboard.press('Enter')
  await expect(form(page)).toHaveCount(0)
  await expect(addButton(page)).toBeFocused()
  expect(await cells(page)).toEqual([['My Model', 'gpt-7-mine', 'OpenAI']])

  const edit = button(page, 'Edit My Model')
  await page.keyboard.press('Shift+Tab')
  await expect(button(page, 'Remove My Model')).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(edit).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(form(page)).toHaveAccessibleName('Edit custom model')
  await expect(nameField(page)).toBeFocused()
  await expect(nameField(page)).toHaveValue('My Model')
  await expect(idField(page)).toHaveValue('gpt-7-mine')
  await expect(providerField(page)).toHaveValue('openai')
  await expect(inForm(page, 'Save model')).toBeVisible()
  await page.keyboard.press('End')
  await page.keyboard.type(' 2')
  await page.keyboard.press('Enter')
  await expect(form(page)).toHaveCount(0)
  await expect(button(page, 'Edit My Model 2')).toBeFocused()
  expect(await cells(page)).toEqual([['My Model 2', 'gpt-7-mine', 'OpenAI']])

  // In the draft the AI providers tab has it at once.
  await tab(page, 'AI providers').click()
  await expect(model(page).locator('optgroup[label="Custom models"] option')).toHaveText([
    'My Model 2',
  ])
  await tab(page, 'Custom models').click()
  await dialog(page).getByRole('checkbox', { name: 'Show advanced settings' }).uncheck()
  await expect(dialog(page).getByRole('tab')).toHaveText(['AI providers', 'Appearance'])
  await expect(tab(page, 'Appearance')).toHaveAttribute('aria-selected', 'true')
})

test('offers a custom model as the default, by its exact id, with no request', async ({
  page,
  userData,
  fake,
}) => {
  offer(fake, 'gemini', 'gemini-3.8-flash', 'gemini-4-quartz')
  await addKey(page, 'gemini')
  const asked = () => [...fake.listed, ...fake.seen]
  const before = asked().length
  await showCustom(page)
  await add(page, 'Mine', 'gemini-9-mine', 'Gemini')
  await add(page, '<img src=x><b>Bold</b>', 'models/mine:2', 'Gemini')
  await add(page, 'Other', 'claude-9-mine', 'Claude')

  await tab(page, 'AI providers').click()
  await provider(page).selectOption('Gemini')
  await expect(model(page).locator('optgroup').nth(1)).toHaveAttribute('label', 'Custom models')
  await expect(model(page).locator('optgroup').last()).toHaveAttribute(
    'label',
    'Also offered by Gemini',
  )
  // Only this provider's, by name; HTML in a name is text.
  await expect(model(page).locator('optgroup').nth(1).locator('option')).toHaveText([
    'Mine',
    '<img src=x><b>Bold</b>',
  ])
  await expect(dialog(page).locator('img, b')).toHaveCount(0)
  await expect(dialog(page).getByText(NEWEST)).toBeVisible()
  await model(page).selectOption({ label: 'Mine' })
  await expect(modelId(page)).toHaveText('gemini-9-mine')
  await expect(dialog(page).getByText(NEWEST)).toHaveCount(0)
  await expect(unchecked(page)).toBeVisible()
  await expect(gone(page)).toHaveCount(0)
  // Also where the provider's list says which models read images.
  await provider(page).selectOption('Claude')
  await model(page).selectOption({ label: 'Other' })
  await expect(modelId(page)).toHaveText('claude-9-mine')
  await expect(unchecked(page)).toBeVisible()
  await save(page)
  await current(page)
  expect(asked()).toHaveLength(before)
  expect(JSON.stringify(asked())).not.toContain('mine')
  expect(await readFile(modelsFile(userData), 'utf8')).not.toContain('mine')

  await show(page)
  await expect(chosen(page)).toHaveText('Other')
  await provider(page).selectOption('Gemini')
  await expect(chosen(page)).toHaveText('Mine')
})

test('gives a chosen custom model up only when it is removed or moved', async ({ page }) => {
  await showCustom(page)
  await add(page, 'A', 'a-1')
  await add(page, 'B', 'b-1')
  await add(page, 'C', 'c-1', 'Claude')
  await choice(page, 'OpenAI', 'A')
  await choice(page, 'Claude', 'C')

  const edit = async (name: string, change: () => Promise<unknown>) => {
    await button(page, `Edit ${name}`).click()
    await change()
    await inForm(page, 'Save model').click()
    await expect(form(page)).toHaveCount(0)
  }
  // Unchanged: it is no duplicate of itself.
  await edit('A', async () => {})
  await edit('B', () => idField(page).fill('b-2'))
  expect(await choice(page, 'OpenAI')).toBe('a-1')
  await edit('A', () => idField(page).fill('a-2'))
  expect(await choice(page, 'OpenAI')).toBe('a-2')
  await edit('A', () => providerField(page).selectOption('Gemini'))
  expect(await choice(page, 'OpenAI')).toBe('gpt-6.3-astra')
  // Given up for good: the same ID, added again, does not bring the choice back.
  await add(page, 'Again', 'a-2')
  expect(await choice(page, 'OpenAI')).toBe('gpt-6.3-astra')
  await button(page, 'Remove Again').click()
  // The new provider's own choice stays.
  expect(await choice(page, 'Gemini')).toBe('gemini-3.8-flash')
  expect(await choice(page, 'Claude')).toBe('c-1')

  // A row in the middle: the next one's button has the focus.
  await button(page, 'Remove B').click()
  await expect(button(page, 'Remove C')).toBeFocused()
  expect(await choice(page, 'Claude')).toBe('c-1')
  // The last row: the one before.
  await button(page, 'Remove C').press('Enter')
  await expect(button(page, 'Remove A')).toBeFocused()
  expect(await choice(page, 'Claude')).toBe('claude-sonnet-5-6')
  await button(page, 'Remove A').press('Space')
  await expect(addButton(page)).toBeFocused()
  await expect(rows(page)).toHaveCount(0)
  await add(page, 'Again', 'c-1', 'Claude')
  expect(await choice(page, 'Claude')).toBe('claude-sonnet-5-6')
})

test('keeps nothing of the second window when it is closed, and nothing before Save', async ({
  page,
}) => {
  await showCustom(page)
  const ways = [
    () => page.keyboard.press('Escape'),
    () => inForm(page, 'Cancel').click(),
    () => inForm(page, 'Close dialog').click(),
  ]
  for (const close of ways) {
    await addButton(page).click()
    await fill(page, 'Dropped', 'dropped-1', 'Claude')
    await close()
    await expect(form(page)).toHaveCount(0)
    await expect(dialog(page)).toBeVisible()
    await expect(addButton(page)).toBeFocused()
    await expect(rows(page)).toHaveCount(0)
  }
  await add(page, 'Kept', 'kept-1')
  for (const close of ways) {
    await button(page, 'Edit Kept').click()
    await fill(page, 'Changed', 'changed-1')
    await close()
    await expect(button(page, 'Edit Kept')).toBeFocused()
    expect(await cells(page)).toEqual([['Kept', 'kept-1', 'OpenAI']])
  }
  await choice(page, 'OpenAI', 'Kept')
  await save(page)

  for (const close of ['Cancel', 'Close dialog', 'Escape']) {
    await showCustom(page)
    await add(page, 'More', 'more-1')
    await button(page, 'Remove Kept').click()
    if (close === 'Escape') await page.keyboard.press(close)
    else await button(page, close).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await showCustom(page)
    expect(await cells(page), close).toEqual([['Kept', 'kept-1', 'OpenAI']])
    expect(await choice(page, 'OpenAI'), close).toBe('kept-1')
    await page.keyboard.press('Escape')
  }
})

test('refuses a wrong display name, model ID or duplicate at its field', async ({ page }) => {
  const NAME = 'Enter a display name of 1 to 100 characters.'
  const ID = 'Enter a model ID of 1 to 128 letters, digits and . _ : / - characters.'
  const TWICE = 'This provider already has a custom model with this ID.'
  await showCustom(page)
  await add(page, 'First', 'same-1')
  await addButton(page).click()
  const refused = async (field: 'name' | 'id', words: string) => {
    const [wrong, other] =
      field === 'name' ? [nameField(page), idField(page)] : [idField(page), nameField(page)]
    await expect(form(page).getByRole('alert')).toHaveText(words)
    await expect(wrong).toBeFocused()
    await expect(wrong).toHaveAttribute('aria-invalid', 'true')
    await expect(wrong).toHaveAccessibleDescription(words)
    await expect(other).toHaveAttribute('aria-invalid', 'false')
    await expect(rows(page)).toHaveCount(1)
  }
  // Both wrong: the first one is named.
  await inForm(page, 'Add model').click()
  await refused('name', NAME)
  for (const name of ['   ', 'n'.repeat(101), 'a\tb']) {
    await fill(page, name, 'good-1')
    await expect(form(page).getByRole('alert')).toHaveCount(0)
    await inForm(page, 'Add model').click()
    await refused('name', NAME)
  }
  for (const id of ['', 'a b', 'ü', '=a', '+a', 'm'.repeat(129)]) {
    await fill(page, 'Second', id)
    await inForm(page, 'Add model').click()
    await refused('id', ID)
  }
  await fill(page, 'Second', ' same-1 ')
  await idField(page).press('Enter')
  await refused('id', TWICE)
  // The same id under another provider is another model.
  await providerField(page).selectOption('Gemini')
  await expect(form(page).getByRole('alert')).toHaveCount(0)
  await inForm(page, 'Add model').click()
  await expect(form(page)).toHaveCount(0)
  // The longest values are taken, trimmed.
  await add(page, ` ${'n'.repeat(100)} `, ` ${'m'.repeat(128)} `)
  expect((await cells(page)).at(-1)).toEqual(['n'.repeat(100), 'm'.repeat(128), 'OpenAI'])

  // An edit is checked too: onto another entry of the provider.
  await button(page, `Edit ${'n'.repeat(100)}`).click()
  await idField(page).fill('same-1')
  await inForm(page, 'Save model').click()
  await expect(form(page).getByRole('alert')).toHaveText(TWICE)
})

test('keeps custom models over a restart and a reset, and reads damaged ones as none', async ({
  userData,
}) => {
  const run = async (act: (page: Page) => Promise<void>) => {
    const app = await launch(userData)
    try {
      const page = await app.firstWindow()
      await page.waitForLoadState('domcontentloaded')
      await act(page)
    } finally {
      await app.close()
    }
  }
  const row = [['Mine', 'gpt-7-mine', 'OpenAI']]
  await run(async (page) => {
    await showCustom(page)
    await add(page, 'Mine', 'gpt-7-mine')
    await choice(page, 'OpenAI', 'Mine')
    await save(page)
  })
  await run(async (page) => {
    await showCustom(page)
    expect(await cells(page)).toEqual(row)
    expect(await choice(page, 'OpenAI')).toBe('gpt-7-mine')
    // The reset gives the choice up, not the model.
    await button(page, 'Reset to defaults').click()
    expect(await choice(page, 'OpenAI')).toBe('gpt-6.3-astra')
    expect(await cells(page)).toEqual(row)
    await save(page)
  })
  await run(async (page) => {
    await showCustom(page)
    expect(await cells(page)).toEqual(row)
    expect(await choice(page, 'OpenAI')).toBe('gpt-6.3-astra')
    await page.evaluate(() => {
      const mine = { provider: 'openai', name: 'Mine', model: 'gpt-7-mine' }
      const custom = [
        null,
        { ...mine, provider: 'ollama' },
        { ...mine, name: '' },
        { ...mine, model: 'a b' },
        mine,
        { ...mine, name: 'Twice' },
      ]
      const models = { openai: '=gpt-7-mine', gemini: '=gpt-7-mine', claude: '=a b' }
      localStorage.setItem('settings', JSON.stringify({ advanced: true, custom, models }))
    })
  })
  await run(async (page) => {
    await showCustom(page)
    expect(await cells(page)).toEqual(row)
    expect(await choice(page, 'OpenAI')).toBe('gpt-7-mine')
    expect(await choice(page, 'Gemini')).toBe('gemini-3.8-flash')
    expect(await choice(page, 'Claude')).toBe('claude-sonnet-5-6')
    await page.evaluate(() => localStorage.setItem('settings', '{"custom":{"0":1}'))
  })
  await run(async (page) => {
    await showCustom(page)
    await expect(rows(page)).toHaveCount(0)
  })
})

test('stays readable and in a narrow window with 100 long custom models', async ({
  app,
  page,
}) => {
  const [longName, longId] = ['W'.repeat(100), `${'w'.repeat(125)}-99`]
  await expect(page).toHaveTitle('Basira')
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]!.setContentSize(1024, 700),
  )
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(1024)
  // One short of the limit, so that the last one is added by hand.
  await page.evaluate(() => {
    const custom = Array.from({ length: 99 }, (_, at) => ({
      provider: 'openrouter',
      name: at ? 'W'.repeat(100) : '<img src=x onerror=alert(1)>',
      model: `${'w'.repeat(125)}-${String(at).padStart(2, '0')}`,
    }))
    const models = { openai: 'astra' }
    localStorage.setItem('settings', JSON.stringify({ advanced: true, custom, models }))
  })
  await page.reload()

  const fits = async (window: Locator) => {
    const box = (await window.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(1024)
    expect(box.y + box.height).toBeLessThanOrEqual(700)
    expect(
      await window.evaluate((element) => [
        element.scrollHeight - element.clientHeight,
        element.scrollWidth - element.clientWidth,
      ]),
    ).toEqual([0, 0])
  }
  const table = () => panel(page).getByRole('group', { name: 'Custom models' })
  const full = () => panel(page).getByText('You can add at most 100 custom models.')
  await showCustom(page)
  await expect(rows(page).first().locator('td').first()).toHaveText('<img src=x onerror=alert(1)>')
  await expect(dialog(page).locator('img')).toHaveCount(0)
  await expect(addButton(page)).toBeEnabled()
  await expect(full()).toHaveCount(0)
  await add(page, longName, longId, 'OpenRouter')
  await expect(rows(page)).toHaveCount(100)
  await expect(addButton(page)).toBeDisabled()
  await expect(addButton(page)).toBeFocused()
  await expect(full()).toBeVisible()
  await addButton(page).click({ force: true })
  await addButton(page).press('Enter')
  await expect(form(page)).toHaveCount(0)
  await save(page)

  for (const theme of ['light', 'dark']) {
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await showCustom(page)
    await expect(rows(page)).toHaveCount(100)
    await fits(dialog(page))
    // The table scrolls, not the window, and nothing is wider than it.
    expect(
      await table().evaluate((element) => [
        element.scrollHeight > element.clientHeight,
        element.scrollWidth - element.clientWidth,
      ]),
    ).toEqual([true, 0])
    await expect(addButton(page)).toBeInViewport({ ratio: 1 })
    await expect(button(page, 'Save')).toBeInViewport({ ratio: 1 })
    await table().focus()
    await page.keyboard.press('End')
    await expect(rows(page).last()).toBeInViewport()
    await expect(panel(page).getByRole('columnheader').first()).toBeInViewport()
    expect(await page.evaluate(lowContrast), `tab, ${theme}`).toEqual([])
    await rows(page).last().getByRole('button', { name: /^Edit / }).click()
    await idField(page).fill(`${'w'.repeat(125)}-01`)
    await providerField(page).selectOption('OpenRouter')
    await inForm(page, 'Save model').click()
    await expect(form(page).getByRole('alert')).toBeVisible()
    await fits(form(page))
    expect(await page.evaluate(lowContrast), `window, ${theme}`).toEqual([])
    await page.keyboard.press('Escape')
    await tab(page, 'AI providers').click()
    await provider(page).selectOption('OpenRouter')
    await model(page).selectOption({ index: 102 })
    await expect(modelId(page)).toHaveText(longId)
    await fits(dialog(page))
    expect(await page.evaluate(lowContrast), `providers, ${theme}`).toEqual([])
    // Below the limit the button is enabled, and its text is checked too.
    await tab(page, 'Custom models').click()
    await rows(page).first().getByRole('button', { name: /^Remove / }).click()
    await expect(addButton(page)).toBeEnabled()
    expect(await page.evaluate(lowContrast), `add button, ${theme}`).toEqual([])
    await page.keyboard.press('Escape')
    await page.keyboard.press('Control+Shift+L')
  }
})
