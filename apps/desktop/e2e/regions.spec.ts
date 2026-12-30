// The Angle and ROI tools. Angles and statistics are computed here from the files and read back.
import type { Page } from '@playwright/test'
import { type Fields } from '../test/dicom'
import { expect, openFolder, test } from './app'
import {
  announced,
  area,
  canvas,
  clickAt as click,
  colour,
  ctrlWheel,
  discard,
  draw,
  ends,
  fitted,
  HINT,
  labels,
  lines,
  moveTo,
  open,
  type Place,
  playback,
  readout,
  rows,
  series,
  SIZE,
  slices,
  tool,
  tools,
  zoomed,
} from './drawing'

const GREEN = [74, 222, 128]
const ovals = (page: Page) => area(page).locator('.drawings ellipse')
const clear = (page: Page) => tool(page, 'Clear')

type Spot = readonly [number, number]
/** Three clicks: the corner, then the end of each arm. */
async function clicks(page: Page, place: Place, points: Spot[]) {
  for (const [x, y] of points) await click(page, canvas(place, x, y))
}

/** The degrees at the first point, the corner, by the law of cosines. */
function degrees([v, a, b]: Spot[], [row, column]: number[]) {
  const side = (p: Spot, q: Spot) => Math.hypot((p[0] - q[0]) * column!, (p[1] - q[1]) * row!)
  const [l, r, far] = [side(a!, v!), side(b!, v!), side(a!, b!)]
  return (Math.acos((l * l + r * r - far * far) / (2 * l * r)) * 180) / Math.PI
}

async function shownAngle(page: Page) {
  await expect(readout(page)).toHaveText(/^Angle: [\d.]+ degrees$/)
  return Number((await readout(page).textContent())!.split(' ')[1])
}

/** The corner first. Read in another order the angle would differ. */
const ARMS: Spot[] = [
  [20, 32],
  [50, 14],
  [52, 44],
]

for (const spacing of [
  [1.5, 1.5],
  [2, 0.5],
])
  test(`measures an angle with spacing ${spacing}, fitted and zoomed`, async ({
    app,
    page,
    data,
  }) => {
    await open(app, page, data, { a: series(1, { spacing }) })
    await tool(page, 'Angle').click()
    await expect(tool(page, 'Angle')).toHaveAttribute('aria-pressed', 'true')
    await expect(area(page)).toHaveCSS('cursor', 'crosshair')
    const home = await fitted(page, spacing)
    await clicks(page, home, ARMS)
    const wanted = degrees(ARMS, spacing)
    expect(Math.abs((await shownAngle(page)) - wanted)).toBeLessThanOrEqual(0.5)
    const value = (await readout(page).textContent())!.split(' ')[1]!
    await expect(labels(page)).toHaveText([`${value} deg`])
    await expect(announced(page)).toHaveText(`Angle: ${value} degrees`)
    await expect(lines(page)).toHaveCount(2)
    // The arms are yellow, and the value starts right of the corner, above it.
    const [corner, end] = [canvas(home, 20, 32), canvas(home, 50, 14)]
    expect(
      await colour(app, page, [(end[0] + corner[0]) / 2, (end[1] + corner[1]) / 2]),
    ).toEqual([255, 220, 0])
    const box = (await area(page).boundingBox())!
    const text = (await labels(page).boundingBox())!
    expect(Math.abs(text.x - box.x - (corner[0] + 6))).toBeLessThanOrEqual(4)
    expect(Math.abs(text.y + text.height - box.y - (corner[1] - 6))).toBeLessThanOrEqual(4)

    await clear(page).click()
    await moveTo(page, [box.width / 2, box.height / 2])
    await ctrlWheel(page, -240)
    const around = [Math.round(box.x + box.width / 2) - box.x, Math.round(box.y + box.height / 2) - box.y]
    await clicks(page, zoomed(home, 1.21, around[0]!, around[1]!), ARMS)
    expect(Math.abs((await shownAngle(page)) - wanted)).toBeLessThanOrEqual(0.5)
  })

test('builds an angle click by click: the corner first, and a click that adds nothing is ignored', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, { a: series(1, {}) })
  await page.keyboard.press('a')
  const home = await fitted(page)
  // The first click must be on the image.
  await click(page, [home.left - 10, home.top + 100])
  await moveTo(page, canvas(home, 30, 30))
  await expect(lines(page)).toHaveCount(0)

  const [corner, first, last] = ARMS.map(([x, y]) => canvas(home, x, y)) as [Spot, Spot, Spot]
  /** Both ends of each line, rounded to the screen pixels of the clicks. */
  const stands = async (...wanted: [Spot, Spot][]) => {
    await expect(lines(page)).toHaveCount(wanted.length)
    for (const [i, [from, to]] of wanted.entries()) {
      const found = await ends(lines(page).nth(i))
      found.forEach((v, j) => expect(Math.abs(v - [...from, ...to][j]!)).toBeLessThanOrEqual(1.5))
    }
  }
  await click(page, corner)
  await click(page, corner)
  await expect(lines(page)).toHaveCount(0)
  await moveTo(page, first)
  await stands([corner, first])
  await expect(labels(page)).toHaveCount(0)
  // Nothing to measure yet: the pointer is read.
  await expect(readout(page)).toHaveText('x 50, y 14 · value 1000.0')
  await expect(clear(page)).toBeDisabled()

  await click(page, first)
  // Still on the end of the first arm: there is no second one, and no angle of 0 degrees.
  await expect(labels(page)).toHaveCount(0)
  await click(page, first)
  await click(page, corner)
  await expect(announced(page)).toHaveText('')
  // The pointer is back on the corner: no second arm yet.
  await stands([corner, first])
  await moveTo(page, last)
  await stands([corner, first], [corner, last])
  await expect(labels(page)).toHaveText(/ deg$/)
  await expect(readout(page)).toHaveText(/^Angle: /)
  await expect(announced(page)).toHaveText('')
  await expect(clear(page)).toBeDisabled()
  await click(page, last)
  await expect(announced(page)).toHaveText(/^Angle: /)
  await expect(clear(page)).toBeEnabled()
  // Finished: the pointer moves no arm, and is read again.
  await moveTo(page, canvas(home, 60, 60))
  await stands([corner, first], [corner, last])
  await expect(readout(page)).toHaveText('x 60, y 60 · value 1000.0')

  // Later points outside the image are moved onto it.
  await clear(page).click()
  await click(page, canvas(home, 10, 10))
  await click(page, [home.left - 30, canvas(home, 0, 10)[1]])
  await expect(lines(page)).toHaveCount(1)
  const [, , x2] = await ends(lines(page))
  expect(Math.abs(x2! - home.left)).toBeLessThanOrEqual(1)
})

for (const { what, key, other, count, finished } of [
  { what: 'angle', key: 'a', other: 'm', count: 2, finished: /^Angle: / },
  { what: 'line', key: 'm', other: 'a', count: 1, finished: /^Distance: / },
])
test(`drops a half-finished ${what} for another tool or image, and keeps it through zoom`, async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, { ...slices(3), other: series(2, {}) })
  const home = await fitted(page)
  const at = (n: number) => expect(playback(page)).toContainText(`Image ${n} of 3`)
  const [first, corner] = [canvas(home, 50, 14), canvas(home, 20, 32)]
  const half = async () => {
    await page.keyboard.press(key)
    await click(page, first)
    if (what === 'angle') await click(page, corner)
    // The first line goes from the first click to the second place, as a line's only one does.
    await moveTo(page, what === 'angle' ? canvas(home, 52, 44) : corner)
    await expect(lines(page)).toHaveCount(count)
  }
  const changes: [string, () => Promise<unknown>][] = [
    ['Escape', () => page.keyboard.press('Escape')],
    ['another tool by key', () => page.keyboard.press(other)],
    ['another tool by button', () => tool(page, 'Pan').click()],
    ['the next image by key', () => page.keyboard.press('ArrowDown')],
    ['the next image by wheel', async () => page.mouse.wheel(0, 120)],
    ['playback', () => page.keyboard.press(' ')],
    ['another series', () => rows(page).nth(1).click()],
    [
      'the start page',
      async () => {
        await page.getByRole('menuitem', { name: 'View', exact: true }).click()
        await page.getByRole('menuitem', { name: 'Start page' }).click()
        await page.getByRole('button', { name: 'Return to the open study' }).click()
        await expect(playback(page).locator('.window')).toHaveText(/^W /)
      },
    ],
  ]
  for (const [name, change] of changes) {
    await half()
    await change()
    await expect(lines(page), name).toHaveCount(0)
    if (name === 'Escape') await expect(tool(page, 'Select')).toHaveAttribute('aria-pressed', 'true')
    if (name === 'playback') await page.keyboard.press(' ')
    if (name === 'another series') await rows(page).nth(0).click()
    await page.keyboard.press('Home')
    await at(1)
    await expect(lines(page), name).toHaveCount(0)
    // The next click starts anew.
    await page.keyboard.press(key)
    await click(page, first)
    await moveTo(page, corner)
    await expect(lines(page), name).toHaveCount(1)
    await page.keyboard.press('Escape')
  }

  // Away and back while the button is held: the click is not taken.
  await half()
  await moveTo(page, corner)
  await page.mouse.down()
  await page.keyboard.press('ArrowDown')
  await at(2)
  await page.keyboard.press('ArrowUp')
  await at(1)
  await page.mouse.up()
  await expect(lines(page)).toHaveCount(0)
  // The tool changed while the button is held: nothing is set.
  await page.keyboard.press(key)
  await moveTo(page, first)
  await page.mouse.down()
  await page.keyboard.press('p')
  await page.mouse.up()
  await page.keyboard.press(key)
  await moveTo(page, corner)
  await expect(lines(page)).toHaveCount(0)
  // Also when the press was the second click.
  await half()
  await page.mouse.down()
  await page.keyboard.press('p')
  await page.mouse.up()
  await expect(lines(page)).toHaveCount(0)

  // Zoom, Fit, a preset and a resize keep it, its points on the image.
  await half()
  const box = (await area(page).boundingBox())!
  await moveTo(page, [box.width / 2, box.height / 2])
  await ctrlWheel(page, -240)
  const around = [Math.round(box.x + box.width / 2) - box.x, Math.round(box.y + box.height / 2) - box.y]
  const stands = async (place: Place) =>
    expect(async () => {
      const found = await ends(lines(page).first())
      // The end of a line follows the pointer; an angle's first arm has both ends set.
      const wanted = [...canvas(place, 50, 14), ...canvas(place, 20, 32)].slice(0, count * 2)
      wanted.forEach((v, i) => expect(Math.abs(found[i]! - v)).toBeLessThanOrEqual(1.5))
    }).toPass()
  await stands(zoomed(home, 1.21, around[0]!, around[1]!))
  await tools(page).getByRole('combobox', { name: 'Window preset' }).selectOption('Lung')
  await page.keyboard.press('f')
  await stands(home)
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(1024, 700))
  await page.waitForFunction(() => innerWidth === 1024)
  const small = await fitted(page)
  await stands(small)
  await click(page, canvas(small, 52, 44))
  await expect(announced(page)).toHaveText(finished)
})

test('does not take a half-finished angle for a drawing, and pauses playback at its first click', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, slices(3))
  const home = await fitted(page)
  await page.keyboard.press('a')
  await click(page, canvas(home, 50, 14))
  await moveTo(page, canvas(home, 20, 32))
  await expect(clear(page)).toBeDisabled()
  await clear(page).click({ force: true })
  await expect(lines(page)).toHaveCount(1)
  await page.keyboard.press('m')
  await draw(page, canvas(home, 10, 50), canvas(home, 40, 50))
  await page.keyboard.press('a')
  await click(page, canvas(home, 50, 14))
  await moveTo(page, canvas(home, 20, 32))
  await expect(lines(page)).toHaveCount(2)
  await clear(page).click()
  await expect(lines(page)).toHaveCount(0)
  await moveTo(page, canvas(home, 30, 30))
  await expect(lines(page)).toHaveCount(0)

  const play = playback(page).locator('.play')
  await page.keyboard.press(' ')
  await expect(play).toHaveText('Pause')
  await click(page, canvas(home, 50, 14))
  await expect(play).toHaveText('Play')
  await moveTo(page, canvas(home, 20, 32))
  await expect(lines(page)).toHaveCount(1)
})

/** A slope from the first pixel on, signed. */
const stored = Array.from({ length: SIZE * SIZE }, (_, i) => (i % SIZE) * 10 + Math.floor(i / SIZE) * 5 - 300)
const ramp: Fields = {
  values: stored,
  signed: true,
  slope: 2,
  intercept: -1000,
  center: [-1000],
  width: [2000],
}
/** The corners of the box, off the pixel centres. */
const BOX = [9.7, 12.2, 40.3, 50.6] as const

/** Mean, population SD and count of the values whose pixel centre is inside the oval. */
function statistics(value: (v: number) => number, [x1, y1, x2, y2]: readonly number[]) {
  const inside = stored
    .filter((_, i) => {
      const [x, y] = [i % SIZE, Math.floor(i / SIZE)]
      return (
        ((2 * x - x1! - x2!) / (x2! - x1!)) ** 2 + ((2 * y - y1! - y2!) / (y2! - y1!)) ** 2 <= 1
      )
    })
    .map(value)
  const mean = inside.reduce((sum, v) => sum + v, 0) / inside.length
  const sd = Math.sqrt(inside.reduce((sum, v) => sum + (v - mean) ** 2, 0) / inside.length)
  return { mean, sd }
}

async function region(page: Page) {
  const form = /^ROI mean (-?[\d.]+)( HU)? \(SD ([\d.]+)\), area ([\d.]+) (mm²|px²)(.*)$/
  await expect(readout(page)).toHaveText(form)
  const [, mean, unit, sd, size, square, mark] = form.exec((await readout(page).textContent())!)!
  return { mean: Number(mean), sd: Number(sd), area: Number(size), text: `${unit ?? ''}|${square}${mark}` }
}

const rescaled = (v: number) => v * 2 - 1000
for (const { name, fields, value, spacing, mm, text } of [
  { name: 'CT in HU', fields: {}, value: rescaled, spacing: [1.5, 0.75], mm: true, text: ' HU|mm²' },
  {
    name: 'MONOCHROME1, not inverted',
    fields: { photometric: 'MONOCHROME1' },
    value: rescaled,
    spacing: [1.5, 1.5],
    mm: true,
    text: ' HU|mm²',
  },
  { name: 'MR without a unit', fields: { modality: 'MR' }, value: rescaled, spacing: [1, 1], mm: true, text: '|mm²' },
  {
    name: 'CT without rescale values, without a unit',
    fields: { slope: undefined, intercept: undefined, center: [0] },
    value: (v: number) => v,
    spacing: [1, 1],
    mm: true,
    text: '|mm²',
  },
  {
    name: 'CT with a slope and no intercept, without a unit',
    fields: { intercept: undefined, center: [0] },
    value: (v: number) => v * 2,
    spacing: [1, 1],
    mm: true,
    text: '|mm²',
  },
  {
    name: 'dose, as stored: its further scaling is taken back',
    fields: { modality: 'RTDOSE', slope: undefined, intercept: undefined, doseScaling: 0.01, center: [0] },
    value: (v: number) => v,
    spacing: [1, 1],
    mm: true,
    text: '|mm²',
  },
  {
    name: 'no spacing',
    fields: { spacing: undefined },
    value: rescaled,
    spacing: [1, 1],
    mm: false,
    text: ' HU|px² (uncalibrated)',
  },
  {
    name: 'Imager Pixel Spacing only',
    fields: { spacing: undefined, imagerSpacing: [0.5, 0.5] },
    value: rescaled,
    spacing: [0.5, 0.5],
    mm: true,
    text: ' HU|mm² at detector',
  },
])
  test(`takes the statistics of an oval region: ${name}`, async ({ app, page, data }) => {
    await open(app, page, data, { a: series(1, { ...ramp, spacing, ...fields }) })
    await page.keyboard.press('r')
    await expect(tool(page, 'ROI')).toHaveAttribute('aria-pressed', 'true')
    await expect(area(page)).toHaveCSS('cursor', 'crosshair')
    // Without Pixel Spacing the picture's shape is that of Imager Pixel Spacing or of pixels.
    const home = await fitted(page, spacing)
    const [x1, y1, x2, y2] = BOX
    await draw(page, canvas(home, x1, y1), canvas(home, x2, y2))
    const found = await region(page)
    // The pointer stands on whole pixels of the page, a little beside the corners of the box.
    const view = (await area(page).boundingBox())!
    const image = ([x, y]: readonly [number, number]) => [
      (Math.round(view.x + x) - view.x - home.left) / home.dx - 0.5,
      (Math.round(view.y + y) - view.y - home.top) / home.dy - 0.5,
    ]
    const wanted = statistics(value, [...image(canvas(home, x1, y1)), ...image(canvas(home, x2, y2))])
    expect(found.text).toBe(text)
    expect(Math.abs(found.mean - wanted.mean)).toBeLessThanOrEqual(0.1)
    expect(Math.abs(found.sd - wanted.sd)).toBeLessThanOrEqual(0.1)
    const size = (Math.PI / 4) * (x2 - x1) * (y2 - y1) * (mm ? spacing[0]! * spacing[1]! : 1)
    expect(Math.abs(found.area / size - 1)).toBeLessThan(0.02)
    await expect(labels(page)).toHaveText(/^Mean -?[\d.]+ ± [\d.]+ · [\d.]+ (mm|px)²/)
    await expect(announced(page)).toHaveText((await readout(page).textContent())!)
    // The oval stands on its pixels, whatever their shape.
    await expect(async () => {
      const [cx, cy, rx, ry] = await ovals(page).evaluate((node) =>
        ['cx', 'cy', 'rx', 'ry'].map((n) => Number(node.getAttribute(n))),
      )
      const [left, top] = canvas(home, x1, y1)
      const [right, bottom] = canvas(home, x2, y2)
      expect(Math.abs(cx! - rx! - left)).toBeLessThanOrEqual(1.5)
      expect(Math.abs(cy! - ry! - top)).toBeLessThanOrEqual(1.5)
      expect(Math.abs(cx! + rx! - right)).toBeLessThanOrEqual(1.5)
      expect(Math.abs(cy! + ry! - bottom)).toBeLessThanOrEqual(1.5)
    }).toPass()
  })

test('draws a green oval with its value at its top left, and follows the drag', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, { a: series(1, {}) })
  await page.keyboard.press('r')
  const home = await fitted(page)
  await moveTo(page, canvas(home, 10, 20))
  await page.mouse.down()
  await moveTo(page, canvas(home, 30, 40))
  await expect(labels(page)).toHaveText(/^Mean 1000\.0 ± 0\.0 · [\d.]+ mm²$/)
  const during = await readout(page).textContent()
  await moveTo(page, canvas(home, 50, 50))
  await expect(readout(page)).not.toHaveText(during!)
  await expect(announced(page)).toHaveText('')
  await expect(clear(page)).toBeDisabled()
  await page.mouse.up()
  await expect(announced(page)).toHaveText(/^ROI mean /)
  await expect(ovals(page)).toHaveCount(1)
  const [left, top] = canvas(home, 10, 20)
  const [right, bottom] = canvas(home, 50, 50)
  expect(await colour(app, page, [left, (top + bottom) / 2], GREEN)).toEqual(GREEN)
  // No fill.
  expect(await colour(app, page, [(left + right) / 2, (top + bottom) / 2], GREEN)).not.toEqual(GREEN)
  const box = (await area(page).boundingBox())!
  const text = (await labels(page).boundingBox())!
  expect(Math.abs(text.x - box.x - left)).toBeLessThanOrEqual(4)
  expect(Math.abs(text.y + text.height - box.y - (top - 6))).toBeLessThanOrEqual(4)
})

test('keeps both corners of a region on the image, and adds none without a pixel', async ({
  app,
  page,
  data,
}) => {
  // Large pixels: several screen pixels lie between two pixel centres.
  const values = Array(64).fill(1000)
  await open(app, page, data, { a: series(1, { rows: 8, columns: 8, values, spacing: [1, 1] }) })
  await page.keyboard.press('r')
  const box = (await area(page).boundingBox())!
  const side = Math.min(box.width, box.height)
  const home = { left: (box.width - side) / 2, top: (box.height - side) / 2, dx: side / 8, dy: side / 8 }
  // Each drag, and the line where it ends.
  const at = (x: number, y: number) => `x ${x}, y ${y} · value 1000.0`
  for (const [from, to, line] of [
    [canvas(home, 2, 2), canvas(home, 2, 2), at(2, 2)],
    // No height, no width.
    [canvas(home, 1, 2), canvas(home, 5, 2), at(5, 2)],
    [canvas(home, 2, 1), canvas(home, 2, 5), at(2, 5)],
    // Between pixel centres.
    [canvas(home, 2.2, 2.2), canvas(home, 2.8, 2.8), at(3, 3)],
    // Both corners beside the image: they are moved onto one edge.
    [[home.left - 40, 20], [home.left - 10, 200], HINT],
  ] as const) {
    await draw(page, from, to)
    await expect(ovals(page)).toHaveCount(0)
    await expect(clear(page)).toBeDisabled()
    await expect(readout(page)).toHaveText(line)
  }
  // Started and ended outside: the whole image, 8 by 8 pixels of 1 mm.
  await draw(page, [home.left - 20, 1], [box.width + 100, box.height + 100])
  expect((await region(page)).area).toBe(50)
  const found = await ovals(page).evaluate((node) =>
    ['cx', 'cy', 'rx', 'ry'].map((n) => Number(node.getAttribute(n))),
  )
  const wanted = [home.left + side / 2, home.top + side / 2, side / 2, side / 2]
  found.forEach((v, i) => expect(Math.abs(v - wanted[i]!)).toBeLessThanOrEqual(1))
})

test('drops an unfinished region when the image changes', async ({ app, page, data }) => {
  await open(app, page, data, slices(3))
  await page.keyboard.press('r')
  const home = await fitted(page)
  await moveTo(page, canvas(home, 10, 10))
  await page.mouse.down()
  await moveTo(page, canvas(home, 30, 30))
  await expect(ovals(page)).toHaveCount(1)
  await page.keyboard.press('ArrowDown')
  await expect(playback(page)).toContainText('Image 2 of 3')
  await page.keyboard.press('ArrowUp')
  await expect(playback(page)).toContainText('Image 1 of 3')
  await moveTo(page, canvas(home, 40, 40))
  await page.mouse.up()
  await expect(ovals(page)).toHaveCount(0)
})

test('takes no region of a colour image, and says why', async ({ app, page, data }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await open(app, page, data, { a: series(1, { colour: true, values: undefined }), b: series(2, {}) })
  await page.keyboard.press('r')
  const home = await fitted(page)
  await draw(page, canvas(home, 10, 10), canvas(home, 40, 40))
  await expect(readout(page)).toHaveText('ROI needs a greyscale image.')
  await expect(announced(page)).toHaveText('ROI needs a greyscale image.')
  await expect(ovals(page)).toHaveCount(0)
  await expect(clear(page)).toBeDisabled()
  // Another tool: the reason goes, and a length works on it.
  await page.keyboard.press('m')
  await expect(readout(page)).toHaveText('x 40, y 40 · value 90, 90, 90')
  await draw(page, canvas(home, 10, 10), canvas(home, 40, 40))
  await expect(readout(page)).toHaveText(/^Distance: /)
  await page.keyboard.press('r')
  await draw(page, canvas(home, 10, 10), canvas(home, 40, 40))
  await expect(readout(page)).toHaveText('ROI needs a greyscale image.')
  await rows(page).nth(1).click()
  await expect(readout(page)).toHaveText(HINT)
  expect(errors).toEqual([])
})

test('keeps the three kinds together, the line below of the last, and Clear removes all', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, slices(2))
  const home = await fitted(page)
  await page.keyboard.press('r')
  await draw(page, canvas(home, 5, 5), canvas(home, 25, 25))
  await expect(readout(page)).toHaveText(/^ROI mean /)
  await page.keyboard.press('a')
  await clicks(page, home, ARMS)
  await expect(readout(page)).toHaveText(/^Angle: /)
  await page.keyboard.press('m')
  await draw(page, canvas(home, 8, 55), canvas(home, 48, 55))
  await expect(readout(page)).toHaveText(/^Distance: /)
  await expect(labels(page)).toHaveText([/^Mean /, / deg$/, / mm$/])
  await page.keyboard.press('ArrowDown')
  await expect(readout(page)).toHaveText('x 48, y 55 · value 1000.0')
  await draw(page, canvas(home, 8, 8), canvas(home, 48, 8))
  await page.keyboard.press('ArrowUp')
  await expect(labels(page)).toHaveCount(3)
  // Beside the image again: the last of the three.
  await expect(readout(page)).toHaveText('x 48, y 8 · value 1000.0')
  await clear(page).focus()
  await moveTo(page, [3, 3])
  await expect(readout(page)).toHaveText(/^Distance: /)
  await clear(page).click()
  await expect(labels(page)).toHaveCount(0)
  await expect(ovals(page)).toHaveCount(0)
  await expect(lines(page)).toHaveCount(0)
  await expect(readout(page)).toHaveText(HINT)
  await page.keyboard.press('ArrowDown')
  await expect(labels(page)).toHaveCount(1)
  // Another study's opening drops them.
  await openFolder(app, page, data)
  await discard(page)
  await expect(labels(page)).toHaveCount(0)
})

test('shows the value of a region only while its oval is in view', async ({ app, page, data }) => {
  await open(app, page, data, { a: series(1, {}) })
  await page.keyboard.press('r')
  const home = await fitted(page)
  await draw(page, canvas(home, 16, 16), canvas(home, 48, 48))
  await expect(labels(page)).toBeVisible()
  const box = (await area(page).boundingBox())!
  const radius = 16 * home.dx
  const middle = [box.width / 2, box.height / 2] as const
  let at = canvas(home, 32, 32)
  const panTo = async (x: number, y: number) => {
    await page.keyboard.press('p')
    await draw(page, middle, [middle[0] + x - at[0], middle[1] + y - at[1]])
    at = [x, y]
  }
  // Its box reaches over the top left corner, the oval does not.
  await panTo(-0.8 * radius, -0.8 * radius)
  await expect(labels(page)).toBeHidden()
  // A little further in, the oval does.
  await panTo(-0.6 * radius, -0.6 * radius)
  await expect(labels(page)).toBeVisible()
  // All of the area inside the oval: nothing of its line is seen.
  await panTo(...middle)
  await moveTo(page, middle)
  for (let i = 0; i < 2; i++) await ctrlWheel(page, -1200)
  await expect(labels(page)).toBeHidden()
  await page.keyboard.press('f')
  await expect(labels(page)).toBeVisible()
})

test('shows the value of an angle only while one of its arms is in view', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, { a: series(1, {}) })
  await page.keyboard.press('a')
  const home = await fitted(page)
  // Arms along the top and the left: a line from the end of one to the other crosses the middle.
  await clicks(page, home, [
    [8, 8],
    [56, 8],
    [8, 56],
  ])
  await expect(labels(page)).toBeVisible()
  const box = (await area(page).boundingBox())!
  await moveTo(page, [box.width / 2, box.height / 2])
  for (let i = 0; i < 2; i++) await ctrlWheel(page, -1200)
  await expect(labels(page)).toBeHidden()
  await page.keyboard.press('f')
  await expect(labels(page)).toBeVisible()
})

test('selects Angle by A and ROI by R, but not in a dialog, a text field or with a modifier', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, { a: series(1, {}) })
  const off = () => expect(tool(page, 'Select')).toHaveAttribute('aria-pressed', 'true')
  for (const key of ['Control+a', 'Alt+a', 'Meta+a', 'Shift+A', 'Control+r', 'Alt+r', 'Meta+r', 'Shift+R']) {
    await page.keyboard.press(key)
    await off()
  }
  await page.keyboard.press('Control+/')
  const dialog = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
  await expect(dialog.getByRole('row', { name: 'A Measure an angle' })).toBeVisible()
  await expect(dialog.getByRole('row', { name: 'R Measure an oval region (ROI)' })).toBeVisible()
  await page.keyboard.press('a')
  await page.keyboard.press('r')
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await off()
  await page.evaluate(() => {
    const input = document.body.appendChild(document.createElement('input'))
    input.id = 'field'
    input.focus()
  })
  await page.keyboard.press('a')
  await page.keyboard.press('r')
  await off()
  await page.evaluate(() => document.getElementById('field')!.remove())
  await page.keyboard.press('a')
  await expect(tool(page, 'Angle')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('r')
  await expect(tool(page, 'ROI')).toHaveAttribute('aria-pressed', 'true')
})
