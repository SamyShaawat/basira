// The middle button, which pans with any tool.
import type { ElectronApplication, Page } from '@playwright/test'
import { expect, test } from './app'
import {
  announced,
  area,
  canvas,
  clickAt,
  distance,
  draw,
  expectLine,
  fitted,
  lines,
  moveTo,
  open,
  type Place,
  playback,
  series,
  tool,
} from './drawing'

const LINE = [8, 16, 48, 46]
type Spot = readonly [number, number]

const moved = (place: Place, x: number, y: number): Place => ({
  ...place,
  left: place.left + x,
  top: place.top + y,
})

/** Puts the pointer on a canvas place and drags with the middle button by so many pixels. */
async function middle(page: Page, [x, y]: Spot, [dx, dy]: Spot) {
  await moveTo(page, [x, y])
  await page.mouse.down({ button: 'middle' })
  await moveTo(page, [x + dx, y + dy])
  await page.mouse.up({ button: 'middle' })
}

/** An image with one line on it, Measure chosen. */
async function lined(app: ElectronApplication, page: Page, data: string) {
  await open(app, page, data, { a: series(1, {}) })
  await page.keyboard.press('m')
  const home = await fitted(page)
  await draw(page, canvas(home, 8, 16), canvas(home, 48, 46))
  await expectLine(page, home, LINE)
  const box = (await area(page).boundingBox())!
  return { home, box, middleOfArea: [Math.round(box.width / 2), Math.round(box.height / 2)] as Spot }
}

test('pans with every tool, and changes neither the tool nor the drawings nor the window', async ({
  app,
  page,
  data,
}) => {
  const { home, middleOfArea } = await lined(app, page, data)
  let place = home
  const window = await playback(page).locator('.window').textContent()
  for (const name of ['Select', 'Pan', 'Measure', 'Angle', 'ROI', 'Contrast']) {
    await tool(page, name).click()
    await middle(page, middleOfArea, [20, -10])
    place = moved(place, 20, -10)
    await expectLine(page, place, LINE)
    await expect(lines(page), name).toHaveCount(1)
    await expect(area(page).locator('.drawings ellipse')).toHaveCount(0)
    await expect(tool(page, name)).toHaveAttribute('aria-pressed', 'true')
    await expect(playback(page).locator('.window')).toHaveText(window!)
    // Let go: the pointer alone pans no more.
    await moveTo(page, [middleOfArea[0] + 60, middleOfArea[1] + 40])
    await page.evaluate(() => new Promise(requestAnimationFrame))
    await expectLine(page, place, LINE)
  }
})

test('keeps panning outside the image area, ends there, and ends when the pointer is taken', async ({
  app,
  page,
  data,
}) => {
  const { home, box, middleOfArea } = await lined(app, page, data)
  // Out to the left, over the series list, and let go there.
  const by = -box.width / 2 - 100
  await middle(page, middleOfArea, [by, 0])
  const place = moved(home, Math.round(box.x + middleOfArea[0] + by) - Math.round(box.x + middleOfArea[0]), 0)
  await expectLine(page, place, LINE)
  await moveTo(page, middleOfArea)
  await moveTo(page, [middleOfArea[0] + 30, middleOfArea[1] + 30])
  await expectLine(page, place, LINE)

  await moveTo(page, middleOfArea)
  await page.mouse.down({ button: 'middle' })
  await moveTo(page, [middleOfArea[0] + 20, middleOfArea[1]])
  const taken = moved(place, 20, 0)
  await expectLine(page, taken, LINE)
  // As when the system takes the pointer away; the mouse is pointer 1.
  await area(page).evaluate((node) => node.releasePointerCapture(1))
  await moveTo(page, [middleOfArea[0] + 40, middleOfArea[1]])
  await moveTo(page, [middleOfArea[0] + 80, middleOfArea[1]])
  await expectLine(page, taken, LINE)
  await page.mouse.up({ button: 'middle' })
})

test('keeps a half-finished line and angle, which follow the image', async ({ app, page, data }) => {
  await open(app, page, data, { a: series(1, {}) })
  const home = await fitted(page)
  const box = (await area(page).boundingBox())!
  const from = [Math.round(box.width / 2), Math.round(box.height / 2)] as Spot

  await page.keyboard.press('m')
  await clickAt(page, canvas(home, 8, 16))
  await moveTo(page, from)
  await middle(page, from, [30, 20])
  const panned = moved(home, 30, 20)
  await expect(lines(page)).toHaveCount(1)
  await expect(tool(page, 'Clear')).toBeDisabled()
  await clickAt(page, canvas(panned, 48, 46))
  await expectLine(page, panned, LINE)
  await expect(announced(page)).toHaveText(/^Distance: /)
  await moveTo(page, [3, 3])
  expect(Math.abs((await distance(page, 'mm')) - 75)).toBeLessThanOrEqual(1.5)
  await tool(page, 'Clear').click()

  await page.keyboard.press('a')
  await clickAt(page, canvas(panned, 20, 32))
  await clickAt(page, canvas(panned, 50, 14))
  await moveTo(page, from)
  await middle(page, from, [-30, -20])
  await expect(lines(page)).toHaveCount(2)
  await expectLine(page, home, [20, 32, 50, 14], 1.5, lines(page).first())
  await clickAt(page, canvas(home, 52, 44))
  await expectLine(page, home, [20, 32, 52, 44], 1.5, lines(page).last())
  await expect(announced(page)).toHaveText(/^Angle: /)
})

/**
 * The mouse as a real one, for two buttons at once: each move names a button that is held.
 * Playwright's names none after a release, and Chromium then ends the pointer capture.
 */
async function hands(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  const box = (await area(page).boundingBox())!
  const held = new Set<Button>()
  let at = [0, 0]
  const send = (type: 'mouseMoved' | 'mousePressed' | 'mouseReleased', button: Button | 'none') =>
    cdp.send('Input.dispatchMouseEvent', {
      type,
      x: at[0]!,
      y: at[1]!,
      button,
      buttons: (held.has('left') ? 1 : 0) + (held.has('middle') ? 4 : 0),
      clickCount: type === 'mouseMoved' ? 0 : 1,
    })
  return {
    async move([x, y]: Spot) {
      at = [Math.round(box.x + x), Math.round(box.y + y)]
      await send('mouseMoved', [...held][0] ?? 'none')
    },
    async down(button: Button) {
      held.add(button)
      await send('mousePressed', button)
    },
    async up(button: Button) {
      held.delete(button)
      await send('mouseReleased', button)
    },
  }
}
type Button = 'left' | 'middle'

test('starts nothing by the left button while it pans, nor pans while the left one draws', async ({
  app,
  page,
  data,
}) => {
  const { home, middleOfArea } = await lined(app, page, data)
  const mouse = await hands(page)
  const [x, y] = middleOfArea
  const at = (dx: number, dy: number) => mouse.move([x + dx, y + dy])

  // Middle first: the left button, pressed, moved and let go, draws nothing and ends nothing.
  await at(0, 0)
  await mouse.down('middle')
  await mouse.down('left')
  await at(20, 10)
  await expectLine(page, moved(home, 20, 10), LINE)
  await mouse.up('left')
  await at(40, 20)
  await expectLine(page, moved(home, 40, 20), LINE)
  await mouse.up('middle')
  await at(60, 30)
  await expect(lines(page)).toHaveCount(1)
  await expectLine(page, moved(home, 40, 20), LINE)

  // Let go while the left button is held, which was pressed meanwhile: the pan ends.
  await mouse.down('middle')
  await mouse.down('left')
  await mouse.up('middle')
  await at(90, 30)
  await at(100, 40)
  await expect(lines(page)).toHaveCount(1)
  await mouse.up('left')
  const place = moved(home, 40, 20)
  await expectLine(page, place, LINE)
  await expect(lines(page)).toHaveCount(1)

  // Left first: the line is drawn, and the image stays.
  await mouse.move(canvas(place, 10, 10))
  await mouse.down('left')
  await mouse.down('middle')
  await mouse.move(canvas(place, 40, 10))
  await expectLine(page, place, LINE, 1.5, lines(page).first())
  await mouse.up('middle')
  await mouse.move(canvas(place, 45, 10))
  await mouse.up('left')
  await expect(lines(page)).toHaveCount(2)
  await expectLine(page, place, [10, 10, 45, 10], 1.5, lines(page).last())

  // Left let go first, the middle button still held: the line ends, and no pan starts.
  await mouse.move(canvas(place, 10, 55))
  await mouse.down('left')
  await mouse.down('middle')
  await mouse.move(canvas(place, 40, 55))
  await mouse.up('left')
  await mouse.move(canvas(place, 50, 60))
  await mouse.up('middle')
  await expect(lines(page)).toHaveCount(3)
  await expectLine(page, place, [10, 55, 40, 55], 1.5, lines(page).last())
  await expectLine(page, place, LINE, 1.5, lines(page).first())
})

test('keeps the middle button from scrolling and pasting', async ({
  app,
  page,
  data,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await open(app, page, data, { a: series(1, {}) })
  await app.evaluate(async ({ clipboard }) => {
    if (process.platform === 'linux') await clipboard.selection.writeText('pasted')
  })
  await page.evaluate(() => {
    const seen: string[] = []
    for (const type of ['mousedown', 'mouseup'])
      addEventListener(type, (event) =>
        seen.push(`${type} ${(event as MouseEvent).button} ${event.defaultPrevented}`),
      )
    addEventListener('paste', () => seen.push('paste'))
    Object.assign(window, { seen })
  })
  const url = page.url()
  const box = (await area(page).boundingBox())!
  const from = [Math.round(box.width / 2), Math.round(box.height / 2)] as Spot
  await middle(page, from, [10, 10])
  await clickAt(page, from)
  // Also a middle press while the left button is held.
  await page.mouse.down()
  await middle(page, from, [0, 0])
  await page.mouse.up()
  expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual([
    'mousedown 1 true',
    'mouseup 1 true',
    'mousedown 0 false',
    'mouseup 0 false',
    'mousedown 0 false',
    'mousedown 1 true',
    'mouseup 1 true',
    'mouseup 0 false',
  ])
  expect(page.url()).toBe(url)

  expect(errors).toEqual([])
})

test('moves nothing by the middle button while no image is shown', async ({ app, page, data }) => {
  // The second image of the series cannot be shown.
  await open(app, page, data, {
    a: series(1, { instanceNumber: 1 }),
    b: series(1, { instanceNumber: 2, values: [1, 2, 3, 4] }),
  })
  await page.keyboard.press('m')
  const home = await fitted(page)
  await draw(page, canvas(home, 8, 16), canvas(home, 48, 46))
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('main').getByRole('alert')).toBeVisible()
  const box = (await area(page).boundingBox())!
  await middle(page, [Math.round(box.width / 2), Math.round(box.height / 2)], [30, 30])
  await page.keyboard.press('ArrowUp')
  await expectLine(page, home, LINE)
})
