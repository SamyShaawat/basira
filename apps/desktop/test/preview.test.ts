import { describe, expect, it } from 'vitest'
import { cellOf, columnsOf, firstOf, GAP, rowsOf, zoomOf } from '../src/core/preview'

describe('the places of the pages', () => {
  it('puts single pages below each other', () => {
    expect([0, 1, 2].map((page) => cellOf(page, 'single', 3))).toEqual(
      [0, 1, 2].map((row) => ({ row, column: 0 })),
    )
    expect(rowsOf('single', 3)).toBe(3)
    expect(firstOf(2, 'single', 3)).toBe(2)
  })

  it('puts the first of facing pages on the right, as in a book', () => {
    expect([0, 1, 2, 3].map((page) => cellOf(page, 'facing', 4))).toEqual([
      { row: 0, column: 1 },
      { row: 1, column: 0 },
      { row: 1, column: 1 },
      { row: 2, column: 0 },
    ])
    expect([0, 1, 2].map((row) => firstOf(row, 'facing', 4))).toEqual([0, 1, 3])
    expect(rowsOf('facing', 1)).toBe(1)
  })

  it('makes the overview about as wide as high', () => {
    expect([1, 2, 3, 4, 5, 9, 10].map((pages) => columnsOf('all', pages))).toEqual([1, 2, 2, 2, 3, 3, 4])
    expect(cellOf(2, 'all', 3)).toEqual({ row: 1, column: 0 })
  })
})

describe('the zoom', () => {
  const sheet = { width: 100, height: 200 }
  const view = { width: 400 + 2 * GAP, height: 400 + 2 * GAP }
  it('fits the width, a page, or all pages', () => {
    expect(zoomOf('width', 'single', 3, sheet, view)).toBe(4)
    expect(zoomOf('page', 'single', 3, sheet, view)).toBe(2)
    expect(zoomOf('width', 'facing', 3, sheet, view)).toBe((400 - GAP) / 200)
    expect(zoomOf('page', 'all', 4, sheet, view)).toBe((400 - GAP) / 400)
  })
  it('keeps a chosen one between its limits, also in no view at all', () => {
    expect(zoomOf(1.5, 'single', 1, sheet, view)).toBe(1.5)
    expect(zoomOf(100, 'single', 1, sheet, view)).toBe(8)
    expect(zoomOf('page', 'single', 1, sheet, { width: 0, height: 0 })).toBe(0.05)
  })
})
