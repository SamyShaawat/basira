import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { SafeStorage } from 'electron'
import { afterAll, expect, test } from 'vitest'
import {
  keyText,
  MAX_MODELS,
  modelName,
  newest,
  otherLine,
  otherModels,
  providerIds,
  providers,
} from '../src/core/providers'
import { builtIn } from '../src/core/built-in-models'
import { defaults, parseSettings } from '../src/core/settings'
import { providerOrigins, testKey } from '../src/main/key-test'
import { keyStore } from '../src/main/keys'
import { readPage } from '../src/main/models'

test('takes a key of 1 to 512 printable ASCII characters, trimmed', () => {
  for (const key of ['a', 'a b', '~'.repeat(512)]) expect(keyText(` ${key}\n`)).toBe(key)
  for (const key of ['', '  ', 'a'.repeat(513), 'a\nb', 'a\0', 'clé', 7, null, undefined])
    expect(keyText(key), String(key)).toBeUndefined()
})

test('has three lines for each of the four providers, each with a built-in model', () => {
  expect(providerIds).toEqual(['openai', 'gemini', 'claude', 'openrouter'])
  for (const { models } of providers) {
    expect(new Set(models.map(({ id }) => id)).size).toBe(3)
    for (const line of models) {
      expect(line.pattern.test(line.model), line.model).toBe(true)
      expect(line.name.includes('%')).toBe(true)
    }
    expect(models[0].name).toMatch(/recommended|OpenRouter/)
  }
  expect(providers[0]!.models[0].id).toBe('astra')
})

const lineOf = (provider: number, line: number) => providers[provider]!.models[line]!

test('takes the newest version of a line, compared as numbers', () => {
  const sol = lineOf(0, 1)
  expect(newest(sol, ['gpt-6.9-sol', 'gpt-6.10-sol', 'gpt-6.2-sol'])).toBe('gpt-6.10-sol')
  expect(newest(sol, ['gpt-6.9-sol', 'gpt-10-sol'])).toBe('gpt-10-sol')
  expect(newest(sol, ['gpt-6-astra'])).toBeUndefined()
  const sonnet = lineOf(2, 0)
  expect(newest(sonnet, ['claude-sonnet-5', 'claude-sonnet-5-10', 'claude-sonnet-5-9'])).toBe(
    'claude-sonnet-5-10',
  )
  expect(modelName(sonnet, 'claude-sonnet-5-10')).toBe('Claude Sonnet 5.10 (recommended)')
  expect(modelName(sonnet, 'claude-sonnet-6')).toBe('Claude Sonnet 6 (recommended)')
})

test.each([
  [0, 1, 'gpt-7-sol'],
  [1, 0, 'gemini-7-flash'],
  [2, 0, 'claude-sonnet-7'],
  [3, 0, 'openai/gpt-7-sol'],
])('takes no variant as line %#', (provider, line, id) => {
  const { pattern } = lineOf(provider, line)
  expect(pattern.test(id)).toBe(true)
  for (const variant of [
    `${id}-preview`,
    `${id}-20261201`,
    `${id}-2026-12-01`,
    `${id}-latest`,
    `${id}-mini`,
    `${id}-lite`,
    `${id}-audio`,
    `${id}-exp`,
    `${id}:batch`,
    `ft:${id}`,
    `x${id}`,
    `${id}\n`,
  ])
    expect(pattern.test(variant), variant).toBe(false)
})

test('offers every other family once, at its newest version', () => {
  expect(
    otherModels('openai', [
      'gpt-6.9-nova',
      'gpt-6.10-nova',
      'gpt-6-astra',
      'o3',
      'o4',
      'o4-mini',
      'gpt-oss-120b',
      'gpt-4o',
      'chat',
    ]),
  ).toEqual({
    '@gpt-6.9-nova': 'gpt-6.9-nova',
    '@o3': 'o3',
    '+chat': 'chat',
    '+gpt-%o': 'gpt-4o',
    '+gpt-%-nova': 'gpt-6.10-nova',
    '+gpt-oss-120b': 'gpt-oss-120b',
    '+o%': 'o4',
    '+o%-mini': 'o4-mini',
  })
  expect(otherModels('claude', ['claude-fable-5-10', 'claude-fable-5-9'])).toEqual({
    '+claude-fable-%': 'claude-fable-5-10',
    '@claude-fable-5-9': 'claude-fable-5-9',
  })
  for (const line of Object.keys(otherModels('openrouter', ['a/b-1.5', '__proto__'])))
    expect(otherLine.test(line), line).toBe(true)
})

test('leaves out variants, other kinds and ids it cannot trust', () => {
  const out = [
    'x-exp-1',
    'x-experimental',
    'x-alpha',
    'x-beta',
    'x-latest',
    'ft:x',
    'x:free',
    'text-embedding-3',
    'gpt-audio',
    'gpt-realtime',
    'gpt-image-1',
    'gemini-3-flash-tts',
    'gemini-live-3',
    'whisper-1',
    'gpt-4o-transcribe',
    'omni-moderation',
    'gpt-4o-search',
    'sora-2',
    'veo-3',
    'lyria-3',
    'gemini-nano-banana-3',
    'llama-guard-4',
    'gemini-robotics-er',
    'computer-use-3',
    'gpt-3.5-turbo-instruct',
    'davinci-002',
    'babbage-002',
    'aqa',
    'a b',
    'a<b>',
    'é',
    '',
    'a'.repeat(129),
  ]
  for (const id of out) expect(otherModels('openai', [id]), id).toEqual({})
  // Only whole words: these are no kind of their own.
  for (const id of ['deliver-1', 'olive-1', 'express-1', 'alphabet-1', 'a'.repeat(128)])
    expect(Object.values(otherModels('openai', [id])), id).toEqual([id])
  const many = Array.from({ length: MAX_MODELS + 5 }, (_, i) => familyName(i))
  expect(Object.keys(otherModels('openai', many))).toHaveLength(MAX_MODELS)
})

/** A different family for each number: no digits, and no word that is left out. */
const familyName = (i: number) =>
  `q${[i % 26, Math.floor(i / 26) % 26, Math.floor(i / 676)].map((n) => String.fromCharCode(97 + n)).join('')}q`

test('offers every single version, and no snapshot of one that is offered', () => {
  const listed = [
    'x-1.0',
    'x-1.0-20261201',
    'x-1.0-2026-12-01',
    'x-1.0-12-11',
    'x-1.0-001',
    'x-1.0-0520',
    'x-1.0-09-2026',
    'x-2.0',
    'x-2.0',
    // Snapshots with no base in sight are models of their own.
    'y-20261201',
    'y-20260101',
    'z-3-preview',
    'z-3-preview-09-2026',
    // Built-in ones are there already, also their snapshots.
    'gpt-4.1',
    'gpt-4.1-2025-04-14',
  ]
  expect(Object.entries(otherModels('openai', listed))).toEqual([
    // Built-in, and kept for a choice that follows its family.
    ['+gpt-%', 'gpt-4.1'],
    ['@x-1.0', 'x-1.0'],
    ['+x-%', 'x-2.0'],
    ['@y-20260101', 'y-20260101'],
    ['@y-20261201', 'y-20261201'],
    ['@z-3-preview', 'z-3-preview'],
  ])
  // An older version that is built in is there already.
  expect(otherModels('openai', ['gpt-5.5', 'gpt-5.4'])).toEqual({ '+gpt-%': 'gpt-5.5' })
  // What is kept in the file gives the same again.
  const offered = otherModels('openai', listed)
  expect(otherModels('openai', Object.values(offered))).toEqual(offered)
  expect(otherModels('claude', ['claude-haiku-4-5-20251001', 'claude-opus-4-9-20261201'])).toEqual({
    '@claude-opus-4-9-20261201': 'claude-opus-4-9-20261201',
  })
  // "instruct" is an old kind of OpenAI's alone.
  expect(Object.values(otherModels('openrouter', ['a/b-vl-instruct', 'openai/gpt-3.5-turbo-instruct'])))
    .toEqual(['a/b-vl-instruct'])
})

test('has built-in models that its own rules take, each once, with a line model among them', () => {
  for (const { id, models } of providers) {
    const ids = builtIn[id].map((model) => model.id)
    expect(new Set(ids).size, id).toBe(ids.length)
    for (const one of ids) {
      expect(one).toMatch(/^[A-Za-z0-9._/-]{1,128}$/)
      expect(one).not.toMatch(/latest|experimental|:/)
    }
    for (const line of models) expect(ids, line.model).toContain(line.model)
  }
})

test('reads a page of each list, and refuses what is none', () => {
  for (const id of providerIds)
    for (const body of [null, 7, 'x', {}, { data: {} }, { models: 'x' }])
      expect(() => readPage(id, body), `${id} ${JSON.stringify(body)}`).toThrow()
  expect(readPage('openai', { data: [{ id: 'a' }, { id: 7 }, null, 'x'] })).toEqual({
    ids: ['a'],
    next: undefined,
  })
  const tokens = [undefined, '', 7, 'x'.repeat(513)]
  for (const nextPageToken of tokens)
    expect(readPage('gemini', { models: [], nextPageToken }).next).toBeUndefined()
  expect(readPage('claude', { data: [], has_more: 'yes', last_id: 'x' }).next).toBeUndefined()
  expect(readPage('openrouter', { data: [], links: { next: '//example.test/api/v1/models?a' } }))
    .toEqual({ ids: [], next: undefined })
})

test('reads the provider and each default model, or their defaults', () => {
  const models = { ...defaults.models, claude: 'haiku', gemini: '+gemini-%-neon' }
  expect(parseSettings(JSON.stringify({ provider: 'claude', models }))).toMatchObject({
    provider: 'claude',
    models,
  })
  for (const stored of ['{"provider":"other","models":null}', '{"provider":7,"models":"x"}'])
    expect(parseSettings(stored)).toEqual(defaults)
  // One model that stays, by its id.
  for (const openai of ['@gpt-5.5', '@not-in-any-list-yet'])
    expect(parseSettings(JSON.stringify({ models: { openai } })).models.openai).toBe(openai)
  for (const openai of ['@', '@a b', '@<b>', `@${'a'.repeat(129)}`])
    expect(parseSettings(JSON.stringify({ models: { openai } })), openai).toEqual(defaults)
  // A model of another provider is not this one's, and another family has a form.
  for (const id of ['claude-haiku-5-5', 'gemini-%-neon', '+a b', '+<b>', `+${'a'.repeat(129)}`])
    expect(parseSettings(JSON.stringify({ models: { openai: id } })), id).toEqual(defaults)
  // The exact ids of the release before are read as their lines.
  const before = {
    openai: 'gpt-6.2-sol',
    gemini: 'gemini-4-carbon',
    claude: 'claude-opus-5-6',
    openrouter: 'google/gemini-3.8-flash',
  }
  expect(parseSettings(JSON.stringify({ models: before })).models).toEqual({
    openai: 'sol',
    gemini: 'carbon',
    claude: 'opus',
    openrouter: 'gemini-flash',
  })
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
