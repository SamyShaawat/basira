// The Measure tool and Clear. Places and lengths are computed here and read back.
import type { Page } from '@playwright/test'
import { dicom } from '../test/dicom'
import { expect, launch, openFolder, test } from './app'
import {
  announced,
  area,
  canvas,
  clickAt,
  colour,
  ctrlWheel,
  discard,
  distance,
  draw,
  ends,
  expectLine,
  fitted,
  HINT,
  labels,
  lines,
  moveTo,
  open,
  plain,
  playback,
  readout,
  rows,
  series,
  slices,
  tool,
  tools,
  zoomed,
} from './drawing'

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
    await expect(readout(page)).toHaveText(HINT)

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

for (const { name, spacing, mm, pixel } of [
  { name: 'equal', spacing: [1.5, 1.5], mm: 75, pixel: 1.5 },
  { name: 'unequal', spacing: [2, 0.5], mm: Math.hypot(40 * 0.5, 30 * 2), pixel: 0.5 },
])
  test(`measures by two clicks with ${name} spacing, also zoomed between them`, async ({
    app,
    page,
    data,
  }) => {
    await open(app, page, data, { a: series(1, { spacing }) })
    await page.keyboard.press('m')
    const home = await fitted(page, spacing)
    await clickAt(page, canvas(home, 8, 16))
    // The first point alone: nothing is drawn, counted or read out.
    await expect(lines(page)).toHaveCount(0)
    await expect(announced(page)).toHaveText('')
    // No button is held: the line follows the pointer with its value.
    await moveTo(page, canvas(home, 48, 46))
    await expectLine(page, home, POINTS)
    expect(Math.abs((await distance(page, 'mm')) - mm)).toBeLessThanOrEqual(pixel)
    await expect(labels(page)).toHaveText(/ mm$/)
    await expect(announced(page)).toHaveText('')
    await page.mouse.down()
    await page.mouse.up()
    await expect(announced(page)).toHaveText(/^Distance: /)
    // Finished: the pointer moves it no more.
    await moveTo(page, canvas(home, 30, 30))
    await expectLine(page, home, POINTS)
    await expect(readout(page)).toHaveText('x 30, y 30 · value 1000.0')

    await tool(page, 'Clear').click()
    await clickAt(page, canvas(home, 8, 16))
    const box = (await area(page).boundingBox())!
    await moveTo(page, [box.width / 2, box.height / 2])
    await ctrlWheel(page, -240)
    const around = [Math.round(box.x + box.width / 2) - box.x, Math.round(box.y + box.height / 2) - box.y]
    const near = zoomed(home, 1.21, around[0]!, around[1]!)
    await clickAt(page, canvas(near, 48, 46))
    await expect(announced(page)).toHaveText(/^Distance: /)
    await expectLine(page, near, POINTS)
    await moveTo(page, [3, 3])
    expect(Math.abs((await distance(page, 'mm')) - mm)).toBeLessThanOrEqual(pixel)
  })

test('takes the second point of a line: not on the first, onto the image, or by a drag', async ({
  app,
  page,
  data,
}) => {
  // A wide image: there is dark above and below it. In colour, which a length takes too.
  const spacing = [1, 2]
  await open(app, page, data, { a: series(1, { spacing, colour: true, values: undefined }) })
  await page.keyboard.press('m')
  const home = await fitted(page, spacing)
  const first = canvas(home, 8, 16)
  // Outside the image no first point is set.
  await clickAt(page, [home.left + 20, home.top - 10])
  await moveTo(page, canvas(home, 30, 30))
  await expect(lines(page)).toHaveCount(0)

  // The same point again sets nothing: the first still waits, also after a click elsewhere.
  await clickAt(page, first)
  await clickAt(page, first)
  await expect(announced(page)).toHaveText('')
  await page.locator('.statusbar').click()
  await moveTo(page, canvas(home, 48, 46))
  await expect(lines(page)).toHaveCount(1)
  await page.mouse.down()
  await page.mouse.up()
  await expectLine(page, home, POINTS)
  await expect(announced(page)).toHaveText(/^Distance: /)
  await expect(lines(page)).toHaveCount(1)

  // A second click outside the image ends at its edge.
  await tool(page, 'Clear').click()
  await clickAt(page, first)
  await clickAt(page, [first[0], home.top - 30])
  await expectLine(page, home, [8, 16, 8, -0.5])

  // A second press that is dragged ends where it is let go.
  await tool(page, 'Clear').click()
  await clickAt(page, first)
  await draw(page, canvas(home, 30, 30), canvas(home, 48, 46))
  await expect(announced(page)).toHaveText(/^Distance: /)
  await expect(lines(page)).toHaveCount(1)
  await expectLine(page, home, POINTS)
})

test('takes a press that moves a little as a click, and one that moves 5 pixels as a drag', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, { a: series(1, {}) })
  await page.keyboard.press('m')
  const home = await fitted(page)
  await clickAt(page, canvas(home, 8, 16))
  await clickAt(page, canvas(home, 48, 46))
  const exact = await labels(page).textContent()
  await tool(page, 'Clear').click()

  const box = (await area(page).boundingBox())!
  const [x, y] = canvas(home, 8, 16).map((v, i) => Math.round(v + [box.x, box.y][i]!)) as [number, number]
  const press = async (by: number) => {
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + by, y)
  }
  await press(2)
  await expect(lines(page)).toHaveCount(0)
  await page.mouse.up()
  await expect(lines(page)).toHaveCount(0)
  // The first point is where the button went down, not where it was let go.
  await clickAt(page, canvas(home, 48, 46))
  await expect(labels(page)).toHaveText(exact!)
  await expectLine(page, home, POINTS)

  // The second click may be as near to the first as wanted.
  await tool(page, 'Clear').click()
  await press(0)
  await page.mouse.up()
  await page.mouse.move(x + 2, y)
  await page.mouse.down()
  await page.mouse.up()
  await expect(announced(page)).toHaveText(/^Distance: /)
  await expect(lines(page)).toHaveCount(1)

  await tool(page, 'Clear').click()
  await press(5)
  await page.mouse.up()
  await expect(announced(page)).toHaveText(/^Distance: /)
  await expect(lines(page)).toHaveCount(1)
})

test('sets no first point when the tool changed during the press', async ({ app, page, data }) => {
  await open(app, page, data, { a: series(1, {}) })
  await page.keyboard.press('m')
  const home = await fitted(page)
  await moveTo(page, canvas(home, 8, 16))
  await page.mouse.down()
  await page.keyboard.press('p')
  await page.mouse.up()
  await page.keyboard.press('m')
  await moveTo(page, canvas(home, 48, 46))
  await expect(lines(page)).toHaveCount(0)
})

test('does not take a half-finished line for a drawing, and pauses playback at its first click', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, slices(3))
  const home = await fitted(page)
  await page.keyboard.press('r')
  await draw(page, canvas(home, 10, 10), canvas(home, 30, 30))
  await page.keyboard.press('m')
  await clickAt(page, canvas(home, 8, 16))
  await moveTo(page, canvas(home, 48, 46))
  await expect(lines(page)).toHaveCount(1)
  await tool(page, 'Clear').click()
  await expect(lines(page)).toHaveCount(0)
  await expect(area(page).locator('.drawings ellipse')).toHaveCount(0)
  await moveTo(page, canvas(home, 30, 30))
  await expect(lines(page)).toHaveCount(0)

  // Nothing to remove: the button takes no press, and the line waits.
  await clickAt(page, canvas(home, 8, 16))
  await moveTo(page, canvas(home, 48, 46))
  await tool(page, 'Clear').click({ force: true })
  await expect(lines(page)).toHaveCount(1)
  await page.keyboard.press('Escape')

  const play = playback(page).locator('.play')
  await page.keyboard.press('m')
  await page.keyboard.press(' ')
  await expect(play).toHaveText('Pause')
  await clickAt(page, canvas(home, 8, 16))
  await expect(play).toHaveText('Play')
  await moveTo(page, canvas(home, 48, 46))
  await expect(lines(page)).toHaveCount(1)
})

/**
 * From now on no frame is drawn and the playback goes on only by `step`: the next image can be
 * read and wait for its frame while the picture before it is still on the screen. `waiting` is
 * the number of frames that wait, and `draw` draws again.
 */
async function holdFrames(page: Page) {
  await page.evaluate(() => {
    const frames: FrameRequestCallback[] = []
    const { requestAnimationFrame: frame, setInterval: every } = window
    let tick = () => {}
    window.requestAnimationFrame = (callback) => frames.push(callback)
    window.setInterval = ((callback: () => void) => {
      tick = callback
      return 0
    }) as typeof setInterval
    Object.assign(window, {
      step: () => tick(),
      waiting: () => frames.length,
      draw: () => {
        Object.assign(window, { requestAnimationFrame: frame, setInterval: every })
        frames.splice(0).forEach(frame)
      },
    })
  })
  const call = (name: 'step' | 'waiting' | 'draw') =>
    page.evaluate((name) => (window as unknown as Record<string, () => unknown>)[name]!(), name)
  return { step: () => call('step'), waiting: () => call('waiting'), draw: () => call('draw') }
}

// The playback goes on a frame before the picture does: what is on the screen counts.
for (const mixed of [false, true])
  test(`acts on the picture on the screen while the playback has gone further${mixed ? ', also with another pixel size' : ''}`, async ({
    app,
    page,
    data,
  }) => {
    const files = slices(3)
    // The same picture in the same place, with pixels twice as far apart.
    if (mixed)
      files.s1 = dicom({ ...plain, seriesNumber: 1, instanceNumber: 2, spacing: [3, 3] })
    await open(app, page, data, files)
    const home = await fitted(page)
    await page.keyboard.press('m')
    await draw(page, canvas(home, 8, 40), canvas(home, 40, 40))
    await expect(lines(page)).toHaveCount(1)
    const frames = await holdFrames(page)
    const play = playback(page).locator('.play')
    await page.keyboard.press(' ')
    await expect(play).toHaveText('Pause')
    await frames.step()
    // The second image is read and waits for its frame.
    await expect.poll(frames.waiting).toBeGreaterThan(0)

    // The first image is still there, and so are its number, its drawing and its values.
    await expect(playback(page)).toContainText('Image 1 of 3')
    await expectLine(page, home, [8, 40, 40, 40])
    await moveTo(page, canvas(home, 8, 16))
    await expect(readout(page)).toHaveText(/^x 8, y 16 · value /)
    await clickAt(page, canvas(home, 8, 16))
    await expect(play).toHaveText('Play')
    await expect(playback(page)).toContainText('Image 1 of 3')
    await frames.draw()
    await clickAt(page, canvas(home, 48, 16))
    await expect(lines(page)).toHaveCount(2)
    await expectLine(page, home, [8, 16, 48, 16], 1.5, lines(page).nth(1))
    expect(Math.abs((await distance(page, 'mm')) - 60)).toBeLessThanOrEqual(1.5)
    await page.keyboard.press('ArrowDown')
    await expect(playback(page)).toContainText('Image 2 of 3')
    await expect(lines(page)).toHaveCount(0)
  })

test('drops a line whose drag lost the pointer, and keeps the first of two clicks', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, { a: series(1, {}) })
  await page.keyboard.press('m')
  const home = await fitted(page)
  // As when the system takes the pointer away; the mouse is pointer 1.
  const lose = () => area(page).evaluate((node) => node.releasePointerCapture(1))
  await moveTo(page, canvas(home, 8, 16))
  await page.mouse.down()
  await moveTo(page, canvas(home, 30, 30))
  await lose()
  await moveTo(page, canvas(home, 48, 46))
  await expect(lines(page)).toHaveCount(0)
  await page.mouse.up()

  await clickAt(page, canvas(home, 8, 16))
  await moveTo(page, canvas(home, 30, 30))
  await page.mouse.down()
  await moveTo(page, canvas(home, 40, 40))
  await lose()
  await moveTo(page, canvas(home, 48, 46))
  await expectLine(page, home, POINTS)
  await page.mouse.up()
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
  // The line moves with the next drawing of the image, after the pointer.
  const outside = () =>
    expect(async () => {
      const [x1, y1, x2, y2] = await ends(lines(page))
      for (const [x, y] of [[x1!, y1!], [x2!, y2!]])
        expect(x < 0 || y < 0 || x > box.width || y > box.height).toBe(true)
    }).toPass()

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
  /** The pointer is off the image unless it was left where a line ends. */
  const none = async (line = HINT) => {
    await expect(lines(page)).toHaveCount(0)
    await expect(readout(page)).toHaveText(line)
  }
  await page.keyboard.press('ArrowDown')
  await at(2)
  await none('x 48, y 46 · value 1000.0')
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
  await discard(page)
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
  await discard(page)
  await none()
})

test('removes by Clear the lines of the image on the screen only', async ({ app, page, data }) => {
  await open(app, page, data, slices(2))
  const clear = tool(page, 'Clear')
  // With nothing to remove it is active and does nothing.
  await expect(clear).toBeEnabled()
  await expect(clear).toHaveCSS('color', 'rgb(23, 32, 51)')
  await clear.click()
  await page.keyboard.press('Control+z')
  await expect(announced(page)).toHaveText('')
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
  await expect(readout(page)).toHaveText(HINT)
  await expect(clear).toBeEnabled()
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
  await expect(clear).toBeEnabled()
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
  // That was the first point of two clicks: dropped here.
  await page.keyboard.press('Escape')
  await page.keyboard.press('m')
  // Away and back: a drag, and no length.
  await moveTo(page, start)
  await page.mouse.down()
  await moveTo(page, canvas(home, 30, 30))
  await expect(lines(page)).toHaveCount(1)
  await expect(readout(page)).toHaveText(/^Distance: \d/)
  // Nothing is read out while the line moves.
  await expect(announced(page)).toHaveText('')
  await moveTo(page, start)
  await page.mouse.up()
  await expect(lines(page)).toHaveCount(0)
  await expect(readout(page)).toHaveText('x 8, y 16 · value 1000.0')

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
  await expect(readout(page)).toHaveText(HINT)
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
