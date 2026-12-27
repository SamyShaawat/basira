// The AI providers tab, the stored keys and the key test. No provider is contacted: their host
// names lead to a fake server on loopback, whose certificate only the test accepts.
import type { ElectronApplication, Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import type { IncomingHttpHeaders, ServerResponse } from 'node:http'
import { createServer } from 'node:https'
import type { AddressInfo } from 'node:net'
import { once } from 'node:events'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { appDir, expect, launch, lowContrast, prepared, test as base } from './app'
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
    seen: [] as Seen[],
    port: 0,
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
        fake.seen.push({ method: method!, url: url!, headers, body })
        if (fake.held) return void fake.held.push(response)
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
  ])
  await expect(dialog(page).getByRole('group')).toHaveCount(3)
  for (const name of ['API key', 'Model', 'Privacy'])
    await expect(dialog(page).getByRole('group', { name, exact: true })).toBeVisible()
  // No switch for identifiers: they are never sent.
  await expect(privacy(page).getByRole('checkbox')).toHaveCount(0)
  await expect(privacy(page)).toHaveText(
    'PrivacyPatient name, ID and birth date are never sent to a provider. ' +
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
      ['OpenAI', 'GPT-6.2 Sol (recommended)', 'gpt-6.2-sol'],
      ['Gemini', 'Gemini 3.8 Flash (recommended)', 'gemini-3.8-flash'],
      ['Claude', 'Claude Sonnet 5.6 (recommended)', 'claude-sonnet-5-6'],
      ['OpenRouter', 'GPT-6.2 Sol (OpenRouter)', 'openai/gpt-6.2-sol'],
    ] as const) {
      await provider(page).selectOption(name)
      await expectModel(page, label, id)
      await expect(model(page).locator('option')).toHaveCount(3)
    }
    await provider(page).selectOption('Gemini')
    await model(page).selectOption('gemini-4-carbon')
    await provider(page).selectOption('Claude')
    await model(page).selectOption('claude-haiku-5-5')
    await expectModel(page, 'Claude Haiku 5.5', 'claude-haiku-5-5')
    await save(page)
  })
  await run(async (page) => {
    await expect(provider(page)).toHaveValue('claude')
    await expectModel(page, 'Claude Haiku 5.5', 'claude-haiku-5-5')
    await provider(page).selectOption('Gemini')
    await expectModel(page, 'Gemini Carbon', 'gemini-4-carbon')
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
    expect(results.other).toEqual(Array(4).fill('refused'))
    expect(results.refused).toEqual(Array(19).fill('refused'))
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
  expect(fake.seen).toEqual([])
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
