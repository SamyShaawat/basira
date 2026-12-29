// The two bars beside the viewer, which set the widths of the side panels.
import type { ElectronApplication, Page } from '@playwright/test'
import { join } from 'node:path'
import { choose, expect, launch, test, write } from './app'
import {
  area,
  canvas,
  ctrlWheel,
  draw,
  expectLine,
  fitted,
  moveTo,
  open,
  type Place,
  playback,
  plain,
  rows,
  series,
  slices,
  tool,
  zoomed,
} from './drawing'
import { test as withOllama } from './ollama'

const list = (page: Page) => page.getByRole('separator', { name: 'Width of the series list' })
const ai = (page: Page) => page.getByRole('separator', { name: 'Width of the AI panel' })

/** The widths on the screen, in whole CSS pixels. */
const widths = (page: Page) =>
  page.evaluate(() =>
    ['.series', '.viewer', '.analyze'].map((name) =>
      Math.round(document.querySelector(name)!.getBoundingClientRect().width),
    ),
  )

// The window is never narrower than 1024: narrower pages are a zoomed window.

/** The panels have these widths, the viewer has the rest, and the bars say the same. */
async function expectWidths(page: Page, left: number, right: number) {
  await expect(ai(page)).toBeVisible()
  const inner = await page.evaluate(() => innerWidth)
  // 1px beside the series list, and 12px of margins beside the viewer.
  await expect.poll(() => widths(page)).toEqual([left, inner - 13 - left - right, right])
  await expect(list(page)).toHaveAttribute('aria-valuenow', `${left}`)
  await expect(ai(page)).toHaveAttribute('aria-valuenow', `${right}`)
  // Nothing sticks out of the window.
  expect(
    await page.evaluate(() => [
      document.documentElement.scrollWidth - innerWidth,
      document.querySelector('.workspace')!.scrollWidth - innerWidth,
      // Never -0.
      Math.round(document.querySelector('.analyze')!.getBoundingClientRect().right - innerWidth) || 0,
    ]),
  ).toEqual([0, 0, 0])
}

async function size(app: ElectronApplication, page: Page, width: number, zoom = 1, height = 900) {
  await app.evaluate(
    ({ BrowserWindow }, [width, height, zoom]) => {
      const window = BrowserWindow.getAllWindows()[0]!
      window.webContents.setZoomFactor(zoom!)
      window.setContentSize(width!, height!)
    },
    [width, height, zoom],
  )
  await page.waitForFunction((width) => Math.abs(innerWidth - width) <= 1, width / zoom)
}

/** The middle of a bar, `off` pixels to the side. */
async function middle(page: Page, name: 'series' | 'ai', off = 0) {
  const box = (await (name === 'series' ? list(page) : ai(page)).boundingBox())!
  return [box.x + box.width / 2 + off, box.y + box.height / 2] as const
}

async function pull(page: Page, name: 'series' | 'ai', by: number, off = 0) {
  const [x, y] = await middle(page, name, off)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + by, y, { steps: 4 })
  await page.mouse.up()
}

async function start(app: ElectronApplication, page: Page, data: string) {
  await open(app, page, data, slices(3))
  await size(app, page, 1440)
  await expectWidths(page, 255, 340)
}

test('both bars are dragged, and take no room from the recorded widths', async ({
  app,
  page,
  data,
}) => {
  await start(app, page, data)
  for (const [bar, label, panel] of [
    [list(page), 'Width of the series list', 'Series'],
    [ai(page), 'Width of the AI panel', 'AI'],
  ] as const) {
    await expect(bar).toHaveAttribute('aria-orientation', 'vertical')
    await expect(bar).toHaveAttribute('tabindex', '0')
    await expect(bar).toHaveCSS('cursor', 'col-resize')
    await expect(bar).toHaveAccessibleName(label)
    const id = await bar.getAttribute('aria-controls')
    await expect(page.locator(`#${id}`)).toHaveAccessibleName(panel)
    const box = (await bar.boundingBox())!
    const beside = (await page.locator(`#${id}`).boundingBox())!
    expect([box.width, box.y, box.height]).toEqual([6, beside.y, beside.height])
  }
  await expect(list(page)).toHaveAttribute('aria-valuemin', '160')
  await expect(list(page)).toHaveAttribute('aria-valuemax', '480')
  await expect(ai(page)).toHaveAttribute('aria-valuemin', '220')
  await expect(ai(page)).toHaveAttribute('aria-valuemax', '640')
  await pull(page, 'series', 100)
  await expectWidths(page, 355, 340)
  await pull(page, 'ai', -100)
  await expectWidths(page, 355, 440)
  await pull(page, 'series', -60)
  await pull(page, 'ai', 30)
  await expectWidths(page, 295, 410)
  // The wider grab area: 2px on each side of a bar.
  await pull(page, 'series', 10, -4.5)
  await pull(page, 'series', 10, 4.5)
  await pull(page, 'ai', -10, -4.5)
  await pull(page, 'ai', -10, 4.5)
  await expectWidths(page, 315, 430)
})

test('the grab areas lie on no control and no scrollbar', async ({ app, page, data }) => {
  await start(app, page, data)
  for (const [width, zoom] of [[1440, 1], [1320, 1.5]] as const) {
    await size(app, page, width, zoom)
    const covered = await page.evaluate(() =>
      [...document.querySelectorAll('.resizer')].flatMap((bar) => {
        const { left, right } = bar.getBoundingClientRect()
        return [...document.querySelectorAll('.workspace *')]
          .filter((element) => {
            const control = element.matches('button, select, input, summary, a, .image')
            if (!control && !/auto|scroll/.test(getComputedStyle(element).overflowY)) return false
            const box = element.getBoundingClientRect()
            // Of what only scrolls, the scrollbar's place at its right edge.
            const from = control ? box.left : box.right - 16
            return box.width > 0 && from < right + 2 && box.right > left - 2
          })
          .map((element) => `${element.tagName}.${element.className}`)
      }),
    )
    expect(covered, `${width}`).toEqual([])
  }
})

test('Left, Right, Home and End move a bar, and no image', async ({ app, page, data }) => {
  await start(app, page, data)
  await page.keyboard.press('ArrowDown')
  await expect(playback(page)).toContainText('Image 2 of 3')
  await list(page).focus()
  for (const [key, width] of [
    ['ArrowRight', 271],
    ['ArrowRight', 287],
    ['ArrowLeft', 271],
    ['Home', 160],
    ['ArrowLeft', 160],
    ['End', 480],
    ['ArrowRight', 480],
  ] as const) {
    await page.keyboard.press(key)
    await expectWidths(page, width, 340)
  }
  await ai(page).focus()
  for (const [key, width] of [
    // The arrow is the way the bar goes: to the left the panel gets wider.
    ['ArrowLeft', 356],
    ['ArrowRight', 340],
    ['ArrowRight', 324],
    ['Home', 220],
    ['ArrowRight', 220],
    // Beside a 480px series list the viewer's 320px stop it before 640.
    ['End', 627],
    ['ArrowLeft', 627],
  ] as const) {
    await page.keyboard.press(key)
    await expectWidths(page, 480, width)
  }
  // With a modifier a key is not the bar's.
  for (const keys of ['Shift+ArrowRight', 'Control+ArrowRight', 'Alt+ArrowRight'])
    await page.keyboard.press(keys)
  await expectWidths(page, 480, 627)
  await expect(playback(page)).toContainText('Image 2 of 3')
  // The other keys go on working from a bar.
  await page.keyboard.press('ArrowDown')
  await expect(playback(page)).toContainText('Image 3 of 3')
  await page.keyboard.press('ArrowUp')
  await expect(playback(page)).toContainText('Image 2 of 3')
  await page.keyboard.press('p')
  await expect(tool(page, 'Pan')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Space')
  await expect(playback(page).getByRole('button', { name: 'Pause' })).toBeVisible()
  await page.keyboard.press('Space')
  await expect(playback(page).getByRole('button', { name: 'Play' })).toBeVisible()
  await expectWidths(page, 480, 627)
})

test('a panel stops at its limits, and leaves the viewer 320px', async ({ app, page, data }) => {
  await start(app, page, data)
  await pull(page, 'series', -900)
  await expectWidths(page, 160, 340)
  await pull(page, 'series', 900)
  await expectWidths(page, 480, 340)
  await pull(page, 'ai', 900)
  await expectWidths(page, 480, 220)
  await pull(page, 'ai', -900)
  await expectWidths(page, 480, 627)
  await list(page).dblclick()
  await size(app, page, 1800)
  await pull(page, 'ai', -900)
  await expectWidths(page, 255, 640)
  await ai(page).dblclick()

  // At 1024 wide the viewer's 320px stop the panels first.
  await size(app, page, 1024, 1, 700)
  await expectWidths(page, 255, 340)
  await expect(list(page)).toHaveAttribute('aria-valuemax', '351')
  await expect(ai(page)).toHaveAttribute('aria-valuemax', '436')
  await pull(page, 'series', 900)
  await expectWidths(page, 351, 340)
  // The other panel is not pushed.
  await ai(page).focus()
  await page.keyboard.press('End')
  await pull(page, 'ai', -200)
  await expectWidths(page, 351, 340)
  await expect(ai(page)).toHaveAttribute('aria-valuemax', '340')
})

test('a smaller or zoomed window takes from the panels, and a wider one gives back', async ({
  app,
  page,
  data,
}) => {
  await start(app, page, data)
  await size(app, page, 1800)
  await list(page).focus()
  await page.keyboard.press('End')
  await ai(page).focus()
  await page.keyboard.press('End')
  await expectWidths(page, 480, 640)
  // The AI panel gives way first.
  await size(app, page, 1440)
  await expectWidths(page, 480, 627)
  await size(app, page, 1024, 1, 700)
  await expectWidths(page, 471, 220)
  // A press, and a drag or a key that cannot widen, leave the chosen widths.
  await pull(page, 'series', 0)
  await pull(page, 'series', 50)
  await pull(page, 'ai', -50)
  await list(page).focus()
  await page.keyboard.press('End')
  // 150% of 1440: 960 CSS pixels.
  await size(app, page, 1440, 1.5)
  await expectWidths(page, 407, 220)
  // No room even with the narrowest panels: the viewer gets what is left.
  await size(app, page, 1024, 1.5, 700)
  await expectWidths(page, 160, 220)
  await size(app, page, 1800)
  await expectWidths(page, 480, 640)
})

test('the default widths at each size and zoom', async ({ app, page, data }) => {
  await start(app, page, data)
  await size(app, page, 1024, 1, 700)
  await expectWidths(page, 255, 340)
  // 960 CSS pixels.
  await size(app, page, 1440, 1.5)
  await expectWidths(page, 255, 340)
  // Just above 900 the recorded widths would leave the viewer under 320px.
  await size(app, page, 1365, 1.5)
  await expectWidths(page, 255, 322)
  // The AI panel takes what the list gives up; only the panel changes, and its bar says so.
  await list(page).focus()
  await page.keyboard.press('ArrowLeft')
  await expectWidths(page, 239, 338)
  await list(page).dblclick()
  await size(app, page, 1320, 1.5)
  await expectWidths(page, 170, 220)
  // 683 CSS pixels, where the viewer is under 320px, as before.
  await size(app, page, 1024, 1.5, 700)
  await expectWidths(page, 160, 220)
  // With no room, the widest a bar says is the width on the screen, never less.
  await expect(list(page)).toHaveAttribute('aria-valuemax', '160')
  await expect(ai(page)).toHaveAttribute('aria-valuemax', '220')
  // 341 CSS pixels, less than both minimums: the panels keep them, as their fixed widths did.
  await size(app, page, 1024, 3, 700)
  await expect.poll(async () => [(await widths(page))[0], (await widths(page))[2]]).toEqual([160, 220])
})

test('a double click puts the default width back', async ({ app, page, data }) => {
  await start(app, page, data)
  await pull(page, 'series', 100)
  await pull(page, 'ai', -100)
  await expectWidths(page, 355, 440)
  await list(page).dblclick()
  await expectWidths(page, 255, 440)
  await ai(page).dblclick()
  await expectWidths(page, 255, 340)
  // The default, not a chosen 255 and 340: a narrow window has its own.
  await size(app, page, 1320, 1.5)
  await expectWidths(page, 170, 220)
})

test('a press without a move and other buttons change nothing', async ({ app, page, data }) => {
  await start(app, page, data)
  for (const name of ['series', 'ai'] as const) {
    await pull(page, name, 0)
    const [x, y] = await middle(page, name)
    for (const button of ['right', 'middle'] as const) {
      await page.mouse.move(x, y)
      await page.mouse.down({ button })
      await page.mouse.move(x + 3, y)
      await page.mouse.up({ button })
    }
  }
  // Nothing was chosen: the narrow window's own widths come.
  await size(app, page, 1320, 1.5)
  await expectWidths(page, 170, 220)

  // Two buttons at once, sent as a real mouse's: each move names the buttons that are held.
  // Playwright's name none after a release, and Chromium then ends the pointer capture.
  await size(app, page, 1440)
  await expectWidths(page, 255, 340)
  const cdp = await page.context().newCDPSession(page)
  const [x, y] = await middle(page, 'series')
  type Button = 'left' | 'right' | 'none'
  const send = (type: 'mousePressed' | 'mouseReleased' | 'mouseMoved', at: number, button: Button, buttons: number) =>
    cdp.send('Input.dispatchMouseEvent', { type, x: at, y, button, buttons, clickCount: 1 })
  await send('mouseMoved', x, 'none', 0)
  // Right first, then left as well: no drag.
  await send('mousePressed', x, 'right', 2)
  await send('mousePressed', x, 'left', 3)
  await send('mouseMoved', x + 3, 'left', 3)
  await send('mouseReleased', x + 3, 'left', 2)
  await send('mouseReleased', x + 3, 'right', 0)
  await expectWidths(page, 255, 340)

  // The left button let go while the right one is held: the drag is over.
  await send('mouseMoved', x, 'none', 0)
  await send('mousePressed', x, 'left', 1)
  await send('mouseMoved', x + 40, 'left', 1)
  await expectWidths(page, 295, 340)
  await send('mousePressed', x + 40, 'right', 3)
  await send('mouseReleased', x + 40, 'left', 2)
  await send('mouseMoved', x + 41, 'right', 2)
  await send('mouseReleased', x + 41, 'right', 0)
  await expectWidths(page, 295, 340)
  await cdp.detach()
})

test('a drag ends when the pointer is taken away', async ({ app, page, data }) => {
  await start(app, page, data)
  await list(page).evaluate((bar) =>
    bar.addEventListener('pointerdown', (event) => Object.assign(window, { id: (event as PointerEvent).pointerId })),
  )
  const [x, y] = await middle(page, 'series')
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 40, y)
  await expectWidths(page, 295, 340)
  await list(page).evaluate((bar) =>
    bar.releasePointerCapture((window as unknown as { id: number }).id),
  )
  // Over the bar, the button still down: it is no drag any more.
  await page.mouse.move(x + 41, y)
  await page.mouse.move(x + 42, y)
  await page.mouse.up()
  await expectWidths(page, 295, 340)

  // A touch that the system cancels.
  const cdp = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchCancel', at?: number) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: at === undefined ? [] : [{ x: at, y }],
    })
  const [from] = await middle(page, 'series')
  await touch('touchStart', from)
  await touch('touchMove', from + 30)
  await expectWidths(page, 325, 340)
  // Further on: the system has not taken the finger for a gesture of its own.
  await touch('touchMove', from + 60)
  await expectWidths(page, 355, 340)
  await touch('touchCancel')
  await cdp.detach()
  const [bar] = await middle(page, 'series')
  await page.mouse.move(bar, y)
  await page.mouse.move(bar + 2, y)
  await expectWidths(page, 355, 340)
})

test('the widths stay for the session, over the start page and other studies', async ({
  app,
  page,
  data,
}) => {
  await start(app, page, data)
  await pull(page, 'series', 100)
  await pull(page, 'ai', -100)

  await page.getByRole('menuitem', { name: 'View' }).click()
  await page.getByRole('menuitem', { name: 'Start page' }).click()
  await page.getByRole('button', { name: /Return to/ }).click()
  await expectWidths(page, 355, 440)

  await page.keyboard.press('Control+w')
  await expect(page.getByRole('separator')).toHaveCount(0)
  await page.keyboard.press('Control+o')
  await expectWidths(page, 355, 440)

  // Another study over the open one.
  await choose(app, await write(join(data, 'other'), { a: series(1, plain), b: series(2, plain) }))
  await page.keyboard.press('Control+o')
  await expect(rows(page)).toHaveCount(2)
  await expectWidths(page, 355, 440)

  await page.keyboard.press('Control+Comma')
  const settings = page.getByRole('dialog', { name: 'Settings' })
  await settings.getByRole('button', { name: 'Reset to defaults' }).click()
  await settings.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(settings).toHaveCount(0)
  await expectWidths(page, 355, 440)
})

test('a restart gives the default widths', async ({ userData, data }) => {
  for (const first of [true, false]) {
    const app = await launch(userData)
    try {
      const page = await app.firstWindow()
      await start(app, page, data)
      if (first) {
        await pull(page, 'series', 100)
        await pull(page, 'ai', -100)
        await expectWidths(page, 355, 440)
        expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toMatch(/355|440|width/i)
      }
    } finally {
      await app.close()
    }
  }
})

test('the image and its drawings follow the width, and no file is read', async ({
  app,
  page,
  data,
}) => {
  const reads: string[] = []
  page.on('request', (request) => {
    if (request.url().startsWith('dicom:')) reads.push(request.url())
  })
  await open(app, page, data, { a: series(1, plain) })
  await size(app, page, 1440)
  await expectWidths(page, 255, 340)
  await tool(page, 'Measure').click()
  const line = [10, 10, 50, 40]
  const before = await fitted(page)
  await draw(page, canvas(before, 10, 10), canvas(before, 50, 40))
  await expectLine(page, before, line)
  await expect(page.locator('img.thumb')).toHaveCount(1)
  expect(reads.length).toBeGreaterThan(0)
  const read = reads.length

  // Narrower than high: the width now sets the size of the fitted image.
  await pull(page, 'series', 225)
  await pull(page, 'ai', -160)
  await expectWidths(page, 480, 500)
  const box = (await area(page).boundingBox())!
  expect(box.width).toBeLessThan(box.height)
  await expectLine(page, await fitted(page), line)
  await list(page).dblclick()
  await ai(page).dblclick()
  await expectWidths(page, 255, 340)
  await expectLine(page, await fitted(page), line)

  // Zoomed: the point in the middle stays there, and the zoom against the fit.
  await tool(page, 'Select').click()
  const wide = (await area(page).boundingBox())!
  const off = [wide.width / 2 + 90, wide.height / 2 + 40] as const
  await moveTo(page, off)
  await ctrlWheel(page, -360)
  const place = zoomed(before, 1.1 ** 3, Math.round(wide.x + off[0]) - wide.x, Math.round(wide.y + off[1]) - wide.y)
  await expectLine(page, place, line, 2.5)
  await pull(page, 'series', 225)
  await pull(page, 'ai', -160)
  await expectWidths(page, 480, 500)
  const narrow = (await area(page).boundingBox())!
  const factor = narrow.width / Math.min(wide.width, wide.height)
  const moved: Place = {
    left: narrow.width / 2 + (place.left - wide.width / 2) * factor,
    top: narrow.height / 2 + (place.top - wide.height / 2) * factor,
    dx: place.dx * factor,
    dy: place.dy * factor,
  }
  await expectLine(page, moved, line, 2.5)
  expect(reads).toHaveLength(read)
})

/** The contrast of two colours as CSS writes them. */
function ratio(a: string, b: string) {
  const luminance = (color: string) => {
    const [r, g, bl] = color.match(/[\d.]+/g)!.slice(0, 3).map((value) => {
      const c = Number(value) / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!
  }
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light! + 0.05) / (dark! + 0.05)
}

test('a bar reached with Tab has a ring that shows, in both themes', async ({ app, page, data }) => {
  await start(app, page, data)
  for (const theme of ['light', 'dark']) {
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    for (const bar of [list(page), ai(page)]) {
      // From the control before it.
      await bar.focus()
      await page.keyboard.press('Shift+Tab')
      await expect(bar).not.toBeFocused()
      await expect(bar).toHaveCSS('outline-style', 'none')
      await page.keyboard.press('Tab')
      await expect(bar).toBeFocused()
      await expect(bar).toHaveCSS('outline-style', 'solid')
      await expect(bar).toHaveCSS('outline-width', '2px')
      const [ring, line] = await bar.evaluate((e) => [
        getComputedStyle(e).outlineColor,
        getComputedStyle(e).backgroundColor,
      ])
      expect(ratio(ring!, line!), theme).toBeGreaterThanOrEqual(3)
    }
    // The bar is the colour of the border it replaces.
    const colours = await page.evaluate(() => [
      getComputedStyle(document.querySelector('.resizer')!).backgroundColor,
      getComputedStyle(document.querySelector('.menubar')!).borderBottomColor,
    ])
    expect(colours[0]).toBe(colours[1])
    await page.keyboard.press('Control+Shift+L')
  }
})

withOllama('the chat fits the narrowest and the widest AI panel', async ({ app, page, data, fake }) => {
  await start(app, page, data)
  const panel = page.getByRole('complementary', { name: 'AI' })
  await panel.getByLabel('Provider').selectOption('ollama')
  await panel.getByRole('tab', { name: 'Chat' }).click()
  const field = panel.getByRole('textbox', { name: 'Ask a question about the images...' })
  const send = panel.locator('.send')
  const bubble = panel.getByRole('region', { name: 'Conversation' }).getByRole('listitem').last()
  // One word longer than the widest panel, in the question and in the answer.
  const word = 'x'.repeat(200)
  await field.fill(word)
  await field.press('Enter')
  await expect.poll(() => fake.chats.length, { timeout: 20_000 }).toBe(1)
  fake.say({ message: { role: 'assistant', content: word }, done: false })
  fake.say({ message: { content: '' }, done: true, done_reason: 'stop' })
  fake.chats[0]!.end()
  await expect(bubble).toContainText(word)
  await expect(send).toHaveText('Send')
  await panel.getByRole('checkbox', { name: 'Include the image on screen' }).check()
  for (const [key, width] of [['Home', 220], ['End', 640]] as const) {
    await ai(page).focus()
    await page.keyboard.press(key)
    await expectWidths(page, 255, width)
    // Nothing in the panel is wider than the room it has.
    expect(
      await panel.evaluate((aside) =>
        [aside, ...aside.querySelectorAll('[role=tabpanel], .chat, .conversation, .ask')]
          .filter((element) => element.scrollWidth > element.clientWidth)
          .map((element) => element.className || element.getAttribute('role')),
      ),
      `${width}`,
    ).toEqual([])
    // Room to type, and Send wholly inside the panel.
    const [outer, input, button] = await Promise.all(
      [panel, field, send].map(async (part) => (await part.boundingBox())!),
    )
    expect(input!.width, `${width}`).toBeGreaterThanOrEqual(100)
    expect(button!.x + button!.width, `${width}`).toBeLessThanOrEqual(outer!.x + outer!.width)
    await field.fill('Another one')
    await expect(send).toHaveAttribute('aria-disabled', 'false')
    await field.fill('')
  }
})
