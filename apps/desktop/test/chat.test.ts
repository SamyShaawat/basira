import { expect, test } from 'vitest'
import { MAX_PICTURE } from '../src/core/analysis'
import { chatRules, turns } from '../src/core/chat'
import { chatRequest } from '../src/main/assistant'

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])
const user = (text = 'q') => ({ role: 'user', text })
const said = (text = 'a') => ({ role: 'assistant', text })
const request = { model: 'a:1b', turns: [user()], depth: 'fast', tokens: 256 }
const pairs = (n: number) => [...Array.from({ length: n }, () => [user(), said()]).flat(), user()]

test('takes a request at its limits, and nothing else', () => {
  const largest = new Uint8Array(MAX_PICTURE)
  largest.set(PNG)
  for (const more of [
    {},
    { image: PNG },
    { image: largest },
    { image: undefined },
    { turns: [user('x'.repeat(4000)), said('x'.repeat(64 * 1024)), user()] },
    { turns: pairs(19) },
    { tokens: 32768 },
  ])
    expect(chatRequest({ ...request, ...more })).toBe(true)
  const tooLarge = new Uint8Array(MAX_PICTURE + 1)
  tooLarge.set(PNG)
  for (const more of [
    { image: tooLarge },
    { image: PNG.slice(0, 7) },
    { image: [...PNG] },
    { image: null },
    { model: 'a:cloud' },
    { model: 'a b' },
    { depth: 'toString' },
    { tokens: 255 },
    { tokens: 32769 },
    { turns: [] },
    { turns: 'q' },
    { turns: [said()] },
    { turns: [user(), said()] },
    { turns: [user(), user(), user()] },
    { turns: [said(), user(), said(), user()] },
    { turns: [{ role: 'system', text: 'x' }] },
    { turns: [null] },
    { turns: [{ role: 'user' }] },
    { turns: [{ ...user(), images: ['x'] }] },
    { turns: [{ ...user(), content: 'x' }] },
    { turns: [user('  ')] },
    { turns: [user('x'.repeat(4001))] },
    { turns: [user(), said('x'.repeat(64 * 1024 + 1)), user()] },
    { turns: pairs(20) },
    { system: 'words' },
    { context: '' },
  ])
    expect(chatRequest({ ...request, ...more }), JSON.stringify(more).slice(0, 60)).toBe(false)
  for (const value of [null, undefined, 'a', 7]) expect(chatRequest(value)).toBe(false)
})

test('says what it is for, and that it sees no image when none comes', () => {
  for (const image of [true, false])
    expect(chatRules(image)).toMatch(/education only.*not give a diagnosis.*treatment advice.*uncertain/)
  expect(chatRules(false)).toContain('you cannot see one')
  expect(chatRules(true)).not.toContain('cannot see')
  expect(chatRules(true)).toContain('comes with one image')
})

test('sends the answered questions, the oldest pairs left out', () => {
  expect(turns([], 'now')).toEqual([user('now')])
  expect(
    turns(
      [
        { question: 'one', text: 'first' },
        { question: 'failed', text: '' },
        { question: 'blank', text: ' \n' },
      ],
      'now',
    ),
  ).toEqual([user('one'), said('first'), user('now')])
  const many = Array.from({ length: 30 }, (_, i) => ({ question: `q${i}`, text: `a${i}` }))
  const all = turns(many, 'now')
  expect(all).toHaveLength(39)
  expect(all[0]).toEqual(user('q11'))
  expect(chatRequest({ ...request, turns: all })).toBe(true)
})
