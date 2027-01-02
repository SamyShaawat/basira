// Grey values, orientation and geometry are computed here and read back from screenshots.
import type { ElectronApplication, Page } from '@playwright/test'
import dicomParser from 'dicom-parser'
import { readdir, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { sampleStudies } from '../src/core/samples'
import { dicom, type Fields } from '../test/dicom'
import {
  appDir,
  choose,
  connections,
  expect,
  launch,
  lowContrast,
  openFolder,
  test,
  write,
  prepared,
  resize,
} from './app'
import { rows } from './locators'
import { SIZE, area, playback, voi, cell, namedSeries, windowText, main } from './drawing'

/** The grey wanted in each square. */
const grey = (k: number) => 30 + k * 12

/** The stored values of the pattern: `stored` turns a wanted grey into one. */
const pattern = (stored: (grey: number) => number) =>
  Array.from({ length: SIZE * SIZE }, (_, i) =>
    stored(grey(cell(Math.floor((i % SIZE) / 16), Math.floor(i / SIZE / 16)))),
  )

// Window 1000/511: a grey y comes from the value 744.5 + 2y.
const plain: Fields = {
  rows: SIZE,
  columns: SIZE,
  values: pattern((y) => Math.ceil(744.5 + 2 * y)),
  center: [1000],
  width: [511],
}
const plainGrey = (k: number) => voi(Math.ceil(744.5 + 2 * grey(k)), 1000, 511)
const alert = (page: Page) => main(page).getByRole('alert')
const loading = (page: Page) => main(page).getByText('Loading image...')

const slider = (page: Page) => playback(page).getByRole('slider', { name: 'Image' })
const button = (page: Page, name: string) => playback(page).getByRole('button', { name })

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
  }).toPass()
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

/** The address of the viewer module of the built page. */
async function chunk() {
  const name = (await readdir(join(appDir, 'out/renderer/assets'))).find((name) =>
    /^viewport-.*\.js$/.test(name),
  )!
  return `app://basira/assets/${name}`
}

/** What the viewer module still holds, asked of the very module the page uses. */
async function held(page: Page, ids: string[]) {
  return page.evaluate(
    async ([url, ids]) => {
      const module = (await import(url)) as typeof import('../src/renderer/viewport')
      return module.held(ids)
    },
    [await chunk(), ids] as const,
  )
}

/** Asked of the very module the page uses: how small its cache is from now on. */
async function setLimit(page: Page, bytes: number) {
  await page.evaluate(
    async ([url, bytes]) => {
      const module = (await import(url)) as typeof import('../src/renderer/viewport')
      module.setLimit(bytes)
    },
    [await chunk(), bytes] as const,
  )
}

/**
 * For a test that counts what the viewer reads: no row is ever seen, so that no thumbnail is
 * read. Only before the first study is opened.
 */
const noThumbnails = (page: Page) =>
  page.evaluate(() => {
    window.IntersectionObserver = class {
      observe() {}
      unobserve() {}
    } as unknown as typeof IntersectionObserver
  })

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
    a: namedSeries(1, 'Unsigned', { ...plain, center: [1000, 40], width: [511, 400] }),
    b: namedSeries(2, 'Signed', {
      ...plain,
      signed: true,
      values,
      slope: 2,
      intercept: 1000,
      center: [-200],
      width: [1021],
    }),
    c: namedSeries(3, 'Inverted', { ...plain, photometric: 'MONOCHROME1' }),
    // Not CT: a CT without a window takes the default of the settings (settings.spec).
    d: namedSeries(4, 'No window', { ...plain, modality: 'MR', center: undefined, width: undefined }),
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
    a: namedSeries(1, 'Tall', { ...plain, spacing: [2, 1] }),
    b: namedSeries(2, 'Wide', { ...plain, spacing: [0.5, 1.5] }),
  })
  await openFolder(app, page, data)
  await expectImage(app, page, plainGrey, 0.5)
  await rows(page).nth(1).click()
  await expectImage(app, page, plainGrey, 3)

  const heights: number[] = []
  for (const [width, height] of [[1024, 700], [1440, 900]] as const) {
    await resize(app, page, width, height)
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

test('shows the bars of the recorded screen', async ({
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

  await expect(page.getByText('Click a series to show it in the viewer.')).toBeVisible()
  const tools = page.getByRole('group', { name: 'Image tools' })
  await expect(tools.getByRole('button')).toHaveText([
    'Select', 'Pan', 'Measure', 'Angle', 'ROI', 'Contrast', 'Fit', 'Clear',
  ])
  await expect(tools.getByRole('button', { pressed: true })).toHaveText('Select')
  await expect(tools.getByRole('combobox')).toHaveValue('Image default')
  for (const name of ['Select', 'Pan', 'Measure', 'Angle', 'ROI', 'Contrast', 'Fit', 'Clear'])
    await expect(tools.getByRole('button', { name })).toBeEnabled()
  for (const name of ['Pan', 'Measure', 'Angle', 'ROI', 'Contrast', 'Fit', 'Clear'])
    await expect(tools.getByRole('button', { name })).toHaveCSS('color', 'rgb(23, 32, 51)')
  await expect(tools.getByRole('combobox')).toBeEnabled()
  await expect(playback(page).getByRole('button')).toHaveText(['Play', 'Previous', 'Next'])
  await expect(playback(page)).toContainText('W 511 · L 1000Image 1 of 3')
  await expect(slider(page)).toHaveAttribute('max', '3')
  await expect(button(page, 'Play')).toBeEnabled()
  await expect(button(page, 'Previous')).toBeDisabled()
  await expect(button(page, 'Next')).toBeEnabled()
})

test('never shows a series that a later one has overtaken', async ({ app, page, data }) => {
  const other: Fields = { ...plain, photometric: 'MONOCHROME1', center: [1000.5] }
  await write(data, {
    a: namedSeries(1, 'First', plain),
    b: namedSeries(2, 'Second', other),
    c: namedSeries(3, 'Third', { ...plain, center: [999] }),
  })
  await expect(page.getByRole('menuitem', { name: 'File' })).toBeVisible()
  await hold(page)
  await openFolder(app, page, data)
  await expect(loading(page)).toBeVisible()
  await expect(windowText(page)).toHaveText('')
  await expect(main(page)).toContainText('Image 1 of 1')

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
    a: namedSeries(1, 'Good', plain),
    b: namedSeries(2, 'Unsupported', { ...plain, syntax: '1.2.840.10008.1.2.4.100', frame: junk }),
    c: namedSeries(3, 'Damaged', { ...plain, syntax: '1.2.840.10008.1.2.4.80', frame: junk }),
    d: namedSeries(4, 'Short', { ...plain, values: [1, 2, 3, 4] }),
    e: namedSeries(5, 'Gone', plain),
  })
  await expect(page.getByRole('menuitem', { name: 'File' })).toBeVisible()
  await noThumbnails(page)
  const ids = requested(page)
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
  // An error that comes back is not tried again: each file that fails is asked for once.
  expect(ids.filter((id) => id !== ids[0])).toHaveLength(4)
})

type Workers = { swallow: number; swallowed: number }

/**
 * From now on the next `count` workers that are sent an image hang: neither that one nor a later
 * one arrives. On a page that `stuck` prepared.
 */
const swallow = (page: Page, count: number) =>
  page.evaluate((count) => {
    const faked = window as unknown as Workers
    const post = Worker.prototype.postMessage
    const hung = new WeakSet<Worker>()
    Object.assign(faked, { swallow: count, swallowed: 0 })
    Worker.prototype.postMessage = function (this: Worker, ...args: unknown[]) {
      if ((args[0] as { type?: string }).type === 'APPLY') {
        if (faked.swallow > 0 && !hung.has(this)) {
          faked.swallow--
          hung.add(this)
        }
        if (hung.has(this)) {
          faked.swallowed++
          return
        }
      }
      post.apply(this, args as Parameters<typeof post>)
    }
  }, count)
const swallowed = (page: Page) =>
  page.evaluate(() => (window as unknown as Workers).swallowed)
const swallowNext = (page: Page, count: number) =>
  page.evaluate((count) => ((window as unknown as Workers).swallow = count), count)

/**
 * A study of one image each, not yet open, on a page whose clock the test moves. The viewer has
 * already drawn it once: its first start can take a slow machine longer than a test waits for a
 * request, so it must not lie in the part under test.
 */
async function stuck(app: ElectronApplication, page: Page, data: string, count: number) {
  await write(
    data,
    Object.fromEntries(
      Array.from({ length: count }, (_, n) => [`s${n}`, namedSeries(n + 1, `Series ${n + 1}`, plain)]),
    ),
  )
  await expect(page.getByRole('menuitem', { name: 'File' })).toBeVisible()
  await noThumbnails(page)
  // Two cores make the loader start only one worker, which `swallow` counts on.
  await page.evaluate(() => Object.defineProperty(navigator, 'hardwareConcurrency', { value: 2 }))
  await openFolder(app, page, data)
  // Enabled once an image is drawn. A click waits as long as the test may last, unlike `expect`.
  await page.getByRole('button', { name: 'Fit' }).click()
  // Off the button, whose tooltip would else lie on the image of the study opened next.
  await page.mouse.move(0, 0)
  await page.keyboard.press('Control+w')
  await expect(page.getByText('No study open')).toBeVisible()
  await page.clock.install()
}

test('asks the worker again for an image it never answered', async ({ app, page, data }) => {
  await stuck(app, page, data, 1)
  const ids = requested(page)
  await swallow(page, 1)
  await openFolder(app, page, data)
  await expect.poll(() => swallowed(page)).toBe(1)
  // A slow disc must still get through.
  await page.clock.fastForward(25_000)
  await expect(loading(page)).toBeVisible()
  expect(ids).toHaveLength(1)
  await page.clock.fastForward(5_000)
  await expectImage(app, page, plainGrey)
  expect(ids).toHaveLength(2)
})

test('asks for a file again that never came, and ignores the late answer', async ({
  app,
  page,
  data,
}) => {
  await stuck(app, page, data, 1)
  await hold(page)
  await openFolder(app, page, data)
  await expect.poll(() => asked(page)).toHaveLength(1)
  await page.clock.fastForward(30_000)
  await expect.poll(() => asked(page)).toHaveLength(2)
  await release(page, 1)
  await expectImage(app, page, plainGrey)
  const ids = await asked(page)
  const before = await held(page, [ids[0]!])
  expect(before).toMatchObject({ bytes: SIZE * SIZE * 2, images: 1, fileBytes: 0 })
  await release(page, 0)
  await page.clock.runFor(1_000)
  await settle(page)
  expect(await held(page, [ids[0]!])).toEqual(before)
  await expectImage(app, page, plainGrey)
})

test('gives up an image after two tries, and shows the others', async ({ app, page, data }) => {
  // Six tries that never end: more than the five decodes the loader runs at once.
  await stuck(app, page, data, 4)
  await swallow(page, 0)
  for (let n = 0; n < 3; n++) {
    await swallowNext(page, 2)
    if (n) await rows(page).nth(n).click()
    else await openFolder(app, page, data)
    for (const tries of [1, 2]) {
      await expect.poll(() => swallowed(page)).toBe(2 * n + tries)
      await page.clock.fastForward(30_000)
    }
    await expect(alert(page)).toHaveText('This image cannot be shown.')
    await expect(loading(page)).toHaveCount(0)
  }
  await rows(page).nth(3).click()
  await expectImage(app, page, plainGrey)
})

test('holds nothing of a file that comes after it was given up', async ({ app, page, data }) => {
  await stuck(app, page, data, 1)
  await hold(page)
  await openFolder(app, page, data)
  for (const tries of [1, 2]) {
    await expect.poll(() => asked(page)).toHaveLength(tries)
    await page.clock.fastForward(30_000)
  }
  await expect(alert(page)).toHaveText('This image cannot be shown.')
  const ids = await asked(page)
  await release(page, 0)
  await release(page, 1)
  await page.clock.runFor(1_000)
  await settle(page)
  expect(await held(page, [ids[0]!])).toMatchObject({ bytes: 0, images: 0, files: 0 })
})

test('asks at once again for a second image that was under way at a restart', async ({
  app,
  page,
  data,
}) => {
  await stuck(app, page, data, 2)
  const ids = requested(page)
  await swallow(page, 1)
  await openFolder(app, page, data)
  await expect.poll(() => swallowed(page)).toBe(1)
  await page.clock.fastForward(20_000)
  await rows(page).nth(1).click()
  await expect.poll(() => swallowed(page)).toBe(2)
  // The first image runs out and the workers go, with the second one's decode in them.
  await page.clock.fastForward(10_000)
  // Long before its own 30 seconds are over.
  await expectImage(app, page, plainGrey)
  await expect.poll(() => ids.length).toBe(4)
})

test('asks for nothing again once the study is closed', async ({ app, page, data }) => {
  await stuck(app, page, data, 1)
  const ids = requested(page)
  await swallow(page, 1)
  await openFolder(app, page, data)
  await expect.poll(() => swallowed(page)).toBe(1)
  await page.keyboard.press('Control+w')
  await expect(page.getByText('No study open')).toBeVisible()
  await page.clock.fastForward(30_000)
  await page.clock.runFor(1_000)
  await settle(page)
  expect(ids).toHaveLength(1)
})

test('opens more studies than a browser allows WebGL contexts, with one of its own', async ({
  app,
  page,
  data,
}) => {
  await write(data, { s: namedSeries(1, 'S', plain) })
  await expect(page.getByRole('menuitem', { name: 'File' })).toBeVisible()
  const warnings: string[] = []
  page.on('console', (m) => /WebGL context/i.test(m.text()) && warnings.push(m.text()))
  // Each context is held here, so that none is freed by chance.
  await page.evaluate(() => {
    const contexts = new Set<WebGL2RenderingContext>()
    Object.assign(window, { contexts })
    for (const { prototype } of [HTMLCanvasElement, OffscreenCanvas]) {
      const get = prototype.getContext as (...args: unknown[]) => unknown
      Object.assign(prototype, {
        getContext(this: unknown, ...args: unknown[]) {
          const made = get.apply(this, args)
          if (made && String(args[0]).startsWith('webgl')) contexts.add(made as WebGL2RenderingContext)
          return made
        },
      })
    }
  })
  // A browser allows 16.
  for (let n = 0; n < 17; n++) {
    await openFolder(app, page, data)
    await expect(windowText(page)).toHaveText(/^W /)
    await page.keyboard.press('Control+w')
    await expect(page.getByText('No study open')).toBeVisible()
  }
  await openFolder(app, page, data)
  await expectImage(app, page, plainGrey)
  expect(warnings).toEqual([])
  // The viewer's one, and one that the drawing library makes once to try a texture format.
  const live = await page.evaluate(() => {
    const { contexts } = window as unknown as { contexts: Set<WebGL2RenderingContext> }
    return [...contexts].filter((context) => !context.isContextLost()).length
  })
  expect(live).toBe(2)
})

test('opens a second study without a GPU', async ({ userData, data }) => {
  const app = await launch(userData, {}, ['--disable-gpu', '--disable-software-rasterizer'])
  try {
    const page = await app.firstWindow()
    await write(data, { s: namedSeries(1, 'S', plain) })
    await openFolder(app, page, data)
    await expectImage(app, page, plainGrey)
    await page.keyboard.press('Control+w')
    await expect(page.getByText('No study open')).toBeVisible()
    await openFolder(app, page, data)
    await expectImage(app, page, plainGrey)
  } finally {
    await app.close()
  }
})

// The browser answers both by asking another process, which can take many seconds on a busy
// machine.
test('opens a study without reading a cookie or sessionStorage', async ({ app, page, data }) => {
  await write(data, { s: namedSeries(1, 'S', plain) })
  await expect(page.getByRole('menuitem', { name: 'File' })).toBeVisible()
  await page.evaluate(() => {
    const read = { cookie: 0, sessionStorage: 0 }
    Object.assign(window, { read })
    for (const [name, on] of [
      ['cookie', Document.prototype],
      ['sessionStorage', window],
    ] as const) {
      const own = Object.getOwnPropertyDescriptor(on, name)!
      Object.defineProperty(on, name, {
        ...own,
        get(this: unknown) {
          read[name]++
          return own.get!.call(this) as unknown
        },
      })
    }
  })
  await openFolder(app, page, data)
  await expectImage(app, page, plainGrey)
  expect(await page.evaluate(() => (window as unknown as { read: object }).read)).toEqual({
    cookie: 0,
    sessionStorage: 0,
  })
})

test('drops the images when the study is closed or replaced', async ({ app, page, data }) => {
  const files = { a: namedSeries(1, 'One', plain), b: namedSeries(2, 'Two', plain) }
  await write(join(data, 'first'), files)
  await write(join(data, 'second'), { c: namedSeries(1, 'Other', plain) })
  await expect(page.getByRole('menuitem', { name: 'File' })).toBeVisible()
  const ids = requested(page)
  const viewBoth = async () => {
    ids.length = 0
    await openFolder(app, page, join(data, 'first'))
    await expectImage(app, page, plainGrey)
    await rows(page).nth(1).click()
    await expectImage(app, page, plainGrey)
    // A thumbnail reads a file too, and drops it: the viewer may then ask for it again.
    const both = [...new Set(ids)]
    // A thumbnail that is still being made holds its file for a moment.
    await expect.poll(() => held(page, both)).toEqual({
      bytes: 2 * SIZE * SIZE * 2,
      limit: 1024 ** 3,
      images: 2,
      files: 2,
      fileBytes: 0,
    })
    return both
  }
  const nothing = { bytes: 0, limit: 1024 ** 3, images: 0, files: 0, fileBytes: 0 }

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
    await write(data, { a: namedSeries(1, 'Good', plain), b: namedSeries(2, 'Short', { ...plain, values: [1] }) })
    await openFolder(app, page, data)
    await expectImage(app, page, plainGrey)
    if (theme === 'dark') await page.keyboard.press('Control+Shift+L')
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    for (const [width, height] of [[1440, 900], [1024, 700]] as const) {
      await resize(app, page, width, height)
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
  await write(data, { a: namedSeries(1, 'Good', plain) })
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
    await expect(thumbs(page)).toHaveCount(1)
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
  await prepared(page)
  await expect(rows(page).nth(1)).toHaveAttribute('aria-current', 'true')
  await expect(rows(page).nth(1)).toContainText('Axial chest')
  await expect(windowText(page)).toHaveText('W 1700 · L -200')
  await expect(main(page)).toContainText('Image 1 of 12')
  await expect(async () => {
    const taken = await shot(app, page)
    const first = sampled('ct-1-2-01.dcm', taken)
    expect(alike(taken, first)).toBeGreaterThan(0.99)
    // The check tells the images apart: the second one is not the one shown.
    expect(alike(taken, sampled('ct-1-2-02.dcm', taken))).toBeLessThan(0.97)
  }).toPass()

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
    }).toPass()
  }
})

/** Image `n` of a series: its squares are shifted by `n`, and so are its values and window. */
const slice = (n: number, more: Fields = {}) =>
  dicom({
    ...plain,
    seriesNumber: 1,
    instanceNumber: n + 1,
    values: Array.from({ length: SIZE * SIZE }, (_, i) => {
      const k = cell(Math.floor((i % SIZE) / 16), Math.floor(i / SIZE / 16))
      return Math.ceil(744.5 + 2 * grey((k + n) % 16)) + 10 * n
    }),
    center: [1000 + 10 * n],
    ...more,
  })
const slices = (count: number) =>
  Object.fromEntries(Array.from({ length: count }, (_, n) => [`s${n}`, slice(n)]))

/** The number, the slider, the window and the pixels are all those of image `n`, from 0. */
async function expectSlice(app: ElectronApplication, page: Page, n: number, count: number) {
  await expect(playback(page)).toContainText(
    `W 511 · L ${1000 + 10 * n}Image ${n + 1} of ${count}`,
  )
  await expect(slider(page)).toHaveValue(`${n + 1}`)
  await expectImage(app, page, (k) => plainGrey((k + n) % 16))
}

/** Waits long enough for a move or a step of the playback to have shown. */
const settle = (page: Page) => page.waitForTimeout(400)

/** The pointer over the image, where the wheel moves. */
const overImage = (page: Page) => page.locator('.image').hover()

test('moves by wheel, keys, buttons and slider, and stops at both ends', async ({
  app,
  page,
  data,
}) => {
  // Some thirty image comparisons: a slow machine can pass 30 s.
  test.slow()
  await write(data, slices(5))
  await openFolder(app, page, data)
  const at = (n: number) => expectSlice(app, page, n, 5)
  await at(0)
  await expect(button(page, 'Previous')).toBeDisabled()
  await expect(button(page, 'Next')).toBeEnabled()

  await overImage(page)
  await page.mouse.wheel(0, -100)
  await settle(page)
  await at(0)
  await page.mouse.wheel(0, 100)
  await at(1)
  // A notch as Linux may send it, and two notches in one event.
  await page.mouse.wheel(0, 53)
  await at(2)
  await page.mouse.wheel(0, -240)
  await at(0)
  // A trackpad: small movements are added up, and a turn back starts again.
  for (let i = 0; i < 3; i++) await page.mouse.wheel(0, 12)
  await page.mouse.wheel(0, -12)
  for (let i = 0; i < 3; i++) await page.mouse.wheel(0, 12)
  await settle(page)
  await at(0)
  await page.mouse.wheel(0, 12)
  await at(1)

  await page.keyboard.press('ArrowDown')
  await at(2)
  await page.keyboard.press('ArrowUp')
  await at(1)
  await page.keyboard.press('End')
  await at(4)
  await expect(button(page, 'Next')).toBeDisabled()
  await expect(button(page, 'Previous')).toBeEnabled()
  await page.keyboard.press('ArrowDown')
  await overImage(page)
  await page.mouse.wheel(0, 100)
  await settle(page)
  await at(4)
  await page.keyboard.press('Home')
  await at(0)
  await page.keyboard.press('ArrowUp')
  for (const key of ['ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Shift+End', 'Control+End'])
    await page.keyboard.press(key)
  await settle(page)
  await at(0)

  await button(page, 'Next').click()
  await at(1)
  await button(page, 'Next').click()
  await at(2)
  await button(page, 'Previous').click()
  await at(1)
  // At an end the button keeps the focus, and pressing it does nothing.
  await button(page, 'Previous').focus()
  await page.keyboard.press('Enter')
  await at(0)
  await expect(button(page, 'Previous')).toBeFocused()
  await page.keyboard.press('Enter')
  await settle(page)
  await at(0)

  // The slider, by mouse: a click near an end, and a drag to the middle.
  const box = (await slider(page).boundingBox())!
  const [left, middle] = [box.x + 2, box.y + box.height / 2]
  await page.mouse.click(box.x + box.width - 2, middle)
  await at(4)
  await page.mouse.move(box.x + box.width - 8, middle)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2, middle, { steps: 5 })
  await page.mouse.up()
  await at(2)
  await page.mouse.click(left, middle)
  await at(0)
  // The slider has the focus, after the mouse too: Down and Up are still next and previous.
  await expect(slider(page)).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await at(1)
  await page.keyboard.press('ArrowDown')
  await at(2)
  await page.keyboard.press('ArrowUp')
  await at(1)
  // Its other keys stay its own.
  await page.keyboard.press('ArrowRight')
  await at(2)
  await page.keyboard.press('ArrowLeft')
  await at(1)
  await page.keyboard.press('PageUp')
  await at(2)
  await page.keyboard.press('PageDown')
  await at(1)
  await page.keyboard.press('End')
  await at(4)
  await page.keyboard.press('Home')
  await at(0)
})

test('moves through the sample CT, whose images all differ', async ({ app, page }) => {
  // Generates the samples and compares images: a slow machine can pass 30 s.
  test.slow()
  await page.getByRole('menuitem', { name: 'File', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Open sample study' }).click()
  await prepared(page)
  const at = async (n: number) => {
    await expect(playback(page)).toContainText(`W 1700 · L -200Image ${n} of 12`)
    const file = (n: number) => `ct-1-2-${String(n).padStart(2, '0')}.dcm`
    await expect(async () => {
      const taken = await shot(app, page)
      expect(alike(taken, sampled(file(n), taken))).toBeGreaterThan(0.99)
      expect(alike(taken, sampled(file(n === 1 ? 2 : n - 1), taken))).toBeLessThan(0.97)
    }).toPass()
  }
  await at(1)
  await page.keyboard.press('End')
  await at(12)
  await page.keyboard.press('ArrowUp')
  await at(11)
  await overImage(page)
  await page.mouse.wheel(0, -100)
  await at(10)
  await button(page, 'Previous').click()
  await at(9)
})

test('reads no image that was passed over, and ends on the last one asked for', async ({
  app,
  page,
  data,
}) => {
  await write(data, slices(20))
  await expect(page.getByRole('menuitem', { name: 'File' })).toBeVisible()
  await noThumbnails(page)
  await hold(page)
  await openFolder(app, page, data)
  await expect.poll(() => asked(page)).toHaveLength(1)
  await release(page, 0)
  await expectSlice(app, page, 0, 20)
  // The rest is read ahead, one file at a time: the second is being read.
  await expect.poll(() => asked(page)).toHaveLength(2)

  for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowDown')
  await settle(page)
  expect(await asked(page)).toHaveLength(2)
  // The number stays with the image on the screen until the one asked for is drawn.
  await expectSlice(app, page, 0, 20)

  await release(page, 1)
  await expect.poll(() => asked(page)).toHaveLength(3)
  await settle(page)
  await expectSlice(app, page, 0, 20)
  await release(page, 2)
  await expectSlice(app, page, 9, 20)
  // Nearest first: one forward, one back, two forward.
  const ids = await asked(page)
  for (let i = 3; i < 6; i++) {
    await expect.poll(() => asked(page)).toHaveLength(i + 1)
    await release(page, i)
  }
  await page.keyboard.press('ArrowDown')
  await expectSlice(app, page, 10, 20)
  expect((await asked(page)).slice(0, 3)).toEqual(ids.slice(0, 3))
})

test('never draws a slow older image over a newer one', async ({ app, page, data }) => {
  await write(data, slices(5))
  await expect(page.getByRole('menuitem', { name: 'File' })).toBeVisible()
  await noThumbnails(page)
  await hold(page)
  await openFolder(app, page, data)
  await expect.poll(() => asked(page)).toHaveLength(1)
  await release(page, 0)
  await expectSlice(app, page, 0, 5)
  await expect.poll(() => asked(page)).toHaveLength(2)
  await release(page, 1)
  await expect.poll(() => asked(page)).toHaveLength(3)

  await page.keyboard.press('End')
  await expect.poll(() => asked(page)).toHaveLength(4)
  await settle(page)
  await expectSlice(app, page, 0, 5)
  // Back to an image that is held: drawn at once, though the other is still being read.
  await page.keyboard.press('Home')
  await expectSlice(app, page, 0, 5)
  await page.keyboard.press('ArrowDown')
  await expectSlice(app, page, 1, 5)
  const ids = await asked(page)
  const before = (await held(page, ids)).bytes
  await release(page, 3)
  await expect.poll(async () => (await held(page, ids)).bytes).toBeGreaterThan(before)
  await settle(page)
  await expectSlice(app, page, 1, 5)
})

test('has nothing to move or play in a series of one image', async ({ app, page, data }) => {
  await write(data, slices(1))
  await openFolder(app, page, data)
  await expectSlice(app, page, 0, 1)
  for (const name of ['Play', 'Previous', 'Next']) await expect(button(page, name)).toBeDisabled()
  await expect(slider(page)).toBeDisabled()
  await overImage(page)
  await page.mouse.wheel(0, 100)
  for (const key of ['ArrowDown', 'End', 'Space']) await page.keyboard.press(key)
  await settle(page)
  await expectSlice(app, page, 0, 1)
  await expect(button(page, 'Play')).toHaveText('Play')
})

type Step = { n: number; time: number; previous: boolean; next: boolean }

/** Notes each image number the page shows, with the state of the two buttons. */
const record = (page: Page) =>
  page.evaluate(() => {
    const steps: unknown[] = []
    const bar = document.querySelector('[aria-label="Playback"]')!
    const grey = (name: string) =>
      [...bar.querySelectorAll('button')]
        .find((b) => b.textContent === name)!
        .getAttribute('aria-disabled') === 'true'
    let last = Number(/Image (\d+) of/.exec(bar.textContent)![1])
    new MutationObserver(() => {
      const n = Number(/Image (\d+) of/.exec(bar.textContent)![1])
      if (n === last) return
      last = n
      steps.push({ n, time: performance.now(), previous: grey('Previous'), next: grey('Next') })
    }).observe(bar, { subtree: true, childList: true, characterData: true, attributes: true })
    Object.assign(window, { steps })
  })
const steps = (page: Page) => page.evaluate(() => (window as unknown as { steps: Step[] }).steps)

test('plays at ten images a second, looping, and pauses by button and Space', async ({
  app,
  page,
  data,
}) => {
  await write(data, slices(5))
  await openFolder(app, page, data)
  await expectSlice(app, page, 0, 5)
  await record(page)
  await button(page, 'Play').click()
  await expect(button(page, 'Pause')).toBeVisible()
  await page.waitForTimeout(3000)
  // Space on the focused button presses it, once.
  await expect(button(page, 'Pause')).toBeFocused()
  await page.keyboard.press('Space')
  await expect(button(page, 'Play')).toBeVisible()

  const seen = await steps(page)
  expect(seen.length).toBeGreaterThan(20)
  for (const [i, step] of seen.entries()) {
    // In order, and from the last to the first again. The first noted is the second image.
    expect(step.n).toBe(((i + 1) % 5) + 1)
    expect([step.previous, step.next]).toEqual([step.n === 1, step.n === 5])
  }
  // A step is due every 100 ms and never early; one is late by a whole step when its image is
  // not drawn yet. 8 allows one in four to be late on a slow machine, 10.5 the clock's jitter.
  const rate = ((seen.length - 1) * 1000) / (seen.at(-1)!.time - seen[0]!.time)
  expect(rate).toBeGreaterThan(8)
  expect(rate).toBeLessThan(10.5)

  // Paused: it stays, and what is drawn is the image of the number.
  const paused = (await steps(page)).at(-1)!.n - 1
  await settle(page)
  await expectSlice(app, page, paused, 5)
  expect(await steps(page)).toHaveLength(seen.length)

  // Space starts and pauses from the page itself, and from the slider.
  for (const focus of [() => page.locator('.image').click(), () => slider(page).focus()]) {
    await focus()
    await page.keyboard.press('Space')
    await expect(button(page, 'Pause')).toBeVisible()
    await page.keyboard.press('Space')
    await expect(button(page, 'Play')).toBeVisible()
  }
  // A button that has the focus is pressed by Space, and nothing plays.
  await button(page, 'Next').focus()
  await page.keyboard.press('Space')
  await settle(page)
  await expect(button(page, 'Play')).toBeVisible()
})

test('waits for an image that is not read yet', async ({ app, page, data }) => {
  await write(data, slices(3))
  await expect(page.getByRole('menuitem', { name: 'File' })).toBeVisible()
  await hold(page)
  await openFolder(app, page, data)
  await expect.poll(() => asked(page)).toHaveLength(1)
  await release(page, 0)
  await expectSlice(app, page, 0, 3)
  await button(page, 'Play').click()
  await settle(page)
  await expectSlice(app, page, 0, 3)
  await record(page)
  await release(page, 1)
  await expect.poll(async () => (await steps(page))[0]?.n).toBe(2)
  await settle(page)
  await expectSlice(app, page, 1, 3)
  await expect(button(page, 'Pause')).toBeVisible()
  await expect.poll(() => asked(page)).toHaveLength(3)
  await release(page, 2)
  await expect.poll(async () => (await steps(page)).length).toBeGreaterThan(3)
  expect((await steps(page)).slice(0, 4).map((step) => step.n)).toEqual([2, 3, 1, 2])
})

test('stops at a move by hand, a dialog, another series, the start page and a close', async ({
  app,
  page,
  data,
}) => {
  await write(join(data, 'study'), {
    ...slices(5),
    other: namedSeries(2, 'Other', plain),
    more: namedSeries(2, 'Other', plain),
  })
  await write(join(data, 'junk'), { junk: 'not DICOM' })
  await openFolder(app, page, join(data, 'study'))
  await expectSlice(app, page, 0, 5)
  const play = async () => {
    await button(page, 'Play').click()
    await expect(button(page, 'Pause')).toBeVisible()
  }
  /** Not playing, and still on the same image a while later. */
  const stopped = async () => {
    await expect(button(page, 'Play')).toBeVisible()
    // The number is that of the picture: the image moved to is drawn in the next frame.
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    )
    const position = await slider(page).inputValue()
    await settle(page)
    await expect(slider(page)).toHaveValue(position)
  }

  for (const move of [
    () => page.keyboard.press('ArrowDown'),
    async () => {
      await overImage(page)
      await page.mouse.wheel(0, 100)
    },
    () => button(page, 'Next').click(),
    () => slider(page).press('Home'),
  ]) {
    await play()
    await move()
    await stopped()
  }

  await play()
  await openFolder(app, page, join(data, 'junk'))
  await expect(page.getByRole('dialog')).toContainText('No DICOM Files')
  await stopped()
  // The dialog has the keys to itself.
  const position = await slider(page).inputValue()
  for (const key of ['Home', 'End', 'ArrowDown', 'ArrowUp']) await page.keyboard.press(key)
  await settle(page)
  await expect(slider(page)).toHaveValue(position)
  await page.keyboard.press('Escape')

  await play()
  await rows(page).nth(1).click()
  await expect(playback(page)).toContainText('of 2')
  await stopped()
  await expect(slider(page)).toHaveValue('1')
  await rows(page).first().click()
  await expectSlice(app, page, 0, 5)

  await play()
  await page.getByRole('menuitem', { name: 'View', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Start page' }).click()
  await settle(page)
  await page.getByRole('button', { name: 'Return to the open study' }).click()
  await stopped()
  await expectSlice(app, page, 0, 5)

  await play()
  await page.keyboard.press('Control+w')
  await expect(page.getByText('No study open')).toBeVisible()
  await openFolder(app, page, join(data, 'study'))
  await expectSlice(app, page, 0, 5)
  await stopped()
})

test('goes past an image that cannot be shown, and stops playing at it', async ({
  app,
  page,
  data,
}) => {
  const junk = new Uint8Array(64).fill(7)
  await write(data, {
    ...slices(5),
    s2: slice(2, { syntax: '1.2.840.10008.1.2.4.100', frame: junk }),
    s3: slice(3, { values: [1, 2, 3, 4] }),
  })
  await expect(page.getByRole('menuitem', { name: 'File' })).toBeVisible()
  const ids = requested(page)
  await openFolder(app, page, data)
  await expectSlice(app, page, 0, 5)
  const broken = async (n: number, text: string) => {
    await expect(alert(page)).toHaveText(text)
    await expect(playback(page)).toContainText(`Image ${n + 1} of 5`)
    await expect(slider(page)).toHaveValue(`${n + 1}`)
    await expect(windowText(page)).toHaveText('')
    await expectNoImage(app, page)
  }
  const unsupported =
    'This image uses a transfer syntax that is not supported: 1.2.840.10008.1.2.4.100'

  await button(page, 'Play').click()
  await broken(2, unsupported)
  await expect(button(page, 'Play')).toBeVisible()
  await settle(page)
  await broken(2, unsupported)

  await page.keyboard.press('ArrowDown')
  await broken(3, 'This image cannot be shown.')
  await page.keyboard.press('ArrowDown')
  await expectSlice(app, page, 4, 5)
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await broken(2, unsupported)
  await page.keyboard.press('ArrowUp')
  await expectSlice(app, page, 1, 5)
  // Nothing of any file is held but the descriptions, not even of the one that failed.
  await expect.poll(async () => (await held(page, [...new Set(ids)])).fileBytes).toBe(0)
})

test('leaves the keys to a menu, a text field and the series list', async ({ app, page, data }) => {
  await write(data, { ...slices(5), other: namedSeries(2, 'Other', plain) })
  await openFolder(app, page, data)
  await expectSlice(app, page, 0, 5)
  await page.keyboard.press('ArrowDown')
  await expectSlice(app, page, 1, 5)
  const press = async () => {
    for (const key of ['ArrowDown', 'End', 'ArrowUp', 'Home', 'End', 'Space'])
      await page.keyboard.press(key)
    await settle(page)
    await expectSlice(app, page, 1, 5)
    await expect(button(page, 'Play')).toBeVisible()
  }

  // A menu opened by the mouse has no entry focused yet.
  await page.getByRole('menuitem', { name: 'Help', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Help', exact: true }).evaluate((e) => e.blur())
  for (const key of ['End', 'Home', 'Space']) await page.keyboard.press(key)
  await settle(page)
  await expect(playback(page)).toContainText('Image 2 of 5')
  await expect(button(page, 'Play')).toBeVisible()
  // The menu lies over the image.
  await page.getByRole('menuitem', { name: 'Help', exact: true }).click()
  await expectSlice(app, page, 1, 5)
  // So with a submenu open.
  await page.getByRole('menuitem', { name: 'File', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Open recent' }).click()
  await expect(page.getByRole('menu', { name: 'Open recent' })).toBeVisible()
  // Not Space: it would press the focused entry.
  for (const key of ['ArrowDown', 'End']) await page.keyboard.press(key)
  await settle(page)
  await expect(playback(page)).toContainText('Image 2 of 5')
  await expect(button(page, 'Play')).toBeVisible()
  await page.locator('.image').click()

  await page.evaluate(() => {
    const field = document.createElement('input')
    field.setAttribute('aria-label', 'Field')
    document.querySelector('.topbar')!.append(field)
    field.focus()
  })
  await press()
  await page.getByRole('textbox', { name: 'Field' }).evaluate((e) => e.remove())

  // Up and Down in the series list pick a series; Home and End still move through the images.
  await rows(page).first().focus()
  await page.keyboard.press('ArrowDown')
  await expect(rows(page).nth(1)).toHaveAttribute('aria-current', 'true')
  await expect(playback(page)).toContainText('Image 1 of 1')
  await page.keyboard.press('ArrowUp')
  await expectSlice(app, page, 0, 5)
  await page.keyboard.press('End')
  await expectSlice(app, page, 4, 5)
  await expect(rows(page).first()).toHaveAttribute('aria-current', 'true')
  // There is no series above the first: the key is the list's all the same.
  await page.keyboard.press('ArrowUp')
  await settle(page)
  await expectSlice(app, page, 4, 5)
})

test('fits each image of a series whose images differ in shape', async ({ app, page, data }) => {
  await write(data, { a: slice(0), b: slice(1, { spacing: [2, 1] }) })
  await openFolder(app, page, data)
  await expectSlice(app, page, 0, 2)
  await page.keyboard.press('ArrowDown')
  await expect(playback(page)).toContainText('Image 2 of 2')
  await expectImage(app, page, (k) => plainGrey((k + 1) % 16), 0.5)
  await page.keyboard.press('ArrowUp')
  await expectSlice(app, page, 0, 2)
})

test('moves no image at Ctrl+wheel, and never scrolls or zooms the page', async ({
  app,
  page,
  data,
}) => {
  await write(data, slices(5))
  await openFolder(app, page, data)
  await expectSlice(app, page, 0, 5)
  const size = () => page.evaluate(() => [innerWidth, innerHeight, devicePixelRatio, scrollY])
  const before = await size()
  await page.evaluate(() => {
    const prevented: boolean[] = []
    addEventListener('wheel', (event) => prevented.push(event.defaultPrevented))
    Object.assign(window, { prevented })
  })
  await overImage(page)
  await page.keyboard.down('Control')
  await page.mouse.wheel(0, -100)
  await page.mouse.wheel(0, 300)
  await page.keyboard.up('Control')
  // The calls return before the page has the events.
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { prevented: boolean[] }).prevented))
    .toEqual([true, true])
  await settle(page)
  await expect(playback(page)).toContainText('Image 1 of 5')
  expect(await size()).toEqual(before)
})

test('holds no more than the cache allows, and nothing after a close', async ({
  app,
  page,
  data,
}) => {
  // Each decoded image is 8 KiB; the private element makes each file's description large.
  const bytes = SIZE * SIZE * 2
  await write(
    data,
    Object.fromEntries(
      Array.from({ length: 12 }, (_, n) => [`s${n}`, slice(n, { padding: 50_000 })]),
    ),
  )
  await expect(page.getByRole('menuitem', { name: 'File' })).toBeVisible()
  await noThumbnails(page)
  await setLimit(page, 4.5 * bytes)
  const ids = requested(page)
  await openFolder(app, page, data)
  await expectSlice(app, page, 0, 12)
  const all = () => [...new Set(ids)]
  // Four fit: the image shown and the three nearest to it.
  await expect.poll(async () => (await held(page, all())).images).toBe(4)
  await settle(page)
  expect(all()).toHaveLength(4)

  /** The ids of the images, by their place in the series: each place as it is first asked for. */
  const byPlace: string[] = []
  const place = (places: number[]) => places.forEach((n, i) => (byPlace[n] = all()[i]!))
  const check = async (near: number[]) => {
    await expect
      .poll(async () => (await held(page, near.map((n) => byPlace[n]!))).images)
      .toBe(near.length)
    const now = await held(page, all())
    expect(now.images).toBeLessThanOrEqual(4)
    expect(now.bytes).toBeLessThanOrEqual(4.5 * bytes)
    expect(now.files).toBeLessThanOrEqual(4)
    // Of each file only what describes the image is left, here mostly the private element.
    expect(now.fileBytes).toBeLessThan(4 * (50_000 + bytes / 2))
  }
  await page.keyboard.press('End')
  await expectSlice(app, page, 11, 12)
  await expect.poll(() => all().length).toBe(8)
  // The order of the requests: the first four, the last one, then backwards from it.
  place([0, 1, 2, 3, 11, 10, 9, 8])
  await check([8, 9, 10, 11])

  // An image that was dropped is read again.
  await page.keyboard.press('Home')
  await expectSlice(app, page, 0, 12)
  await check([0, 1, 2, 3])

  const everything = all()
  await page.keyboard.press('Control+w')
  await expect(page.getByText('No study open')).toBeVisible()
  await expect
    .poll(() => held(page, everything))
    .toEqual({ bytes: 0, limit: 4.5 * bytes, images: 0, files: 0, fileBytes: 0 })
})

test('gives the image the keys when the sample study is opened from a menu', async ({
  app,
  page,
}) => {
  const file = page.getByRole('menuitem', { name: 'File', exact: true })
  const entry = page.getByRole('menuitem', { name: 'Open sample study' })
  const byKeyboard = async () => {
    await page.keyboard.press('Alt+f')
    await entry.focus()
    await page.keyboard.press('Enter')
  }
  const byMouse = async () => {
    await file.click()
    await entry.click()
  }
  // The second open finds the viewer already there.
  for (const open of [byKeyboard, byMouse]) {
    await expect(file).toBeVisible()
    await open()
    await prepared(page)
    // The second time the status above was there already; this is what shows that open finished.
    await expect(playback(page)).toContainText('Image 1 of 12', { timeout: 20_000 })
    await expect(area(page)).toBeFocused()
    await expect(area(page)).toHaveCSS('outline-style', 'none')
    await page.keyboard.press('ArrowDown')
    await expect(playback(page)).toContainText('Image 2 of 12')
    await expect(page.getByRole('menu')).toHaveCount(0)
    await expect(async () => {
      const taken = await shot(app, page)
      expect(alike(taken, sampled('ct-1-2-02.dcm', taken))).toBeGreaterThan(0.99)
    }).toPass()
  }
})

test('gives the image the keys after any open, and after its dialog', async ({
  app,
  page,
  data,
}) => {
  await write(join(data, 'clean'), slices(3))
  await write(join(data, 'skipped'), { ...slices(3), junk: 'not DICOM' })
  const down = async () => {
    await expect(area(page)).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expectSlice(app, page, 1, 3)
    await expect(page.getByRole('menu')).toHaveCount(0)
  }
  const fromMenu = async (folder: string) => {
    await choose(app, join(data, folder))
    await page.getByRole('menuitem', { name: 'File', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Open folder...' }).click()
  }
  // The first time the viewer appears with the dialog, the second time it is already there.
  await expect(page.getByRole('menuitem', { name: 'File' })).toBeVisible()
  for (let i = 0; i < 2; i++) {
    await fromMenu('skipped')
    await expect(page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }))
      .toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await down()
  }
  await fromMenu('clean')
  await expectSlice(app, page, 0, 3)
  await down()

  // Another menu choice leaves the focus on the menu's button.
  const view = page.getByRole('menuitem', { name: 'View', exact: true })
  await view.click()
  await page.getByRole('menuitem', { name: 'Dark mode' }).click()
  await expect(view).toBeFocused()

  // Coming back from the start page is an opening too.
  await view.click()
  await page.getByRole('menuitem', { name: 'Start page' }).click()
  await page.getByRole('button', { name: 'Return to the open study' }).click()
  await expectSlice(app, page, 0, 3)
  await down()
})

test('leaves the focus in the series list when a series is picked', async ({ app, page, data }) => {
  await write(data, { ...slices(3), other: namedSeries(2, 'Other', plain) })
  await openFolder(app, page, data)
  await expectSlice(app, page, 0, 3)
  await rows(page).nth(1).click()
  await expect(playback(page)).toContainText('of 1')
  await expect(rows(page).nth(1)).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(rows(page).first()).toBeFocused()
})

const thumbs = (page: Page) => rows(page).locator('img.thumb')

/** The thumbnail of a row: its size, and the greys at the centres of the 16 squares. */
const thumbnail = (page: Page, row: number) =>
  rows(page)
    .nth(row)
    .locator('img.thumb')
    .evaluate(async (img: HTMLImageElement) => {
      await img.decode()
      const canvas = document.createElement('canvas')
      const { naturalWidth: width, naturalHeight: height } = img
      Object.assign(canvas, { width, height })
      const context = canvas.getContext('2d')!
      context.drawImage(img, 0, 0)
      const greys = Array.from({ length: 16 }, (_, i) => [
        ...context.getImageData(
          Math.floor((((i % 4) + 0.5) * width) / 4),
          Math.floor(((Math.floor(i / 4) + 0.5) * height) / 4),
          1,
          1,
        ).data,
      ])
      const box = img.getBoundingClientRect()
      return { width, height, greys, box: [box.width, box.height], alt: img.getAttribute('alt') }
    })

async function expectThumbnail(
  page: Page,
  row: number,
  expected: (k: number) => number,
  [width, height] = [72, 72],
) {
  const found = await thumbnail(page, row)
  expect([found.width, found.height]).toEqual([width, height])
  for (const [i, pixel] of found.greys.entries()) {
    const [column, line] = [i % 4, Math.floor(i / 4)]
    for (const channel of pixel.slice(0, 3))
      expect(Math.abs(channel - expected(cell(column, line))), `square ${i}`).toBeLessThanOrEqual(3)
  }
  // 36 high and as wide as the image, at most 36: a wider image is fitted into the box.
  expect(found.box).toEqual([Math.min(36, (36 * width) / height), 36])
  expect(found.alt).toBe('')
}

test('shows a thumbnail of the middle image, windowed, inverted and in proportion', async ({
  page,
  app,
  data,
}) => {
  const stored = (y: number) => Math.round((Math.ceil(4 * y - 710.5) - 1000) / 2)
  const many = (uid: number, count: number) =>
    Object.fromEntries(
      Array.from({ length: count }, (_, n) => [
        `m${uid}-${n}`,
        slice(n, { seriesUid: `1.2.3.1.${uid}`, seriesNumber: uid }),
      ]),
    )
  await write(data, {
    a: namedSeries(1, 'Unsigned with a description far too long for the list', plain),
    b: namedSeries(2, 'Signed', {
      ...plain,
      signed: true,
      values: pattern(stored),
      slope: 2,
      intercept: 1000,
      center: [-200],
      width: [1021],
    }),
    c: namedSeries(3, 'Inverted', { ...plain, photometric: 'MONOCHROME1' }),
    d: namedSeries(4, 'Tall', { ...plain, spacing: [2, 1] }),
    e: namedSeries(5, 'Wide', { ...plain, spacing: [1, 2] }),
    f: namedSeries(6, 'No window', { ...plain, modality: 'MR', center: undefined, width: undefined }),
    ...many(7, 5),
    ...many(8, 4),
  })
  await openFolder(app, page, data)
  await expect(thumbs(page)).toHaveCount(8)

  await expectThumbnail(page, 0, plainGrey)
  await expectThumbnail(page, 1, (k) => voi(stored(grey(k)) * 2 + 1000, -200, 1021))
  await expectThumbnail(page, 2, (k) => 255 - plainGrey(k))
  await expectThumbnail(page, 3, plainGrey, [36, 72])
  await expectThumbnail(page, 4, plainGrey, [72, 36])
  const [low, high] = [Math.min(...plain.values!), Math.max(...plain.values!)]
  await expectThumbnail(page, 5, (k) => ((Math.ceil(744.5 + 2 * grey(k)) - low) / (high - low)) * 255)
  // Image floor(n / 2), from 0, with its own window.
  await expectThumbnail(page, 6, (k) => plainGrey((k + 2) % 16))
  await expectThumbnail(page, 7, (k) => plainGrey((k + 2) % 16))

  // Rows as recorded, and a long description is still cut with an ellipsis inside the list.
  const panel = (await page.locator('.tree').boundingBox())!
  for (const row of await rows(page).all()) {
    const box = (await row.boundingBox())!
    expect(box.height).toBe(50)
    expect(box.x + box.width).toBeLessThanOrEqual(panel.x + panel.width)
  }
  const long = rows(page).first().locator('> span:last-child > span').first()
  expect(
    await long.evaluate((e) => [e.scrollWidth > e.clientWidth, getComputedStyle(e).textOverflow]),
  ).toEqual([true, 'ellipsis'])
})

/** The grey of a sample CT file in the window of its file, averaged into 24 by 24 squares. */
function reduced(name: string) {
  const data = dicomParser.parseDicom(sampleStudies().find((f) => f.name === name)!.bytes)
  const size = data.uint16('x00280010')!
  const offset = data.elements['x7fe00010']!.dataOffset
  const pixels = new DataView(data.byteArray.buffer, data.byteArray.byteOffset + offset)
  const [center, width] = [data.floatString('x00281050', 0)!, data.floatString('x00281051', 0)!]
  const sums = new Array<number>(24 * 24).fill(0)
  const counts = [...sums]
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = Math.floor((y * 24) / size) * 24 + Math.floor((x * 24) / size)
      sums[i]! += voi(pixels.getInt16((y * size + x) * 2, true), center, width)
      counts[i]! += 1
    }
  return sums.map((sum, i) => sum / counts[i]!)
}

test('shows the thumbnail of every series of the sample study, the CT mid-chest', async ({
  page,
}) => {
  await page.getByRole('menuitem', { name: 'File', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Open sample study' }).click()
  await prepared(page)
  await expect(thumbs(page)).toHaveCount(5)
  const sources = await thumbs(page).evaluateAll((all) => all.map((i) => i.getAttribute('src')!))
  expect(new Set(sources).size).toBe(5)
  const small = await rows(page)
    .nth(1)
    .locator('img')
    .evaluate(async (img: HTMLImageElement) => {
      await img.decode()
      const canvas = Object.assign(document.createElement('canvas'), { width: 24, height: 24 })
      const context = canvas.getContext('2d')!
      context.imageSmoothingQuality = 'high'
      context.drawImage(img, 0, 0, 24, 24)
      return [...context.getImageData(0, 0, 24, 24).data].filter((_, i) => i % 4 === 0)
    })
  const off = Array.from({ length: 12 }, (_, n) => {
    const file = reduced(`ct-1-2-${String(n + 1).padStart(2, '0')}.dcm`)
    return file.reduce((sum, grey, i) => sum + Math.abs(grey - small[i]!), 0) / file.length
  })
  // The seventh of twelve.
  expect(off.indexOf(Math.min(...off))).toBe(6)
})

test('says why a thumbnail cannot be drawn, and draws the next one', async ({
  app,
  page,
  data,
}) => {
  const junk = new Uint8Array(64).fill(7)
  await write(data, {
    a: namedSeries(1, 'Good', plain),
    b: namedSeries(2, 'Unsupported', { ...plain, syntax: '1.2.840.10008.1.2.4.100', frame: junk }),
    c: namedSeries(3, 'Damaged', { ...plain, syntax: '1.2.840.10008.1.2.4.80', frame: junk }),
    d: namedSeries(4, 'Short', { ...plain, values: [1, 2, 3, 4] }),
    e: namedSeries(5, 'Last', plain),
  })
  await openFolder(app, page, data)
  await expectThumbnail(page, 4, plainGrey)
  await expect(thumbs(page)).toHaveCount(2)
  const cannot = 'This image cannot be shown.'
  for (const [row, text] of [
    [1, 'This image uses a transfer syntax that is not supported: 1.2.840.10008.1.2.4.100'],
    [2, cannot],
    [3, cannot],
  ] as const) {
    await expect(rows(page).nth(row)).toHaveAttribute('data-tip', text)
    await expect(rows(page).nth(row)).toHaveAccessibleDescription(text)
    await expect(rows(page).nth(row).locator('.thumb.broken')).toBeVisible()
    // The mark adds nothing to the name of the row.
    await expect(rows(page).nth(row)).toHaveAccessibleName(/^(Unsupported|Damaged|Short) ?CT/)
  }
  await expect(rows(page).first()).not.toHaveAttribute('data-tip', /./)
})

/** Three series: the first of three images, whose middle one is not the one the viewer opens. */
const three = () => ({
  ...slices(3),
  b: namedSeries(2, 'Two', plain),
  c: namedSeries(3, 'Three', plain),
})

test('reads for the viewer before any thumbnail, and one thumbnail at a time', async ({
  app,
  page,
  data,
}) => {
  await write(data, three())
  await expect(page.getByRole('menuitem', { name: 'File' })).toBeVisible()
  await hold(page)
  await openFolder(app, page, data)
  await expect.poll(() => asked(page)).toHaveLength(1)
  await settle(page)
  // Only the viewer's image is asked for, and the boxes are empty meanwhile.
  expect(await asked(page)).toHaveLength(1)
  await expect(rows(page).locator('.thumb:not(img):not(.broken)')).toHaveCount(3)
  const empty = (await rows(page).first().locator('.thumb').boundingBox())!
  expect([empty.width, empty.height]).toEqual([36, 36])
  await release(page, 0)
  await expectSlice(app, page, 0, 3)
  // The middle image, wanted by the reading ahead and by the first thumbnail alike.
  await expect.poll(() => asked(page)).toHaveLength(2)
  await settle(page)
  expect(await asked(page)).toHaveLength(2)
  await release(page, 1)
  await expect(thumbs(page)).toHaveCount(1)
  // The reading ahead goes on, and one thumbnail at a time beside it.
  await expect.poll(() => asked(page)).toHaveLength(4)
  await settle(page)
  expect(await asked(page)).toHaveLength(4)

  // The thumbnail never comes: the series the user picks is read and shown.
  await rows(page).nth(2).click()
  await expect.poll(() => asked(page)).toHaveLength(5)
  await release(page, 4)
  await expectImage(app, page, plainGrey)
  // One at a time: the third waits for the second, which is still held back.
  await expect(thumbs(page)).toHaveCount(1)
})

test('reads a thumbnail only when its row comes into view', async ({ app, page, data }) => {
  await write(
    data,
    Object.fromEntries(Array.from({ length: 40 }, (_, n) => [`${n}`, namedSeries(n + 1, `S${n}`, plain)])),
  )
  await expect(page.getByRole('menuitem', { name: 'File' })).toBeVisible()
  const ids = requested(page)
  await openFolder(app, page, data)
  await expect(rows(page).first().locator('img')).toBeVisible()
  // Thumbnails are made one at a time: all the rows in view have theirs before they are counted.
  const undrawn = () =>
    rows(page).evaluateAll(
      (all) =>
        new Promise<number>((done) => {
          // Which rows are in view, as the application asks it.
          const observer = new IntersectionObserver((entries) => {
            observer.disconnect()
            done(entries.filter((e) => e.isIntersecting && !e.target.querySelector('img')).length)
          })
          for (const row of all) observer.observe(row)
        }),
    )
  await expect.poll(undrawn).toBe(0)
  await settle(page)
  const seen = await thumbs(page).count()
  expect(seen).toBeLessThan(25)
  expect(ids).toHaveLength(seen)
  await rows(page).last().scrollIntoViewIfNeeded()
  await expect(rows(page).last().locator('img')).toBeVisible()
  await settle(page)
  expect(await thumbs(page).count()).toBeLessThan(40)

  // The start page and back: the thumbnails are kept, and nothing is read for them again.
  await rows(page).first().scrollIntoViewIfNeeded()
  const before = ids.length
  await page.getByRole('menuitem', { name: 'View', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Start page' }).click()
  await page.getByRole('button', { name: 'Return to the open study' }).click()
  await expect(rows(page).first().locator('img')).toBeVisible()
  await settle(page)
  // The viewer may read its own image again.
  expect(ids.slice(before).filter((id) => id !== ids[0])).toEqual([])
})

test('keeps only the small thumbnails, and drops them with their study', async ({
  app,
  page,
  data,
}) => {
  await write(join(data, 'first'), three())
  await write(join(data, 'second'), {
    c: namedSeries(1, 'Other', { ...plain, photometric: 'MONOCHROME1' }),
  })
  await expect(page.getByRole('menuitem', { name: 'File' })).toBeVisible()
  const ids = requested(page)
  await openFolder(app, page, join(data, 'first'))
  await expectSlice(app, page, 0, 3)
  await expect(thumbs(page)).toHaveCount(3)
  // Only the three images of the series on the screen are held.
  await expect
    .poll(() => held(page, [...new Set(ids)]))
    .toEqual({
      bytes: 3 * SIZE * SIZE * 2,
      limit: 1024 ** 3,
      images: 3,
      files: 3,
      fileBytes: 0,
    })
  await page.keyboard.press('Control+w')

  await hold(page)
  await openFolder(app, page, join(data, 'first'))
  await expect.poll(() => asked(page)).toHaveLength(1)
  await release(page, 0)
  // The second image, then the thumbnail of the second series, which stays held back.
  await expect.poll(() => asked(page)).toHaveLength(2)
  await release(page, 1)
  await expect.poll(() => asked(page)).toHaveLength(4)
  await openFolder(app, page, join(data, 'second'))
  await expect.poll(() => asked(page)).toHaveLength(5)
  await release(page, 4)
  // Its own thumbnail shows although one of the closed study is still waited for.
  await expectThumbnail(page, 0, (k) => 255 - plainGrey(k))
  await release(page, 2)
  await release(page, 3)
  await settle(page)
  await expect(thumbs(page)).toHaveCount(1)
  await expectThumbnail(page, 0, (k) => 255 - plainGrey(k))
  await expect
    .poll(async () => (await held(page, await asked(page))).bytes)
    .toBe(SIZE * SIZE * 2)
})

test("draws a thumbnail with its file's window while a preset is on", async ({ app, page, data }) => {
  await write(data, { a: namedSeries(1, 'One', plain), b: namedSeries(2, 'Two', plain) })
  await expect(page.getByRole('menuitem', { name: 'File' })).toBeVisible()
  await hold(page)
  await openFolder(app, page, data)
  await expect.poll(() => asked(page)).toHaveLength(1)
  await release(page, 0)
  await expectImage(app, page, plainGrey)
  // The second row's file is still on its way when the preset is chosen.
  await expect.poll(() => asked(page)).toHaveLength(2)
  await page.keyboard.press('2')
  await expect(windowText(page)).toHaveText('W 1500 · L -600')
  await release(page, 1)
  await expect(thumbs(page)).toHaveCount(2)
  await expectThumbnail(page, 1, plainGrey)
})
