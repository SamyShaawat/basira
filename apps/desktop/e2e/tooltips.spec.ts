// The tooltips: drawn by us, and the buttons' descriptions. Also the note about the theme in Settings.
import type { Locator, Page } from '@playwright/test'
import { expect, lowContrast, resize, test } from './app'
import { area, open, playback, slices, tool, tools } from './drawing'

const top = (page: Page, name: string) =>
  page.locator('.topbar').getByRole('button', { name, exact: true })

/** The text is the tooltip and the description; the name stays what it was. */
async function tip(control: Locator, name: string, text: string) {
  await expect(control).toHaveAccessibleName(name)
  await expect(control).toHaveAttribute('data-tip', text)
  await expect(control).toHaveAccessibleDescription(text)
}

const appearance = (to: string) => `Switch to the ${to} appearance (Ctrl+Shift+L)`
const OPEN = 'Open a folder, a DICOMDIR, the sample study or a recent study'

test('says on each control what it does and by which key, in both themes and while playing', async ({
  app,
  page,
  data,
}) => {
  // Also before a study is open.
  await tip(top(page, 'Open'), 'Open', OPEN)
  await tip(top(page, 'Dark mode'), 'Dark mode', appearance('dark'))

  await open(app, page, data, slices(2))
  await tip(top(page, 'Open'), 'Open', OPEN)
  for (const [name, text] of [
    ['Select', 'Inspect positions and pixel values (Esc)'],
    ['Pan', 'Drag to move the image. The middle mouse button also pans (P)'],
    ['Measure', 'Click two points to measure a distance (M)'],
    ['Angle', 'Click the corner first, then one point on each arm (A)'],
    ['ROI', 'Drag an oval to see the mean value and area inside it (R)'],
    ['Contrast', 'Drag sideways for contrast and up or down for brightness (C)'],
    ['Fit', 'Fit the image to the window and restore its contrast (F)'],
    ['Clear', 'Remove the drawings on this image'],
  ])
    await tip(tool(page, name!), name!, text!)
  await tip(tools(page).getByRole('combobox'), 'Window preset', 'Contrast preset')

  const button = (name: string) => playback(page).getByRole('button', { name, exact: true })
  await tip(button('Play'), 'Play', 'Play the images as a movie (Space)')
  await tip(button('Previous'), 'Previous', 'Previous image (Up arrow or mouse wheel)')
  await tip(button('Next'), 'Next', 'Next image (Down arrow or mouse wheel)')
  await page.keyboard.press(' ')
  await tip(button('Pause'), 'Pause', 'Pause the movie (Space)')
  await page.keyboard.press(' ')
  await tip(button('Play'), 'Play', 'Play the images as a movie (Space)')

  await tip(top(page, 'Tour'), 'Tour', 'Take the interactive tour (F1)')

  await page.keyboard.press('Control+Shift+L')
  await tip(top(page, 'Light mode'), 'Light mode', appearance('light'))
  await top(page, 'Light mode').click()
  await tip(top(page, 'Dark mode'), 'Dark mode', appearance('dark'))
  // None is left to the system, which draws them differently on each.
  await expect(page.locator('[title]')).toHaveCount(0)
})

const TOUR = 'Take the interactive tour (F1)'
const shown = (page: Page) => page.locator('.tooltip')

/** The pointer onto the middle of the element, or this far from it. */
async function point(page: Page, control: Locator, off = 0) {
  const box = (await control.boundingBox())!
  await page.mouse.move(box.x + box.width / 2 + off, box.y + box.height / 2)
}

/** Timers stand still, and run only as far as a test says. */
async function frozen(page: Page) {
  await expect(page.getByRole('menubar')).toBeVisible()
  await page.clock.install()
  await page.clock.pauseAt(Date.now() + 60_000)
}

/** As the keyboard gives it; a script's focus alone is not always seen as that. */
const focus = (control: Locator) =>
  control.evaluate((element: HTMLElement) => element.focus({ focusVisible: true } as FocusOptions))

/** Shown by the resting pointer, which starts elsewhere. */
async function hover(page: Page, control: Locator) {
  await page.mouse.move(0, 0)
  await point(page, control)
  await page.clock.runFor(500)
  await expect(shown(page)).toHaveCount(1)
}

test('comes when the pointer has rested half a second, and stays while it is on it or the box', async ({
  page,
}) => {
  await frozen(page)
  const tour = top(page, 'Tour')
  await point(page, tour)
  await page.clock.runFor(499)
  await expect(shown(page)).toHaveCount(0)
  await page.clock.runFor(1)
  await expect(shown(page)).toHaveText(TOUR)
  await expect(shown(page)).toHaveAttribute('role', 'tooltip')
  await expect(shown(page)).toHaveAttribute('aria-hidden', 'true')
  // It does not go by itself, and the pointer can go onto it (WCAG 1.4.13).
  await page.clock.runFor(60_000)
  await point(page, shown(page))
  await page.clock.runFor(1000)
  await expect(shown(page)).toHaveText(TOUR)
  await point(page, tour)
  await expect(shown(page)).toHaveText(TOUR)
  await page.mouse.move(0, 0)
  await expect(shown(page)).toHaveCount(0)

  // The half second starts again while the pointer still moves.
  await point(page, tour)
  await page.clock.runFor(400)
  await point(page, tour, 5)
  await page.clock.runFor(400)
  await expect(shown(page)).toHaveCount(0)
  await page.clock.runFor(100)
  await expect(shown(page)).toHaveText(TOUR)
})

test('comes at once on keyboard focus, and not after a click', async ({ page }) => {
  await frozen(page)
  await top(page, 'Dark mode').click()
  await expect(top(page, 'Light mode')).toBeFocused()
  await point(page, top(page, 'Light mode'), 5)
  await page.clock.runFor(1000)
  await expect(shown(page)).toHaveCount(0)

  await page.keyboard.press('Shift+Tab')
  await expect(top(page, 'Tour')).toBeFocused()
  await expect(shown(page)).toHaveText(TOUR)
  // A modifier alone leaves it.
  await page.keyboard.press('Shift')
  await page.keyboard.press('Control')
  await expect(shown(page)).toHaveText(TOUR)
  // The next control's takes its place.
  await page.keyboard.press('Tab')
  await expect(shown(page)).toHaveText(appearance('light'))
})

test('goes away on each way out, and not by what is elsewhere', async ({ app, page, data }) => {
  await open(app, page, data, slices(2))
  await frozen(page)
  const tour = top(page, 'Tour')
  const gone = async (how: string, act: () => Promise<unknown>) => {
    await hover(page, tour)
    await act()
    await expect(shown(page), how).toHaveCount(0)
  }
  await gone('pointer leave', () => page.mouse.move(0, 0))
  await gone('pointer down', async () => {
    await page.mouse.down()
    // Away from the button before the release: no tour.
    await page.mouse.move(0, 0)
    await page.mouse.up()
  })
  await gone('Esc', () => page.keyboard.press('Escape'))
  await gone('a key', () => page.keyboard.press('x'))
  await gone('wheel', () => page.mouse.wheel(0, 10))
  await gone('scroll', () => page.evaluate(() => document.dispatchEvent(new Event('scroll'))))
  await gone('window blur', () => page.evaluate(() => dispatchEvent(new Event('blur'))))
  await gone('resize', () => page.evaluate(() => dispatchEvent(new Event('resize'))))
  await gone('a dialog over it', () =>
    page.evaluate(() => document.body.appendChild(document.createElement('dialog')).showModal()),
  )
  await page.evaluate(() => document.querySelector('body > dialog')!.remove())

  // A scroll of another part leaves it.
  await hover(page, tour)
  await page.locator('aside.series').dispatchEvent('scroll')
  await expect(shown(page)).toHaveCount(1)

  await page.mouse.move(0, 0)
  await focus(tour)
  await expect(shown(page)).toHaveText(TOUR)
  await tour.blur()
  await expect(shown(page)).toHaveCount(0)

  await gone('no text', () => tour.evaluate((element) => (element.dataset['tip'] = '')))
  await tour.evaluate((element) => (element.dataset['tip'] = 'Again'))
  await gone('removed', () => tour.evaluate((element) => element.remove()))
})

test('follows a change of the text, and leaves Esc to the tool', async ({ app, page, data }) => {
  await open(app, page, data, slices(2))
  await frozen(page)
  const play = playback(page).locator('.play')
  await page.keyboard.press('m')
  await focus(play)
  await expect(shown(page)).toHaveText('Play the images as a movie (Space)')
  // No event of a pointer or a key: only the text changes.
  await play.evaluate((button: HTMLButtonElement) => button.click())
  await expect(shown(page)).toHaveText('Pause the movie (Space)')
  await page.keyboard.press('Escape')
  await expect(shown(page)).toHaveCount(0)
  await expect(tool(page, 'Select')).toHaveAttribute('aria-pressed', 'true')
})

test('shows on a greyed control too', async ({ app, page, data }) => {
  await open(app, page, data, slices(1))
  await frozen(page)
  for (const [name, text] of [
    ['Play', 'Play the images as a movie (Space)'],
    ['Next', 'Next image (Down arrow or mouse wheel)'],
  ] as const) {
    const button = playback(page).getByRole('button', { name, exact: true })
    await expect(button).toBeDisabled()
    await hover(page, button)
    await expect(shown(page)).toHaveText(text)
  }
})

test('does not come during a drag, nor over the guided tour', async ({ app, page, data }) => {
  await open(app, page, data, slices(2))
  await frozen(page)
  // From the image, and from a place that does not capture the pointer.
  for (const from of [area(page), page.locator('.topbar .study')]) {
    await point(page, from)
    await page.mouse.down()
    await point(page, tool(page, 'Measure'))
    await page.clock.runFor(1000)
    await expect(shown(page)).toHaveCount(0)
    await page.mouse.up()
    await page.mouse.move(0, 0)
  }

  // The tour starts, without a press or a key, while the tooltip is awaited.
  await point(page, top(page, 'Tour'))
  await top(page, 'Tour').evaluate((button: HTMLButtonElement) => button.click())
  await page.clock.runFor(1000)
  await expect(page.getByRole('dialog', { name: 'Interactive tour' })).toBeVisible()
  await expect(shown(page)).toHaveCount(0)
})

test('lies over the menu that its element has open', async ({ page }) => {
  await frozen(page)
  const title = page.locator('.topbar .open')
  await title.click()
  await hover(page, title)
  const box = (await shown(page).boundingBox())!
  const menu = (await page.getByRole('menu').boundingBox())!
  expect(menu.y).toBeLessThan(box.y + box.height / 2)
  const onTop = await shown(page).evaluate((tip) => {
    const { x, y, width, height } = tip.getBoundingClientRect()
    return document.elementFromPoint(x + width / 2, y + height / 2) === tip
  })
  expect(onTop).toBe(true)
})

/** The box is whole in the window, and under its element or above it. */
async function beside(page: Page, control: Locator, side: 'under' | 'above', at: string) {
  const [box, own, width, height] = [
    (await shown(page).boundingBox())!,
    (await control.boundingBox())!,
    await page.evaluate(() => innerWidth),
    await page.evaluate(() => innerHeight),
  ]
  expect(box.x, at).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width, at).toBeLessThanOrEqual(width)
  expect(box.y, at).toBeGreaterThanOrEqual(0)
  expect(box.y + box.height, at).toBeLessThanOrEqual(height)
  expect(box.width, at).toBeLessThanOrEqual(320.5)
  const gap = side === 'under' ? box.y - (own.y + own.height) : own.y - (box.y + box.height)
  expect(Math.abs(gap), at).toBeLessThan(1)
}

test('lies inside the window and reads well, in both themes, small and zoomed', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, slices(2))
  for (const theme of ['light', 'dark'])
    for (const [width, height, zoom] of [
      [1440, 900, 1],
      [1024, 700, 1],
      [1024, 700, 1.5],
    ] as const) {
      await resize(app, page, width, height, zoom)
      // The page hears of a new size with its next frames, and that closes a tooltip.
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
      )
      await page.evaluate((theme) => (document.documentElement.dataset['theme'] = theme), theme)
      const at = `${theme} ${width} ${zoom}`
      // The first and the last of the top bar are at its edges.
      for (const control of [
        page.locator('.topbar .open'),
        page.locator('.topbar .theme'),
        tool(page, 'Select'),
        playback(page).locator('.play'),
      ]) {
        await focus(control)
        await expect(shown(page)).toHaveText((await control.getAttribute('data-tip'))!)
        await beside(page, control, 'under', at)
        await control.blur()
      }
      // One too long for the room below goes above, and wraps.
      const next = playback(page).getByRole('button', { name: 'Next', exact: true })
      await next.evaluate((element) => (element.dataset['tip'] = 'Next image. '.repeat(20)))
      await focus(next)
      await beside(page, next, 'above', at)
      expect((await shown(page).boundingBox())!.height, at).toBeGreaterThan(50)
      expect(await page.evaluate(lowContrast), at).toEqual([])
      await next.blur()
    }
})

test('names in Settings, Appearance the two other ways to switch the theme', async ({ page }) => {
  await expect(page.getByRole('menubar')).toBeVisible()
  await page.keyboard.press('Control+Comma')
  const dialog = page.getByRole('dialog', { name: 'Settings' })
  await dialog.getByRole('tab', { name: 'Appearance' }).click()
  await expect(dialog.getByRole('tabpanel').locator('p')).toHaveText(
    'You can also switch themes from View > Dark mode or the button in the top bar.',
  )
})
