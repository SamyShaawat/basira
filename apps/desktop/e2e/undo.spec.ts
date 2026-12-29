// Undo and redo of measurements: what is on the image and the line below, after each key.
import type { Page } from '@playwright/test'
import { expect, openFolder, test } from './app'
import {
  announced,
  area,
  canvas,
  discard,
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
  slices,
  tool,
  tools,
} from './drawing'

const ovals = (page: Page) => area(page).locator('.drawings ellipse')
const clear = (page: Page) => tool(page, 'Clear')
const undo = (page: Page) => page.keyboard.press('Control+z')
const redo = (page: Page) => page.keyboard.press('Control+y')

type Spot = readonly [number, number]
async function click(page: Page, place: Place, [x, y]: Spot) {
  await moveTo(page, canvas(place, x, y))
  await page.mouse.down()
  await page.mouse.up()
}
/** A level length of `size` pixels at row `y`; each size has its own text. */
const length = (page: Page, place: Place, y: number, size: number) =>
  draw(page, canvas(place, 8, y), canvas(place, 8 + size, y))
/** The values on the image, in the order drawn. */
const values = async (page: Page, count: number) => {
  await expect(labels(page)).toHaveCount(count)
  return labels(page).allTextContents()
}
const shows = (page: Page, texts: string[]) => expect(labels(page)).toHaveText(texts)
/** The pointer leaves the image area, so that the line below tells of the measurements. */
const away = (page: Page) => page.mouse.move(2, 2)
/**
 * The image is drawn, not only asked for: with the pointer over it the line below then has
 * a pixel or a measurement. A key before that finds no image to act on.
 */
const onScreen = (page: Page) => expect(readout(page)).not.toHaveText(HINT)

for (const { name, key, make, drawn, pointer } of [
  {
    name: 'Measure',
    key: 'm',
    make: (page: Page, place: Place) => length(page, place, 16, 30),
    drawn: lines,
    pointer: 'x 38, y 16 · value 1000.0',
  },
  {
    name: 'Angle',
    key: 'a',
    make: async (page: Page, place: Place) => {
      for (const at of [[50, 14], [20, 32], [52, 44]] as const) await click(page, place, at)
    },
    drawn: lines,
    pointer: 'x 52, y 44 · value 1000.0',
  },
  {
    name: 'ROI',
    key: 'r',
    make: (page: Page, place: Place) => draw(page, canvas(place, 10, 10), canvas(place, 40, 30)),
    drawn: ovals,
    pointer: 'x 40, y 30 · value 1000.0',
  },
])
  test(`undoes and redoes a measurement of ${name}`, async ({ app, page, data }) => {
    await open(app, page, data, { a: series(1, {}) })
    await page.keyboard.press(key)
    await make(page, await fitted(page))
    const count = name === 'Angle' ? 2 : 1
    await expect(drawn(page)).toHaveCount(count)
    // The value of the finished drawing, not what the line happens to hold.
    await expect(announced(page)).toHaveText(/\S/)
    const line = (await announced(page).textContent())!
    await expect(readout(page)).toHaveText(line)
    const [value] = await values(page, 1)

    await undo(page)
    await expect(drawn(page)).toHaveCount(0)
    await expect(labels(page)).toHaveCount(0)
    await expect(announced(page)).toHaveText('Undone')
    await expect(readout(page)).toHaveText(pointer)
    await expect(clear(page)).toBeDisabled()

    // The pointer has not moved: the line is the measurement that is back, not the pixel.
    await redo(page)
    await expect(drawn(page)).toHaveCount(count)
    await shows(page, [value!])
    await expect(announced(page)).toHaveText('Redone')
    await expect(readout(page)).toHaveText(line)
    await expect(clear(page)).toBeEnabled()
  })

test('steps back and forth through several changes and Clear', async ({ app, page, data }) => {
  await open(app, page, data, { a: series(1, {}) })
  await page.keyboard.press('m')
  const home = await fitted(page)
  for (const [y, size] of [
    [16, 10],
    [32, 20],
    [48, 30],
  ])
    await length(page, home, y!, size!)
  const all = await values(page, 3)
  await clear(page).click()
  await expect(labels(page)).toHaveCount(0)
  await away(page)

  await undo(page)
  await shows(page, all)
  await expect(readout(page)).toHaveText(`Distance: ${all[2]}`)
  await expect(clear(page)).toBeEnabled()
  for (const count of [2, 1, 0]) {
    await undo(page)
    await shows(page, all.slice(0, count))
    await expect(readout(page)).toHaveText(count ? `Distance: ${all[count - 1]}` : HINT)
  }
  await expect(clear(page)).toBeDisabled()

  // Nothing more to undo: nothing happens, and nothing is read out.
  await page.keyboard.press('Control+y')
  await expect(announced(page)).toHaveText('Redone')
  await page.keyboard.press('Control+Shift+Z')
  await shows(page, all.slice(0, 2))
  await redo(page)
  await shows(page, all)
  await redo(page)
  await expect(labels(page)).toHaveCount(0)
  await expect(readout(page)).toHaveText(HINT)
  await expect(clear(page)).toBeDisabled()
  const said = await watchAnnounced(page)
  await redo(page)
  await undo(page)
  await shows(page, all)
  // Only the undo was read out, not the redo that had nothing to do.
  expect(await said()).toEqual(['Undone'])
})

/** What is put into the live region from now on, one entry for each new element. */
async function watchAnnounced(page: Page) {
  await page.evaluate(() => {
    const said: string[] = []
    new MutationObserver((records) => {
      for (const { addedNodes } of records)
        for (const node of addedNodes) if (node instanceof Element) said.push(node.textContent!)
    }).observe(document.querySelector('.announce')!, { childList: true })
    Object.assign(window, { said })
  })
  return () => page.evaluate(() => (window as unknown as { said: string[] }).said)
}

test('reads out each press, also with the same word, and takes a held key again', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, { a: series(1, {}) })
  await page.keyboard.press('m')
  const home = await fitted(page)
  for (const y of [16, 32, 48]) await length(page, home, y, 20)
  const said = await watchAnnounced(page)
  await undo(page)
  await undo(page)
  await expect(lines(page)).toHaveCount(1)
  expect(await said()).toEqual(['Undone', 'Undone'])

  await page.keyboard.down('Control')
  await page.keyboard.down('y')
  // Down again without up is a repeat.
  await page.keyboard.down('y')
  await expect(lines(page)).toHaveCount(3)
  await page.keyboard.up('y')
  await page.keyboard.up('Control')
  expect(await said()).toEqual(['Undone', 'Undone', 'Redone', 'Redone'])
})

test('drops what could be redone at a new change', async ({ app, page, data }) => {
  await open(app, page, data, { a: series(1, {}) })
  await page.keyboard.press('m')
  const home = await fitted(page)
  await length(page, home, 16, 10)
  await length(page, home, 32, 20)
  const [first] = await values(page, 2)
  await undo(page)
  // The pointer still rests where the second one ended: after an undo its pixel is read.
  await expect(readout(page)).toHaveText('x 28, y 32 · value 1000.0')
  await length(page, home, 48, 30)
  const both = await values(page, 2)
  await redo(page)
  await shows(page, both)
  await undo(page)
  await shows(page, [first!])
  await redo(page)
  await shows(page, both)

  // Clear is a change too.
  await undo(page)
  await clear(page).click()
  await redo(page)
  await expect(labels(page)).toHaveCount(0)
  await undo(page)
  await shows(page, [first!])
})

test('keeps a history for each image and changes only the one on the screen', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, slices(2))
  await page.keyboard.press('m')
  const home = await fitted(page)
  const at = async (n: number) => {
    await expect(playback(page)).toContainText(`Image ${n} of 2`)
    await onScreen(page)
  }
  await length(page, home, 16, 10)
  const first = await values(page, 1)
  await page.keyboard.press('ArrowDown')
  await at(2)
  await expect(lines(page)).toHaveCount(0)
  // Nothing was done here: the keys leave the other image alone.
  await undo(page)
  await page.keyboard.press('ArrowUp')
  await at(1)
  await shows(page, first)

  await page.keyboard.press('ArrowDown')
  await at(2)
  await length(page, home, 32, 20)
  const second = await values(page, 1)
  await undo(page)
  await expect(labels(page)).toHaveCount(0)
  await page.keyboard.press('ArrowUp')
  await at(1)
  await shows(page, first)
  // Nor is its redo taken here, and it waits on its own image.
  await redo(page)
  await shows(page, first)
  await page.keyboard.press('ArrowDown')
  await at(2)
  await redo(page)
  await shows(page, second)
})

test('keeps the history while the study is open, and no longer', async ({ app, page, data }) => {
  await open(app, page, data, { a: series(1, {}), b: series(2, {}) })
  await page.keyboard.press('m')
  const home = await fitted(page)
  const drawnAgain = () => expect(playback(page).locator('.window')).toHaveText(/^W /)
  await length(page, home, 16, 10)
  await length(page, home, 32, 20)
  const both = await values(page, 2)
  await undo(page)

  await rows(page).nth(1).click()
  await drawnAgain()
  await expect(lines(page)).toHaveCount(0)
  await rows(page).nth(0).click()
  await shows(page, both.slice(0, 1))
  await redo(page)
  await shows(page, both)

  await undo(page)
  await page.getByRole('menuitem', { name: 'View', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Start page' }).click()
  await expect(page.locator('.viewer')).toHaveCount(0)
  // No image is shown: the key does nothing.
  await redo(page)
  await undo(page)
  await page.getByRole('button', { name: 'Return to the open study' }).click()
  await shows(page, both.slice(0, 1))
  await redo(page)
  await shows(page, both)
  await undo(page)

  // Closed and opened again: there is nothing to undo or redo.
  const nothing = async () => {
    await drawnAgain()
    await moveTo(page, canvas(home, 32, 40))
    await onScreen(page)
    for (const press of [undo, redo]) {
      await press(page)
      await expect(lines(page)).toHaveCount(0)
    }
    await expect(announced(page)).not.toHaveText(/done/)
  }
  await page.keyboard.press('Control+w')
  await discard(page)
  await expect(page.locator('.viewer')).toHaveCount(0)
  await openFolder(app, page, data)
  await nothing()
  // Replaced without being closed: gone too.
  await page.keyboard.press('m')
  await length(page, home, 16, 10)
  await openFolder(app, page, data)
  await discard(page)
  await expect(lines(page)).toHaveCount(0)
  await nothing()
})

test('drops only an unfinished drawing, and redoes nothing meanwhile', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, { a: series(1, {}) })
  await page.keyboard.press('m')
  const home = await fitted(page)
  await length(page, home, 56, 10)
  await length(page, home, 60, 20)
  const both = await values(page, 2)
  await undo(page)
  const one = both.slice(0, 1)

  // An angle after two of its clicks.
  await page.keyboard.press('a')
  await click(page, home, [50, 14])
  await click(page, home, [20, 32])
  await moveTo(page, canvas(home, 52, 44))
  await expect(lines(page)).toHaveCount(3)
  await redo(page)
  await expect(lines(page)).toHaveCount(3)
  await undo(page)
  await expect(lines(page)).toHaveCount(1)
  await shows(page, one)
  await expect(announced(page)).toHaveText('')
  await redo(page)
  await shows(page, both)
  await undo(page)

  // A line after its first click: the same.
  await page.keyboard.press('m')
  await click(page, home, [50, 14])
  await moveTo(page, canvas(home, 20, 32))
  await expect(lines(page)).toHaveCount(2)
  await redo(page)
  await expect(lines(page)).toHaveCount(2)
  await undo(page)
  await shows(page, one)
  await expect(announced(page)).toHaveText('')
  await moveTo(page, canvas(home, 52, 44))
  await expect(lines(page)).toHaveCount(1)
  await redo(page)
  await shows(page, both)
  await undo(page)

  // A press that has set no point yet: the release sets none either.
  await page.keyboard.press('a')
  await moveTo(page, canvas(home, 50, 14))
  await page.mouse.down()
  await undo(page)
  await page.mouse.up()
  await moveTo(page, canvas(home, 20, 32))
  await expect(lines(page)).toHaveCount(1)
  await shows(page, one)

  // A length and a region while they are dragged.
  for (const [key, drawn, count] of [
    ['m', lines, 2],
    ['r', ovals, 1],
  ] as const) {
    await page.keyboard.press(key)
    await moveTo(page, canvas(home, 10, 10))
    await page.mouse.down()
    await moveTo(page, canvas(home, 40, 30))
    await expect(drawn(page)).toHaveCount(count)
    await redo(page)
    await expect(drawn(page)).toHaveCount(count)
    await undo(page)
    await expect(drawn(page)).toHaveCount(count - 1)
    await moveTo(page, canvas(home, 45, 35))
    await page.mouse.up()
    await expect(drawn(page)).toHaveCount(count - 1)
    await shows(page, one)
  }
  await redo(page)
  await shows(page, both)

  // A drag that draws nothing does not hold the keys back.
  await page.keyboard.press('p')
  await moveTo(page, canvas(home, 10, 10))
  await page.mouse.down()
  await undo(page)
  await expect(labels(page)).toHaveCount(1)
  await page.mouse.up()
})

test('takes the keys from any focus, but not in a dialog, a menu or a text field', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, { a: series(1, {}), b: series(2, { values: [1, 2, 3, 4] }) })
  await page.keyboard.press('m')
  const home = await fitted(page)
  await length(page, home, 16, 10)
  await length(page, home, 32, 20)
  const both = await values(page, 2)
  await undo(page)
  const one = both.slice(0, 1)
  /** Neither key changes anything. */
  const dead = async () => {
    await undo(page)
    await shows(page, one)
    await redo(page)
    await shows(page, one)
  }

  await page.keyboard.press('Control+/')
  const dialog = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
  await expect(
    dialog.getByRole('row', { name: 'Ctrl+Z, Ctrl+Y Undo or redo a measurement' }),
  ).toBeVisible()
  await dead()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await shows(page, one)

  await page.keyboard.press('Alt+f')
  await expect(page.getByRole('menu')).toHaveCount(1)
  await dead()
  await page.keyboard.press('Escape')

  // The application has no text field on this screen yet.
  await page.evaluate(() => {
    const input = document.body.appendChild(document.createElement('input'))
    input.id = 'field'
    input.focus()
  })
  await dead()
  await page.evaluate(() => document.getElementById('field')!.remove())

  for (const key of [
    'z',
    'y',
    'Shift+Z',
    'Alt+z',
    'Meta+z',
    'Control+Alt+z',
    'Control+Meta+z',
    'Control+Alt+y',
    'Control+Shift+Y',
  ]) {
    await page.keyboard.press(key)
    await shows(page, one)
  }

  // From a button, the preset list and the slider's side of the window.
  for (const focused of [
    tool(page, 'Pan'),
    tools(page).getByRole('combobox', { name: 'Window preset' }),
    rows(page).nth(0),
  ]) {
    await focused.focus()
    await redo(page)
    await shows(page, both)
    await undo(page)
    await shows(page, one)
  }

  // A layout without Latin letters: by the physical key.
  const arabic = (key: string, code: string) =>
    page.evaluate(
      ([key, code]) =>
        void document.body.dispatchEvent(
          new KeyboardEvent('keydown', { key, code, ctrlKey: true, bubbles: true }),
        ),
      [key!, code!] as const,
    )
  await arabic('غ', 'KeyY')
  await shows(page, both)
  await arabic('ئ', 'KeyZ')
  await shows(page, one)

  // An image that cannot be shown.
  await rows(page).nth(1).click()
  await expect(page.getByRole('main').getByRole('alert')).toBeVisible()
  await undo(page)
  await redo(page)
  await rows(page).nth(0).click()
  await shows(page, one)
})

test('reads out an undo after a refused region', async ({ app, page, data }) => {
  await open(app, page, data, { a: series(1, { colour: true, values: undefined }) })
  await page.keyboard.press('m')
  const home = await fitted(page)
  await length(page, home, 16, 20)
  await page.keyboard.press('r')
  await draw(page, canvas(home, 10, 10), canvas(home, 40, 40))
  await expect(announced(page)).toHaveText('ROI needs a greyscale image.')
  await undo(page)
  await expect(announced(page)).toHaveText('Undone')
  await expect(lines(page)).toHaveCount(0)
  await expect(readout(page)).toHaveText('x 40, y 40 · value 90, 90, 90')
})
