// The welcome dialog (APP-09, PT-117): at first start and from Help.
import type { Page } from '@playwright/test'
import { expect, lowContrast, NOTICE, prepared, resize, start, status, test as base, welcome } from './app'
import { area, canvas, draw, fitted, labels, open, playback, slices, tool } from './drawing'

/** The dialog is left as it comes. */
const test = base.extend({
  app: async ({ userData, env }, use) => {
    const app = await start(userData, env)
    await use(app)
    await app.close()
  },
})

const button = (page: Page, name: string) =>
  welcome(page).getByRole('button', { name, exact: true })
const box = (page: Page) => welcome(page).getByRole('checkbox', { name: "Don't show this again" })
const tour = (page: Page) => page.getByRole('dialog', { name: 'Interactive tour' })
const stored = (page: Page) => page.evaluate(() => localStorage.getItem('settings'))

async function fromHelp(page: Page) {
  await page.getByRole('menuitem', { name: 'Help' }).click()
  await page.getByRole('menuitem', { name: 'Welcome and tutorial...', exact: true }).click()
  await expect(welcome(page)).toBeVisible()
}

/** The next start with the same settings, and whether the dialog comes. */
async function again(userData: string, shown: boolean, then?: (page: Page) => Promise<void>) {
  const app = await start(userData)
  try {
    const page = await app.firstWindow()
    await expect(page.getByRole('menubar', { includeHidden: true })).toBeAttached()
    await expect(welcome(page)).toHaveCount(shown ? 1 : 0)
    await then?.(page)
  } finally {
    await app.close()
  }
}

test('offers the tour at start, and Not now closes it until the next start', async ({
  app,
  page,
  userData,
}) => {
  await expect(welcome(page)).toBeVisible()
  await expect(welcome(page).getByRole('heading', { level: 3 })).toHaveText('Welcome to Basira')
  await expect(welcome(page)).toContainText(/guided tour .* about two minutes/)
  await expect(welcome(page)).toContainText('synthetic sample scans')
  await expect(welcome(page)).toContainText('Help > Interactive tour or with F1')
  await expect(welcome(page).getByText(NOTICE)).toBeVisible()
  await expect(box(page)).not.toBeChecked()
  await expect(button(page, 'Start the tour')).toBeFocused()

  await button(page, 'Not now').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('No study open')).toBeVisible()
  // Nothing was chosen, so nothing is stored; and a reload is no new start.
  expect(await stored(page)).toBeNull()
  await page.reload()
  await expect(page.getByRole('menubar')).toBeVisible()
  await expect(welcome(page)).toHaveCount(0)
  await app.close()
  await again(userData, true)
})

for (const [way, close] of [
  ['Not now', (page: Page) => button(page, 'Not now').click()],
  ['Esc', (page: Page) => page.keyboard.press('Escape')],
  ['the x', (page: Page) => button(page, 'Close dialog').click()],
] as const)
  test(`"Don't show this again" is kept when ${way} closes it, and can be taken back`, async ({
    app,
    page,
    userData,
  }) => {
    await box(page).check()
    await close(page)
    await expect(welcome(page)).toHaveCount(0)
    await app.close()
    await again(userData, false, async (page) => {
      await fromHelp(page)
      await expect(box(page)).toBeChecked()
      await box(page).uncheck()
      await close(page)
      await expect(welcome(page)).toHaveCount(0)
      await expect(page.getByRole('menuitem', { name: 'Help' })).toBeFocused()
    })
    await again(userData, true)
  })

test('Enter starts the tour over the samples, and after it the dialog stays away', async ({
  app,
  page,
  userData,
}) => {
  await expect(button(page, 'Start the tour')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(tour(page)).toContainText('STEP 1 OF 9', { timeout: 20_000 })
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(status(page)).toHaveText(/^Tour finished/)
  await expect(area(page)).toBeFocused()
  await app.close()
  await again(userData, false)
})

test('opens the sample study without the tour, and keeps the box', async ({
  app,
  page,
  userData,
}) => {
  await box(page).check()
  await button(page, 'Open the sample study').click()
  await prepared(page)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await app.close()
  await again(userData, false)
})

test('comes back after "Reset to defaults" in Settings', async ({ app, page, userData }) => {
  await box(page).check()
  await button(page, 'Not now').click()
  await page.keyboard.press('Control+Comma')
  const settings = page.getByRole('dialog', { name: 'Settings' })
  await settings.getByRole('button', { name: 'Reset to defaults' }).click()
  await settings.getByRole('button', { name: 'Save' }).click()
  await expect(settings).toHaveCount(0)
  await app.close()
  await again(userData, true)
})

test('over an open study it takes the keys, and loses no measurement unasked', async ({
  app,
  page,
  data,
}) => {
  await button(page, 'Not now').click()
  await open(app, page, data, slices(3))
  await tool(page, 'Measure').click()
  const place = await fitted(page)
  await draw(page, canvas(place, 10, 10), canvas(place, 40, 10))
  await expect(labels(page)).toHaveCount(1)
  const number = playback(page).getByText(/^Image \d of 3$/)
  await fromHelp(page)
  for (const key of ['ArrowDown', 'End', 'Control+w', 'F1']) await page.keyboard.press(key)
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await expect(number).toHaveText('Image 1 of 3')

  await button(page, 'Open the sample study').click()
  const question = page.getByRole('dialog', { name: 'Unsaved work' })
  await question.getByRole('button', { name: 'Cancel' }).click()
  await expect(number).toHaveText('Image 1 of 3')

  // The tour runs over the open study.
  await fromHelp(page)
  await button(page, 'Start the tour').click()
  await expect(tour(page)).toContainText('using the open study')
  await page.keyboard.press('Escape')
  await expect(number).toHaveText('Image 1 of 3')
})

test('is readable and fits in both themes, also in a low window and zoomed', async ({
  app,
  page,
}) => {
  await expect(welcome(page)).toBeVisible()
  for (const theme of ['light', 'dark'])
    for (const [width, height, zoom] of [
      [1440, 900, 1],
      [1024, 700, 1],
      [1024, 700, 1.5],
      [1024, 700, 2],
    ] as const) {
      const at = `${theme} ${width} ${zoom}`
      await resize(app, page, width, height, zoom)
      await page.evaluate((theme) => (document.documentElement.dataset['theme'] = theme), theme)
      expect(await page.evaluate(lowContrast), at).toEqual([])
      const wrong = await welcome(page).evaluate((dialog) => {
        const { top, bottom, left, right } = dialog.getBoundingClientRect()
        const inside = (selector: string) => {
          const part = dialog.querySelector(selector)!.getBoundingClientRect()
          return part.top >= top && part.bottom <= bottom && part.left >= left && part.right <= right
        }
        return [
          top < 0 || left < 0 || right > innerWidth || bottom > innerHeight ? 'window' : '',
          ...['.dialog-title', '.dialog-actions .first', '.dialog-actions .primary'].filter(
            (selector) => !inside(selector),
          ),
          ...[...dialog.querySelectorAll('*:not(svg, svg *)')]
            .filter((part) => part.clientWidth && part.scrollWidth > part.clientWidth)
            .map((part) => part.className || part.tagName),
        ].filter(Boolean)
      })
      expect(wrong, at).toEqual([])
      // The box and the notice are reached where the text scrolls.
      await box(page).scrollIntoViewIfNeeded()
      await expect(box(page)).toBeInViewport({ ratio: 1 })
      await welcome(page).getByText(NOTICE).scrollIntoViewIfNeeded()
      await expect(welcome(page).getByText(NOTICE)).toBeInViewport({ ratio: 1 })
    }
})
