// The line under the playback bar: the pointer's position and value, computed here from the files.
import type { Page } from '@playwright/test'
import { type Fields } from '../test/dicom'
import { expect, launch, test } from './app'
import {
  announced,
  area,
  canvas,
  ctrlWheel,
  draw,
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

/** Every pixel differs from its neighbours. */
const stored = Array.from({ length: SIZE * SIZE }, (_, i) => (i % SIZE) + 100 * Math.floor(i / SIZE))
const at = (x: number, y: number) => stored[y * SIZE + x]!
const ramp: Fields = { values: stored, slope: 2, intercept: -1000, center: [2000], width: [8000] }
const hu = (x: number, y: number, n = 0) => `x ${x}, y ${y} · value ${(2 * (at(x, y) + n) - 1000).toFixed(1)} HU`

/** Image points and the pixel each is in; some a third of a pixel off its centre. */
const SPOTS = [
  [[0, 0], [0, 0]],
  [[-0.3, -0.3], [0, 0]],
  [[63, 0], [63, 0]],
  [[0, 63], [0, 63]],
  [[63.3, 63.3], [63, 63]],
  [[31, 32], [31, 32]],
  [[10.3, 19.7], [10, 20]],
  [[10.7, 20.3], [11, 20]],
] as const

/** Points at each spot that is in the area, and reads the line. */
async function reads(page: Page, place: Place, text: (x: number, y: number) => string) {
  const box = (await area(page).boundingBox())!
  let seen = 0
  for (const [[px, py], [x, y]] of SPOTS) {
    const [cx, cy] = canvas(place, px, py)
    if (cx < 1 || cy < 1 || cx > box.width - 1 || cy > box.height - 1) continue
    await moveTo(page, [cx, cy])
    await expect(readout(page)).toHaveText(text(x, y))
    seen++
  }
  return seen
}
const point = (page: Page, place: Place, x: number, y: number) => moveTo(page, canvas(place, x, y))

for (const spacing of [
  [1.5, 1.5],
  [2, 0.5],
])
  test(`reads the pixel under the pointer with spacing ${spacing}, fitted, zoomed and panned`, async ({
    app,
    page,
    data,
  }) => {
    await open(app, page, data, { a: series(1, { ...ramp, spacing }) })
    await expect(readout(page)).toHaveText(HINT)
    const home = await fitted(page, spacing)
    // Every tool reads, without a button.
    for (const name of ['Select', 'Pan', 'Measure', 'Angle', 'ROI', 'Contrast']) {
      await tool(page, name).click()
      await point(page, home, 31, 32)
      await expect(readout(page)).toHaveText(hu(31, 32))
    }
    await tool(page, 'Select').click()
    expect(await reads(page, home, hu)).toBe(SPOTS.length)
    await expect(announced(page)).toHaveText('')

    const box = (await area(page).boundingBox())!
    await moveTo(page, [box.width / 2, box.height / 2])
    await ctrlWheel(page, -240)
    const around = [Math.round(box.x + box.width / 2) - box.x, Math.round(box.y + box.height / 2) - box.y]
    const moved = zoomed(home, 1.21, around[0]!, around[1]!)
    expect(await reads(page, moved, hu)).toBeGreaterThan(2)
    await tool(page, 'Pan').click()
    await draw(page, [box.width / 2, box.height / 2], [box.width / 2 + 60, box.height / 2 + 40])
    expect(await reads(page, { ...moved, left: moved.left + 60, top: moved.top + 40 }, hu)).toBeGreaterThan(1)
  })

const value = (shown: (v: number) => string) => (x: number, y: number) => `x ${x}, y ${y} · value ${shown(at(x, y))}`
const negative = (v: number) => v - 3000

for (const { name, fields, text } of [
  {
    name: 'a fractional slope',
    fields: { slope: 0.25, intercept: -0.5 },
    text: value((v) => `${(v * 0.25 - 0.5).toFixed(1)} HU`),
  },
  {
    name: 'signed values',
    fields: { values: stored.map(negative), signed: true, slope: 1, intercept: 0 },
    text: value((v) => `${negative(v).toFixed(1)} HU`),
  },
  {
    name: 'CT without rescale values, without a unit',
    fields: { slope: undefined, intercept: undefined },
    text: value((v) => v.toFixed(1)),
  },
  {
    name: 'CT with a slope and no intercept, without a unit',
    fields: { intercept: undefined },
    text: value((v) => (2 * v).toFixed(1)),
  },
  { name: 'MR without a unit', fields: { modality: 'MR' }, text: value((v) => (2 * v - 1000).toFixed(1)) },
  {
    name: 'MONOCHROME1, not inverted',
    fields: { photometric: 'MONOCHROME1' },
    text: value((v) => `${(2 * v - 1000).toFixed(1)} HU`),
  },
  {
    name: 'dose, as stored: its further scaling is taken back',
    fields: { modality: 'RTDOSE', slope: undefined, intercept: undefined, doseScaling: 0.01 },
    text: value((v) => v.toFixed(1)),
  },
])
  test(`reads the value: ${name}`, async ({ app, page, data }) => {
    await open(app, page, data, { a: series(1, { ...ramp, ...fields }) })
    expect(await reads(page, await fitted(page, [1.5, 1.5]), text)).toBe(SPOTS.length)
  })

/** Red, green and blue of a pixel, all different. */
const rgb = (x: number, y: number) => [x, y + 64, 200 - x]
/** Full range YBR to RGB, PS3.3 C.7.6.3.1.2. */
const fromYbr = ([y, b, r]: number[]) =>
  [y! + 1.402 * (r! - 128), y! - 0.3441 * (b! - 128) - 0.7141 * (r! - 128), y! + 1.772 * (b! - 128)].map(
    (v) => Math.min(255, Math.max(0, v)),
  )
const samples = Array.from({ length: SIZE * SIZE }, (_, i) => rgb(i % SIZE, Math.floor(i / SIZE))).flat()

for (const photometric of ['RGB', 'YBR_FULL'])
  test(`reads the three values of a colour image stored as ${photometric}`, async ({ app, page, data }) => {
    await open(app, page, data, { a: series(1, { colour: true, photometric, values: samples }) })
    const home = await fitted(page, [1.5, 1.5])
    for (const [x, y] of [[0, 0], [63, 0], [3, 40], [63, 63]] as const) {
      await point(page, home, x, y)
      await expect(readout(page)).toHaveText(new RegExp(`^x ${x}, y ${y} · value \\d+, \\d+, \\d+$`))
      const found = (await readout(page).textContent())!.split('value ')[1]!.split(', ').map(Number)
      // YBR is converted by the loader, which rounds: red, green and blue are shown.
      const wanted = photometric === 'RGB' ? rgb(x, y) : fromYbr(rgb(x, y))
      found.forEach((v, i) => expect(Math.abs(v - wanted[i]!)).toBeLessThanOrEqual(photometric === 'RGB' ? 0 : 1))
    }
  })

test('shows the hint outside the pixels and outside the area', async ({ app, page, data }) => {
  // A wide image: there is dark above and below it.
  const spacing = [1, 2]
  await open(app, page, data, { a: series(1, { ...ramp, spacing }) })
  const home = await fitted(page, spacing)
  await point(page, home, 20, 0)
  await expect(readout(page)).toHaveText(hu(20, 0))
  await point(page, home, 20, -0.8)
  await expect(readout(page)).toHaveText(HINT)
  await point(page, home, 20, 20)
  await expect(readout(page)).toHaveText(hu(20, 20))
  // The tool bar, then the playback bar: the area is left.
  for (const beside of [tools(page), playback(page)]) {
    await point(page, home, 20, 20)
    await expect(readout(page)).toHaveText(hu(20, 20))
    await beside.hover({ position: { x: 3, y: 3 } })
    await expect(readout(page)).toHaveText(HINT)
  }
})

test('follows the screen under a resting pointer: images, zoom, Fit and size', async ({
  app,
  page,
  data,
}) => {
  const files = Object.fromEntries(
    [0, 1, 2].map((n) => [`s${n}`, series(1, { ...ramp, instanceNumber: n + 1, values: stored.map((v) => v + 7 * n) })]),
  )
  await open(app, page, data, files)
  const spacing = [1.5, 1.5]
  const home = await fitted(page, spacing)
  await point(page, home, 40, 24)
  const on = async (image: number, x = 40, y = 24) => {
    await expect(playback(page)).toContainText(`Image ${image} of 3`)
    await expect(readout(page)).toHaveText(hu(x, y, 7 * (image - 1)))
  }
  await on(1)
  await page.mouse.wheel(0, 120)
  await on(2)
  await page.keyboard.press('ArrowDown')
  await on(3)
  await page.keyboard.press('Home')
  await on(1)

  // Played through: each image is read as it is drawn.
  await page.evaluate(() => {
    const seen = new Set<string>()
    const line = document.querySelector('.readout')!
    new MutationObserver(() => seen.add(line.textContent!)).observe(line, {
      subtree: true,
      childList: true,
      characterData: true,
    })
    Object.assign(window, { seen })
  })
  await page.keyboard.press(' ')
  const seen = () => page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen])
  await expect.poll(seen).toEqual(expect.arrayContaining([0, 1, 2].map((n) => hu(40, 24, 7 * n))))
  await page.keyboard.press(' ')
  await page.keyboard.press('Home')
  await on(1)

  // Zoomed four notches around the middle, the pointer staying where it is.
  const box = (await area(page).boundingBox())!
  const [px, py] = canvas(home, 40, 24).map((v, i) => Math.round(v + (i ? box.y : box.x)) - (i ? box.y : box.x))
  await page.keyboard.down('Control')
  await page.mouse.wheel(0, -480)
  await page.keyboard.up('Control')
  // The point under the pointer stays: the zoom is around it.
  await on(1)
  // Around another point, then the pointer is put back without the zoom changing.
  await moveTo(page, [box.width / 2, box.height / 2])
  await ctrlWheel(page, 480)
  await ctrlWheel(page, -480)
  await page.keyboard.press('f')
  await moveTo(page, [px!, py!])
  await on(1)
  const around = [Math.round(box.x + box.width / 2) - box.x, Math.round(box.y + box.height / 2) - box.y]
  /** The pixel under the resting pointer in this place. */
  const under = ({ left, top, dx, dy }: Place) =>
    [Math.floor((px! - left) / dx), Math.floor((py! - top) / dy)] as const
  // A zoom by a wheel event at the middle, which does not move the pointer.
  await area(page).evaluate((node, [x, y]) => {
    const box = node.getBoundingClientRect()
    node.dispatchEvent(
      new WheelEvent('wheel', { deltaY: -480, ctrlKey: true, clientX: box.x + x!, clientY: box.y + y!, bubbles: true }),
    )
  }, around)
  const near = under(zoomed(home, 1.1 ** 4, around[0]!, around[1]!))
  expect(near).not.toEqual([40, 24])
  await on(1, ...near)
  await page.keyboard.press('f')
  await on(1)

  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(1024, 700))
  await page.waitForFunction(() => innerWidth === 1024)
  // The tool bar wraps here, so the area starts lower: the resting pointer has another place in it.
  const small = (await area(page).boundingBox())!
  expect(small.x).toBe(box.x)
  expect(small.y).toBeGreaterThan(box.y)
  const resized = await fitted(page, spacing)
  const [x, y] = under({ ...resized, top: resized.top + small.y - box.y })
  expect([x, y]).not.toEqual([40, 24])
  if (x >= 0 && x < SIZE && y >= 0 && y < SIZE) await on(1, x, y)
  else await expect(readout(page)).toHaveText(HINT)
})

test('shows a measurement while it is drawn, until the pointer moves, and beside the image', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, { ...slices(2, ramp) })
  const home = await fitted(page, [1.5, 1.5])
  await page.keyboard.press('m')
  // The other image has a measurement of its own.
  await page.keyboard.press('ArrowDown')
  await expect(playback(page)).toContainText('Image 2 of 2')
  await draw(page, canvas(home, 4, 4), canvas(home, 24, 4))
  await page.keyboard.press('ArrowUp')
  await expect(playback(page)).toContainText('Image 1 of 2')
  await point(page, home, 8, 16)
  await page.mouse.down()
  // Pressed, not moved: nothing to measure yet.
  await expect(readout(page)).toHaveText(hu(8, 16))
  await point(page, home, 48, 46)
  await expect(readout(page)).toHaveText(/^Distance: /)
  await page.mouse.up()
  const length = `Distance: ${await labels(page).textContent()}`
  await expect(readout(page)).toHaveText(length)
  // Another image and back without a move: that one is read, this one still shows its length.
  await page.keyboard.press('ArrowDown')
  await expect(readout(page)).toHaveText(hu(48, 46))
  await page.keyboard.press('ArrowUp')
  await expect(readout(page)).toHaveText(length)
  await point(page, home, 20, 20)
  await expect(readout(page)).toHaveText(hu(20, 20))
  await expect(lines(page)).toHaveCount(1)
  // Beside the pixels, and beside the area.
  await moveTo(page, [home.left - 20, 100])
  await expect(readout(page)).toHaveText(length)
  await point(page, home, 20, 20)
  await expect(readout(page)).toHaveText(hu(20, 20))
  await playback(page).hover({ position: { x: 3, y: 3 } })
  await expect(readout(page)).toHaveText(length)
  // There, the other image's own.
  await page.keyboard.press('ArrowDown')
  await expect(playback(page)).toContainText('Image 2 of 2')
  await expect(readout(page)).toHaveText(/^Distance: /)
  await expect(readout(page)).not.toHaveText(length)
  await page.keyboard.press('ArrowUp')
  await expect(playback(page)).toContainText('Image 1 of 2')

  // A half-finished angle with no value yet reads the pointer; with one, shows it.
  await page.keyboard.press('a')
  await point(page, home, 50, 14)
  await page.mouse.down()
  await page.mouse.up()
  await point(page, home, 20, 32)
  await expect(readout(page)).toHaveText(hu(20, 32))
  await page.mouse.down()
  await page.mouse.up()
  await point(page, home, 52, 44)
  await expect(readout(page)).toHaveText(/^Angle: /)
  await page.mouse.down()
  await page.mouse.up()
  await expect(readout(page)).toHaveText(/^Angle: /)
  await point(page, home, 20, 20)
  await expect(readout(page)).toHaveText(hu(20, 20))

  // Clear, by keyboard, with the pointer resting on the image.
  await page.keyboard.press('r')
  await draw(page, canvas(home, 10, 10), canvas(home, 30, 30))
  await expect(readout(page)).toHaveText(/^ROI mean /)
  const clear = tool(page, 'Clear')
  await clear.focus()
  await page.keyboard.press('Enter')
  await expect(lines(page)).toHaveCount(0)
  await expect(readout(page)).toHaveText(hu(30, 30))
})

test('keeps the reason of a refused region until the pointer moves', async ({ app, page, data }) => {
  await open(app, page, data, { a: series(1, { colour: true, values: samples }) })
  const home = await fitted(page, [1.5, 1.5])
  await page.keyboard.press('r')
  await point(page, home, 10, 10)
  await expect(readout(page)).toHaveText(`x 10, y 10 · value ${rgb(10, 10).join(', ')}`)
  await page.mouse.down()
  // Also while the button is held and the pointer dragged.
  await point(page, home, 30, 30)
  await page.mouse.up()
  await expect(readout(page)).toHaveText('ROI needs a greyscale image.')
  await point(page, home, 11, 10)
  await expect(readout(page)).toHaveText(`x 11, y 10 · value ${rgb(11, 10).join(', ')}`)
  await moveTo(page, [3, 3])
  await expect(readout(page)).toHaveText(HINT)
})

test('shows the hint while no image is shown', async ({ app, page, data }) => {
  await open(app, page, data, { a: series(1, ramp), b: series(2, { values: [1, 2, 3, 4] }) })
  const home = await fitted(page, [1.5, 1.5])
  await rows(page).nth(1).click()
  await expect(page.getByRole('main').getByRole('alert')).toBeVisible()
  await point(page, home, 20, 20)
  await expect(readout(page)).toHaveText(HINT)
})

test('shows no focus ring around the image after a click and a key', async ({ app, page, data }) => {
  await open(app, page, data, { a: series(1, ramp) })
  const home = await fitted(page, [1.5, 1.5])
  await point(page, home, 20, 20)
  await page.mouse.down()
  await page.mouse.up()
  await page.keyboard.press('Shift')
  // Cornerstone makes its element focusable, and a click on the picture focuses it.
  const canvasElement = area(page).locator('.canvas')
  await expect(canvasElement).toBeFocused()
  expect(await canvasElement.evaluate((node) => node.matches(':focus-visible'))).toBe(true)
  await expect(canvasElement).toHaveCSS('outline-style', 'none')
  await expect(area(page)).toHaveCSS('outline-style', 'none')
  // A control reached by keyboard still shows it.
  await page.keyboard.press('Shift+Tab')
  const focused = page.locator(':focus')
  await expect(focused).toHaveRole('button')
  await expect(focused).not.toHaveCSS('outline-style', 'none')
})

// Without a GPU Cornerstone draws on the CPU, where its pixel places are counted differently.
test('reads the same pixels without a GPU', async ({ userData, data }) => {
  const app = await launch(userData, {}, ['--disable-gpu', '--disable-software-rasterizer'])
  try {
    const page = await app.firstWindow()
    await open(app, page, data, { a: series(1, { ...ramp, spacing: [2, 1] }) })
    expect(await page.evaluate(() => ['webgl', 'webgl2'].some((kind) => document.createElement('canvas').getContext(kind)))).toBe(false)
    expect(await reads(page, await fitted(page, [2, 1]), hu)).toBe(SPOTS.length)
  } finally {
    await app.close()
  }
})
