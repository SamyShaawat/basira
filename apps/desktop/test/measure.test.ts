import { describe, expect, test } from 'vitest'
import {
  angle,
  angleText,
  calibrationOf,
  ellipse,
  length,
  lengthText,
  pointText,
  roiText,
  type Calibration,
  type Image,
  type Point,
} from '../src/core/measure'

// Rows 2 mm apart, columns 0.5 mm apart.
const uneven = calibrationOf([2, 0.5])
const none = calibrationOf()
const p = (x: number, y: number): Point => ({ x, y })

describe('calibration', () => {
  test('Pixel Spacing is row spacing then column spacing, in mm', () => {
    expect(calibrationOf([2, 0.5], [9, 9])).toEqual({ kind: 'mm', row: 2, column: 0.5 })
  })

  test('only Imager Pixel Spacing is at the detector', () => {
    expect(calibrationOf(undefined, [0.2, 0.3])).toEqual({ kind: 'detector', row: 0.2, column: 0.3 })
  })

  test('neither is uncalibrated, in pixels', () => {
    expect(none).toEqual({ kind: 'uncalibrated', row: 1, column: 1 })
  })

  test.each([[[0, 1]], [[1, 0]], [[-1, 1]], [[NaN, 1]], [[1, Infinity]], [[1]], [[1, 1, 1]], [[]]])(
    'rejects spacing %j',
    (bad) => {
      expect(calibrationOf(bad).kind).toBe('uncalibrated')
      expect(calibrationOf(undefined, bad).kind).toBe('uncalibrated')
      expect(calibrationOf(bad, [0.2, 0.2]).kind).toBe('detector')
    },
  )
})

describe('length', () => {
  test('3-4-5 with unequal spacing: 6 columns are 3 mm, 2 rows are 4 mm', () => {
    expect(length(p(1, 1), p(7, 3), uneven)).toBeCloseTo(5, 10)
    expect(length(p(7, 3), p(1, 1), uneven)).toBeCloseTo(5, 10)
  })

  test('uncalibrated is plain pixels', () => {
    expect(length(p(0, 0), p(3, 4), none)).toBe(5)
  })

  test('coincident points', () => {
    expect(length(p(2, 2), p(2, 2), uneven)).toBe(0)
  })
})

describe('angle', () => {
  test('a right angle in mm that is not one in pixels', () => {
    // In mm the arms are (2, 2) and (-2, 2); in pixels their dot product is -15.
    expect(angle(p(10, 10), p(14, 11), p(6, 11), uneven)).toBeCloseTo(90, 10)
    expect(angle(p(10, 10), p(14, 11), p(6, 11), none)).toBeCloseTo(151.93, 2)
  })

  test('45 degrees, vertex first', () => {
    expect(angle(p(0, 0), p(8, 0), p(8, 2), uneven)).toBeCloseTo(45, 10)
  })

  test('0 and 180 degrees', () => {
    expect(angle(p(1, 1), p(3, 2), p(5, 3), uneven)).toBeCloseTo(0, 10)
    expect(angle(p(3, 2), p(1, 1), p(5, 3), uneven)).toBeCloseTo(180, 10)
  })

  test('an arm on the vertex gives no angle', () => {
    expect(angle(p(1, 1), p(1, 1), p(5, 3), uneven)).toBeUndefined()
    expect(angle(p(1, 1), p(5, 3), p(1, 1), uneven)).toBeUndefined()
  })
})

const image = (rows: number, columns: number, more: Partial<Image> = {}): Image => ({
  pixels: Int16Array.from({ length: rows * columns }, (_, i) => ((i * 7919) % 4001) - 2000),
  rows,
  columns,
  modality: 'CT',
  slope: 1,
  intercept: 0,
  ...more,
})

/** Its own loop over every pixel, and its own test of what is inside. */
function reference({ pixels, rows, columns }: Image, a: Point, b: Point, s: number, i: number) {
  const [cx, cy, rx, ry] = [(a.x + b.x) / 2, (a.y + b.y) / 2, (b.x - a.x) / 2, (b.y - a.y) / 2]
  const values: number[] = []
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < columns; x++)
      if (((x - cx) * ry) ** 2 + ((y - cy) * rx) ** 2 <= (rx * ry) ** 2)
        values.push(pixels[y * columns + x]! * s + i)
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length
  const sd = Math.sqrt(values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length)
  return { count: values.length, mean, sd, min: Math.min(...values), max: Math.max(...values) }
}

function matches(target: Image, a: Point, b: Point) {
  const got = ellipse(target, a, b, uneven)!
  const want = reference(target, a, b, target.slope!, target.intercept!)
  expect(got.count).toBe(want.count)
  expect(got.min).toBe(want.min)
  expect(got.max).toBe(want.max)
  expect(got.mean).toBeCloseTo(want.mean, 8)
  expect(got.sd).toBeCloseTo(want.sd, 8)
}

describe('ellipse', () => {
  test('by hand: a circle of radius 1 on values 0 to 8 covers 1, 3, 4, 5, 7', () => {
    const small = image(3, 3, { pixels: [0, 1, 2, 3, 4, 5, 6, 7, 8] })
    expect(ellipse(small, p(0, 0), p(2, 2), none)).toEqual({
      count: 5,
      mean: 4,
      sd: 2, // population: sqrt(20 / 5)
      min: 1,
      max: 7,
      area: Math.PI,
      unit: 'HU',
    })
    // Columns are x: a wide flat ellipse takes the middle row.
    expect(ellipse(small, p(0, 0.9), p(2, 1.1), none)).toMatchObject({ count: 3, mean: 4 })
  })

  test('agrees with a brute-force loop, signed values with slope and intercept', () => {
    matches(image(64, 80, { slope: 2.5, intercept: -1024 }), p(5.3, 7.1), p(61.7, 40.9))
  })

  test('corners may be given in any order', () => {
    const target = image(32, 32)
    const want = ellipse(target, p(3, 4), p(20, 15), none)
    expect(ellipse(target, p(20, 15), p(3, 4), none)).toEqual(want)
    expect(ellipse(target, p(3, 15), p(20, 4), none)).toEqual(want)
  })

  test('area of a large ellipse is within 2% of its pixels', () => {
    const got = ellipse(image(200, 300), p(10, 20), p(250, 180), uneven)!
    expect(got.area).toBeCloseTo(Math.PI * 60 * 160, 8) // 120 mm by 320 mm
    expect(Math.abs(got.count * 1 - got.area) / got.area).toBeLessThan(0.02)
  })

  test.each([
    ['left', p(-10, 5), p(10, 25)],
    ['right', p(30, 5), p(50, 25)],
    ['top', p(5, -10), p(25, 10)],
    ['bottom', p(5, 20), p(25, 40)],
    ['all four', p(-20, -20), p(60, 50)],
  ])('is clipped at the %s edge', (_, a, b) => {
    matches(image(30, 40), a, b)
  })

  test.each([
    ['between pixel centres', p(1.2, 1.2), p(1.8, 1.8)],
    ['outside the image', p(100, 100), p(120, 120)],
    ['flat', p(1, 1), p(5, 1)],
    ['a point', p(2, 2), p(2, 2)],
  ])('%s gives no statistics', (_, a, b) => {
    expect(ellipse(image(8, 8), a, b, none)).toBeUndefined()
  })

  test.each([
    ['not CT', { modality: 'MR', slope: 2, intercept: 10 }, 18],
    ['CT without rescale', { slope: undefined, intercept: undefined }, 4],
    ['CT without intercept', { slope: 2, intercept: undefined }, 4],
    ['CT with slope 0', { slope: 0, intercept: 10 }, 4],
    ['CT with a slope that is no number', { slope: NaN, intercept: 10 }, 4],
  ])('%s has no unit', (_, more, mean) => {
    const small = image(3, 3, { pixels: [0, 1, 2, 3, 4, 5, 6, 7, 8], ...more })
    expect(ellipse(small, p(0, 0), p(2, 2), none)).toMatchObject({ mean, unit: '' })
  })
})

describe('text', () => {
  const mm: Calibration = { kind: 'mm', row: 1, column: 1 }
  const detector: Calibration = { kind: 'detector', row: 1, column: 1 }
  const roi = { count: 9, mean: -783.33, sd: 215.29, min: 0, max: 0, area: 2022.4, unit: 'HU' as const }

  test('as recorded', () => {
    expect(lengthText(187.5, mm)).toEqual({ label: '187.5 mm', line: 'Distance: 187.5 mm' })
    expect(angleText(87.71)).toEqual({ label: '87.7 deg', line: 'Angle: 87.7 degrees' })
    expect(roiText(roi, mm)).toEqual({
      label: 'Mean -783.3 ± 215.3 · 2022 mm²',
      line: 'ROI mean -783.3 HU (SD 215.3), area 2022 mm²',
    })
  })

  test('uncalibrated', () => {
    expect(lengthText(120, none)).toEqual({
      label: '120.0 px (uncalibrated)',
      line: 'Distance: 120.0 px (uncalibrated)',
    })
    expect(roiText({ ...roi, unit: '' as const }, none)).toEqual({
      label: 'Mean -783.3 ± 215.3 · 2022 px² (uncalibrated)',
      line: 'ROI mean -783.3 (SD 215.3), area 2022 px² (uncalibrated)',
    })
  })

  test('at detector', () => {
    expect(lengthText(5, detector).label).toBe('5.0 mm at detector')
    expect(roiText(roi, detector).label).toBe('Mean -783.3 ± 215.3 · 2022 mm² at detector')
    expect(roiText(roi, detector).line).toMatch(/area 2022 mm² at detector$/)
  })

  test('area below 10 has one decimal, and zero has no sign', () => {
    expect(roiText({ ...roi, area: 9.44, mean: -0.02 }, mm).label).toBe(
      'Mean 0.0 ± 215.3 · 9.4 mm²',
    )
    expect(roiText({ ...roi, area: 10.4 }, mm).label).toMatch(/ 10 mm²$/)
  })
})

describe('pointer', () => {
  // 3 columns, 2 rows.
  const ct: Image = { pixels: [0, 1, 2, 10, 11, 12], rows: 2, columns: 3, modality: 'CT', slope: 2, intercept: -1000 }

  test('the pixel whose centre is nearest, column then row, with HU for CT', () => {
    expect(pointText(ct, p(0, 0))).toBe('x 0, y 0 · value -1000.0 HU')
    expect(pointText(ct, p(1.49, 0.51))).toBe('x 1, y 1 · value -978.0 HU')
    expect(pointText(ct, p(-0.5, -0.5))).toBe('x 0, y 0 · value -1000.0 HU')
    expect(pointText(ct, p(2.49, 1.49))).toBe('x 2, y 1 · value -976.0 HU')
  })

  test.each([[-0.51, 0], [0, -0.51], [2.5, 0], [0, 1.5], [NaN, 0]])('nothing outside, at %d, %d', (x, y) => {
    expect(pointText(ct, p(x, y))).toBeUndefined()
  })

  test.each([
    ['not CT', { modality: 'MR' }, '-978.0'],
    ['no slope', { slope: undefined }, '11.0'],
    ['no intercept', { intercept: undefined }, '11.0'],
    ['slope 0', { slope: 0 }, '11.0'],
  ])('no unit: %s', (_, more, value) => {
    expect(pointText({ ...ct, ...more }, p(1, 1))).toBe(`x 1, y 1 · value ${value}`)
  })

  test('a further scaling is taken back before the rescale', () => {
    expect(pointText({ ...ct, factor: 0.5 }, p(1, 1))).toBe('x 1, y 1 · value -956.0 HU')
  })

  test('no -0.0', () => {
    expect(pointText({ ...ct, slope: 0.001, intercept: -0.011 }, p(0, 0))).toBe('x 0, y 0 · value 0.0 HU')
    expect(pointText({ ...ct, slope: 0.001, intercept: -0.04 }, p(0, 0))).toBe('x 0, y 0 · value 0.0 HU')
  })

  test('colour: three of the stored values, no unit', () => {
    const rgba = { pixels: [1, 2, 3, 9, 4, 5, 6, 9], rows: 1, columns: 2, modality: 'US', components: 4 }
    expect(pointText(rgba, p(1, 0))).toBe('x 1, y 0 · value 4, 5, 6')
    expect(pointText({ ...rgba, pixels: [1, 2, 3, 4, 5, 6], components: 3 }, p(1, 0))).toBe('x 1, y 0 · value 4, 5, 6')
  })
})
