// The Measure tool and Clear. Places and lengths are computed here and read back.
import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { dicom, type Fields } from '../test/dicom'
import { expect, launch, openFolder, test, write } from './app'

const SIZE = 64
/** Dark grey all over: the yellow line shows on it, and the window is the file's own. */
const plain: Fields = {
  rows: SIZE,
  columns: SIZE,
  values: Array(SIZE * SIZE).fill(1000),
  spacing: [1.5, 1.5],
  center: [1000],
  width: [1000],
}
const series = (number: number, fields: Fields) =>
  dicom({ seriesUid: `1.2.3.1.${number}`, seriesNumber: number, ...plain, ...fields })
const slices = (count: number, more: Fields = {}) =>
  Object.fromEntries(
    Array.from({ length: count }, (_, n) => [
      `s${n}`,
      dicom({ ...plain, seriesNumber: 1, instanceNumber: n + 1, ...more }),
    ]),
  )

const area = (page: Page) => page.getByRole('group', { name: 'Image area' })
const tools = (page: Page) => page.getByRole('group', { name: 'Image tools' })
const tool = (page: Page, name: string) => tools(page).getByRole('button', { name, exact: true })
const lines = (page: Page) => area(page).locator('.drawings line')
const labels = (page: Page) => area(page).locator('.drawings text')
const readout = (page: Page) => page.locator('.readout')
const announced = (page: Page) => page.locator('.announce')
const playback = (page: Page) => page.getByRole('group', { name: 'Playback' })
const rows = (page: Page) => page.getByRole('complementary', { name: 'Series' }).locator('.row')

/** Right of the middle of the shared screen, where no other window's pointer gets in (tools.spec). */
async function aside(app: ElectronApplication) {
  if (process.platform === 'linux')
    await app.evaluate(({ BrowserWindow, screen }) => {
      const { width } = screen.getPrimaryDisplay().bounds
      BrowserWindow.getAllWindows()[0]!.setPosition(width / 2 + 1, 0)
    })
}

async function open(
  app: ElectronApplication,
  page: Page,
  data: string,
  files: Record<string, Buffer>,
) {
  await aside(app)
  await write(data, files)
  await openFolder(app, page, data)
  await expect(playback(page).locator('.window')).toHaveText(/^W /)
}

/** Where the image is in the image area: its top left corner and the size of one pixel. */
type Place = { left: number; top: number; dx: number; dy: number }

async function fitted(page: Page, [row, column]: number[] = [1, 1]): Promise<Place> {
  const box = (await area(page).boundingBox())!
  const ratio = column! / row!
  const height = Math.min(box.height, box.width / ratio)
  const width = height * ratio
  return {
    left: (box.width - width) / 2,
    top: (box.height - height) / 2,
    dx: width / SIZE,
    dy: height / SIZE,
  }
}

/** The canvas place of an image point; the centre of the first pixel is (0, 0). */
const canvas = (place: Place, x: number, y: number) =>
  [place.left + (x + 0.5) * place.dx, place.top + (y + 0.5) * place.dy] as const

/** Puts the pointer on a canvas place, on a whole pixel of the page. */
async function moveTo(page: Page, [x, y]: readonly [number, number]) {
  const box = (await area(page).boundingBox())!
  await page.mouse.move(Math.round(box.x + x), Math.round(box.y + y))
}

async function draw(
  page: Page,
  from: readonly [number, number],
  to: readonly [number, number],
) {
  await moveTo(page, from)
  await page.mouse.down()
  await moveTo(page, to)
  await page.mouse.up()
}

/** The ends of each line, as canvas places. */
const ends = (line: Locator) =>
  line.evaluate((node) => ['x1', 'y1', 'x2', 'y2'].map((name) => Number(node.getAttribute(name))))

/** The line stands on these image points, within `slack` screen pixels. */
async function expectLine(
  page: Page,
  place: Place,
  [a, b, c, d]: number[],
  slack = 1.5,
  line = lines(page),
) {
  const wanted = [...canvas(place, a!, b!), ...canvas(place, c!, d!)]
  await expect(async () => {
    const found = await ends(line)
    found.forEach((v, i) => expect(Math.abs(v - wanted[i]!), `${i}`).toBeLessThanOrEqual(slack))
  }).toPass({ timeout: 5000 })
}

/** The number of "Distance: 12.3 mm", with its unit and marks checked. */
async function distance(page: Page, unit: string) {
  const escaped = unit.replace(/[()]/g, '\\$&')
  await expect(readout(page)).toHaveText(new RegExp(`^Distance: [\\d.]+ ${escaped}$`))
  return Number((await readout(page).textContent())!.split(' ')[1])
}

/** The colour of the screen at a canvas place, as red, green, blue. */
async function colour(app: ElectronApplication, page: Page, [x, y]: readonly [number, number]) {
  const box = (await area(page).boundingBox())!
  const png = (
    await page.screenshot({ clip: { x: box.x + x - 1, y: box.y + y - 1, width: 3, height: 3 } })
  ).toString('base64')
  return app.evaluate(({ nativeImage }, png) => {
    const bitmap = nativeImage.createFromBuffer(Buffer.from(png, 'base64')).toBitmap()
    // The yellowest of the nine pixels: blue, green, red in the bitmap.
    let best = [0, 0, 255]
    for (let i = 0; i < bitmap.length; i += 4)
      if (bitmap[i + 2]! - bitmap[i]! > best[0]! - best[2]!)
        best = [bitmap[i + 2]!, bitmap[i + 1]!, bitmap[i]!]
    return best
  }, png)
}

async function ctrlWheel(page: Page, deltaY: number) {
  await page.evaluate(() => {
    const wheeled = new Promise((done) => addEventListener('wheel', done, { once: true }))
    Object.assign(window, { wheeled })
  })
  await page.keyboard.down('Control')
  await page.mouse.wheel(0, deltaY)
  await page.evaluate(async () => void (await (window as unknown as { wheeled: Promise<Event> }).wheeled))
  await page.keyboard.up('Control')
}

/** The place after a zoom by `factor` around the canvas point. */
const zoomed = ({ left, top, dx, dy }: Place, factor: number, x: number, y: number): Place => ({
  left: x + (left - x) * factor,
  top: y + (top - y) * factor,
  dx: dx * factor,
  dy: dy * factor,
})

/** 40 columns and 30 rows apart. */
const POINTS = [8, 16, 48, 46]

for (const { name, spacing, mm, pixel } of [
  { name: 'equal', spacing: [1.5, 1.5], mm: 75, pixel: 1.5 },
  { name: 'unequal', spacing: [2, 0.5], mm: Math.hypot(40 * 0.5, 30 * 2), pixel: 0.5 },
])
  test(`measures a known length with ${name} spacing, fitted, zoomed and panned`, async ({
    app,
    page,
    data,
  }) => {
    await open(app, page, data, { a: series(1, { spacing }) })
    await expect(tool(page, 'Measure')).toBeEnabled()
    await tool(page, 'Measure').click()
    await expect(tool(page, 'Measure')).toHaveAttribute('aria-pressed', 'true')
    await expect(area(page)).toHaveCSS('cursor', 'crosshair')
    await expect(readout(page)).toHaveText('')

    const home = await fitted(page, spacing)
    await draw(page, canvas(home, 8, 16), canvas(home, 48, 46))
    expect(Math.abs((await distance(page, 'mm')) - mm)).toBeLessThanOrEqual(pixel)
    const value = (await readout(page).textContent())!.slice('Distance: '.length)
    await expect(labels(page)).toHaveText([value])
    await expect(announced(page)).toHaveText(`Distance: ${value}`)
    await expectLine(page, home, POINTS)
    // The line is yellow on the screen, and the value stands above its middle.
    const [x, y] = canvas(home, 18, 23.5)
    expect(await colour(app, page, [x, y])).toEqual([255, 220, 0])
    const text = (await labels(page).boundingBox())!
    const box = (await area(page).boundingBox())!
    const middle = canvas(home, 28, 31)
    expect(Math.abs(text.x + text.width / 2 - box.x - middle[0])).toBeLessThanOrEqual(2)
    expect(text.y + text.height / 2 - box.y).toBeLessThan(middle[1] - 4)

    await tool(page, 'Clear').click()
    // Zoomed around the middle of the area and panned: the same points, measured again.
    await moveTo(page, [box.width / 2, box.height / 2])
    await ctrlWheel(page, -240)
    await tool(page, 'Pan').click()
    await draw(page, [box.width / 2, box.height / 2], [box.width / 2 + 20, box.height / 2 - 10])
    await tool(page, 'Measure').click()
    const around = [Math.round(box.x + box.width / 2) - box.x, Math.round(box.y + box.height / 2) - box.y]
    const moved = zoomed(home, 1.21, around[0]!, around[1]!)
    const placed = { ...moved, left: moved.left + 20, top: moved.top - 10 }
    await draw(page, canvas(placed, 8, 16), canvas(placed, 48, 46))
    expect(Math.abs((await distance(page, 'mm')) - mm)).toBeLessThanOrEqual(pixel)
    await expectLine(page, placed, POINTS)
  })

test('shows pixels marked uncalibrated without spacing, and nowhere mm', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, { a: series(1, { spacing: undefined }) })
  await page.keyboard.press('m')
  const home = await fitted(page)
  await draw(page, canvas(home, 8, 16), canvas(home, 48, 46))
  expect(Math.abs((await distance(page, 'px (uncalibrated)')) - 50)).toBeLessThanOrEqual(1)
  await expect(labels(page)).toHaveText(/^[\d.]+ px \(uncalibrated\)$/)
  await expect(announced(page)).toHaveText(/ px \(uncalibrated\)$/)
  await expect(page.locator('body')).not.toContainText(/\bmm\b/)
})

test('marks lengths from Imager Pixel Spacing "at detector"', async ({ app, page, data }) => {
  await open(app, page, data, {
    a: series(1, { spacing: undefined, imagerSpacing: [0.2, 0.2], modality: 'DX' }),
  })
  await page.keyboard.press('m')
  const home = await fitted(page)
  await draw(page, canvas(home, 8, 16), canvas(home, 48, 46))
  expect(Math.abs((await distance(page, 'mm at detector')) - 10)).toBeLessThanOrEqual(0.2)
  await expect(labels(page)).toHaveText(/^[\d.]+ mm at detector$/)
})

test('keeps each line on its image points through zoom, pan, resize and Fit', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, { a: series(1, { spacing: [2, 1] }) })
  await page.keyboard.press('m')
  const spacing = [2, 1]
  const home = await fitted(page, spacing)
  await draw(page, canvas(home, 8, 16), canvas(home, 48, 46))
  // A second line, at the top edge of the image: its value stays inside the area.
  await draw(page, canvas(home, 0, 0), canvas(home, 4, 0))
  await expect(lines(page)).toHaveCount(2)
  const first = lines(page).first()
  const value = await labels(page).first().textContent()
  await expect(readout(page)).toHaveText(`Distance: ${await labels(page).last().textContent()}`)
  const inside = async () => {
    const box = (await area(page).boundingBox())!
    for (const label of await labels(page).all()) {
      const text = (await label.boundingBox())!
      expect(text.y).toBeGreaterThanOrEqual(box.y - 1)
      expect(text.x).toBeGreaterThanOrEqual(box.x - 1)
      expect(text.x + text.width).toBeLessThanOrEqual(box.x + box.width + 1)
    }
  }
  await inside()

  const box = (await area(page).boundingBox())!
  await moveTo(page, [box.width / 2, box.height / 2])
  await ctrlWheel(page, -240)
  const around = [Math.round(box.x + box.width / 2) - box.x, Math.round(box.y + box.height / 2) - box.y]
  let place = zoomed(home, 1.21, around[0]!, around[1]!)
  await expectLine(page, place, POINTS, 1.5, first)
  // Zoom does not grow the line or its text.
  await expect(first).toHaveCSS('stroke-width', '2px')
  await expect(labels(page).first()).toHaveCSS('font-size', '14px')

  await tool(page, 'Pan').click()
  await draw(page, [box.width / 2, box.height / 2], [box.width / 2 - 60, box.height / 2 + 30])
  place = { ...place, left: place.left - 60, top: place.top + 30 }
  await expectLine(page, place, POINTS, 1.5, first)

  await page.keyboard.press('f')
  await expectLine(page, home, POINTS, 1.5, first)

  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(1024, 700))
  await page.waitForFunction(() => innerWidth === 1024)
  await expectLine(page, await fitted(page, spacing), POINTS, 1.5, first)
  await inside()
  await expect(labels(page).first()).toHaveText(value!)
})

test('shows the value only while some part of its line is in view', async ({ app, page, data }) => {
  await open(app, page, data, { a: series(1, {}) })
  await page.keyboard.press('m')
  const home = await fitted(page)
  // A diagonal at 45 degrees on the screen.
  await draw(page, canvas(home, 8, 8), canvas(home, 56, 56))
  await expect(labels(page)).toBeVisible()
  const box = (await area(page).boundingBox())!
  const middle = [box.width / 2, box.height / 2] as const
  let at = canvas(home, 32, 32)
  /** Pans until the middle of the line is at this canvas place. */
  const panTo = async (x: number, y: number) => {
    await page.keyboard.press('p')
    await draw(page, middle, [middle[0] + x - at[0], middle[1] + y - at[1]])
    at = [x, y]
  }
  const outside = async () => {
    const [x1, y1, x2, y2] = await ends(lines(page))
    for (const [x, y] of [[x1!, y1!], [x2!, y2!]])
      expect(x < 0 || y < 0 || x > box.width || y > box.height).toBe(true)
  }

  // Past the bottom left corner: the box around the line reaches into the area, the line not.
  await panTo(-30, box.height + 30)
  await outside()
  await expect(labels(page)).toBeHidden()
  // Both ends outside, the line across the corner: its value is inside the area.
  await panTo(30, box.height - 30)
  await outside()
  await expect(labels(page)).toBeVisible()
  const text = (await labels(page).boundingBox())!
  expect(text.x).toBeGreaterThanOrEqual(box.x - 1)
  expect(text.y + text.height).toBeLessThanOrEqual(box.y + box.height + 1)
  // Far out, then back.
  await panTo(box.width + 400, middle[1])
  await outside()
  await expect(labels(page)).toBeHidden()
  await panTo(...middle)
  await expect(labels(page)).toBeVisible()
})

test('shows a line only on its own image, and keeps it while the study is open', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, { ...slices(3), other: series(2, {}) })
  await page.keyboard.press('m')
  const home = await fitted(page)
  await draw(page, canvas(home, 8, 16), canvas(home, 48, 46))
  const text = await readout(page).textContent()
  const at = (n: number) => expect(playback(page)).toContainText(`Image ${n} of 3`)
  const own = async () => {
    await expect(lines(page)).toHaveCount(1)
    await expect(readout(page)).toHaveText(text!)
    await expectLine(page, await fitted(page), POINTS)
  }
  const none = async () => {
    await expect(lines(page)).toHaveCount(0)
    await expect(readout(page)).toHaveText('')
    await expect(tool(page, 'Clear')).toBeDisabled()
  }
  await page.keyboard.press('ArrowDown')
  await at(2)
  await none()
  await page.keyboard.press('ArrowUp')
  await at(1)
  await own()

  // Played through: at each drawn image the line is there on the first one and nowhere else.
  await page.evaluate(() => {
    const seen: string[] = []
    const viewer = document.querySelector('.viewer')!
    new MutationObserver(() => {
      const image = /Image (\d) of/.exec(viewer.textContent!)![1]!
      seen.push(`${image}:${viewer.querySelectorAll('.drawings line').length}`)
    }).observe(viewer, { subtree: true, childList: true, characterData: true })
    Object.assign(window, { seen })
  })
  await page.keyboard.press(' ')
  const seen = () => page.evaluate(() => (window as unknown as { seen: string[] }).seen)
  await expect.poll(async () => (await seen()).filter((s) => s.startsWith('1:')).length).toBeGreaterThan(6)
  await page.keyboard.press(' ')
  const states = await seen()
  expect(states).toContain('2:0')
  expect(states).toContain('3:0')
  // The number and the drawings change in one go or a step apart, never to a wrong line.
  expect(states.filter((s) => s === '2:1' || s === '3:1')).toEqual([])

  await page.keyboard.press('Home')
  await at(1)
  await own()
  // Not even before the new series is drawn: no line is ever over another series.
  await page.evaluate(() => {
    const counts: number[] = []
    new MutationObserver(() =>
      counts.push(document.querySelectorAll('.drawings line').length),
    ).observe(document.querySelector('.viewer')!, { subtree: true, childList: true })
    Object.assign(window, { counts })
  })
  await rows(page).nth(1).click()
  await expect(playback(page)).toContainText('Image 1 of 1')
  await expect(playback(page).locator('.window')).toHaveText(/^W /)
  await none()
  const counts = await page.evaluate(() => (window as unknown as { counts: number[] }).counts)
  expect(counts.length).toBeGreaterThan(0)
  expect(Math.max(...counts)).toBe(0)
  await rows(page).nth(0).click()
  await at(1)
  await own()

  await page.getByRole('menuitem', { name: 'View', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Start page' }).click()
  await expect(page.locator('.viewer')).toHaveCount(0)
  await page.getByRole('button', { name: 'Return to the open study' }).click()
  await own()

  // Closed and opened again: nothing is left.
  await page.keyboard.press('Control+w')
  await expect(page.locator('.viewer')).toHaveCount(0)
  await openFolder(app, page, data)
  await at(1)
  await expect(playback(page).locator('.window')).toHaveText(/^W /)
  await none()
  // Replaced without being closed: gone too.
  await page.keyboard.press('m')
  await draw(page, canvas(home, 8, 16), canvas(home, 48, 46))
  await expect(lines(page)).toHaveCount(1)
  await openFolder(app, page, data)
  await none()
})

test('removes by Clear the lines of the image on the screen only', async ({ app, page, data }) => {
  await open(app, page, data, slices(2))
  const clear = tool(page, 'Clear')
  await expect(clear).toBeDisabled()
  await expect(clear).toHaveCSS('color', 'rgb(148, 163, 184)')
  await page.keyboard.press('m')
  const home = await fitted(page)
  await draw(page, canvas(home, 8, 16), canvas(home, 48, 46))
  await draw(page, canvas(home, 10, 50), canvas(home, 40, 50))
  await page.keyboard.press('ArrowDown')
  await expect(playback(page)).toContainText('Image 2 of 2')
  await draw(page, canvas(home, 5, 5), canvas(home, 25, 5))
  await page.keyboard.press('ArrowUp')
  await expect(lines(page)).toHaveCount(2)

  await area(page).focus()
  await preset(page).selectOption('Lung')
  await clear.click()
  await expect(lines(page)).toHaveCount(0)
  await expect(labels(page)).toHaveCount(0)
  await expect(readout(page)).toHaveText('')
  await expect(clear).toBeDisabled()
  // The tool and the window stay.
  await expect(tool(page, 'Measure')).toHaveAttribute('aria-pressed', 'true')
  await expect(preset(page)).toHaveValue('Lung')
  await expect(clear).not.toBeFocused()

  await page.keyboard.press('ArrowDown')
  await expect(lines(page)).toHaveCount(1)
  // By keyboard: the button keeps the focus.
  await clear.focus()
  await page.keyboard.press('Enter')
  await expect(lines(page)).toHaveCount(0)
  await expect(clear).toBeFocused()
  await expect(clear).toBeDisabled()
})
const preset = (page: Page) => tools(page).getByRole('combobox', { name: 'Window preset' })

test('follows the drag, and adds nothing without a move or from outside the image', async ({
  app,
  page,
  data,
}) => {
  // A wide image: there is dark above and below it.
  const spacing = [1, 2]
  await open(app, page, data, { a: series(1, { spacing }) })
  await page.keyboard.press('m')
  const home = await fitted(page, spacing)
  const start = canvas(home, 8, 16)
  await moveTo(page, start)
  await page.mouse.down()
  await expect(lines(page)).toHaveCount(0)
  await page.mouse.up()
  await expect(lines(page)).toHaveCount(0)
  await expect(tool(page, 'Clear')).toBeDisabled()
  // Away and back: no length.
  await page.mouse.down()
  await moveTo(page, canvas(home, 30, 30))
  await expect(lines(page)).toHaveCount(1)
  await expect(readout(page)).toHaveText(/^Distance: \d/)
  // Nothing is read out while the line moves, and Clear is for finished lines.
  await expect(announced(page)).toHaveText('')
  await expect(tool(page, 'Clear')).toBeDisabled()
  await moveTo(page, start)
  await page.mouse.up()
  await expect(lines(page)).toHaveCount(0)
  await expect(readout(page)).toHaveText('')

  // Started just outside the image: nothing, wherever it goes.
  const [left, top] = canvas(home, -0.5, -0.5)
  await draw(page, [left + 20, top - 3], canvas(home, 30, 30))
  await expect(lines(page)).toHaveCount(0)
  // Just inside, it draws.
  await draw(page, [left + 20, top + 3], canvas(home, 30, 30))
  await expect(lines(page)).toHaveCount(1)
  await tool(page, 'Clear').click()

  // Another button, or the right one, does not draw.
  await moveTo(page, start)
  await page.mouse.down({ button: 'right' })
  await moveTo(page, canvas(home, 30, 30))
  await page.mouse.up({ button: 'right' })
  await expect(lines(page)).toHaveCount(0)
  // The left button let go while the right one is held ends the line.
  await moveTo(page, start)
  await page.mouse.down()
  await page.mouse.down({ button: 'right' })
  await moveTo(page, canvas(home, 48, 16))
  await page.mouse.up()
  await expect(announced(page)).toHaveText(/^Distance: /)
  await moveTo(page, canvas(home, 48, 46))
  await page.mouse.up({ button: 'right' })
  await expectLine(page, home, [8, 16, 48, 16])
})

test('ends a line at the edge of the image when it is let go outside', async ({
  app,
  page,
  data,
}) => {
  // Large pixels: half of one is many screen pixels.
  const values = Array(64).fill(1000)
  await open(app, page, data, { a: series(1, { rows: 8, columns: 8, values, spacing: [1, 1] }) })
  await page.keyboard.press('m')
  const box = (await area(page).boundingBox())!
  const side = Math.min(box.width, box.height)
  const home = { left: (box.width - side) / 2, top: (box.height - side) / 2, dx: side / 8, dy: side / 8 }
  // To the right, past the image and past the area: the last centre is 7, the edge 7.5.
  await draw(page, canvas(home, 2, 3), [box.width + 100, canvas(home, 2, 3)[1]])
  await expectLine(page, home, [2, 3, 7.5, 3])
  expect(Math.abs((await distance(page, 'mm')) - 5.5)).toBeLessThanOrEqual(0.1)
  await tool(page, 'Clear').click()
  // Up and to the left.
  await draw(page, canvas(home, 5, 5), [-100, -100])
  await expectLine(page, home, [5, 5, -0.5, -0.5])
})

test('drops an unfinished line when the image changes, and pauses playback', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, slices(3))
  await page.keyboard.press('m')
  const home = await fitted(page)
  const at = (n: number) => expect(playback(page)).toContainText(`Image ${n} of 3`)
  for (const change of [
    () => page.mouse.wheel(0, 120),
    () => page.keyboard.press('ArrowDown'),
  ]) {
    await page.keyboard.press('Home')
    await at(1)
    await moveTo(page, canvas(home, 8, 16))
    await page.mouse.down()
    await moveTo(page, canvas(home, 30, 30))
    await expect(lines(page)).toHaveCount(1)
    await change()
    await at(2)
    await expect(lines(page)).toHaveCount(0)
    await moveTo(page, canvas(home, 40, 40))
    await page.mouse.up()
    await expect(lines(page)).toHaveCount(0)
    await page.keyboard.press('ArrowUp')
    await at(1)
    await expect(lines(page)).toHaveCount(0)
  }
  // Away and back while the button is held: the line stays dropped.
  await moveTo(page, canvas(home, 8, 16))
  await page.mouse.down()
  await moveTo(page, canvas(home, 30, 30))
  await page.keyboard.press('ArrowDown')
  await at(2)
  await page.keyboard.press('ArrowUp')
  await at(1)
  await moveTo(page, canvas(home, 40, 40))
  await page.mouse.up()
  await expect(lines(page)).toHaveCount(0)

  const play = playback(page).locator('.play')
  await page.keyboard.press(' ')
  await expect(play).toHaveText('Pause')
  await moveTo(page, canvas(home, 8, 16))
  await page.mouse.down()
  await expect(play).toHaveText('Play')
  const shown = (await playback(page).textContent())!.match(/Image \d/)![0]
  await moveTo(page, canvas(home, 48, 46))
  await page.mouse.up()
  await expect(lines(page)).toHaveCount(1)
  await expect(playback(page)).toContainText(shown)
})

test('selects Measure by M, but not in a dialog, a text field or with a modifier', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, { a: series(1, {}) })
  const measure = tool(page, 'Measure')
  const off = () => expect(measure).toHaveAttribute('aria-pressed', 'false')
  for (const key of ['Control+m', 'Alt+m', 'Meta+m', 'Shift+M']) {
    await page.keyboard.press(key)
    await off()
  }
  await page.keyboard.press('Control+/')
  const dialog = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
  await expect(dialog.getByRole('row', { name: 'M Measure a distance' })).toBeVisible()
  await page.keyboard.press('m')
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await off()
  // The application has no text field on this screen yet.
  await page.evaluate(() => {
    const input = document.body.appendChild(document.createElement('input'))
    input.id = 'field'
    input.focus()
  })
  await page.keyboard.press('m')
  await off()
  await page.evaluate(() => document.getElementById('field')!.remove())
  await page.keyboard.press('m')
  await expect(measure).toHaveAttribute('aria-pressed', 'true')
  await expect(area(page)).toHaveAttribute('data-tool', 'Measure')
})

test('draws nothing on an image that cannot be shown', async ({ app, page, data }) => {
  await open(app, page, data, {
    a: series(1, {}),
    b: series(2, { values: [1, 2, 3, 4] }),
  })
  await page.keyboard.press('m')
  const home = await fitted(page)
  await draw(page, canvas(home, 8, 16), canvas(home, 48, 46))
  await rows(page).nth(1).click()
  await expect(page.getByRole('main').getByRole('alert')).toBeVisible()
  await draw(page, canvas(home, 8, 16), canvas(home, 48, 46))
  await expect(page.locator('.drawings')).toHaveCount(0)
  await expect(readout(page)).toHaveText('')
  await expect(tool(page, 'Clear')).toBeDisabled()
})

// Without a GPU Cornerstone draws on the CPU, where its pixel places are counted differently.
test('places a line the same way without a GPU', async ({ userData, data }) => {
  const app = await launch(userData, {}, ['--disable-gpu', '--disable-software-rasterizer'])
  try {
    const page = await app.firstWindow()
    await open(app, page, data, { a: series(1, { spacing: [2, 1] }) })
    expect(await page.evaluate(() => ['webgl', 'webgl2'].some((kind) => document.createElement('canvas').getContext(kind)))).toBe(false)
    await page.keyboard.press('m')
    const home = await fitted(page, [2, 1])
    await draw(page, canvas(home, 8, 16), canvas(home, 48, 46))
    await expectLine(page, home, POINTS, 2)
    expect(Math.abs((await distance(page, 'mm')) - Math.hypot(40, 60))).toBeLessThanOrEqual(1)
    // The ends are on the edge of the image as it is drawn.
    const box = (await area(page).boundingBox())!
    await draw(page, canvas(home, 8, 16), [box.width + 100, canvas(home, 8, 16)[1]])
    await expectLine(page, home, [8, 16, 63.5, 16], 2, lines(page).last())
  } finally {
    await app.close()
  }
})
