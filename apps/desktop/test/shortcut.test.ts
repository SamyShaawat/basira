import { expect, test } from 'vitest'
import { menuLetter, shortcut } from '../src/renderer/shortcut'

const press = (key: string, code: string, held = 'ctrl') => ({
  key,
  code,
  ctrlKey: held.includes('ctrl'),
  shiftKey: held.includes('shift'),
  altKey: held.includes('alt'),
})

test.each([
  ['QWERTY', press('q', 'KeyQ'), 'Ctrl+Q'],
  ['QWERTY with Shift', press('L', 'KeyL', 'ctrl shift'), 'Ctrl+Shift+L'],
  ['AZERTY, the key that types a', press('a', 'KeyQ'), 'Ctrl+A'],
  ['AZERTY, the key that types q', press('q', 'KeyA'), 'Ctrl+Q'],
  ['Arabic', press('ض', 'KeyQ'), 'Ctrl+Q'],
  ['comma', press(',', 'Comma'), 'Ctrl+,'],
  ['period', press('.', 'Period'), 'Ctrl+.'],
  ['slash', press('/', 'Slash'), 'Ctrl+/'],
  ['comma from the physical key', press('و', 'Comma'), 'Ctrl+,'],
  ['period from the physical key', press('ز', 'Period'), 'Ctrl+.'],
  ['slash from the physical key', press('ظ', 'Slash'), 'Ctrl+/'],
  ['AZERTY period, typed with Shift', press('.', 'Comma', 'ctrl shift'), 'Ctrl+.'],
  ['a named key', press('Enter', 'Enter'), 'Ctrl+Enter'],
  ['a function key', press('F1', 'F1', ''), 'F1'],
])('%s', (_name, event, expected) => {
  expect(shortcut(event)).toBe(expected)
})

test('a press with Alt is never a shortcut, and AltGr opens no menu', () => {
  const altGr = press('@', 'KeyQ', 'ctrl alt')
  expect(shortcut(altGr)).toBeUndefined()
  expect(menuLetter(altGr)).toBeUndefined()
  expect(shortcut(press('q', 'KeyQ', 'alt'))).toBeUndefined()
})

test('Alt+letter follows the layout, with the physical key as fallback', () => {
  expect(menuLetter(press('f', 'KeyF', 'alt'))).toBe('F')
  expect(menuLetter(press('a', 'KeyQ', 'alt'))).toBe('A')
  expect(menuLetter(press('ب', 'KeyF', 'alt'))).toBe('F')
  expect(menuLetter(press('f', 'KeyF', ''))).toBeUndefined()
})
