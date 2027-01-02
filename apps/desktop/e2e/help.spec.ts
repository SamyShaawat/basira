// Help > "What's new" and "About and terms".
import type { Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { appDir, choose, expect, lowContrast, NOTICE, test, resize, SIZES } from './app'
import { company, onWhite, opensByKeys, saysWhereToGo, showsAndOpens } from './company'
import { area, open, playback, slices, tool } from './drawing'

const { version } = JSON.parse(readFileSync(join(appDir, 'package.json'), 'utf8')) as {
  version: string
}
const TABS = ['Terms', 'Disclaimer', 'Privacy', 'Report an issue', 'About']

const help = (page: Page) => page.getByRole('menuitem', { name: 'Help' })
const whatsNew = (page: Page) => page.getByRole('dialog', { name: "What's new" })
const about = (page: Page) => page.getByRole('dialog', { name: 'About and terms' })
const tab = (page: Page, name: string) => about(page).getByRole('tab', { name, exact: true })
const panel = (page: Page) => about(page).getByRole('tabpanel')

/** By the mouse. */
async function choice(page: Page, name: string) {
  await help(page).click()
  await page.getByRole('menuitem', { name, exact: true }).click()
}

/** Shown, selected, focused and alone, and not marked as a draft. */
async function on(page: Page, name: string) {
  await expect(tab(page, name)).toBeFocused()
  await expect(tab(page, name)).toHaveAttribute('aria-selected', 'true')
  await expect(about(page).locator('[role=tab][tabindex="0"]')).toHaveText(name)
  await expect(panel(page)).toHaveCount(1)
  await expect(panel(page)).toHaveAccessibleName(name)
  // The owner approved the five texts (#401).
  await expect(panel(page)).not.toContainText(/draft|not yet approved/i)
}

const WORDS: Record<string, string[]> = {
  Terms: ['not for diagnosis', 'can be wrong', 'You are responsible'],
  Disclaimer: ['Warning', 'not a medical device', 'must not be used for diagnosis'],
  Privacy: [
    'your images and questions stay on this PC',
    'under your own API key',
    'Other names, identifiers, dates and file names are not sent',
    'part of the picture',
    'kept only until Basira closes',
    'chat questions and answers',
    'no telemetry',
  ],
  'Report an issue': [
    'series and the slide numbers',
    'what is wrong',
    'Do NOT write a patient name',
    'do not send a screenshot of real patient data',
    'no contact address yet',
    'Your institute gives you one',
  ],
  About: ['viewer for CT, MR and X-ray images', 'not a medical device', `Version ${version}`],
}

test("What's new lists what works, with the notice, and Close, Esc and x close it", async ({
  page,
}) => {
  await choice(page, "What's new")
  const dialog = whatsNew(page)
  await expect(dialog.getByRole('heading', { level: 3 })).toHaveText("What's new in Basira")
  const lines = await dialog.getByRole('listitem').allTextContents()
  expect(lines.length).toBeGreaterThan(5)
  expect(lines.length).toBeLessThanOrEqual(10)
  // Series analysis, the chat and the summary work, and their text is marked.
  expect(lines.join(' ')).toContain('offer an analysis when a study opens')
  expect(lines.join(' ')).toContain('guided tour of the main screen with the Tour button or F1')
  expect(lines.join(' ')).toContain('observations are unverified')
  expect(lines.join(' ')).toContain('only when you tick its box. Its answers are unverified')
  expect(lines.join(' ')).toContain('observations, chat questions or a summary are lost')
  expect(lines.join(' ')).toContain('into a summary with the model, edit it, print it, and export it')
  expect(lines.join(' ')).toContain('drag the bars beside the image to set the panel widths')
  expect(lines.join(' ')).not.toMatch(/soon|will/i)
  await expect(dialog.getByText(NOTICE)).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Close', exact: true })).toBeFocused()
  // The text can be selected for copying.
  await dialog.getByRole('listitem').first().click({ clickCount: 3 })
  expect(await page.evaluate(() => getSelection()!.toString())).toContain('DICOMDIR')

  await dialog.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await choice(page, "What's new")
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await choice(page, "What's new")
  await dialog.getByRole('button', { name: 'Close dialog' }).click()
  await expect(dialog).toHaveCount(0)
})

test('About and terms has five tabs of our own words, each with the notice', async ({
  app,
  page,
}) => {
  await choice(page, 'About and terms')
  await expect(about(page).getByRole('tab')).toHaveText(TABS)
  await on(page, 'Terms')
  for (const name of TABS) {
    await tab(page, name).click()
    await on(page, name)
    for (const words of WORDS[name]!) await expect(panel(page)).toContainText(words)
    await expect(about(page).getByText(NOTICE)).toBeVisible()
  }
  // Nothing to agree to, and no link or address in the text.
  await expect(about(page)).not.toContainText(/I agree/i)
  await expect(about(page).locator('a, [role=link]')).toHaveCount(0)
  await expect(about(page)).not.toContainText(/https?:|www\.|@/)
  expect(app.windows()).toHaveLength(1)

  // The text can be selected for copying.
  await panel(page).getByText('It is not a medical device').click({ clickCount: 3 })
  expect(await page.evaluate(() => getSelection()!.toString())).toContain('not a medical device')

  await about(page).getByRole('button', { name: 'Close', exact: true }).click()
  await expect(about(page)).toHaveCount(0)
  // Opened again, it starts at Terms.
  await choice(page, 'About and terms')
  await on(page, 'Terms')
  await about(page).getByRole('button', { name: 'Close dialog' }).click()
  await expect(about(page)).toHaveCount(0)
})

test('both open and work from the keyboard, and give the focus back', async ({ page }) => {
  await expect(help(page)).toBeVisible()
  // "What's new" is the third entry of Help, "About and terms" the last.
  await page.keyboard.press('Alt+h')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(whatsNew(page)).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(whatsNew(page)).toHaveCount(0)
  await expect(help(page)).toBeFocused()

  await page.keyboard.press('Alt+h')
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await on(page, 'Terms')
  for (const [key, name] of [
    ['ArrowRight', 'Disclaimer'],
    ['ArrowLeft', 'Terms'],
    ['ArrowLeft', 'About'],
    ['ArrowRight', 'Terms'],
    ['End', 'About'],
    ['Home', 'Terms'],
  ]) {
    await page.keyboard.press(key!)
    await on(page, name!)
  }
  await page.keyboard.press('Tab')
  await expect(panel(page)).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(about(page).getByRole('button', { name: 'Close', exact: true })).toBeFocused()
  await page.keyboard.press('Space')
  await expect(about(page)).toHaveCount(0)
  await expect(help(page)).toBeFocused()

  await page.keyboard.press('Enter')
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Escape')
  await expect(about(page)).toHaveCount(0)
  await expect(help(page)).toBeFocused()
})

test('with a study open, the keys of the viewer and the menus do nothing behind them', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, slices(3))
  const number = playback(page).getByText(/^Image \d of 3$/)
  await page.keyboard.press('ArrowDown')
  await expect(number).toHaveText('Image 2 of 3')
  await choose(app, null)
  await app.evaluate(() => Object.assign(globalThis, { asked: undefined }))

  for (const [name, dialog] of [
    ["What's new", whatsNew(page)],
    ['About and terms', about(page)],
  ] as const) {
    await choice(page, name)
    await expect(dialog).toBeVisible()
    for (const key of ['ArrowDown', 'ArrowUp', 'End', 'm', 'p', 'Space', 'Control+w', 'Control+o', 'F1'])
      // Space on a button would press it: the focus is on the dialog's text or tab.
      if (key !== 'Space' || name === 'About and terms') await page.keyboard.press(key)
    await expect(dialog).toBeVisible()
    // F1 started no tour over it.
    await expect(page.getByRole('dialog')).toHaveCount(1)
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(number).toHaveText('Image 2 of 3')
    await expect(tool(page, 'Select')).toHaveAttribute('aria-pressed', 'true')
    await expect(playback(page).getByRole('button', { name: 'Play' })).toBeVisible()
  }
  expect(await app.evaluate(() => (globalThis as { asked?: unknown }).asked)).toBeUndefined()
  // With nothing over the viewer the same keys work. The focus was back on the menu's button.
  await expect(help(page)).toBeFocused()
  await area(page).focus()
  await page.keyboard.press('ArrowDown')
  await expect(number).toHaveText('Image 3 of 3')
  await page.keyboard.press('m')
  await expect(tool(page, 'Measure')).toHaveAttribute('aria-pressed', 'true')
})

test('About says who it is powered by under the version, and the logo opens their page', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, slices(3))
  // Gone from the page with a study open.
  await expect(company(page)).toHaveCount(0)
  await choice(page, 'About and terms')
  await expect(company(page)).toHaveCount(0)
  await tab(page, 'About').click()
  await expect(panel(page)).toContainText(`Version ${version}Powered by`)
  await showsAndOpens(app, page, about(page))
  await opensByKeys(app, page, about(page), async () => {
    await tab(page, 'About').focus()
    await page.keyboard.press('Tab')
    await expect(panel(page)).toBeFocused()
    await page.keyboard.press('Tab')
  })
  await page.keyboard.press('Tab')
  await expect(about(page).getByRole('button', { name: 'Close', exact: true })).toBeFocused()
  expect(app.windows()).toHaveLength(1)
})

test('About says where to go when the browser cannot be opened for the logo', async ({ app, page }) => {
  await choice(page, 'About and terms')
  await tab(page, 'About').click()
  await saysWhereToGo(app, about(page))
})

/** The dialog and its buttons are inside the window, and nothing is wider than its box. */
const fits = (page: Page) =>
  page.evaluate(() => {
    const dialog = document.querySelector('dialog[open]')!
    const { top, bottom, left, right } = dialog.getBoundingClientRect()
    const close = dialog.querySelector('.dialog-actions button')!.getBoundingClientRect()
    const title = dialog.querySelector('.dialog-title')!.getBoundingClientRect()
    return (
      // Content higher than the dialog would scroll the title bar out of it.
      title.top >= top &&
      top >= 0 &&
      left >= 0 &&
      right <= innerWidth &&
      bottom <= innerHeight &&
      close.bottom <= bottom - 8 &&
      close.right <= right - 8 &&
      [...dialog.querySelectorAll('*')].every(
        (element) => element.clientWidth === 0 || element.scrollWidth <= element.clientWidth,
      )
    )
  })

/** The end of a scrolling box is reached by the keyboard. */
async function toEnd(page: Page, selector: string) {
  const box = page.locator(selector)
  await box.focus()
  await page.keyboard.press('End')
  await expect
    .poll(() => box.evaluate((box) => box.scrollHeight - box.clientHeight - box.scrollTop))
    .toBeLessThan(1)
  await expect(box.locator('p, li').last()).toBeInViewport({ ratio: 1 })
}

test('stay readable and fit in both themes, also in a low window and zoomed', async ({
  app,
  page,
}) => {
  await expect(help(page)).toBeVisible()
  for (const theme of ['light', 'dark']) {
    for (const [width, height, zoom] of [
      ...SIZES,
      // Too low for any of the texts: they scroll.
      [1024, 700, 2],
    ] as const) {
      const at = `${theme} ${width} ${zoom}`
      await resize(app, page, width, height, zoom)
      await page.evaluate((theme) => (document.documentElement.dataset['theme'] = theme), theme)

      await choice(page, "What's new")
      expect(await page.evaluate(lowContrast), at).toEqual([])
      expect(await fits(page), at).toBe(true)
      await toEnd(page, '.whats-new')
      await page.keyboard.press('Escape')

      await choice(page, 'About and terms')
      const top = (await about(page).getByRole('button', { name: 'Close', exact: true }).boundingBox())!.y
      for (const name of TABS) {
        await tab(page, name).click()
        expect(await page.evaluate(lowContrast), `${at} ${name}`).toEqual([])
        expect(await fits(page), `${at} ${name}`).toBe(true)
        await toEnd(page, '.about [role=tabpanel]:not([hidden])')
        // Close does not move from tab to tab.
        expect((await about(page).getByRole('button', { name: 'Close', exact: true }).boundingBox())!.y).toBe(top)
        if (name === 'About') await onWhite(about(page), at)
      }
      await page.keyboard.press('Escape')
    }
  }
})
