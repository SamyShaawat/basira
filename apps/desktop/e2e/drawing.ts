// What the specs of the drawings on the image share: their files, places and pointer.
import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { dicom, type Fields } from '../test/dicom'
import { expect, openFolder, write } from './app'
import { answer } from './locators'

export const SIZE = 64
/** The linear VOI function of PS3.3 C.11.2.1.2. */
export const voi = (x: number, center: number, width: number) =>
  Math.min(255, Math.max(0, ((x - (center - 0.5)) / (width - 1) + 0.5) * 255))
/** Which of the 16 squares of the pattern stands where: no flip or turn leaves it alike. */
export const cell = (column: number, row: number) => (row * 4 + column + 11) % 16

/** Dark grey all over: the yellow line shows on it, and the window is the file's own. */
export const plain: Fields = {
  rows: SIZE,
  columns: SIZE,
  values: Array(SIZE * SIZE).fill(1000),
  spacing: [1.5, 1.5],
  center: [1000],
  width: [1000],
}
export const series = (number: number, fields: Fields) =>
  dicom({ seriesUid: `1.2.3.1.${number}`, seriesNumber: number, ...plain, ...fields })
/** A series of one image, listed in the order of `number`. */
export const namedSeries = (number: number, name: string, fields: Fields) =>
  dicom({ seriesUid: `1.2.3.1.${number}`, seriesNumber: number, seriesDescription: name, ...fields })

export const slices = (count: number, more: Fields = {}) =>
  Object.fromEntries(
    Array.from({ length: count }, (_, n) => [
      `s${n}`,
      dicom({ ...plain, seriesNumber: 1, instanceNumber: n + 1, ...more }),
    ]),
  )

/** Answers the question asked before measurements are lost. */
export const discard = (page: Page) => answer(page, 'Discard and continue').click()

export const area = (page: Page) => page.getByRole('group', { name: 'Image area' })
export const tools = (page: Page) => page.getByRole('group', { name: 'Image tools' })
export const tool = (page: Page, name: string) => tools(page).getByRole('button', { name, exact: true })
export const lines = (page: Page) => area(page).locator('.drawings line')
export const labels = (page: Page) => area(page).locator('.drawings text')
export const readout = (page: Page) => page.locator('.readout')
/** The line under the playback bar with nothing to show. */
export const HINT = 'Point at the image to see the position and value.'
export const announced = (page: Page) => page.locator('.viewer .announce')
export const playback = (page: Page) => page.getByRole('group', { name: 'Playback' })
/** The text of the window numbers. */
export const windowText = (page: Page) => main(page).locator('.window')
export const main = (page: Page) => page.getByRole('main')
export const preset = (page: Page) => tools(page).getByRole('combobox', { name: 'Window preset' })
export const ovals = (page: Page) => area(page).locator('.drawings ellipse')
export const clear = (page: Page) => tool(page, 'Clear')

/** Right of the middle of the shared screen, where no other window's pointer gets in (tools.spec). */
export async function aside(app: ElectronApplication) {
  if (process.platform === 'linux')
    await app.evaluate(({ BrowserWindow, screen }) => {
      const { width } = screen.getPrimaryDisplay().bounds
      BrowserWindow.getAllWindows()[0]!.setPosition(width / 2 + 1, 0)
    })
}

export async function open(
  app: ElectronApplication,
  page: Page,
  data: string,
  files: Record<string, Buffer>,
) {
  await aside(app)
  await write(data, files)
  await openFolder(app, page, data)
  await expect(playback(page).locator('.window')).toHaveText(/^W /)
  // Drawings start only once the image is rendered, in the frame asked for before that text.
  await page.evaluate(() => new Promise(requestAnimationFrame))
}

/** Where the image is in the image area: its top left corner and the size of one pixel. */
export type Place = { left: number; top: number; dx: number; dy: number }

export async function fitted(page: Page, [row, column]: number[] = [1, 1]): Promise<Place> {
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
export const canvas = (place: Place, x: number, y: number) =>
  [place.left + (x + 0.5) * place.dx, place.top + (y + 0.5) * place.dy] as const

/** The canvas place where `moveTo` leaves the pointer when sent to the middle of the image area. */
export const centre = (box: { x: number; y: number; width: number; height: number }) =>
  [Math.round(box.x + box.width / 2) - box.x, Math.round(box.y + box.height / 2) - box.y] as const

/** Puts the pointer on a canvas place, on a whole pixel of the page. */
export async function moveTo(page: Page, [x, y]: readonly [number, number]) {
  const box = (await area(page).boundingBox())!
  await page.mouse.move(Math.round(box.x + x), Math.round(box.y + y))
}

export async function clickAt(page: Page, at: readonly [number, number]) {
  await moveTo(page, at)
  await page.mouse.down()
  await page.mouse.up()
}

export async function draw(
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
export const ends = (line: Locator) =>
  line.evaluate((node) => ['x1', 'y1', 'x2', 'y2'].map((name) => Number(node.getAttribute(name))))

/** The line stands on these image points, within `slack` screen pixels. */
export async function expectLine(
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
  }).toPass()
}

/** The number of "Distance: 12.3 mm", with its unit and marks checked. */
export async function distance(page: Page, unit: string) {
  const escaped = unit.replace(/[()]/g, '\\$&')
  await expect(readout(page)).toHaveText(new RegExp(`^Distance: [\\d.]+ ${escaped}$`))
  return Number((await readout(page).textContent())!.split(' ')[1])
}

/**
 * The colour of the screen at a canvas place, as red, green, blue: of the nine pixels there
 * the one nearest to the wanted colour, the yellow of the lines unless said otherwise.
 */
export async function colour(
  app: ElectronApplication,
  page: Page,
  [x, y]: readonly [number, number],
  wanted = [255, 220, 0],
) {
  const box = (await area(page).boundingBox())!
  const png = (
    await page.screenshot({ clip: { x: box.x + x - 1, y: box.y + y - 1, width: 3, height: 3 } })
  ).toString('base64')
  return app.evaluate(
    ({ nativeImage }, [png, wanted]) => {
      const bitmap = nativeImage.createFromBuffer(Buffer.from(png, 'base64')).toBitmap()
      const off = (rgb: number[]) =>
        rgb.reduce((sum, v, i) => sum + Math.abs(v - wanted[i]!), 0)
      // Blue, green, red in the bitmap.
      const found: number[][] = []
      for (let i = 0; i < bitmap.length; i += 4)
        found.push([bitmap[i + 2]!, bitmap[i + 1]!, bitmap[i]!])
      return found.sort((a, b) => off(a) - off(b))[0]!
    },
    [png, wanted] as const,
  )
}

export async function ctrlWheel(page: Page, deltaY: number) {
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
export const zoomed = ({ left, top, dx, dy }: Place, factor: number, x: number, y: number): Place => ({
  left: x + (left - x) * factor,
  top: y + (top - y) * factor,
  dx: dx * factor,
  dy: dy * factor,
})

/** The bars beside the viewer. */
export const list = (page: Page) => page.getByRole('separator', { name: 'Width of the series list' })
export const ai = (page: Page) => page.getByRole('separator', { name: 'Width of the AI panel' })

/** The widths on the screen, in whole CSS pixels. */
export const widths = (page: Page) =>
  page.evaluate(() =>
    ['.series', '.viewer', '.analyze'].map((name) =>
      Math.round(document.querySelector(name)!.getBoundingClientRect().width),
    ),
  )

/** The image on the screen is drawn. */
export const drawnAgain = (page: Page) => expect(playback(page).locator('.window')).toHaveText(/^W /)

/** One length at row `y` of the image on the screen. */
export async function measure(page: Page, y = 16) {
  await drawnAgain(page)
  await page.keyboard.press('m')
  await expect(tool(page, 'Measure')).toHaveAttribute('aria-pressed', 'true')
  await page.evaluate(() => new Promise(requestAnimationFrame))
  const place = await fitted(page)
  const before = await labels(page).count()
  await draw(page, canvas(place, 8, y), canvas(place, 40, y))
  await expect(labels(page)).toHaveCount(before + 1)
}
