import { expect, test } from 'vitest'
import { defaults, limits, parseSettings } from '../src/core/settings'

test('reads what was stored', () => {
  const stored = {
    width: 1500,
    center: -600,
    rate: 25,
    advanced: true,
    provider: 'gemini',
    models: { ...defaults.models, gemini: 'gemini-4-carbon' },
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
