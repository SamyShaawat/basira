// The guided tour (APP-05, PT-94): nine steps over the real controls, which it never changes.
import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { join } from 'node:path'
import { choose, drop, lowContrast, prepared, status, write } from './app'
import { ask, box, bubbles, field, last, send, study, tab } from './chatting'
import { ai, area, discard, labels, list, open, rows, slices, tool, widths } from './drawing'
import { chat, end, expect, finish, said, test } from './ollama'

const ENDED = 'Tour finished. Replay it any time from Help or with F1.'
const INTRO =
  'Nothing of a study is sent to an AI model unless you start an analysis, send a question in Chat or create a summary.'

const tour = (page: Page) => page.getByRole('dialog', { name: 'Interactive tour' })
const card = (page: Page) => page.locator('.tour-card')
const ring = (page: Page) => page.locator('.tour-ring')
const button = (page: Page, name: string) => tour(page).getByRole('button', { name, exact: true })
const next = (page: Page) => button(page, 'Next')
const count = (page: Page) => tour(page).locator('.tour-count')
const top = (page: Page, name: string) =>
  page.locator('.topbar').getByRole('button', { name, exact: true })
const startButton = (page: Page) => page.getByRole('button', { name: 'Take the guided tour' })
const imageNumber = (page: Page) => page.getByText(/^Image \d+ of \d+$/)
const stored = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('settings') ?? '{}') as { toured?: boolean })

/** Title and the control shown at each step, written out so that a change there fails here. */
const STEPS: [string, ((page: Page) => Locator) | undefined, RegExp][] = [
  ['Welcome to Basira', undefined, /using synthetic sample scans\. Nothing of a study is sent to an AI model/],
  ['Open your scans', (page) => top(page, 'Open'), /folder of DICOM files, a DICOMDIR/],
  ['Pick a series', (page) => page.locator('aside.series'), /a chest CT with a scout and 12 axial/],
  ['Move through the images', area, /press F to fit the image again/],
  [
    'Measure and adjust contrast',
    (page) => page.getByRole('group', { name: 'Image tools' }),
    /nodule in the right lung on CT image 5/,
  ],
  [
    'Choose an AI model',
    (page) => page.locator('section[aria-labelledby="ai-model"]'),
    /With Ollama the images stay on this PC\. A cloud provider gets the images you analyze/,
  ],
  [
    'Choose what to analyze, then start',
    (page) => page.locator('section[aria-labelledby="ai-what"]'),
    /how many images will be sent before you start, and Stop/,
  ],
  [
    'Review, ask and summarize',
    (page) => page.getByRole('tablist', { name: 'AI' }),
    /Chat asks the chosen model, which sees the image on screen only if you include it; its answers are unverified\. Summary combines the observations and your measurements with the same model; you can edit and export it\./,
  ],
  ['Replay this tour any time', (page) => top(page, 'Tour'), /Press F1 or choose Help > Interactive tour/],
]

async function resize(app: ElectronApplication, page: Page, width: number, height: number, zoom = 1) {
  await app.evaluate(
    ({ BrowserWindow }, [width, height, zoom]) => {
      const window = BrowserWindow.getAllWindows()[0]!
      window.setContentSize(width!, height!)
      window.webContents.setZoomFactor(zoom!)
    },
    [width, height, zoom],
  )
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(Math.round(width / zoom))
}

/** The card inside the window with its buttons, and the ring around the control, which is in sight. */
async function placed(page: Page, step: number) {
  const target = STEPS[step]![1]?.(page)
  await expect(async () => {
    const [width, height] = await page.evaluate(() => [innerWidth, innerHeight])
    for (const part of [card(page), next(page).or(button(page, 'Finish'))]) {
      const box = (await part.boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.y).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(width!)
      expect(box.y + box.height).toBeLessThanOrEqual(height!)
    }
    if (!target) return void (await expect(ring(page)).toBeHidden())
    // What shows of it: the panel's cards are cut off by what scrolls them.
    const control = await target.evaluate((element) => {
      const { x, y, width, height, bottom } = element.getBoundingClientRect()
      const view = element.parentElement!.closest('[role="tabpanel"]')?.getBoundingClientRect()
      if (!view) return { x, y, width, height }
      const top = Math.max(y, view.top)
      return { x, y: top, width, height: Math.min(bottom, view.bottom) - top }
    })
    // Its title is in sight.
    const title = target.locator('h2').first()
    if (await title.count()) await expect(title).toBeInViewport({ ratio: 1 })
    const around = (await ring(page).boundingBox())!
    for (const [key, more] of [['x', -3], ['y', -3], ['width', 6], ['height', 6]] as const)
      expect(Math.abs(around[key] - control[key] - more)).toBeLessThan(1)
    // In sight: at least a button's height of it, both ways.
    expect(Math.min(control.x + control.width, width!) - Math.max(control.x, 0)).toBeGreaterThan(30)
    expect(Math.min(control.y + control.height, height!) - Math.max(control.y, 0)).toBeGreaterThan(30)
  }, `step ${step + 1}`).toPass({ timeout: 5_000 })
}

test('opens the samples and walks nine steps, each on its control, then says how to replay', async ({
  app,
  page,
  fake,
}) => {
  await resize(app, page, 1440, 900)
  await expect(startButton(page)).toBeEnabled()
  await startButton(page).click()
  await expect(tour(page)).toBeVisible({ timeout: 20_000 })
  await expect(tour(page)).toHaveAccessibleDescription(new RegExp(`STEP 1 OF 9.*Welcome.*${INTRO}`))
  await expect(tour(page).locator('[aria-live="polite"]')).toContainText('Welcome to Basira')
  await expect(status(page)).toHaveText('Loaded 12 images')

  for (const [step, [title, target, text]] of STEPS.entries()) {
    await expect(count(page)).toHaveText(`STEP ${step + 1} OF 9`)
    await expect(tour(page).getByRole('heading')).toHaveText(title)
    await expect(tour(page).locator('#tour-step p').last()).toHaveText(text)
    await expect(tour(page).locator('.tour-dots span')).toHaveCount(9)
    await expect(tour(page).locator('.tour-dots span').nth(step)).toHaveClass('on')
    await expect(tour(page).locator('.tour-dots .on')).toHaveCount(1)
    await expect(tour(page).locator('.tour-art svg')).toHaveCount(1)
    await expect(button(page, 'Back')).toHaveAttribute('aria-disabled', String(step === 0))
    await expect(button(page, step === 8 ? 'Close' : 'Skip tour')).toBeVisible()
    await expect(button(page, step === 8 ? 'Finish' : 'Next')).toBeVisible()
    await placed(page, step)
    // The card does not cover its control, but for the image, which leaves no room beside it.
    if (target && step !== 3) {
      const a = (await card(page).boundingBox())!
      const b = (await target(page).boundingBox())!
      const apart =
        a.x >= b.x + b.width || b.x >= a.x + a.width || a.y >= b.y + b.height || b.y >= a.y + a.height
      expect(apart, title).toBe(true)
    }
    if (step < 8) await next(page).click()
  }
  await button(page, 'Finish').click()
  await expect(tour(page)).toHaveCount(0)
  await expect(status(page)).toHaveText(ENDED)
  // The button that started it went with the start page.
  await expect(area(page)).toBeFocused()
  await expect(imageNumber(page)).toHaveText('Image 1 of 12')
  await expect(tool(page, 'Select')).toHaveAttribute('aria-pressed', 'true')
  expect(fake.seen).toEqual([])
  expect(await stored(page)).toMatchObject({ toured: true })
})

test('starts from the Tour button, the menu, F1 and the start page, and gives the focus back', async ({
  page,
}) => {
  await expect(top(page, 'Tour')).toHaveAttribute('data-tip', 'Take the interactive tour (F1)')
  await expect(top(page, 'Tour')).toHaveAccessibleDescription('Take the interactive tour (F1)')
  // With no study open: F1 opens the samples first.
  await page.keyboard.press('F1')
  await expect(tour(page)).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.topbar .study')).toHaveText(/^Sample study/)
  await page.keyboard.press('Escape')
  await expect(tour(page)).toHaveCount(0)
  await expect(status(page)).toHaveText(ENDED)

  const help = page.getByRole('menuitem', { name: 'Help', exact: true })
  const elsewhere = top(page, 'Dark mode')
  const ways: [() => Promise<unknown>, Locator][] = [
    [() => top(page, 'Tour').click(), top(page, 'Tour')],
    [
      async () => {
        await help.click()
        await page.getByRole('menuitem', { name: 'Interactive tour' }).click()
      },
      help,
    ],
    [
      async () => {
        await elsewhere.focus()
        await page.keyboard.press('F1')
      },
      elsewhere,
    ],
  ]
  for (const [start, back] of ways) {
    await start()
    await expect(count(page)).toHaveText('STEP 1 OF 9')
    await expect(next(page)).toBeFocused()
    await next(page).click()
    await button(page, 'Skip tour').click()
    await expect(tour(page)).toHaveCount(0)
    await expect(back).toBeFocused()
  }

  // From the start page with a study open: over the study, and back to the start page.
  await page.getByRole('menuitem', { name: 'View', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Start page' }).click()
  await startButton(page).focus()
  await page.keyboard.press('Enter')
  await expect(tour(page)).toBeVisible()
  await expect(area(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(startButton(page)).toBeFocused()
  await expect(page.getByRole('button', { name: 'Return to the open study' })).toBeVisible()
  await expect(status(page)).toHaveText(ENDED)
})

test('keeps the keyboard to itself: Esc skips, the arrows go back and on, the rest is inert', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Open the sample study' }).click()
  await prepared(page)
  await page.keyboard.press('F1')
  await expect(next(page)).toBeFocused()

  // Modal: nothing behind the card can take the focus.
  const behind = page.locator('.topbar .theme')
  await behind.evaluate((element: HTMLElement) => element.focus())
  await expect(behind).not.toBeFocused()
  await expect(next(page)).toBeFocused()

  // Round the buttons of the card, both ways.
  for (const name of ['Skip tour', 'Back', 'Next', 'Skip tour']) {
    await page.keyboard.press('Tab')
    await expect(button(page, name)).toBeFocused()
  }
  for (const name of ['Next', 'Back', 'Skip tour', 'Next']) {
    await page.keyboard.press('Shift+Tab')
    await expect(button(page, name)).toBeFocused()
  }

  // Greyed on the first step, where neither it nor Left does anything.
  await page.keyboard.press('ArrowLeft')
  await button(page, 'Back').click({ force: true })
  await expect(count(page)).toHaveText('STEP 1 OF 9')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(count(page)).toHaveText('STEP 3 OF 9')
  await page.keyboard.press('ArrowLeft')
  await expect(count(page)).toHaveText('STEP 2 OF 9')
  // A focus on Back stays when the first step greys it.
  await button(page, 'Back').focus()
  await page.keyboard.press('Enter')
  await expect(button(page, 'Back')).toBeFocused()
  await expect(count(page)).toHaveText('STEP 1 OF 9')
  for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowRight')
  await expect(count(page)).toHaveText('STEP 9 OF 9')

  // No key and no click reaches the page.
  for (const keys of ['F1', 'Control+w', 'Control+Shift+L', 'Control+Slash', 'Alt+f', 'ArrowDown', 'End', 'm'])
    await page.keyboard.press(keys)
  const open = (await page.locator('.topbar .open').boundingBox())!
  await page.mouse.click(open.x + 20, open.y + 10)
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await expect(count(page)).toHaveText('STEP 9 OF 9')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(imageNumber(page)).toHaveText('Image 1 of 12')
  await expect(tool(page, 'Select')).toHaveAttribute('aria-pressed', 'true')

  await page.keyboard.press('Escape')
  await expect(tour(page)).toHaveCount(0)
  await expect(status(page)).toHaveText(ENDED)
})

test('leaves tool, image, tab and measurements of an open study as they were, and sends nothing', async ({
  app,
  page,
  data,
  fake,
}) => {
  await open(app, page, data, slices(3))
  await page.keyboard.press('m')
  const box = (await area(page).boundingBox())!
  const middle: [number, number] = [box.x + box.width / 2, box.y + box.height / 2]
  await page.mouse.click(middle[0] - 40, middle[1])
  await page.mouse.click(middle[0] + 40, middle[1])
  await expect(labels(page)).toHaveCount(1)
  await page.keyboard.press('ArrowDown')
  await expect(imageNumber(page)).toHaveText('Image 2 of 3')
  await tab(page, 'Observations').click()
  const sent = fake.seen.length

  await page.keyboard.press('F1')
  // Over this study: no samples, no question, and no word about samples.
  await expect(tour(page)).toHaveAccessibleDescription(new RegExp(`using the open study\\. ${INTRO}`))
  await expect(page.getByRole('dialog')).toHaveCount(1)
  for (let step = 2; step <= 9; step++) {
    await next(page).click()
    await expect(count(page)).toHaveText(`STEP ${step} OF 9`)
    await expect(tour(page).locator('#tour-step p').last()).not.toHaveText(/sample scans|nodule|The samples/)
    // The two cards are on the Analyze tab, which is shown for them.
    await expect(tab(page, step < 6 ? 'Observations' : 'Analyze')).toHaveAttribute('aria-selected', 'true')
    await placed(page, step - 1)
  }
  await button(page, 'Close').click()
  await expect(tab(page, 'Observations')).toHaveAttribute('aria-selected', 'true')
  await expect(tool(page, 'Measure')).toHaveAttribute('aria-pressed', 'true')
  await expect(imageNumber(page)).toHaveText('Image 2 of 3')
  await expect(rows(page)).toHaveCount(1)
  await page.keyboard.press('ArrowUp')
  await expect(labels(page)).toHaveCount(1)
  expect(fake.seen).toHaveLength(sent)
  // The measurement is still unsaved work.
  await page.keyboard.press('Control+w')
  await discard(page)
  await expect(page.getByText('No study open')).toBeVisible()
})

test('says it has ended until the next status, and remembers that it was seen', async ({ page }) => {
  await page.getByRole('button', { name: 'Open the sample study' }).click()
  await prepared(page)
  expect((await stored(page)).toured).toBeUndefined()
  await page.keyboard.press('F1')
  await page.keyboard.press('Escape')
  await expect(status(page)).toHaveText(ENDED)
  expect(await stored(page)).toMatchObject({ toured: true })
  await rows(page).filter({ hasText: 'Scout' }).click()
  await expect(status(page)).toHaveText('Loaded 1 image')
  // Gone for good, also when the status is the earlier one again.
  await rows(page).filter({ hasText: 'Axial chest' }).click()
  await expect(status(page)).toHaveText('Loaded 12 images')

  // Saving Settings keeps it, and so does a reload.
  await page.keyboard.press('Control+Comma')
  await page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { name: 'Save' }).click()
  await page.reload()
  await expect(page.getByRole('menubar')).toBeVisible()
  expect(await stored(page)).toMatchObject({ toured: true })
})

test('does not start from a dialog or during an open, and a cancelled open starts none', async ({
  app,
  page,
}) => {
  await expect(page.getByRole('menubar')).toBeVisible()
  await page.keyboard.press('Control+Slash')
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await page.keyboard.press('F1')
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await expect(tour(page)).toHaveCount(0)
  await page.keyboard.press('Escape')

  // The samples are being prepared, and that is stopped: no tour, neither now nor later.
  await startButton(page).click()
  const progress = page.getByRole('dialog', { name: 'Sample studies' })
  await page.keyboard.press('F1')
  await progress.getByRole('button', { name: 'Cancel' }).click()
  await expect(progress).toHaveCount(0)
  await expect(page.getByText('No study open')).toBeVisible()
  await page.getByRole('button', { name: 'Open the sample study' }).click()
  await prepared(page)
  await expect(tour(page)).toHaveCount(0)

  // A file dialog that is open: the study is being replaced.
  await choose(app, null)
  await app.evaluate(({ dialog }) => {
    dialog.showOpenDialog = (() =>
      new Promise((resolve) =>
        Object.assign(globalThis, { answer: () => resolve({ canceled: true, filePaths: [] }) }),
      )) as typeof dialog.showOpenDialog
  })
  await page.keyboard.press('Control+o')
  await expect.poll(() => app.evaluate(() => 'answer' in globalThis)).toBe(true)
  await page.keyboard.press('F1')
  await top(page, 'Tour').click()
  await expect(tour(page)).toHaveCount(0)
  await app.evaluate(() => (globalThis as unknown as { answer: () => void }).answer())
  // The answer has come back to the page: now it starts.
  await expect(async () => {
    await page.keyboard.press('F1')
    await expect(tour(page)).toBeVisible({ timeout: 500 })
  }).toPass()
})

test('takes no dropped files while it runs', async ({ app, page, data }) => {
  await open(app, page, data, slices(3))
  await page.keyboard.press('m')
  const box = (await area(page).boundingBox())!
  await page.mouse.click(box.x + box.width / 2 - 40, box.y + box.height / 2)
  await page.mouse.click(box.x + box.width / 2 + 40, box.y + box.height / 2)
  await expect(labels(page)).toHaveCount(1)
  const other = await write(join(data, 'other'), slices(1))
  await page.keyboard.press('F1')
  await expect(tour(page)).toBeVisible()
  await drop(page, [other])
  // Taken, it would first ask about the measurement, in a dialog over the tour.
  await next(page).click()
  await expect(count(page)).toHaveText('STEP 2 OF 9')
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await expect(status(page)).toHaveText('Loaded 3 images')
  // The same drop after the tour does reach the window.
  await page.keyboard.press('Escape')
  await drop(page, [other])
  await discard(page)
  await expect(status(page)).toHaveText('Loaded 1 image')
})

test('keeps the keys after a click on the text of the card or on the dimmed area', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Open the sample study' }).click()
  await prepared(page)
  // The first step has no control, the second dims around one.
  const places: [string, () => Promise<unknown>][] = [
    ['the text', () => tour(page).getByRole('heading').click()],
    ['the dimmed area', () => page.mouse.click(5, 300)],
  ]
  for (const [where, click] of places) {
    await page.keyboard.press('F1')
    await click()
    await page.keyboard.press('ArrowRight')
    await expect(count(page), where).toHaveText('STEP 2 OF 9')
    await click()
    await page.keyboard.press('ArrowLeft')
    await expect(count(page), where).toHaveText('STEP 1 OF 9')
    await click()
    await page.keyboard.press('Tab')
    await expect(button(page, 'Skip tour'), where).toBeFocused()
    await click()
    await page.keyboard.press('Shift+Tab')
    await expect(tour(page).locator('button:focus'), where).toHaveCount(1)
    await click()
    await page.keyboard.press('Escape')
    await expect(tour(page), where).toHaveCount(0)
    await expect(status(page)).toHaveText(ENDED)
    await page.locator('.topbar .study').click()
  }

  // Were the focus lost, Escape must not close the dialog behind the back of the page.
  await page.keyboard.press('F1')
  await page.evaluate(() => (document.activeElement as HTMLElement).blur())
  await page.keyboard.press('Escape')
  await expect(tour(page)).toBeVisible()
  await next(page).click()
  await page.keyboard.press('Escape')
  await expect(tour(page)).toHaveCount(0)
})

test('stays inside the window at every size and theme, follows a resize and can be read', async ({
  app,
  page,
}) => {
  await resize(app, page, 1440, 900)
  await page.getByRole('button', { name: 'Open the sample study' }).click()
  await prepared(page)
  const bar = (await page.locator('.menubar').boundingBox())!
  for (const [width, height, zoom] of [
    [1440, 900, 1],
    [1024, 700, 1],
    [1024, 700, 1.5],
  ] as const) {
    await resize(app, page, width, height, zoom)
    for (const theme of ['light', 'dark']) {
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      await page.keyboard.press('F1')
      for (let step = 0; step < 9; step++) {
        await expect(count(page)).toHaveText(`STEP ${step + 1} OF 9`)
        await placed(page, step)
        expect(await page.evaluate(lowContrast), `${width} ${zoom} ${theme} ${step + 1}`).toEqual([])
        if (step < 8) await page.keyboard.press('ArrowRight')
      }
      await page.keyboard.press('Escape')
      await page.keyboard.press('Control+Shift+L')
    }
    // The message of the tour's end does not push the notice out of the window.
    await expect(status(page)).toHaveText(ENDED)
    await expect(page.locator('.statusbar strong')).toBeInViewport({ ratio: 1 })
    // Where there is no room for it, the message is what is cut short, and shows that it is.
    await expect(status(page)).toHaveCSS('text-overflow', 'ellipsis')
    const cut = await status(page).evaluate((element) => element.scrollWidth > element.clientWidth)
    expect(cut, `${width} ${zoom}`).toBe(zoom > 1)
    // Scrolling a control into sight never moved the window's own content.
    expect((await page.locator('.menubar').boundingBox())!.y).toBe(bar.y)
  }

  // On a step whose control moves and is scrolled out of sight by the change.
  await resize(app, page, 1440, 900)
  await page.keyboard.press('F1')
  for (let step = 0; step < 6; step++) await page.keyboard.press('ArrowRight')
  await placed(page, 6)
  await resize(app, page, 1024, 700, 1.5)
  await placed(page, 6)
  await resize(app, page, 1440, 900)
  await placed(page, 6)
})

test('leaves the chat as it was, sends nothing, and an answer arrives under it', async ({
  page,
  fake,
}) => {
  await study(page)
  await ask(page, 'What is shown?')
  await chat(fake, 1)
  fake.say(said('A round '))
  await expect(last(page)).toContainText('A round ')
  await box(page).check()
  await field(page).fill('Not sent yet')
  const button = (await send(page).boundingBox())!

  await page.keyboard.press('F1')
  await expect(status(page)).toHaveText('AI responding...')
  // Neither a key nor a click reaches the chat: Enter is Next's, and Stop is not pressed.
  await page.keyboard.type('more')
  await page.keyboard.press('Enter')
  await page.mouse.click(button.x + button.width / 2, button.y + button.height / 2)
  await expect(count(page)).toHaveText('STEP 2 OF 9')
  await expect(field(page)).toHaveValue('Not sent yet')
  // The answer ends while the Chat tab is not there.
  for (let step = 3; step <= 6; step++) await next(page).click()
  await expect(field(page)).toHaveCount(0)
  finish(fake, said('nodule.'), end())
  await expect(status(page)).toHaveText('Ready')
  await page.keyboard.press('Escape')

  await expect(tab(page, 'Chat')).toHaveAttribute('aria-selected', 'true')
  await expect(last(page)).toContainText('A round nodule.')
  await expect(bubbles(page)).toHaveCount(3)
  await expect(field(page)).toHaveValue('Not sent yet')
  await expect(field(page)).toBeFocused()
  await expect(box(page)).toBeChecked()
  expect(fake.chats).toHaveLength(1)

  // An answer still being written when the tour ends goes on after it.
  await field(page).press('Enter')
  await chat(fake, 2)
  await page.keyboard.press('F1')
  await page.keyboard.press('Escape')
  await expect(status(page)).toHaveText(ENDED)
  await expect(send(page)).toHaveText('Stop')
  finish(fake, said('Yes.'), end())
  await expect(last(page)).toContainText('Yes.')
  await expect(status(page)).toHaveText('Ready')
})

test('rings the panels at the widths the bars gave them, and leaves widths and focus', async ({
  app,
  page,
}) => {
  await resize(app, page, 1440, 900)
  await page.getByRole('button', { name: 'Open the sample study' }).click()
  await prepared(page)
  for (const [bar, key] of [
    [list(page), 'ArrowRight'],
    [ai(page), 'ArrowLeft'],
  ] as const) {
    await bar.focus()
    for (let press = 0; press < 8; press++) await page.keyboard.press(key)
  }
  // 8 presses of 16px on the default 255 and 340px.
  await expect.poll(() => widths(page)).toEqual([383, 1440 - 13 - 383 - 468, 468])

  await page.keyboard.press('F1')
  for (let step = 0; step < 7; step++) {
    await expect(count(page)).toHaveText(`STEP ${step + 1} OF 9`)
    await placed(page, step)
    await page.keyboard.press('ArrowRight')
  }
  await page.keyboard.press('Escape')
  await expect(tour(page)).toHaveCount(0)
  await expect(ai(page)).toBeFocused()
  await expect.poll(() => widths(page)).toEqual([383, 1440 - 13 - 383 - 468, 468])
})

test('never moves the window, also where the first card of the panel is taller', async ({
  app,
  page,
}) => {
  await resize(app, page, 1024, 700, 1.5)
  await page.getByRole('button', { name: 'Open the sample study' }).click()
  await prepared(page)
  // Card 1 taller than here, as with a wider font: its hidden line for screen readers then lies
  // below the window. The page itself must have nothing to scroll.
  await page.addStyleTag({ content: '.analyze .field { row-gap: 40px }' })
  const beyond = () =>
    page.evaluate(() => {
      const { scrollHeight, clientHeight } = document.scrollingElement!
      return scrollHeight - clientHeight
    })
  expect(await beyond()).toBe(0)
  await page.keyboard.press('F1')
  for (let step = 0; step < 6; step++) await page.keyboard.press('ArrowRight')
  // Card 2 is scrolled into sight, inside the panel only.
  await placed(page, 6)
  expect(await beyond()).toBe(0)
  expect((await page.locator('.menubar').boundingBox())!.y).toBe(0)
})
