import { expect, test } from 'vitest'
import { change, redo, undo } from '../src/core/history'

const start = { past: [], now: 'a', future: [] }

test('undoes and redoes changes in order', () => {
  const three = change(change(start, 'b'), 'c')
  expect(undo(three).now).toBe('b')
  expect(undo(undo(three)).now).toBe('a')
  expect(redo(undo(undo(three))).now).toBe('b')
  expect(redo(redo(undo(undo(three))))).toEqual(three)
})

test('keeps the history itself when there is nothing to undo or redo', () => {
  expect(undo(start)).toBe(start)
  expect(redo(start)).toBe(start)
})

test('drops what could be redone at a new change', () => {
  const branched = change(undo(change(start, 'b')), 'c')
  expect(redo(branched)).toBe(branched)
  expect(undo(branched).now).toBe('a')
})
