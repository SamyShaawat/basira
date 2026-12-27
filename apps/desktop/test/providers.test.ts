import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { SafeStorage } from 'electron'
import { afterAll, expect, test } from 'vitest'
import { keyText, providerIds, providers } from '../src/core/providers'
import { defaults, parseSettings } from '../src/core/settings'
import { providerOrigins, testKey } from '../src/main/key-test'
import { keyStore } from '../src/main/keys'

test('takes a key of 1 to 512 printable ASCII characters, trimmed', () => {
  for (const key of ['a', 'a b', '~'.repeat(512)]) expect(keyText(` ${key}\n`)).toBe(key)
  for (const key of ['', '  ', 'a'.repeat(513), 'a\nb', 'a\0', 'clé', 7, null, undefined])
    expect(keyText(key), String(key)).toBeUndefined()
})

test('lists two to four models for each of the four providers', () => {
  expect(providerIds).toEqual(['openai', 'gemini', 'claude', 'openrouter'])
  for (const { models } of providers) {
    expect(models.length).toBeGreaterThanOrEqual(2)
    expect(models.length).toBeLessThanOrEqual(4)
    expect(new Set(models.map(({ id }) => id)).size).toBe(models.length)
  }
})

test('reads the provider and each default model, or their defaults', () => {
  const models = { ...defaults.models, claude: 'claude-haiku-5-5' }
  expect(parseSettings(JSON.stringify({ provider: 'claude', models }))).toMatchObject({
    provider: 'claude',
    models,
  })
  for (const stored of ['{"provider":"other","models":null}', '{"provider":7,"models":"x"}'])
    expect(parseSettings(stored)).toEqual(defaults)
  // A model of another provider is not this one's.
  expect(parseSettings('{"models":{"openai":"claude-haiku-5-5"}}')).toEqual(defaults)
})

test('reaches four https origins', () => {
  expect(providerOrigins).toEqual([
    'https://api.openai.com',
    'https://generativelanguage.googleapis.com',
    'https://api.anthropic.com',
    'https://openrouter.ai',
  ])
})

const answer = (status: number) => async () => new Response('words', { status })

test('reads the result from the status alone', async () => {
  for (const [status, result] of [
    [200, 'works'],
    [401, 'refused'],
    [403, 'refused'],
    [429, 'limit'],
    [400, 'error'],
    [404, 'error'],
    [500, 'error'],
    [529, 'error'],
  ] as const)
    expect(await testKey('openai', 'k', answer(status)), String(status)).toBe(result)
  expect(await testKey('gemini', 'k', answer(400))).toBe('refused')
  expect(await testKey('claude', 'k', answer(400))).toBe('workspace')
  expect(await testKey('openai', 'k', () => Promise.reject(new Error('k')))).toBe('offline')
  expect(await testKey('openai', undefined, () => expect.unreachable())).toBe('no-key')
})

const folder = mkdtempSync(join(tmpdir(), 'basira-keys-'))
afterAll(() => rmSync(folder, { recursive: true, force: true }))

/** Sealing that can be told from the clear text, and switched to fail. */
function fake(state = { backend: 'gnome_libsecret', available: true, broken: false }) {
  const flip = (text: string) => [...text].reverse().join('')
  const safe = {
    getSelectedStorageBackend: () => state.backend,
    isAsyncEncryptionAvailable: async () => state.available,
    encryptStringAsync: async (text: string) => {
      if (state.broken) throw new Error(text)
      return Buffer.from(`sealed ${flip(text)}`)
    },
    decryptStringAsync: async (sealed: Buffer) => {
      const text = String(sealed)
      if (!text.startsWith('sealed ')) throw new Error('not ours')
      return { result: flip(text.slice(7)), shouldReEncrypt: false }
    },
  }
  return { state, safe: safe as unknown as SafeStorage }
}

test('keeps keys sealed on disk, one for each provider', async () => {
  const file = join(folder, 'keys.json')
  const { safe } = fake()
  const store = keyStore(file, safe, 'linux')
  expect(await store.list()).toEqual({ keys: [], memory: false })
  expect(await Promise.all([store.save('claude', 'one'), store.save('openai', 'two')])).toEqual([
    'stored',
    'stored',
  ])
  expect(readFileSync(file, 'utf8')).not.toMatch(/one|two/)
  expect(await keyStore(file, safe, 'linux').get('claude')).toBe('one')
  expect(store.remove('claude')).toBe(true)
  expect(await store.list()).toEqual({ keys: ['openai'], memory: false })
})

test.each([
  ['a basic_text backend', { backend: 'basic_text', available: true, broken: false }],
  ['no encryption', { backend: 'gnome_libsecret', available: false, broken: false }],
])('writes no key with %s', async (name, state) => {
  const file = join(folder, `${name}.json`)
  const sealed = fake()
  await keyStore(file, sealed.safe, 'linux').save('openai', 'older')
  const store = keyStore(file, fake(state).safe, 'linux')
  expect(await store.save('openai', 'newer')).toBe('memory')
  // The older key is gone too, so that it cannot come back.
  expect(readFileSync(file, 'utf8')).toBe('{}')
  expect(await store.get('openai')).toBe('newer')
  expect(await store.list()).toEqual({ keys: ['openai'], memory: true })
  expect(store.remove('openai')).toBe(true)
  expect(await store.get('openai')).toBeUndefined()
})

test('takes a damaged file or entry as no key, and says when it cannot store', async () => {
  const file = join(folder, 'damaged.json')
  const { safe, state } = fake()
  // The last one opens, to something that is no key.
  const garbled = Buffer.from('sealed é').toString('base64')
  for (const text of ['{', 'null', '7', '{"openai":7}', '{"openai":"AAAA"}', `{"openai":"${garbled}"}`]) {
    writeFileSync(file, text)
    expect(await keyStore(file, safe, 'linux').list(), text).toEqual({ keys: [], memory: false })
  }
  state.broken = true
  expect(await keyStore(file, safe, 'linux').save('openai', 'k')).toBe('failed')
  expect(await keyStore(join(folder, 'no/such/file'), fake().safe).save('openai', 'k')).toBe(
    'failed',
  )
})
