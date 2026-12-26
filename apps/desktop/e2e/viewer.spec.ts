// Grey values, orientation and geometry are computed here and read back from screenshots.
import type { ElectronApplication, Page } from '@playwright/test'
import dicomParser from 'dicom-parser'
import { readdir, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { sampleStudies } from '../src/core/samples'
import { dicom, type Fields } from '../test/dicom'
import { appDir, connections, expect, launch, lowContrast, openFolder, test, write } from './app'

const SIZE = 64
/** Which of the 16 squares of the pattern stands where: no flip or turn leaves it alike. */
const cell = (column: number, row: number) => (row * 4 + column + 11) % 16
/** The grey wanted in each square. */
const grey = (k: number) => 30 + k * 12

/** The stored values of the pattern: `stored` turns a wanted grey into one. */
const pattern = (stored: (grey: number) => number) =>
  Array.from({ length: SIZE * SIZE }, (_, i) =>
    stored(grey(cell(Math.floor((i % SIZE) / 16), Math.floor(i / SIZE / 16)))),
  )

/** The linear VOI function of PS3.3 C.11.2.1.2. */
const voi = (x: number, center: number, width: number) =>
  Math.min(255, Math.max(0, ((x - (center - 0.5)) / (width - 1) + 0.5) * 255))

// Window 1000/511: a grey y comes from the value 744.5 + 2y.
const plain: Fields = {
  rows: SIZE,
  columns: SIZE,
  values: pattern((y) => Math.ceil(744.5 + 2 * y)),
  center: [1000],
  width: [511],
}
const plainGrey = (k: number) => voi(Math.ceil(744.5 + 2 * grey(k)), 1000, 511)

/** A series of one image, listed in the order of `number`. */
const series = (number: number, name: string, fields: Fields) =>
  dicom({ seriesUid: `1.2.3.1.${number}`, seriesNumber: number, seriesDescription: name, ...fields })

const rows = (page: Page) => page.getByRole('complementary', { name: 'Series' }).locator('.row')
const viewer = (page: Page) => page.getByRole('main')
const windowText = (page: Page) => viewer(page).locator('.window')
const alert = (page: Page) => viewer(page).getByRole('alert')
const loading = (page: Page) => viewer(page).getByText('Loading image...')

type Shot = { width: number; height: number; at: (x: number, y: number) => number[] }

/** The pixels of the image area as they are on the screen. */
async function shot(app: ElectronApplication, page: Page): Promise<Shot> {
  const clip = (await page.locator('.image').boundingBox())!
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

/** The box of everything that is brighter than the dark around the image. */
function bounds({ width, height, at }: Shot) {
  let [left, top, right, bottom] = [width, height, 0, 0]
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (at(x, y)[1]! > 16) {
        left = Math.min(left, x)
        top = Math.min(top, y)
        right = Math.max(right, x + 1)
        bottom = Math.max(bottom, y + 1)
      }
  return { left, top, width: right - left, height: bottom - top }
}

/** How far the worst square is from its grey; also the shape and place of the image. */
function measure(taken: Shot, expected: (k: number) => number) {
  const box = bounds(taken)
  let worst = 0
  for (let row = 0; row < 4; row++)
    for (let column = 0; column < 4; column++) {
      const pixel = taken.at(
        Math.floor(box.left + ((column + 0.5) * box.width) / 4),
        Math.floor(box.top + ((row + 0.5) * box.height) / 4),
      )
      for (const channel of pixel)
        worst = Math.max(worst, Math.abs(channel - expected(cell(column, row))))
    }
  return {
    worst,
    ratio: box.width / box.height,
    // Fitted: whole, centred, and filling one direction.
    offCentre: Math.max(
      Math.abs(box.left * 2 + box.width - taken.width),
      Math.abs(box.top * 2 + box.height - taken.height),
    ),
    spare: Math.min(taken.width - box.width, taken.height - box.height),
    box,
  }
}

async function expectImage(
  app: ElectronApplication,
  page: Page,
  expected: (k: number) => number,
  ratio = 1,
) {
  await expect(loading(page)).toHaveCount(0)
  await expect(alert(page)).toHaveCount(0)
  await expect(async () => {
    const found = measure(await shot(app, page), expected)
    expect(found.worst).toBeLessThanOrEqual(2)
    expect(Math.abs(found.ratio / ratio - 1)).toBeLessThan(0.02)
    expect(found.offCentre).toBeLessThanOrEqual(3)
    expect(found.spare).toBeLessThanOrEqual(4)
  }).toPass({ timeout: 5000 })
}

/** Nothing of any image is on the screen. */
async function expectNoImage(app: ElectronApplication, page: Page) {
  const taken = await shot(app, page)
  const corner = taken.at(2, 2)
  const different: number[][] = []
  // Only the text in the middle may differ from the dark.
  for (let y = 0; y < taken.height; y += 8)
    for (let x = 0; x < taken.width; x += 8)
      if (Math.abs(y - taken.height / 2) > 30 && String(taken.at(x, y)) !== String(corner))
        different.push([x, y])
  expect(different.slice(0, 5)).toEqual([])
  // Blue, green, red of the image area.
  expect(corner).toEqual([15, 8, 5])
}

/** Holds back the answer to every file request of the page until the test lets it go. */
const hold = (page: Page) =>
  page.evaluate(() => {
    const requests: { url: string; go: () => void }[] = []
    const { open, send } = XMLHttpRequest.prototype
    const urls = new WeakMap<XMLHttpRequest, string>()
    XMLHttpRequest.prototype.open = function (this: XMLHttpRequest, ...args: unknown[]) {
      urls.set(this, String(args[1]))
      return open.apply(this, args as Parameters<typeof open>)
    }
    XMLHttpRequest.prototype.send = function (this: XMLHttpRequest) {
      const answer = this.onreadystatechange!
      this.onreadystatechange = (event) => {
        if (this.readyState !== 4) return answer.call(this, event)
        requests.push({ url: urls.get(this)!, go: () => answer.call(this, event) })
      }
      send.call(this)
    }
    Object.assign(window, { requests })
  })
type Held = { requests: { url: string; go: () => void }[] }
const asked = (page: Page) =>
  page.evaluate(() => (window as unknown as Held).requests.map((r) => r.url.split('/').at(-1)!))
const release = (page: Page, index: number) =>
  page.evaluate((index) => (window as unknown as Held).requests[index]!.go(), index)

/** What the viewer module still holds, asked of the very module the page uses. */
async function held(page: Page, ids: string[]) {
  const chunk = (await readdir(join(appDir, 'out/renderer/assets'))).find((name) =>
    /^viewport-.*\.js$/.test(name),
  )!
  return page.evaluate(
    async ([url, ids]) => {
      const module = (await import(url as string)) as typeof import('../src/renderer/viewport')
      return module.held(ids as string[])
    },
    [`app://basira/assets/${chunk}`, ids] as const,
  )
}

/** The ids of the instances the page asked for, in order, from now on. */
function requested(page: Page) {
  const ids: string[] = []
  page.on('request', (request) => {
    if (request.url().startsWith('dicom:')) ids.push(request.url().split('/').at(-1)!)
  })
  return ids
}

test('shows the pattern unsigned, signed with rescale, inverted and without a window', async ({
  app,
  page,
  data,
}) => {
  // Window -200/1021: a grey y comes from the value 4y - 710.5.
  const stored = (y: number) => Math.round((Math.ceil(4 * y - 710.5) - 1000) / 2)
  const values = pattern(stored)
  expect(Math.max(...values)).toBeLessThan(0)
  await write(data, {
    // Of two windows the first is the initial one.
    a: series(1, 'Unsigned', { ...plain, center: [1000, 40], width: [511, 400] }),
    b: series(2, 'Signed', {
      ...plain,
      signed: true,
      values,
      slope: 2,
      intercept: 1000,
      center: [-200],
      width: [1021],
    }),
    c: series(3, 'Inverted', { ...plain, photometric: 'MONOCHROME1' }),
    d: series(4, 'No window', { ...plain, center: undefined, width: undefined }),
  })
  await openFolder(app, page, data)

  await expect(windowText(page)).toHaveText('W 511 · L 1000')
  await expectImage(app, page, plainGrey)

  await rows(page).nth(1).click()
  await expect(windowText(page)).toHaveText('W 1021 · L -200')
  await expectImage(app, page, (k) => voi(stored(grey(k)) * 2 + 1000, -200, 1021))

  await rows(page).nth(2).click()
  await expect(windowText(page)).toHaveText('W 511 · L 1000')
  await expectImage(app, page, (k) => 255 - plainGrey(k))

  // Without a window: from the smallest value to the largest.
  const [low, high] = [Math.min(...plain.values!), Math.max(...plain.values!)]
  await rows(page).nth(3).click()
  await expect(windowText(page)).toHaveText(`W ${high - low + 1} · L ${(high + low + 1) / 2}`)
  await expectImage(app, page, (k) => ((Math.ceil(744.5 + 2 * grey(k)) - low) / (high - low)) * 255)
})

test('keeps the aspect ratio of the pixel spacing, and fits again after a resize', async ({
  app,
  page,
  data,
}) => {
  await write(data, {
    a: series(1, 'Tall', { ...plain, spacing: [2, 1] }),
    b: series(2, 'Wide', { ...plain, spacing: [0.5, 1.5] }),
  })
  await openFolder(app, page, data)
  await expectImage(app, page, plainGrey, 0.5)
  await rows(page).nth(1).click()
  await expectImage(app, page, plainGrey, 3)

  const heights: number[] = []
  for (const [width, height] of [[1024, 700], [1440, 900]] as const) {
    await app.evaluate(
      ({ BrowserWindow }, [width, height]) =>
        BrowserWindow.getAllWindows()[0]!.setContentSize(width!, height!),
      [width, height],
    )
    await page.waitForFunction((width) => innerWidth === width, width)
    await expectImage(app, page, plainGrey, 3)
    heights.push(measure(await shot(app, page), plainGrey).box.width)
  }
  expect(heights[1]!).toBeGreaterThan(heights[0]! + 200)

  // The start page removes the viewport; coming back shows the image again.
  await page.getByRole('menuitem', { name: 'View', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Start page' }).click()
  await expect(page.locator('.viewer')).toHaveCount(0)
  await page.getByRole('button', { name: 'Return to the open study' }).click()
  await expectImage(app, page, plainGrey, 3)
})

test('shows the bars of the recorded screen with every control disabled', async ({
  app,
  page,
  data,
}) => {
  await write(
    data,
    Object.fromEntries([1, 2, 3].map((n) => [`${n}`, dicom({ ...plain, instanceNumber: n })])),
  )
  await openFolder(app, page, data)
  await expectImage(app, page, plainGrey)

  const tools = page.getByRole('group', { name: 'Image tools' })
  await expect(tools.getByRole('button')).toHaveText([
    'Select', 'Pan', 'Measure', 'Angle', 'ROI', 'Contrast', 'Fit', 'Clear',
  ])
  await expect(tools.getByRole('button', { pressed: true })).toHaveText('Select')
  await expect(tools.getByRole('combobox')).toHaveText('Image default')
  const playback = page.getByRole('group', { name: 'Playback' })
  await expect(playback.getByRole('button')).toHaveText(['Play', 'Previous', 'Next'])
  await expect(playback).toContainText('W 511 · L 1000Image 1 of 3')
  await expect(playback.getByRole('slider', { name: 'Image' })).toHaveAttribute('max', '3')
  for (const control of await viewer(page).locator('button, select, input').all())
    await expect(control).toBeDisabled()
})

test('never shows a series that a later one has overtaken', async ({ app, page, data }) => {
  const other: Fields = { ...plain, photometric: 'MONOCHROME1', center: [1000.5] }
  await write(data, {
    a: series(1, 'First', plain),
    b: series(2, 'Second', other),
    c: series(3, 'Third', { ...plain, center: [999] }),
  })
  await expect(page.getByRole('menuitem', { name: 'File' })).toBeVisible()
  await hold(page)
  await openFolder(app, page, data)
  await expect(loading(page)).toBeVisible()
  await expect(windowText(page)).toHaveText('')
  await expect(viewer(page)).toContainText('Image 1 of 1')

  await expect.poll(() => asked(page)).toHaveLength(1)
  await rows(page).nth(1).click()
  await expect.poll(() => asked(page)).toHaveLength(2)
  await release(page, 1)
  const second = (k: number) => 255 - voi(Math.ceil(744.5 + 2 * grey(k)), 1000.5, 511)
  await expect(windowText(page)).toHaveText('W 511 · L 1000.5')
  await expectImage(app, page, second)

  // Now the first arrives, late.
  const ids = await asked(page)
  const before = (await held(page, ids)).bytes
  await release(page, 0)
  await expect.poll(async () => (await held(page, ids)).bytes).toBeGreaterThan(before)
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  )
  await expectImage(app, page, second)
  await expect(windowText(page)).toHaveText('W 511 · L 1000.5')

  // While the next one loads, the image before it is not on the screen.
  await rows(page).nth(2).click()
  await expect.poll(() => asked(page)).toHaveLength(3)
  await expect(loading(page)).toBeVisible()
  await expectNoImage(app, page)
  await release(page, 2)
  await expect(windowText(page)).toHaveText('W 511 · L 999')

  // Quick steps through the series end on the last one chosen.
  await rows(page).first().click()
  for (const key of ['ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowUp', 'ArrowDown'])
    await page.keyboard.press(key)
  await expect(windowText(page)).toHaveText('W 511 · L 1000.5')
  await expectImage(app, page, second)
})

test('says why an image cannot be shown, and shows the next one', async ({ app, page, data }) => {
  const junk = new Uint8Array(64).fill(7)
  await write(data, {
    a: series(1, 'Good', plain),
    b: series(2, 'Unsupported', { ...plain, syntax: '1.2.840.10008.1.2.4.100', frame: junk }),
    c: series(3, 'Damaged', { ...plain, syntax: '1.2.840.10008.1.2.4.80', frame: junk }),
    d: series(4, 'Short', { ...plain, values: [1, 2, 3, 4] }),
    e: series(5, 'Gone', plain),
  })
  await openFolder(app, page, data)
  await expectImage(app, page, plainGrey)
  await unlink(join(data, 'e'))

  const cannot = 'This image cannot be shown.'
  const expected = [
    'This image uses a transfer syntax that is not supported: 1.2.840.10008.1.2.4.100',
    cannot,
    cannot,
    cannot,
  ]
  for (const [index, text] of expected.entries()) {
    await rows(page).nth(index + 1).click()
    await expect(alert(page)).toHaveText(text)
    await expect(windowText(page)).toHaveText('')
    await expect(loading(page)).toHaveCount(0)
    await expectNoImage(app, page)
    await rows(page).first().click()
    await expectImage(app, page, plainGrey)
  }
})

test('drops the images when the study is closed or replaced', async ({ app, page, data }) => {
  const files = { a: series(1, 'One', plain), b: series(2, 'Two', plain) }
  await write(join(data, 'first'), files)
  await write(join(data, 'second'), { c: series(1, 'Other', plain) })
  await expect(page.getByRole('menuitem', { name: 'File' })).toBeVisible()
  const ids = requested(page)
  const viewBoth = async () => {
    ids.length = 0
    await openFolder(app, page, join(data, 'first'))
    await expectImage(app, page, plainGrey)
    await rows(page).nth(1).click()
    await expectImage(app, page, plainGrey)
    const both = [...ids]
    expect(await held(page, both)).toEqual({
      bytes: 2 * SIZE * SIZE * 2,
      limit: 1024 ** 3,
      images: 2,
      files: 2,
    })
    return both
  }
  const nothing = { bytes: 0, limit: 1024 ** 3, images: 0, files: 0 }

  const closed = await viewBoth()
  await page.keyboard.press('Control+w')
  await expect(page.getByText('No study open')).toBeVisible()
  await expect.poll(() => held(page, closed)).toEqual(nothing)

  const replaced = await viewBoth()
  await openFolder(app, page, join(data, 'second'))
  await expectImage(app, page, plainGrey)
  await expect
    .poll(() => held(page, replaced))
    .toEqual({ ...nothing, bytes: SIZE * SIZE * 2 })

  // A file that is delivered after its study is closed is dropped as well.
  await page.keyboard.press('Control+w')
  await hold(page)
  await openFolder(app, page, join(data, 'second'))
  await expect.poll(() => asked(page)).toHaveLength(1)
  await page.keyboard.press('Control+w')
  await expect(page.getByText('No study open')).toBeVisible()
  // Another study is opened first: opening one drops images too, and must not be what cleans up.
  await openFolder(app, page, join(data, 'second'))
  await expect.poll(() => asked(page)).toHaveLength(2)
  // The late file first, so that it is decoded before the one that is shown.
  await release(page, 0)
  await release(page, 1)
  await expectImage(app, page, plainGrey)
  const [late] = await asked(page)
  await expect.poll(() => held(page, [late!])).toEqual({ ...nothing, bytes: SIZE * SIZE * 2 })
})

for (const theme of ['light', 'dark'])
  test(`fits both sizes in the ${theme} theme, with contrast and without overlap`, async ({
    app,
    page,
    data,
  }) => {
    await write(data, { a: series(1, 'Good', plain), b: series(2, 'Short', { ...plain, values: [1] }) })
    await openFolder(app, page, data)
    await expectImage(app, page, plainGrey)
    if (theme === 'dark') await page.keyboard.press('Control+Shift+L')
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    for (const [width, height] of [[1440, 900], [1024, 700]] as const) {
      await app.evaluate(
        ({ BrowserWindow }, [width, height]) =>
          BrowserWindow.getAllWindows()[0]!.setContentSize(width!, height!),
        [width, height],
      )
      await page.waitForFunction((width) => innerWidth === width, width)
      expect(await page.evaluate(lowContrast), `${width}`).toEqual([])
      const boxes = await page
        .locator('.viewer .bar > *, .viewer .image, .series, .statusbar')
        .evaluateAll((all) => all.map((e) => e.getBoundingClientRect().toJSON() as DOMRect))
      expect(boxes.length).toBeGreaterThan(15)
      for (const [i, a] of boxes.entries()) {
        expect(a.right).toBeLessThanOrEqual(width)
        expect(a.bottom).toBeLessThanOrEqual(height)
        for (const b of boxes.slice(i + 1))
          expect(
            a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5,
          ).toBe(false)
      }
      await rows(page).nth(1).click()
      await expect(alert(page)).toBeVisible()
      expect(await page.evaluate(lowContrast), `${width} error`).toEqual([])
      await rows(page).first().click()
      await expectImage(app, page, plainGrey)
    }
  })

test('shows images under the policy, and connects nowhere', async ({ userData, data }) => {
  await write(data, { a: series(1, 'Good', plain) })
  const file = join(userData, 'net-log.json')
  const app = await launch(userData, {}, [`--log-net-log=${file}`])
  try {
    const page = await app.firstWindow()
    const problems: string[] = []
    page.on('console', (message) => {
      if (/Content Security Policy|Refused to/i.test(message.text())) problems.push(message.text())
      else if (message.type() === 'error') problems.push(message.text())
      if (/CornerstoneRender:/.test(message.text())) console.log(message.text())
    })
    page.on('pageerror', (error) => problems.push(String(error)))
    await expect(page.getByRole('menuitem', { name: 'File' })).toBeVisible()
    await page.evaluate(() => {
      const violations: string[] = []
      addEventListener('securitypolicyviolation', (e) => violations.push(e.violatedDirective))
      Object.assign(window, { violations })
    })
    // Nothing of the viewer is loaded before a study is opened.
    const scripts: string[] = []
    page.on('request', (request) => scripts.push(request.url()))
    await openFolder(app, page, data)
    await expectImage(app, page, plainGrey)
    expect(scripts).toContainEqual(expect.stringMatching(/\/assets\/viewport-.*\.js$/))
    expect(await page.evaluate(() => (window as unknown as { violations: string[] }).violations))
      .toEqual([])
    expect(problems).toEqual([])
  } finally {
    await app.close()
  }
  expect(await connections(file)).toEqual([])
})

/** The grey each point of a sample CT file should have, fitted into an area of this size. */
function sampled(name: string, { width, height }: Shot) {
  const data = dicomParser.parseDicom(sampleStudies().find((f) => f.name === name)!.bytes)
  const size = data.uint16('x00280010')!
  const offset = data.elements['x7fe00010']!.dataOffset
  const pixels = new DataView(data.byteArray.buffer, data.byteArray.byteOffset + offset)
  // The first window of the file: the lung one.
  const [center, window] = [data.floatString('x00281050', 0)!, data.floatString('x00281051', 0)!]
  const value = (x: number, y: number) => pixels.getInt16((y * size + x) * 2, true)
  const side = Math.min(width, height)
  const [left, top] = [(width - side) / 2, (height - side) / 2]
  const points: { x: number; y: number; grey: number }[] = []
  for (let row = 4; row < 100; row++)
    for (let column = 4; column < 100; column++) {
      const x = Math.floor(left + (column * side) / 104)
      const y = Math.floor(top + (row * side) / 104)
      // Where the centre of this screen pixel falls in the image, between four of its pixels.
      const u = ((x + 0.5 - left) * size) / side - 0.5
      const v = ((y + 0.5 - top) * size) / side - 0.5
      const [i, j] = [Math.floor(u), Math.floor(v)]
      const across = (j: number) => value(i, j) * (i + 1 - u) + value(i + 1, j) * (u - i)
      const between = across(j) * (j + 1 - v) + across(j + 1) * (v - j)
      points.push({ x, y, grey: voi(between, center, window) })
    }
  return points
}

/** The share of the points that are on the screen as the file has them. */
function alike(taken: Shot, points: ReturnType<typeof sampled>) {
  const same = points.filter(({ x, y, grey }) => Math.abs(taken.at(x, y)[1]! - grey) <= 4)
  return same.length / points.length
}

test('shows every series of the sample study, the axial chest first', async ({ app, page }) => {
  await page.getByRole('menuitem', { name: 'File', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Open sample study' }).click()
  await expect(rows(page).nth(1)).toHaveAttribute('aria-current', 'true')
  await expect(rows(page).nth(1)).toContainText('Axial chest')
  await expect(windowText(page)).toHaveText('W 1700 · L -200')
  await expect(viewer(page)).toContainText('Image 1 of 12')
  await expect(async () => {
    const taken = await shot(app, page)
    const first = sampled('ct-1-2-01.dcm', taken)
    expect(alike(taken, first)).toBeGreaterThan(0.99)
    // The check tells the images apart: the second one is not the one shown.
    expect(alike(taken, sampled('ct-1-2-02.dcm', taken))).toBeLessThan(0.97)
  }).toPass({ timeout: 10_000 })

  for (const [row, window] of [
    [0, 'W 4096 · L 1024'],
    [2, 'W 4096 · L 2048'],
    [3, 'W 4096 · L 2048'],
    [4, 'W 3300 · L 1650'],
  ] as const) {
    await rows(page).nth(row).click()
    await expect(windowText(page)).toHaveText(window)
    await expect(alert(page)).toHaveCount(0)
    await expect(async () => {
      const { width, height } = bounds(await shot(app, page))
      expect(Math.min(width, height)).toBeGreaterThan(200)
    }).toPass({ timeout: 5000 })
  }
})
