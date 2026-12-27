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
    models: { ...defaults.models, gemini: '=gemini-9-mine' },
    custom: [{ provider: 'gemini', name: 'Mine', model: 'gemini-9-mine' }],
  }
  expect(parseSettings(JSON.stringify(stored))).toEqual(stored)
})

test('gives the defaults for nothing and for damaged text', () => {
  for (const text of [null, '', '{', 'null', '7', '"x"', '[]'])
    expect(parseSettings(text), String(text)).toEqual(defaults)
})

test('keeps both ends of each limit, and refuses what lies outside or is no whole number', () => {
  for (const key of ['width', 'center', 'rate'] as const) {
    const [min, max] = limits[key]
    for (const value of [min, max])
      expect(parseSettings(JSON.stringify({ [key]: value }))[key]).toBe(value)
    for (const value of [min - 1, max + 1, min + 0.5, String(min + 1), null, true])
      expect(parseSettings(JSON.stringify({ [key]: value }))[key], `${key} ${value}`).toBe(
        defaults[key],
      )
  }
})

test('takes each field by itself, and no other', () => {
  expect(parseSettings('{"width":0,"rate":30,"advanced":"yes","name":"x"}')).toEqual({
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
