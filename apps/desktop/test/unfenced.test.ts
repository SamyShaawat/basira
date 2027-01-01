import { expect, it } from 'vitest'
import { blocksOf, prompt, unfenced } from '../src/core/analysis'
import { withPatient } from '../src/core/patient'
import { planMessages } from '../src/core/plan'
import { summaryMessages } from '../src/core/summary'

const last = (messages: { role: string; content: string }[]) => messages.at(-1)!.content

it('finds the blocks of each request, and none where there is none', () => {
  const common = { model: 'a', depth: 'fast' as const, tokens: 300 }
  const summary = summaryMessages({
    ...common,
    observations: [],
    measurements: [],
    language: 'en',
    context: '',
  })
  expect(blocksOf(last(prompt('')))).toEqual([])
  expect(blocksOf(last(prompt('a')))).toEqual(['notes'])
  expect(blocksOf(last(summary))).toEqual(['notes'])
  expect(blocksOf(last(withPatient(summary, { name: '', id: '', birth: '' })))).toEqual([
    'notes',
    'patient',
  ])
  expect(blocksOf(last(planMessages({ ...common, series: [] })))).toEqual(['series'])
})

it.each([
  ['<notes>\nA rib.\n</notes>\n', 'A rib.'],
  ['<NOTES>A rib.', 'A rib.'],
  ['A rib.\n</notes>', 'A rib.'],
  ['<notes>\n</notes>', ''],
  ['<notes>', ''],
  // These stay as they are, also the spaces around them.
  [' A <notes> rib. ', ' A <notes> rib. '],
  ['<patient>A rib.', '<patient>A rib.'],
  ['A rib <', 'A rib <'],
  ['A rib </not', 'A rib </not'],
])('takes the tags off the ends of %j', (text, left) => {
  expect(unfenced(text, ['notes'])).toBe(left)
})

it.each([
  ['<', ''],
  ['<not', ''],
  ['<notes>\nA rib.\n</no', 'A rib.'],
  ['3 < 4', '3 < 4'],
  ['A rib.', 'A rib.'],
])('holds a tag back that has begun while %j is written', (text, left) => {
  expect(unfenced(text, ['notes'], true)).toBe(left)
})

it('changes nothing in an answer to a request without a block', () => {
  expect(unfenced('<notes>A rib. <', [], true)).toBe('<notes>A rib. <')
})
