// The print preview of a summary, and printing. The system's print window is native: main's call
// to it is answered here, and the pages it was given are kept as a PDF.
import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, lowContrast, resize, SIZES } from './app'
import { open, slices } from './drawing'
import { chat, end, type Fake, finish, said, test } from './ollama'
import { panel, summaryWindow, summaryText, windowCount } from './locators'
import { HEAD } from './texts'

const GAP = 16
const opener = (page: Page) => summaryWindow(page).getByRole('button', { name: 'Print preview' })

const preview = (page: Page) => page.getByRole('dialog', { name: 'Print Preview' })
const tool = (page: Page, name: string) => preview(page).getByRole('button', { name, exact: true })
const zoom = (page: Page) => preview(page).getByRole('combobox', { name: 'Zoom' })
const number = (page: Page) => preview(page).getByRole('textbox', { name: 'Page number' })
const count = (page: Page) => preview(page).locator('.count')
const view = (page: Page) => preview(page).getByRole('region', { name: 'Pages' })
const sheets = (page: Page) => view(page).getByRole('group')
const sheet = (page: Page, at: number) => view(page).getByRole('group', { name: `Page ${at} of ` })
const failed = (page: Page) => page.getByRole('dialog', { name: 'Print Failed' })
const zoomText = (page: Page) =>
  zoom(page).evaluate((box: HTMLSelectElement) => parseFloat(box.selectedOptions[0]!.text))
const greyed = (button: Locator) => expect(button).toHaveAttribute('aria-disabled', 'true')
const active = (button: Locator) => expect(button).toHaveAttribute('aria-disabled', 'false')
const pressed = (button: Locator) => expect(button).toHaveAttribute('aria-pressed', 'true')
const lines = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => `Line ${from + i}`)

/** A summary of one image with this text, and its preview. */
async function show(app: ElectronApplication, page: Page, data: string, fake: Fake, text: string) {
  await open(app, page, data, slices(2))
  await panel(page).getByLabel('Provider').selectOption('ollama')
  await panel(page).getByRole('combobox', { name: '2. Choose what to analyze' }).selectOption('image')
  await panel(page).getByRole('button', { name: 'Start analysis' }).click()
  await chat(fake, 1)
  finish(fake, said('A rib.'), end())
  await panel(page).getByRole('tab', { name: 'Summary' }).click()
  await panel(page).getByRole('button', { name: 'Create summary' }).click()
  await chat(fake, 2)
  finish(fake, said('One rib.'), end())
  await summaryText(page).fill(text)
  await opener(page).click()
  await expect(preview(page)).toBeVisible()
}

/** Where a page lies in the view, in the view's own pixels. */
async function place(page: Page, at: number) {
  const [outer, inner] = [await view(page).boundingBox(), await sheet(page, at).boundingBox()]
  return { ...inner!, x: inner!.x - outer!.x, y: inner!.y - outer!.y, view: outer! }
}
async function whole(page: Page, at: number) {
  await expect(async () => {
    const { x, y, width, height, view } = await place(page, at)
    expect(x).toBeGreaterThanOrEqual(0)
    expect(y).toBeGreaterThanOrEqual(-1)
    expect(x + width).toBeLessThanOrEqual(view.width)
    expect(y + height).toBeLessThanOrEqual(view.height + 1)
  }).toPass()
}

test('opens on a whole portrait page, with the text, the picture and the notice of the PDF', async ({
  app,
  page,
  data,
  fake,
}) => {
  await show(app, page, data, fake, [...lines(1, 60), 'مرحبا', '<b>bold</b>'].join('\n'))
  await expect(view(page)).toBeFocused()
  for (const name of ['Fit page', 'Portrait', 'Show single page']) await pressed(tool(page, name))
  for (const name of ['First page', 'Previous page']) await greyed(tool(page, name))
  for (const name of ['Next page', 'Last page', 'Fit width', 'Zoom in']) await active(tool(page, name))
  await expect(number(page)).toHaveValue('1')
  await expect(count(page)).toHaveText('/ 2')
  await whole(page, 1)
  const { width, height } = await place(page, 1)
  expect(width / height).toBeCloseTo(210 / 296.6, 2)

  await expect(sheet(page, 1).getByRole('heading')).toHaveText('Imaging Summary')
  for (const at of [1, 2]) {
    await expect(sheet(page, at)).toContainText(HEAD)
    await expect(sheet(page, at)).toContainText(`Page ${at}`)
  }
  const shown = await sheets(page).locator('.line').allTextContents()
  expect(shown).toEqual([...lines(1, 60), 'مرحبا', '<b>bold</b>'])
  await expect(sheet(page, 2).locator('figcaption')).toHaveText('Slide 1')
  await expect
    .poll(() => sheet(page, 2).locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0)

  // Esc closes the preview only, and the PDF has as many pages.
  await page.keyboard.press('Escape')
  await expect(preview(page)).toHaveCount(0)
  await expect(summaryWindow(page)).toBeVisible()
  await expect(opener(page)).toBeFocused()
  const path = join(data, 'a.pdf')
  await app.evaluate(({ dialog }, filePath) => {
    dialog.showSaveDialog = (() => Promise.resolve({ canceled: false, filePath }))
  }, path)
  await summaryWindow(page).getByRole('button', { name: 'Export', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Export Complete' })).toBeVisible()
  expect((await readFile(path)).toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(2)
})

test('moves between the pages by its buttons, the page box and scrolling', async ({
  app,
  page,
  data,
  fake,
}) => {
  await show(app, page, data, fake, lines(1, 180).join('\n'))
  await expect(count(page)).toHaveText('/ 5')
  const at = async (now: number) => {
    await expect(number(page)).toHaveValue(String(now))
    await whole(page, now)
  }
  await tool(page, 'Next page').click()
  await at(2)
  await tool(page, 'Last page').click()
  await at(5)
  await greyed(tool(page, 'Next page'))
  await greyed(tool(page, 'Last page'))
  await tool(page, 'Previous page').click()
  await at(4)
  await tool(page, 'First page').click()
  await at(1)
  await number(page).fill('3')
  await number(page).press('Enter')
  await at(3)
  // Beyond the end is the end; what is no number changes nothing.
  await number(page).fill('99')
  await number(page).press('Enter')
  await at(5)
  for (const wrong of ['x', '', '2.5']) {
    await number(page).fill(wrong)
    await number(page).press('Enter')
    await at(5)
  }
  await view(page).focus()
  await page.keyboard.press('Home')
  await at(1)
  // Page 2 is the current one before it is seen whole: End comes while the view still moves.
  await page.keyboard.press('PageDown')
  await expect(number(page)).toHaveValue('2')
  await page.keyboard.press('End')
  await at(5)
})

test('takes Home and End in the last frame of a smooth scroll', async ({ app, page, data, fake }) => {
  await show(app, page, data, fake, lines(1, 180).join('\n'))
  await view(page).focus()
  // PageDown and PageUp scroll 7/8 of the view, smoothly. A key that came after the view got there
  // and before Chromium ended the scroll was lost. The listener is there before the key is pressed.
  const watch = (way: 1 | -1) =>
    view(page).evaluate((box: HTMLElement, way) => {
      const target = box.scrollTop + way * Math.floor(box.clientHeight * 0.875)
      const arrived = new Promise<void>((resolve) => {
        box.addEventListener('scroll', function seen() {
          if (way * (box.scrollTop - target) < 0) return
          box.removeEventListener('scroll', seen)
          resolve()
        })
      })
      Object.assign(window, { arrived })
    }, way)
  const arrived = () => page.evaluate(() => (window as unknown as { arrived: Promise<void> }).arrived)
  for (const [key, now] of [
    ['End', '5'],
    ['Home', '1'],
  ] as const) {
    await page.keyboard.press(key === 'End' ? 'Home' : 'End')
    await expect(number(page)).toHaveValue(key === 'End' ? '1' : '5')
    await watch(key === 'End' ? 1 : -1)
    await page.keyboard.press(key === 'End' ? 'PageDown' : 'PageUp')
    await arrived()
    await page.keyboard.press(key)
    await expect(number(page)).toHaveValue(now)
    await whole(page, Number(now))
  }
})

test('zooms by tenths, by the list and to the width, and keeps the page', async ({
  app,
  page,
  data,
  fake,
}) => {
  await show(app, page, data, fake, lines(1, 180).join('\n'))
  await tool(page, 'Next page').click()
  const start = await zoomText(page)
  const near = (wanted: number) =>
    expect.poll(async () => Math.abs((await zoomText(page)) - wanted)).toBeLessThanOrEqual(0.1)
  await tool(page, 'Zoom in').click()
  await near(start * 1.1)
  await expect(tool(page, 'Fit page')).toHaveAttribute('aria-pressed', 'false')
  await tool(page, 'Zoom out').click()
  await near(start)
  await zoom(page).selectOption('100%')
  await expect(number(page)).toHaveValue('2')
  // An A4 page at 96 pixels an inch.
  await expect.poll(async () => (await place(page, 2)).width).toBeCloseTo(793.7, 0)
  await expect.poll(async () => (await place(page, 2)).y).toBeCloseTo(GAP, 0)
  await tool(page, 'Fit width').click()
  await pressed(tool(page, 'Fit width'))
  await expect(async () => {
    const { x, width, view } = await place(page, 2)
    const inner = await preview(page).locator('.print-view').evaluate((box) => box.clientWidth)
    expect(x).toBeCloseTo(GAP, 0)
    expect(width).toBeCloseTo(inner - 2 * GAP, 0)
    expect(view.width).toBeGreaterThanOrEqual(inner)
  }).toPass()
  await expect(number(page)).toHaveValue('2')
  await zoom(page).selectOption('800%')
  await greyed(tool(page, 'Zoom in'))
  await tool(page, 'Fit page').click()
  await whole(page, 2)
})

test('shows facing pages, an overview of all, and landscape pages', async ({
  app,
  page,
  data,
  fake,
}) => {
  await show(app, page, data, fake, lines(1, 130).join('\n'))
  await expect(count(page)).toHaveText('/ 4')
  await tool(page, 'Show facing pages').click()
  // The first page lies on the right, as in a book.
  await expect(async () => {
    const { x, view } = await place(page, 1)
    expect(x).toBeGreaterThan(view.width / 2 - GAP)
  }).toPass()
  await tool(page, 'Next page').click()
  await expect(number(page)).toHaveValue('2')
  expect((await place(page, 2)).y).toBeCloseTo((await place(page, 3)).y, 0)
  await tool(page, 'Next page').click()
  await expect(number(page)).toHaveValue('4')
  await greyed(tool(page, 'Next page'))

  await tool(page, 'Show overview of all pages').click()
  for (const at of [1, 2, 3, 4]) await whole(page, at)
  for (const name of ['Fit width', 'Fit page', 'First page', 'Previous page', 'Next page', 'Last page'])
    await greyed(tool(page, name))
  await expect(number(page)).toBeDisabled()

  await tool(page, 'Landscape').click()
  await pressed(tool(page, 'Landscape'))
  await expect(count(page)).toHaveText('/ 6')
  for (const at of [1, 6]) await whole(page, at)
  const { width, height } = await place(page, 1)
  expect(width / height).toBeCloseTo(297 / 209.6, 2)
  // Nothing is lost or doubled, and nothing lies under the notice.
  expect(await sheets(page).locator('.line').allTextContents()).toEqual(lines(1, 130))
  const over = await sheets(page).evaluateAll((pages) =>
    pages.map((one) => {
      const last = [...one.querySelectorAll('.line, figure')].at(-1)!.getBoundingClientRect()
      return last.bottom <= one.querySelector('footer')!.getBoundingClientRect().top
    }),
  )
  expect(over).toEqual(Array(6).fill(true))

  await tool(page, 'Show single page').click()
  await pressed(tool(page, 'Fit page'))
  await whole(page, 4)
})

type Printed = { options: Record<string, unknown>; pdf: string }
/** The next print windows answer so; `hold` keeps them open. */
const answer = (app: ElectronApplication, done: boolean, reason = '', hold = false) =>
  app.evaluate(
    ({ app }, [done, reason, hold]) => {
      const seen: Printed[] = []
      const state = { seen, release: () => {} }
      Object.assign(globalThis, { printer: state })
      app.removeAllListeners('web-contents-created')
      app.on('web-contents-created', (_event, contents) => {
        contents.print = ((options: Printed['options'], back: (done: boolean, why: string) => void) => {
          void contents.printToPDF({ preferCSSPageSize: true, printBackground: true }).then((pdf) => {
            seen.push({ options, pdf: pdf.toString('latin1') })
            state.release = () => back(done, reason)
            if (!hold) state.release()
          })
        })
      })
    },
    [done, reason, hold] as const,
  )
const printed = (app: ElectronApplication) =>
  app.evaluate(() => (globalThis as unknown as { printer: { seen: Printed[] } }).printer.seen)

test('gives the system the pages of the preview, upright and landscape', async ({
  app,
  page,
  data,
  fake,
}) => {
  await show(app, page, data, fake, lines(1, 130).join('\n'))
  await answer(app, true)
  const box = (pdf: string) => /\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)/.exec(pdf)!.slice(1).map(Number)
  for (const [name, pages, width, height] of [
    ['Portrait', 4, 595, 842],
    ['Landscape', 6, 842, 595],
  ] as const) {
    await tool(page, name).click()
    await expect(count(page)).toHaveText(`/ ${pages}`)
    const before = (await printed(app)).length
    await tool(page, 'Print...').click()
    await expect.poll(async () => (await printed(app)).length).toBe(before + 1)
    const { options, pdf } = (await printed(app)).at(-1)!
    // The system asks: nothing is printed by itself.
    expect(options).toEqual({
      silent: false,
      printBackground: true,
      landscape: name === 'Landscape',
      pageSize: 'A4',
      margins: { marginType: 'none' },
    })
    expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(pages)
    const [w, h] = box(pdf)
    expect(Math.abs(w! - width)).toBeLessThanOrEqual(1)
    expect(Math.abs(h! - height)).toBeLessThanOrEqual(1)
    await active(tool(page, 'Print...'))
  }
  await expect(failed(page)).toHaveCount(0)
  // The window that printed is gone, and a print is no saved file.
  expect(await windowCount(app)).toBe(1)
  await page.keyboard.press('Escape')
  await summaryWindow(page).getByRole('button', { name: 'Close', exact: true }).click()
  await page.keyboard.press('Control+w')
  await expect(page.getByRole('dialog', { name: 'Unsaved work' })).toContainText('a summary')
})

test('asks one print window at a time, takes its Cancel, and says when printing failed', async ({
  app,
  page,
  data,
  fake,
}) => {
  await show(app, page, data, fake, 'One line')
  await answer(app, false, 'Print job canceled', true)
  await tool(page, 'Print...').click()
  await expect.poll(async () => (await printed(app)).length).toBe(1)
  await greyed(tool(page, 'Print...'))
  await tool(page, 'Print...').click({ force: true })
  await greyed(tool(page, 'Print...'))
  const second = { pages: [[{ text: 'x' }]], images: [], landscape: false }
  expect(await page.evaluate((second) => window.basira.printSummary(second), second)).toBe('cancelled')
  expect(await printed(app)).toHaveLength(1)
  await app.evaluate(() => (globalThis as unknown as { printer: { release: () => void } }).printer.release())
  await active(tool(page, 'Print...'))
  await expect(failed(page)).toHaveCount(0)

  await answer(app, false, 'Print job failed')
  await tool(page, 'Print...').click()
  await expect(failed(page)).toContainText('The summary could not be printed.')
  await page.keyboard.press('Escape')
  await expect(failed(page)).toHaveCount(0)
  await expect(preview(page)).toBeVisible()
  expect(await windowCount(app)).toBe(1)
})

test('is readable and in reach in both themes, also in a low window and zoomed', async ({
  app,
  page,
  data,
  fake,
}) => {
  await show(app, page, data, fake, lines(1, 130).join('\n'))
  for (const theme of ['light', 'dark'])
    for (const [width, height, factor] of SIZES) {
      const at = `${theme} ${width} ${factor}`
      await resize(app, page, width, height, factor)
      await page.evaluate((theme) => (document.documentElement.dataset['theme'] = theme), theme)
      expect(await page.evaluate(lowContrast), at).toEqual([])
      await whole(page, 1)
      const outside = await preview(page).evaluate((dialog) => {
        const { top, bottom, left, right } = dialog.getBoundingClientRect()
        return [...dialog.querySelectorAll('button, select, input')]
          .filter((part) => {
            const box = part.getBoundingClientRect()
            return box.top < top || box.bottom > bottom || box.left < left || box.right > right
          })
          .map((part) => part.textContent)
          .concat(top < 0 || left < 0 || bottom > innerHeight || right > innerWidth ? ['dialog'] : [])
      })
      expect(outside, at).toEqual([])
      expect((await place(page, 1)).height, at).toBeGreaterThan(150)
    }
})

test('draws the tooltips of its tools over the dialog, where the pointer can go onto them', async ({
  app,
  page,
  data,
  fake,
}) => {
  await show(app, page, data, fake, 'One line.')
  await expect(preview(page).locator('[title]')).toHaveCount(0)
  await tool(page, 'Fit width').hover()
  const tip = page.locator('.tooltip')
  await expect(tip).toHaveText('Fit width')
  // On top of the dialog, and not made inert by it.
  const onTop = () =>
    tip.evaluate((element) => {
      const { left, top, width, height } = element.getBoundingClientRect()
      return document.elementFromPoint(left + width / 2, top + height / 2) === element
    })
  expect(await onTop()).toBe(true)
  await tip.hover()
  await expect(tip).toHaveText('Fit width')

  // Hidden by a key, it does not come back while the pointer moves inside the button, onto its icon.
  await page.clock.install()
  await page.clock.pauseAt(Date.now() + 60_000)
  const box = (await tool(page, 'Fit page').boundingBox())!
  await page.mouse.move(box.x + 2, box.y + 2)
  await page.clock.runFor(500)
  await expect(tip).toHaveText('Fit page')
  await page.keyboard.press('x')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.clock.runFor(1000)
  await expect(tip).toHaveCount(0)
  // Esc still closes the preview, with a tooltip shown.
  await page.mouse.move(0, 0)
  await tool(page, 'Fit width').hover()
  await page.clock.runFor(500)
  await expect(tip).toHaveText('Fit width')
  await page.keyboard.press('Escape')
  await expect(preview(page)).toHaveCount(0)
  await expect(tip).toHaveCount(0)
})
