// Tools, window presets, zoom and pan. Grey values and places are computed here and read back.
import type { ElectronApplication, Page } from '@playwright/test'
import { join } from 'node:path'
import { dicom, type Fields } from '../test/dicom'
import { expect, openFolder, test, write } from './app'

/** The linear VOI function of PS3.3 C.11.2.1.2. */
const voi = (x: number, center: number, width: number) =>
  Math.min(255, Math.max(0, ((x - (center - 0.5)) / (width - 1) + 0.5) * 255))

/** The values of the 16 squares of the test image: they cross every preset. */
const VALUES = [-1200, -900, -600, -300, -100, -20, 0, 20, 40, 60, 100, 200, 300, 500, 900, 1500]
const cell = (column: number, row: number) => (row * 4 + column + 11) % 16
const SIZE = 64
/** The stored value of each pixel is its value plus 2000: the file says -2000 to take it off. */
const pattern = (values = VALUES, shift = 0) =>
  Array.from({ length: SIZE * SIZE }, (_, i) =>
    2000 + values[(cell(Math.floor((i % SIZE) / 16), Math.floor(i / SIZE / 16)) + shift) % 16]!,
  )

const plain: Fields = {
  rows: SIZE,
  columns: SIZE,
  values: pattern(),
  intercept: -2000,
  center: [100],
  width: [1000],
}

const series = (number: number, name: string, fields: Fields) =>
  dicom({ seriesUid: `1.2.3.1.${number}`, seriesNumber: number, seriesDescription: name, ...fields })

/** Image `n` of a series: shifted squares and a window of its own. */
const slice = (n: number, more: Fields = {}) =>
  dicom({ ...plain, seriesNumber: 1, instanceNumber: n + 1, values: pattern(VALUES, n), center: [100 + 50 * n], ...more })
const slices = (count: number) =>
  Object.fromEntries(Array.from({ length: count }, (_, n) => [`s${n}`, slice(n)]))

const main = (page: Page) => page.getByRole('main')
const windowText = (page: Page) => main(page).locator('.window')
const tools = (page: Page) => page.getByRole('group', { name: 'Image tools' })
const tool = (page: Page, name: string) => tools(page).getByRole('button', { name, exact: true })
const preset = (page: Page) => tools(page).getByRole('combobox', { name: 'Window preset' })
const area = (page: Page) => page.getByRole('group', { name: 'Image area' })
const rows = (page: Page) => page.getByRole('complementary', { name: 'Series' }).locator('.row')
const count = (page: Page) => page.getByRole('group', { name: 'Playback' })

const active = async (page: Page, name: string) => {
  await expect(tools(page).getByRole('button', { pressed: true })).toHaveText([name])
  await expect(area(page)).toHaveAttribute('data-tool', name)
}

type Shot = { width: number; height: number; at: (x: number, y: number) => number[] }

async function shot(app: ElectronApplication, page: Page): Promise<Shot> {
  const clip = (await area(page).boundingBox())!
  const png = (await page.screenshot({ clip })).toString('base64')
  const { width, height, bitmap } = await app.evaluate(({ nativeImage }, png) => {
    const image = nativeImage.createFromBuffer(Buffer.from(png, 'base64'))
    return { ...image.getSize(), bitmap: image.toBitmap().toString('base64') }
  }, png)
  const bytes = Buffer.from(bitmap, 'base64')
  return {
    width,
    height,
    at: (x, y) => [...bytes.subarray((y * width + x) * 4, (y * width + x) * 4 + 3)],
  }
}

/** Where the image is: its middle and its size in the image area. */
type Place = { x: number; y: number; width: number; height: number }

/** Where a fitted image of this shape stands. */
async function fitted(page: Page, ratio = 1): Promise<Place> {
  const box = (await area(page).boundingBox())!
  const height = Math.min(box.height, box.width / ratio)
  return { x: box.width / 2, y: box.height / 2, width: height * ratio, height }
}

/**
 * The grey of the middle of each square that is in view is the one wanted, and the image is
 * dark outside its place.
 */
async function expectPlaced(
  app: ElectronApplication,
  page: Page,
  place: Place,
  expected: (k: number) => number,
) {
  await expect(async () => {
    const taken = await shot(app, page)
    const inside = (x: number, y: number) =>
      x >= 1 && y >= 1 && x < taken.width - 1 && y < taken.height - 1
    let seen = 0
    for (let row = 0; row < 4; row++)
      for (let column = 0; column < 4; column++) {
        // The middle of the square, and points near its edges, which tell the place closely.
        for (const [u, v] of [[0.5, 0.5], [0.06, 0.5], [0.94, 0.5], [0.5, 0.06], [0.5, 0.94]]) {
          const x = Math.floor(place.x + ((column + u!) / 4 - 0.5) * place.width)
          const y = Math.floor(place.y + ((row + v!) / 4 - 0.5) * place.height)
          if (!inside(x, y)) continue
          // Where the image is enlarged the edge of a square is smeared over more pixels.
          if (place.width > 2000 && u !== v) continue
          seen++
          // Away from the middle of a square the file's pixels of one value surround the point.
          for (const channel of taken.at(x, y))
            expect(Math.abs(channel - expected(cell(column, row))), `${column},${row}`)
              .toBeLessThanOrEqual(2)
        }
      }
    expect(seen).toBeGreaterThan(0)
    // Just outside the image, on each side that is in view: the dark around it.
    for (const [x, y] of [
      [place.x - place.width / 2 - 4, place.y],
      [place.x + place.width / 2 + 4, place.y],
      [place.x, place.y - place.height / 2 - 4],
      [place.x, place.y + place.height / 2 + 4],
    ])
      if (inside(Math.floor(x!), Math.floor(y!)))
        expect(taken.at(Math.floor(x!), Math.floor(y!))).toEqual([15, 8, 5])
  }).toPass({ timeout: 5000 })
}

/** The squares in the window of this width and level, as the text and the pixels show it. */
async function expectWindow(
  app: ElectronApplication,
  page: Page,
  width: number,
  level: number,
  { shift = 0, place, invert = false }: { shift?: number; place?: Place; invert?: boolean } = {},
) {
  await expect(windowText(page)).toHaveText(`W ${width} · L ${level}`)
  await expectPlaced(app, page, place ?? (await fitted(page)), (k) => {
    const grey = voi(VALUES[(k + shift) % 16]!, level, width)
    return invert ? 255 - grey : grey
  })
}

const open = async (
  app: ElectronApplication,
  page: Page,
  data: string,
  files: Record<string, Buffer>,
) => {
  // Under xvfb all windows of a run share one screen and its one real pointer, which rests in
  // the middle. A window over it gets that pointer's events in the middle of a drag when another
  // window opens or closes. Right of the middle it gets none.
  if (process.platform === 'linux')
    await app.evaluate(({ BrowserWindow, screen }) => {
      const { width } = screen.getPrimaryDisplay().bounds
      BrowserWindow.getAllWindows()[0]!.setPosition(width / 2 + 1, 0)
    })
  await write(data, files)
  await openFolder(app, page, data)
  await expect(windowText(page)).toHaveText(/^W /)
}

/** A point of the image area, from its top left corner, on the screen. */
async function point(page: Page, x: number, y: number) {
  const box = (await area(page).boundingBox())!
  return [box.x + x, box.y + y] as const
}

async function drag(page: Page, dx: number, dy: number, button: 'left' | 'right' | 'middle' = 'left') {
  const box = (await area(page).boundingBox())!
  const [x, y] = [Math.round(box.x + box.width / 2), Math.round(box.y + box.height / 2)]
  await page.mouse.move(x, y)
  await page.mouse.down({ button })
  await page.mouse.move(x + dx, y + dy, { steps: 4 })
  await page.mouse.up({ button })
}

async function ctrlWheel(page: Page, deltaY: number) {
  await page.evaluate(() => {
    const wheeled = new Promise((done) => addEventListener('wheel', done, { once: true }))
    Object.assign(window, { wheeled })
  })
  await page.keyboard.down('Control')
  await page.mouse.wheel(0, deltaY)
  // The call returns before the page has the event: what follows must not overtake it.
  await page.evaluate(async () => void (await (window as unknown as { wheeled: Promise<Event> }).wheeled))
  await page.keyboard.up('Control')
}

const settle = (page: Page) => page.waitForTimeout(300)

const PRESETS = [
  ['1', 'Soft tissue', 400, 40],
  ['2', 'Lung', 1500, -600],
  ['3', 'Bone', 2000, 300],
  ['4', 'Brain', 80, 40],
  ['5', 'Liver', 150, 90],
] as const

/** The 1st to 99th percentile, by the nearest rank, as width and level. */
function percentiles(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b)
  const at = (p: number) => sorted[Math.round((p / 100) * (sorted.length - 1))]!
  const [low, high] = [at(1), at(99)]
  return { width: high - low + 1, level: (low + high + 1) / 2 }
}

test('applies each CT preset by list and by key, and the file window again', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, { a: series(1, 'One', plain) })
  await expect(preset(page).locator('option')).toHaveText([
    'Image default', 'Soft tissue', 'Lung', 'Bone', 'Brain', 'Liver', 'Auto from image',
  ])
  await expectWindow(app, page, 1000, 100)
  for (const [, name, width, level] of PRESETS) {
    await preset(page).selectOption(name)
    await expect(preset(page)).toHaveValue(name)
    await expectWindow(app, page, width, level)
  }
  await preset(page).selectOption('Image default')
  await expectWindow(app, page, 1000, 100)
  for (const [key, name, width, level] of PRESETS) {
    await page.keyboard.press(key)
    await expect(preset(page)).toHaveValue(name)
    await expectWindow(app, page, width, level)
  }
})

for (const modality of ['MR', 'DX'])
  test(`offers only Image default and Auto on ${modality}, where 1 to 5 do nothing`, async ({
    app,
    page,
    data,
  }) => {
    await open(app, page, data, { a: series(1, 'One', { ...plain, modality }) })
    await expect(preset(page).locator('option')).toHaveText(['Image default', 'Auto from image'])
    for (const key of ['1', '2', '3', '4', '5']) await page.keyboard.press(key)
    await preset(page).focus()
    await page.keyboard.press('2')
    await settle(page)
    await expect(preset(page)).toHaveValue('Image default')
    await expectWindow(app, page, 1000, 100)
  })

test('takes the Auto window from the 1st to the 99th percentile of the image', async ({
  app,
  page,
  data,
}) => {
  // Many different values, and a few far outside that the percentiles leave out.
  const values = Array.from({ length: SIZE * SIZE }, (_, i) =>
    i < 20 ? 0 : i > SIZE * SIZE - 21 ? 4000 : 1500 + (i % 1001),
  )
  await open(app, page, data, {
    a: slice(0, { values, slope: 2, intercept: -3000, center: [100] }),
    b: slice(1),
  })
  const wanted = percentiles(values.map((v) => v * 2 - 3000))
  await preset(page).selectOption('Auto from image')
  await expect(windowText(page)).toHaveText(`W ${wanted.width} · L ${wanted.level}`)
  // Auto keeps the values of the image where it was chosen.
  await page.keyboard.press('ArrowDown')
  await expect(count(page)).toContainText('Image 2 of 2')
  await expectWindow(app, page, wanted.width, wanted.level, { shift: 1 })
  // Chosen again, it is computed from the image now shown.
  await preset(page).selectOption('Image default')
  await expectWindow(app, page, 1000, 150, { shift: 1 })
  const second = percentiles(pattern(VALUES, 1).map((v) => v - 2000))
  await preset(page).selectOption('Auto from image')
  await expectWindow(app, page, second.width, second.level, { shift: 1 })
})

test('drags the contrast in four directions, and shows Custom', async ({ app, page, data }) => {
  await open(app, page, data, { a: series(1, 'One', plain) })
  await tool(page, 'Contrast').click()
  await active(page, 'Contrast')
  // File width 1000: a pixel is 2 units. Right widens, left narrows, up lowers, down raises.
  await drag(page, 100, 0)
  await expect(preset(page)).toHaveValue('Custom')
  await expectWindow(app, page, 1200, 100)
  await drag(page, -300, 0)
  await expectWindow(app, page, 600, 100)
  await drag(page, 0, -50)
  await expectWindow(app, page, 600, 0)
  await drag(page, 0, 100)
  await expectWindow(app, page, 600, 200)
  // Custom is a state: it is not offered.
  await expect(preset(page).locator('option[value=Custom]')).toBeDisabled()
  await expect(preset(page).locator('option[value=Custom]')).toHaveAttribute('hidden', '')
  // From a preset, the drag goes on from its values; the width stays 1 or more.
  await preset(page).selectOption('Brain')
  await expect(preset(page).locator('option[value=Custom]')).toHaveCount(0)
  await drag(page, -200, 0)
  await expect(windowText(page)).toHaveText('W 1 · L 40')
  await drag(page, 40, 0)
  await expect(windowText(page)).toHaveText('W 81 · L 40')
})

test('changes nothing by a drag with Select, or without the left button', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, { a: series(1, 'One', plain) })
  await active(page, 'Select')
  await expect(area(page)).toHaveCSS('cursor', 'default')
  await drag(page, 100, 60)
  for (const [name, cursor] of [['Pan', 'grab'], ['Contrast', 'crosshair']]) {
    await tool(page, name!).click()
    await expect(area(page)).toHaveCSS('cursor', cursor!)
    await drag(page, 100, 60, 'right')
    await drag(page, 100, 60, 'middle')
  }
  // Right first, then left as well: still no drag. Left first: the drag ends when it is let go,
  // though the right button is still held.
  const [x, y] = (await point(page, 300, 300)).map(Math.round) as [number, number]
  await page.mouse.move(x, y)
  await page.mouse.down({ button: 'right' })
  await page.mouse.down()
  await page.mouse.move(x + 80, y + 40, { steps: 4 })
  await page.mouse.up()
  await page.mouse.up({ button: 'right' })
  await settle(page)
  await expect(preset(page)).toHaveValue('Image default')
  await expectWindow(app, page, 1000, 100)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.down({ button: 'right' })
  await page.mouse.up()
  await page.mouse.move(x + 80, y + 40, { steps: 4 })
  await page.mouse.up({ button: 'right' })
  await settle(page)
  await expect(preset(page)).toHaveValue('Image default')
  await expectWindow(app, page, 1000, 100)
})

test('pans by the distance of the drag, also when it is let go outside', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, { a: series(1, 'One', plain) })
  await tool(page, 'Pan').click()
  await drag(page, 120, -80)
  const home = await fitted(page)
  const moved = { ...home, x: home.x + 120, y: home.y - 80 }
  await expectWindow(app, page, 1000, 100, { place: moved })
  // Small steps add up.
  const [x, y] = await point(page, 300, 300)
  await page.mouse.move(Math.round(x), Math.round(y))
  await page.mouse.down()
  for (let i = 1; i <= 30; i++) await page.mouse.move(Math.round(x) - i, Math.round(y) + i)
  await page.mouse.up()
  const back = { ...home, x: home.x + 90, y: home.y - 50 }
  await expectWindow(app, page, 1000, 100, { place: back })
  // Out of the area, onto the series list, and let go there: the move goes on and ends.
  await page.mouse.move(Math.round(x), Math.round(y))
  await page.mouse.down()
  await page.mouse.move(Math.round(x) - 500, Math.round(y), { steps: 5 })
  await page.mouse.up()
  const far = { ...back, x: back.x - 500 }
  await expectWindow(app, page, 1000, 100, { place: far })
  await page.mouse.move(Math.round(x) + 50, Math.round(y) + 50, { steps: 3 })
  await settle(page)
  await expectWindow(app, page, 1000, 100, { place: far })
})

/** The place after a zoom by `factor` that keeps the point under the pointer. */
const zoomed = (place: Place, factor: number, x: number, y: number): Place => ({
  x: x + (place.x - x) * factor,
  y: y + (place.y - y) * factor,
  width: place.width * factor,
  height: place.height * factor,
})

test('zooms by 1.1 a notch around the pointer, within limits, and leaves the page alone', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, { a: series(1, 'One', plain), b: series(2, 'Two', plain) })
  const home = await fitted(page)
  const size = () => page.evaluate(() => [innerWidth, devicePixelRatio, scrollY])
  const before = await size()
  const box = (await area(page).boundingBox())!
  // A pointer off the middle, on a whole pixel of the page.
  const [px, py] = [Math.round(box.x + home.x - 150), Math.round(box.y + home.y + 100)]
  const [x, y] = [px - box.x, py - box.y]
  await page.mouse.move(px, py)
  await ctrlWheel(page, -100)
  await expectWindow(app, page, 1000, 100, { place: zoomed(home, 1.1, x, y) })
  // Three notches in one event, then one back.
  await ctrlWheel(page, -360)
  await ctrlWheel(page, 100)
  await expectWindow(app, page, 1000, 100, { place: zoomed(home, 1.1 ** 3, x, y) })
  // A trackpad: small movements are added up.
  for (let i = 0; i < 4; i++) await ctrlWheel(page, -12)
  await expectWindow(app, page, 1000, 100, { place: zoomed(home, 1.1 ** 4, x, y) })
  expect(await size()).toEqual(before)
  // Travel of the plain wheel does not count for the zoom.
  for (let i = 0; i < 3; i++) await page.mouse.wheel(0, -12)
  await ctrlWheel(page, -12)
  await settle(page)
  await expectWindow(app, page, 1000, 100, { place: zoomed(home, 1.1 ** 4, x, y) })

  // The limits, seen around the middle: 20 times the fit, and a tenth of it.
  await page.keyboard.press('f')
  const middle = [Math.round(box.x + home.x), Math.round(box.y + home.y)] as const
  await page.mouse.move(...middle)
  for (let i = 0; i < 3; i++) await ctrlWheel(page, 1200)
  const least = zoomed(home, 0.1, middle[0] - box.x, middle[1] - box.y)
  await expect(async () => {
    const taken = await shot(app, page)
    const lit: number[] = []
    for (let x = 0; x < taken.width; x++)
      if (taken.at(x, Math.floor(least.y))[1]! !== 8) lit.push(x)
    expect(Math.abs(lit.at(-1)! - lit[0]! + 1 - least.width)).toBeLessThanOrEqual(2)
  }).toPass({ timeout: 5000 })
  // One notch up from the limit is 1.1 times the limit: nothing was stored beyond it.
  await ctrlWheel(page, -100)
  await expect(async () => {
    const taken = await shot(app, page)
    const lit: number[] = []
    for (let x = 0; x < taken.width; x++)
      if (taken.at(x, Math.floor(least.y))[1]! !== 8) lit.push(x)
    expect(Math.abs(lit.at(-1)! - lit[0]! + 1 - least.width * 1.1)).toBeLessThanOrEqual(2)
  }).toPass({ timeout: 5000 })
  for (let i = 0; i < 8; i++) await ctrlWheel(page, -1200)
  // At 20 times one square covers the whole area; one notch down from the limit is 20/1.1,
  // and the edge of that square, off the middle, shows it.
  await ctrlWheel(page, 100)
  const most = zoomed(home, 20 / 1.1, middle[0] - box.x, middle[1] - box.y)
  await tool(page, 'Pan').click()
  // Bring the left edge of the image to the middle of the area.
  const edge = most.x - most.width / 2
  let left = home.x - edge
  while (left > 0) {
    const step = Math.min(left, 400)
    const start = Math.round(box.x + home.x - 200)
    await page.mouse.move(start, middle[1])
    await page.mouse.down()
    await page.mouse.move(start + Math.round(step), middle[1])
    await page.mouse.up()
    left -= Math.round(step) || step
  }
  await expect(async () => {
    const taken = await shot(app, page)
    let first = 0
    while (first < taken.width - 1 && taken.at(first, Math.floor(most.y))[1]! === 8) first++
    expect(Math.abs(first - home.x)).toBeLessThanOrEqual(8)
  }).toPass({ timeout: 5000 })
})

test('keeps the aspect ratio of unequal spacing when zoomed and panned, and Fit restores all', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, { a: series(1, 'Tall', { ...plain, spacing: [2, 1] }) })
  const home = await fitted(page, 0.5)
  await expectWindow(app, page, 1000, 100, { place: home })
  await tool(page, 'Pan').click()
  await page.mouse.move(...(await point(page, home.x, home.y)).map(Math.round) as [number, number])
  const [px, py] = (await point(page, home.x, home.y)).map(Math.round)
  const box = (await area(page).boundingBox())!
  await ctrlWheel(page, -240)
  await drag(page, 70, 30)
  const placed = zoomed(home, 1.21, px! - box.x, py! - box.y)
  await preset(page).selectOption('Lung')
  await expectWindow(app, page, 1500, -600, { place: { ...placed, x: placed.x + 70, y: placed.y + 30 } })
  await tool(page, 'Fit').click()
  await expect(preset(page)).toHaveValue('Image default')
  await active(page, 'Pan')
  await expectWindow(app, page, 1000, 100, { place: home })
})

test('keeps window, pan and zoom while scrolling and playing, and resets for another series', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, { ...slices(3), other: series(2, 'Other', plain) })
  await expectWindow(app, page, 1000, 100)
  await tool(page, 'Pan').click()
  await drag(page, 60, 40)
  const home = await fitted(page)
  const box = (await area(page).boundingBox())!
  const middle = [Math.round(box.x + home.x), Math.round(box.y + home.y)] as const
  await page.mouse.move(...middle)
  await ctrlWheel(page, -100)
  const place = zoomed(
    { ...home, x: home.x + 60, y: home.y + 40 },
    1.1,
    middle[0] - box.x,
    middle[1] - box.y,
  )
  // Image default: each image with its file's window, at the same place.
  await expectWindow(app, page, 1000, 100, { place })
  await page.keyboard.press('ArrowDown')
  await expectWindow(app, page, 1000, 150, { place, shift: 1 })
  // Back to Image default after a preset: still each file's own window.
  await preset(page).selectOption('Soft tissue')
  await expectWindow(app, page, 400, 40, { place, shift: 1 })
  await page.keyboard.press('End')
  await expect(count(page)).toContainText('Image 3 of 3')
  await expectWindow(app, page, 400, 40, { place, shift: 2 })
  await preset(page).selectOption('Image default')
  await expectWindow(app, page, 1000, 200, { place, shift: 2 })
  await page.keyboard.press('Home')
  await expectWindow(app, page, 1000, 100, { place })
  await page.keyboard.press('ArrowDown')
  await expectWindow(app, page, 1000, 150, { place, shift: 1 })

  // Playing: neither tool, preset nor zoom stops it, and all of them stay.
  const play = page.getByRole('button', { name: 'Play', exact: true })
  await play.click()
  await page.keyboard.press('2')
  await page.keyboard.press('c')
  await page.keyboard.press('p')
  await page.mouse.move(...middle)
  await ctrlWheel(page, -100)
  await ctrlWheel(page, 100)
  await drag(page, 10, 0)
  await drag(page, -10, 0)
  await page.waitForTimeout(700)
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  await page.keyboard.press('Home')
  await expect(count(page)).toContainText('Image 1 of 3')
  await expectWindow(app, page, 1500, -600, { place })

  await rows(page).nth(1).click()
  await expect(count(page)).toContainText('of 1')
  await active(page, 'Pan')
  await expect(preset(page)).toHaveValue('Image default')
  await expectWindow(app, page, 1000, 100)
  await rows(page).first().click()
  await expect(count(page)).toContainText('of 3')
  await expectWindow(app, page, 1000, 100)
})

test('resets on return from the start page and for another study, and keeps the tool', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, join(data, 'study'), { a: series(1, 'One', plain) })
  const change = async () => {
    await tool(page, 'Pan').click()
    await drag(page, 100, 50)
    await preset(page).selectOption('Lung')
    await tool(page, 'Contrast').click()
  }
  const reset = async () => {
    await active(page, 'Contrast')
    await expect(preset(page)).toHaveValue('Image default')
    await expectWindow(app, page, 1000, 100)
  }
  await change()
  await page.getByRole('menuitem', { name: 'View', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Start page' }).click()
  await page.getByRole('button', { name: 'Return to the open study' }).click()
  await reset()
  await change()
  await write(join(data, 'second'), { b: series(1, 'Other', plain) })
  await openFolder(app, page, join(data, 'second'))
  await expect(rows(page)).toContainText(['Other'])
  await reset()
  // Without a study there is no tool to keep.
  await page.keyboard.press('Control+w')
  await openFolder(app, page, join(data, 'study'))
  await expect(windowText(page)).toHaveText(/^W /)
  await active(page, 'Select')
})

test('takes the tool keys from the image, the list, the slider, the preset list and buttons', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, { ...slices(3), other: series(2, 'Other', plain) })
  const places = [
    () => area(page).focus(),
    () => rows(page).first().focus(),
    () => page.getByRole('slider', { name: 'Image' }).focus(),
    () => preset(page).focus(),
    () => page.getByRole('button', { name: 'Next' }).focus(),
    () => tool(page, 'Fit').focus(),
  ]
  for (const focus of places) {
    await focus()
    for (const [key, name] of [['p', 'Pan'], ['c', 'Contrast'], ['Escape', 'Select'], ['Shift+P', 'Select']]) {
      await page.keyboard.press(key!)
      await active(page, name!)
    }
    await page.keyboard.press('2')
    await expect(windowText(page)).toHaveText('W 1500 · L -600')
    await expect(preset(page)).toHaveValue('Lung')
    await page.keyboard.press('f')
    await expect(windowText(page)).toHaveText('W 1000 · L 100')
    await expect(preset(page)).toHaveValue('Image default')
  }
  // In the preset list another letter picks an entry; the key of a tool changes the tool only.
  await preset(page).focus()
  await page.keyboard.press('b')
  await expect(preset(page)).not.toHaveValue('Image default')
  await preset(page).selectOption('Image default')
  await preset(page).focus()
  await page.waitForTimeout(1100)
  await page.keyboard.press('c')
  await active(page, 'Contrast')
  await settle(page)
  await expect(preset(page)).toHaveValue('Image default')
})

test('leaves the tool keys to a menu, a dialog, a text field and held modifiers', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, { a: series(1, 'One', plain) })
  await tool(page, 'Pan').click()
  await preset(page).selectOption('Bone')
  const press = async () => {
    for (const key of ['c', 'f', '2', 'Control+c', 'Alt+c', 'Meta+c']) await page.keyboard.press(key)
    await settle(page)
    await active(page, 'Pan')
    await expect(windowText(page)).toHaveText('W 2000 · L 300')
  }
  // Modifiers, with nothing else in the way.
  await area(page).focus()
  for (const key of ['Control+c', 'Control+f', 'Control+2', 'Shift+C', 'Shift+F']) await page.keyboard.press(key)
  await settle(page)
  await active(page, 'Pan')
  await expect(windowText(page)).toHaveText('W 2000 · L 300')

  await page.getByRole('menuitem', { name: 'Help', exact: true }).click()
  await press()
  // Escape closes the menu, and only that.
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await active(page, 'Pan')

  await page.keyboard.press('Control+Slash')
  await expect(page.getByRole('dialog')).toBeVisible()
  await press()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await active(page, 'Pan')

  await page.evaluate(() => {
    const field = document.createElement('input')
    field.setAttribute('aria-label', 'Field')
    document.querySelector('.topbar')!.append(field)
    field.focus()
  })
  await press()
  await page.keyboard.press('Escape')
  await active(page, 'Pan')
  await expect(page.getByRole('textbox', { name: 'Field' })).toHaveValue('cf2')
})

test('keeps the keys after the tool bar is used by mouse', async ({ app, page, data }) => {
  await open(app, page, data, slices(3))
  await area(page).focus()
  await tool(page, 'Pan').click()
  await expect(area(page)).toBeFocused()
  await page.keyboard.press('Space')
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible()
  await page.keyboard.press('Space')
  await page.keyboard.press('Home')
  await tool(page, 'Fit').click()
  await preset(page).click()
  await preset(page).selectOption('Lung')
  await expect(area(page)).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(count(page)).toContainText('Image 2 of 3')
  await expect(preset(page)).toHaveValue('Lung')
  // By keyboard the list keeps the focus, and its arrows.
  await preset(page).focus()
  await page.keyboard.press('ArrowDown')
  await expect(preset(page)).toHaveValue('Bone')
  await expect(preset(page)).toBeFocused()
})

test('applies presets and the contrast drag to a MONOCHROME1 image', async ({ app, page, data }) => {
  const inverted = { photometric: 'MONOCHROME1' }
  await open(app, page, data, { a: slice(0, inverted), b: slice(1, inverted) })
  const invert = true
  await expectWindow(app, page, 1000, 100, { invert })
  await preset(page).selectOption('Lung')
  await expectWindow(app, page, 1500, -600, { invert })
  await page.keyboard.press('ArrowDown')
  await expectWindow(app, page, 1500, -600, { invert, shift: 1 })
  await preset(page).selectOption('Image default')
  await expectWindow(app, page, 1000, 150, { invert, shift: 1 })
  await tool(page, 'Contrast').click()
  await drag(page, 100, 0)
  await expectWindow(app, page, 1200, 150, { invert, shift: 1 })
  await page.keyboard.press('f')
  await expectWindow(app, page, 1000, 150, { invert, shift: 1 })
})

test('keeps window and zoom past an image that cannot be shown', async ({ app, page, data }) => {
  const junk = new Uint8Array(64).fill(7)
  const unreadable = { syntax: '1.2.840.10008.1.2.4.100', frame: junk }
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(String(error)))
  await open(app, page, data, {
    ...slices(3),
    s1: slice(1, unreadable),
    other: series(2, 'Broken', { ...plain, ...unreadable }),
  })
  await preset(page).selectOption('Lung')
  const home = await fitted(page)
  const box = (await area(page).boundingBox())!
  const middle = [Math.round(box.x + home.x), Math.round(box.y + home.y)] as const
  await page.mouse.move(...middle)
  await ctrlWheel(page, 240)
  const place = zoomed(home, 1.1 ** -2, middle[0] - box.x, middle[1] - box.y)
  await expectWindow(app, page, 1500, -600, { place })
  await page.keyboard.press('ArrowDown')
  await expect(main(page).getByRole('alert')).toBeVisible()
  // Nothing is shown: there is nothing to change.
  await expect(preset(page)).toBeDisabled()
  await expect(tool(page, 'Fit')).toBeDisabled()
  await tool(page, 'Contrast').click()
  await drag(page, 100, 100)
  await ctrlWheel(page, -100)
  for (const key of ['f', '1']) await page.keyboard.press(key)
  await page.keyboard.press('ArrowDown')
  await expectWindow(app, page, 1500, -600, { place, shift: 2 })
  // After a series of which nothing could be shown, the first one starts fitted all the same.
  await rows(page).nth(1).click()
  await expect(main(page).getByRole('alert')).toBeVisible()
  await rows(page).first().click()
  await expectWindow(app, page, 1000, 100)
  expect(errors).toEqual([])
})

test('keeps a fitted image fitted and a zoomed one in place when the window is resized', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, { a: series(1, 'One', plain) })
  const resize = async (width: number, height: number) => {
    await app.evaluate(
      ({ BrowserWindow }, [width, height]) =>
        BrowserWindow.getAllWindows()[0]!.setContentSize(width!, height!),
      [width, height],
    )
    await page.waitForFunction((width) => innerWidth === width, width)
  }
  await resize(1440, 900)
  await expectWindow(app, page, 1000, 100)
  const home = await fitted(page)
  const box = (await area(page).boundingBox())!
  const middle = [Math.round(box.x + home.x), Math.round(box.y + home.y)] as const
  await tool(page, 'Pan').click()
  await page.mouse.move(...middle)
  await ctrlWheel(page, -240)
  await drag(page, 50, 0)
  const before = zoomed(home, 1.21, middle[0] - box.x, middle[1] - box.y)
  before.x += 50
  await expectWindow(app, page, 1000, 100, { place: before })
  await resize(1024, 700)
  // The same point of the image in the middle, at the same zoom of the new fit.
  const after = await fitted(page)
  const scale = after.width / home.width
  await expectWindow(app, page, 1000, 100, {
    place: {
      x: after.x + (before.x - home.x) * scale,
      y: after.y + (before.y - home.y) * scale,
      width: after.width * 1.21,
      height: after.height * 1.21,
    },
  })
})

test('counts the point where the button is let go', async ({ app, page, data }) => {
  await open(app, page, data, { a: series(1, 'One', plain) })
  await tool(page, 'Contrast').click()
  const [x, y] = (await point(page, 300, 300)).map(Math.round) as [number, number]
  // Under load the last move may not arrive by itself: released 100 to the right of it.
  const cdp = await page.context().newCDPSession(page)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 20, y)
  await expect(windowText(page)).toHaveText('W 1040 · L 100')
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mouseReleased',
    button: 'left',
    buttons: 0,
    x: x + 100,
    y,
    clickCount: 1,
  })
  await expectWindow(app, page, 1200, 100)
  await cdp.detach()
})
