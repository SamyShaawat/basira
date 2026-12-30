import { expect, test } from 'vitest'
import { defaults, limits, parseSettings } from '../src/core/settings'

test('reads what was stored', () => {
  const stored = {
    width: 1500,
    center: -600,
    rate: 25,
    advanced: true,
    overlay: false,
    provider: 'gemini',
    local: 'llava:7b',
    models: { ...defaults.models, gemini: '=gemini-9-mine' },
    custom: [
      { provider: 'gemini', name: 'Mine', model: 'gemini-9-mine' },
      { provider: 'custom', name: 'Own', model: 'a', url: 'http://127.0.0.1:1/v1' },
      { provider: 'custom', name: 'Own 2', model: 'a', url: 'http://10.0.0.2/v1' },
    ],
    endpoint: 'a http://10.0.0.2/v1',
    auto: true,
    measure: true,
    sample: true,
    percent: 100,
    min: 32,
    max: 32,
    score: true,
    threshold: 0.07,
    batch: 50,
    delay: 0,
    language: 'ja',
    tokens: 32768,
    withMeasurements: false,
    withImages: false,
    patient: true,
    depth: 'deep',
    toured: true,
  }
  expect(parseSettings(JSON.stringify(stored))).toEqual(stored)
})

test('gives the defaults for nothing and for damaged text', () => {
  for (const text of [null, '', '{', 'null', '7', '"x"', '[]'])
    expect(parseSettings(text), String(text)).toEqual(defaults)
})

test('keeps both ends of each limit, and refuses what lies outside or is no whole number', () => {
  for (const key of Object.keys(limits) as (keyof typeof limits)[]) {
    const [min, max] = limits[key]
    // A minimum or maximum alone at an end would contradict the other's default.
    const also = key === 'min' ? { max } : key === 'max' ? { min } : {}
    for (const value of [min, max]) {
      const other = key === 'min' || key === 'max' ? { min: value, max: value } : also
      expect(parseSettings(JSON.stringify({ ...other, [key]: value }))[key]).toBe(value)
    }
    for (const value of [min - 1, max + 1, min + 0.5, String(min + 1), null, true])
      expect(parseSettings(JSON.stringify({ [key]: value }))[key], `${key} ${value}`).toBe(
        defaults[key],
      )
  }
})

test('takes each field by itself, and no other', () => {
  expect(parseSettings('{"width":0,"rate":30,"advanced":"yes","toured":"yes","name":"x"}')).toEqual({
    ...defaults,
    rate: 30,
  })
})

test('has the overlay ticked unless a stored false says otherwise', () => {
  expect(defaults.overlay).toBe(true)
  for (const overlay of [undefined, null, 0, '', 'false', true])
    expect(parseSettings(JSON.stringify({ overlay })).overlay, String(overlay)).toBe(true)
  expect(parseSettings('{"overlay":false}').overlay).toBe(false)
})

const custom = (entries: unknown, models: object = {}) =>
  parseSettings(JSON.stringify({ custom: entries, models }))
const mine = { provider: 'openai', name: 'Mine', model: 'a.B_1:/-' }

test('keeps only valid custom models, and drops the rest without an error', () => {
  const [name, model] = ['n'.repeat(100), 'm'.repeat(128)]
  const valid = [
    mine,
    { provider: 'claude', name, model },
    // The same id under another provider is another model.
    { ...mine, provider: 'gemini' },
    // As a line of the provider: allowed.
    { ...mine, model: 'gpt-6.2-sol' },
  ]
  expect(custom(valid).custom).toEqual(valid)
  expect(custom([{ ...mine, name: '  Mine  ', extra: 1 }]).custom).toEqual([mine])
  for (const wrong of [
    null,
    7,
    'x',
    {},
    { ...mine, provider: 'ollama' },
    { ...mine, name: '   ' },
    { ...mine, name: `${name}n` },
    { ...mine, name: 'a\tb' },
    { ...mine, name: 'a\u0085b' },
    { ...mine, name: 7 },
    { ...mine, model: '' },
    { ...mine, model: `${model}m` },
    { ...mine, model: 'a b' },
    { ...mine, model: ' a' },
    { ...mine, model: '=a' },
    { ...mine, model: '+a' },
    { ...mine, model: 7 },
  ])
    expect(custom([wrong, mine]).custom, JSON.stringify(wrong)).toEqual([mine])
  for (const entries of [null, 'x', 7, { 0: mine }]) expect(custom(entries).custom).toEqual([])
  // The first of two with one provider and id stays.
  expect(custom([mine, { ...mine, name: 'Second' }]).custom).toEqual([mine])
})

test('keeps at most 100 custom models', () => {
  const many = Array.from({ length: 101 }, (_, at) => ({ ...mine, model: `m${at}` }))
  expect(custom(many).custom).toEqual(many.slice(0, 100))
  expect(custom(many.slice(0, 100)).custom).toHaveLength(100)
})

test('takes a custom model as the default only of the provider that has it', () => {
  const chosen = `=${mine.model}`
  expect(custom([mine], { openai: chosen }).models.openai).toBe(chosen)
  expect(custom([mine], { gemini: chosen }).models.gemini).toBe('flash')
  expect(custom([], { openai: chosen }).models.openai).toBe('astra')
  expect(custom([mine], { openai: '=other' }).models.openai).toBe('astra')
})

const read = (stored: object) => parseSettings(JSON.stringify(stored))

test('takes a box of the Analysis and Summary tabs only at the exact opposite of its default', () => {
  for (const key of ['auto', 'measure', 'sample', 'score', 'withMeasurements', 'withImages'] as const) {
    const off = defaults[key]
    expect(off).toBe(key.startsWith('with'))
    expect(read({ [key]: !off })[key]).toBe(!off)
    for (const value of [off, null, 0, 1, '', 'true', 'false'])
      expect(read({ [key]: value })[key], `${key} ${value}`).toBe(off)
  }
})

test('takes a threshold from 0 to 1 with at most two decimals', () => {
  for (const threshold of [0, 0.01, 0.15, 0.57, 0.99, 1])
    expect(read({ threshold }).threshold).toBe(threshold)
  for (const threshold of [-0.01, 1.01, 0.155, '0.5', null, true])
    expect(read({ threshold }).threshold, String(threshold)).toBe(0.15)
})

test('gives both slice limits their defaults when the minimum is above the maximum', () => {
  expect(read({ min: 21, max: 20 })).toMatchObject({ min: 6, max: 30 })
  expect(read({ min: 31 })).toMatchObject({ min: 6, max: 30 })
  expect(read({ max: 5 })).toMatchObject({ min: 6, max: 30 })
  expect(read({ min: 20, max: 20 })).toMatchObject({ min: 20, max: 20 })
})

test('reads a known summary language, and keeps the rest of an older text', () => {
  for (const language of ['en', 'es', 'fr', 'de', 'zh', 'ja', 'ar'])
    expect(read({ language }).language).toBe(language)
  for (const language of ['it', 'English', 'toString', 1, null])
    expect(read({ language }).language, String(language)).toBe('en')
  const older = { width: 1500, center: -600, rate: 30, advanced: true, overlay: false }
  expect(read(older)).toEqual({ ...defaults, ...older })
})

test('takes Ollama as the provider, and only the name of a model of this PC', () => {
  expect(read({ provider: 'ollama', local: 'llava:7b' })).toMatchObject({
    provider: 'ollama',
    local: 'llava:7b',
  })
  expect(read({}).local).toBe('qwen3.5:2b')
  for (const local of ['a:cloud', 'a:1b-cloud', 'a b', '', 7, null])
    expect(read({ local }).local, String(local)).toBe('qwen3.5:2b')
  expect(read({ provider: 'other' }).provider).toBe('openai')
})
