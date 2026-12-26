import { expect, test } from 'vitest'
import { windowTitle } from './title'

test('marks the app name as a working title', () => {
  expect(windowTitle('Viewer')).toBe('Viewer (working title)')
})
