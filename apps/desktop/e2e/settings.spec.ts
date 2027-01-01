// The Settings window and what its values change. Grey values are computed here and read back.
import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { join } from 'node:path'
import { dicom, type Fields } from '../test/dicom'
import { expect, launch, lowContrast, openFolder, prepared, test, write } from './app'
import {
  area,
  aside,
  canvas,
  colour,
  fitted,
  open,
  plain,
  playback,
  rows,
  series,
  SIZE,
  tool,
  tools,
} from './drawing'

const SHOWN = ['AI providers', 'Custom models', 'Analysis', 'Viewer', 'Summary', 'Appearance']
const html = (page: Page) => page.locator('html')
const menu = (page: Page, name: string) =>
  page.getByRole('menubar').getByRole('menuitem', { name, exact: true })
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Settings' })
const tab = (page: Page, name: string) => dialog(page).getByRole('tab', { name })
const tabs = (page: Page) => dialog(page).getByRole('tab')
const button = (page: Page, name: string) =>
  dialog(page).getByRole('button', { name, exact: true })
const advanced = (page: Page) =>
  dialog(page).getByRole('checkbox', { name: 'Show advanced settings' })
const width = (page: Page) => dialog(page).getByLabel('Default window width:')
const level = (page: Page) => dialog(page).getByLabel('Default window level:')
const rate = (page: Page) => dialog(page).getByLabel('Playback speed (images per second):')
const theme = (page: Page) => dialog(page).getByLabel('Application theme:')
const overlay = (page: Page) =>
  dialog(page).getByRole('checkbox', { name: 'Show metadata overlay', exact: true })
const windowText = (page: Page) => playback(page).locator('.window')
const stored = (page: Page) => page.evaluate(() => localStorage.getItem('settings'))

/** Opens the window by its key; the menus show from when the page listens. */
async function show(page: Page) {
  await expect(menu(page, 'File')).toBeVisible()
  await page.keyboard.press('Control+Comma')
  await expect(dialog(page)).toBeVisible()
}

/** Opens with the Viewer tab shown and selected. */
async function showViewer(page: Page) {
  await show(page)
  await advanced(page).check()
  await tab(page, 'Viewer').click()
}

async function save(page: Page) {
  await button(page, 'Save').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

async function set(page: Page, values: { width?: number; level?: number; rate?: number }) {
  await showViewer(page)
  if (values.width !== undefined) await width(page).fill(String(values.width))
  if (values.level !== undefined) await level(page).fill(String(values.level))
  if (values.rate !== undefined) await rate(page).fill(String(values.rate))
  await save(page)
}

async function expectValues(page: Page, values: [string, string, string]) {
  await expect(width(page)).toHaveValue(values[0])
  await expect(level(page)).toHaveValue(values[1])
  await expect(rate(page)).toHaveValue(values[2])
}

test('opens by menu and key, with and without a study, and gives the focus back', async ({
  page,
}) => {
  await expect(menu(page, 'File')).toBeVisible()
  const elsewhere = page.getByRole('button', { name: 'Dark mode' })
  const ways = [
    {
      back: elsewhere,
      open: async () => {
        await elsewhere.focus()
        await page.keyboard.press('Control+Comma')
      },
    },
    {
      back: menu(page, 'File'),
      open: async () => {
        await menu(page, 'File').click()
        await page.getByRole('menuitem', { name: 'Settings...' }).click()
      },
    },
  ]
  const closers = [
    () => page.keyboard.press('Escape'),
    () => button(page, 'Cancel').click(),
    () => button(page, 'Close dialog').click(),
  ]
  const round = async () => {
    for (const { back, open } of ways)
      for (const close of closers) {
        await open()
        await expect(dialog(page)).toBeVisible()
        // Without advanced settings only the tab that works is there.
        await expect(tabs(page)).toHaveText(['AI providers', 'Appearance'])
        await expect(tab(page, 'AI providers')).toBeFocused()
        await expect(advanced(page)).not.toBeChecked()
        await close()
        await expect(page.getByRole('dialog')).toHaveCount(0)
        await expect(back).toBeFocused()
      }
  }
  await round()
  await page.getByRole('button', { name: 'Open the sample study' }).click()
  await prepared(page)
  await round()
})

test('shows the Viewer tab with advanced settings, and moves between tabs by the arrows', async ({
  page,
}) => {
  await show(page)
  await advanced(page).check()
  await expect(tabs(page)).toHaveText(SHOWN)
  // Checking does not move away from the tab in view.
  const selected = async (name: string) => {
    await expect(tab(page, name)).toHaveAttribute('aria-selected', 'true')
    await expect(dialog(page).getByRole('tab', { selected: true })).toHaveCount(1)
    await expect(dialog(page).getByRole('tabpanel')).toHaveCount(1)
    await expect(dialog(page).getByRole('tabpanel', { name })).toBeVisible()
    await expect(tab(page, name)).toHaveAttribute('tabindex', '0')
  }
  await selected('AI providers')
  await expect(tab(page, 'Viewer')).toHaveAttribute('tabindex', '-1')
  await tab(page, 'AI providers').focus()
  for (const [key, name] of [
    ['ArrowRight', 'Custom models'],
    ['ArrowRight', 'Analysis'],
    ['ArrowRight', 'Viewer'],
    ['ArrowRight', 'Summary'],
    ['ArrowRight', 'Appearance'],
    ['ArrowRight', 'AI providers'],
    ['ArrowLeft', 'Appearance'],
    ['ArrowLeft', 'Summary'],
    ['ArrowLeft', 'Viewer'],
    ['ArrowLeft', 'Analysis'],
    ['ArrowLeft', 'Custom models'],
    ['Home', 'AI providers'],
    ['End', 'Appearance'],
  ] as const) {
    await page.keyboard.press(key)
    await selected(name)
    await expect(tab(page, name)).toBeFocused()
  }
  await tab(page, 'Viewer').click()
  await expectValues(page, ['400', '40', '10'])
  await advanced(page).uncheck()
  await expect(tabs(page)).toHaveText(['AI providers', 'Appearance'])
  await selected('Appearance')
  await advanced(page).check()
  await selected('Appearance')
  for (const gone of ['Custom models', 'Analysis', 'Viewer', 'Summary']) {
    await tab(page, gone).click()
    await advanced(page).uncheck()
    await selected('Appearance')
    await advanced(page).check()
  }
  // Unchecking moves only away from the tab that goes.
  await tab(page, 'AI providers').click()
  await advanced(page).uncheck()
  await selected('AI providers')
  await advanced(page).check()

  // Kept with the settings; the providers are again shown first.
  await tab(page, 'Appearance').click()
  await save(page)
  await show(page)
  await expect(advanced(page)).toBeChecked()
  await expect(tabs(page)).toHaveText(SHOWN)
  await selected('AI providers')
  await expect(tab(page, 'AI providers')).toBeFocused()
})

test('changes nothing before Save, and nothing at Cancel, Escape and the close button', async ({
  page,
}) => {
  await expect(menu(page, 'File')).toBeVisible()
  for (const close of [
    () => page.keyboard.press('Escape'),
    () => button(page, 'Cancel').click(),
    () => button(page, 'Close dialog').click(),
  ]) {
    await showViewer(page)
    await expectValues(page, ['400', '40', '10'])
    await width(page).fill('1500')
    await level(page).fill('-600')
    await rate(page).fill('30')
    await overlay(page).uncheck()
    await tab(page, 'Appearance').click()
    await theme(page).selectOption('dark')
    await expect(html(page)).toHaveAttribute('data-theme', 'light')
    expect(await stored(page)).toBeNull()
    await close()
    await expect(html(page)).toHaveAttribute('data-theme', 'light')
    expect(await stored(page)).toBeNull()
    await show(page)
    await expect(advanced(page)).not.toBeChecked()
    await expect(theme(page)).toHaveValue('light')
    await advanced(page).check()
    await tab(page, 'Viewer').click()
    await expect(overlay(page)).toBeChecked()
    await page.keyboard.press('Escape')
  }
})

test('refuses an empty or out of range value at its field', async ({ page }) => {
  await showViewer(page)
  const wrong = [
    [width, '400', '1 to 65535', ['', '0', '65536', '1.5']],
    [level, '40', '-32768 to 32767', ['', '-32769', '32768', '0.5']],
    [rate, '10', '1 to 60', ['', '0', '61', '2.5']],
  ] as const
  for (const [field, good, range, values] of wrong) {
    for (const value of values) {
      await field(page).fill(value)
      await button(page, 'Save').click()
      await expect(dialog(page).getByRole('alert')).toHaveText(`Enter a whole number from ${range}.`)
      await expect(field(page)).toBeFocused()
      await expect(field(page)).toHaveAttribute('aria-invalid', 'true')
      await expect(field(page)).toHaveAccessibleDescription(`Enter a whole number from ${range}.`)
      expect(await stored(page), value).toBeNull()
    }
    await field(page).fill(good)
    await expect(dialog(page).getByRole('alert')).toHaveCount(0)
  }

  // From the other tab, also with the Viewer tab hidden: it is shown again.
  await rate(page).fill('61')
  for (const hide of [false, true]) {
    await tab(page, 'Appearance').click()
    if (hide) await advanced(page).uncheck()
    await button(page, 'Save').click()
    await expect(tab(page, 'Viewer')).toHaveAttribute('aria-selected', 'true')
    await expect(rate(page)).toBeFocused()
    await expect(dialog(page).getByRole('alert')).toBeVisible()
  }

  // Both ends of each range are taken.
  for (const [w, l, r] of [
    ['1', '-32768', '1'],
    ['65535', '32767', '60'],
  ] as const) {
    await width(page).fill(w)
    await level(page).fill(l)
    await rate(page).fill(r)
    await save(page)
    await showViewer(page)
    await expectValues(page, [w, l, r])
  }
})

test('fills every field with the defaults, which still need Save', async ({ page }) => {
  await showViewer(page)
  await width(page).fill('1500')
  await level(page).fill('-600')
  await rate(page).fill('30')
  await overlay(page).uncheck()
  await tab(page, 'Appearance').click()
  await theme(page).selectOption('dark')
  await save(page)
  await expect(html(page)).toHaveAttribute('data-theme', 'dark')

  await show(page)
  const before = await stored(page)
  await tab(page, 'Viewer').click()
  await rate(page).fill('99')
  await button(page, 'Save').click()
  await expect(dialog(page).getByRole('alert')).toBeVisible()
  await button(page, 'Reset to defaults').click()
  await expect(dialog(page).getByRole('alert')).toHaveCount(0)
  await expectValues(page, ['400', '40', '10'])
  await expect(overlay(page)).toBeChecked()
  await tab(page, 'Appearance').click()
  await expect(theme(page)).toHaveValue('light')
  await expect(advanced(page)).toBeChecked()
  await expect(html(page)).toHaveAttribute('data-theme', 'dark')
  expect(await stored(page)).toBe(before)
  await page.keyboard.press('Escape')

  await show(page)
  await expectValues(page, ['1500', '-600', '30'])
  await tab(page, 'Viewer').click()
  await expect(overlay(page)).not.toBeChecked()
  await button(page, 'Reset to defaults').click()
  await save(page)
  await expect(html(page)).toHaveAttribute('data-theme', 'light')
  await show(page)
  await expectValues(page, ['400', '40', '10'])
  await tab(page, 'Viewer').click()
  await expect(overlay(page)).toBeChecked()
})

test('keeps the settings over a restart, and reads damaged storage as defaults', async ({
  userData,
}) => {
  const run = async (act: (page: Page) => Promise<void>) => {
    const app = await launch(userData)
    try {
      const page = await app.firstWindow()
      await page.waitForLoadState('domcontentloaded')
      await expect(menu(page, 'File')).toBeVisible()
      await act(page)
    } finally {
      await app.close()
    }
  }
  await run(async (page) => {
    await showViewer(page)
    await width(page).fill('1500')
    await level(page).fill('-600')
    await rate(page).fill('30')
    // By the keyboard.
    await overlay(page).focus()
    await page.keyboard.press('Space')
    await expect(overlay(page)).not.toBeChecked()
    await tab(page, 'Appearance').click()
    await theme(page).selectOption('dark')
    await save(page)
  })
  await run(async (page) => {
    await expect(html(page)).toHaveAttribute('data-theme', 'dark')
    await show(page)
    await expect(advanced(page)).toBeChecked()
    await expectValues(page, ['1500', '-600', '30'])
    await tab(page, 'Viewer').click()
    await expect(overlay(page)).not.toBeChecked()
    await page.evaluate(() => localStorage.setItem('settings', '{"width":'))
  })
  await run(async (page) => {
    await showViewer(page)
    await expectValues(page, ['400', '40', '10'])
    await expect(overlay(page)).toBeChecked()
    await page.evaluate(() =>
      localStorage.setItem('settings', '{"width":"1500","center":7,"rate":61,"advanced":true}'),
    )
  })
  await run(async (page) => {
    await show(page)
    await expect(advanced(page)).toBeChecked()
    await expectValues(page, ['400', '7', '10'])
  })
})

test('keeps the theme of the settings and of the button in step', async ({ page }) => {
  await expect(menu(page, 'File')).toBeVisible()
  await page.getByRole('button', { name: 'Dark mode' }).click()
  await show(page)
  await expect(theme(page)).toHaveValue('dark')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Control+Shift+L')
  await show(page)
  await expect(theme(page)).toHaveValue('light')
  await tab(page, 'Appearance').click()
  await theme(page).selectOption('dark')
  await save(page)
  await expect(html(page)).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('button', { name: 'Light mode' }).click()
  await expect(html(page)).toHaveAttribute('data-theme', 'light')
  await show(page)
  await expect(theme(page)).toHaveValue('light')
})

test('keeps its keys from the viewer', async ({ app, page }) => {
  await aside(app)
  await page.getByRole('button', { name: 'Open the sample study' }).click()
  await prepared(page)
  await expect(windowText(page)).toHaveText(/^W /)
  const state = async () => [
    await windowText(page).textContent(),
    await playback(page).textContent(),
    await tools(page).getByRole('button', { pressed: true }).textContent(),
    await page.getByRole('combobox', { name: 'Window preset' }).inputValue(),
  ]
  const before = await state()
  await show(page)
  await advanced(page).check()
  const keys = ['2', 'p', 'c', 'f', 'ArrowDown', 'End', 'Space', 'Control+o', 'Control+w']
  await tab(page, 'Appearance').focus()
  for (const key of keys) await page.keyboard.press(key)
  await tab(page, 'Appearance').press('ArrowLeft')
  await tab(page, 'Summary').press('ArrowLeft')
  await width(page).fill('')
  await width(page).pressSequentially('12345')
  await expect(width(page)).toHaveValue('12345')
  await expect(page.getByRole('dialog')).toHaveCount(1)
  expect(await state()).toEqual(before)
})

test('has the metadata overlay ticked, between the window level and the playback speed', async ({
  page,
}) => {
  await showViewer(page)
  await expect(overlay(page)).toBeChecked()
  const viewer = dialog(page).getByRole('tabpanel', { name: 'Viewer' })
  await expect(viewer.locator('label')).toHaveText([
    'Default window width:',
    'Default window level:',
    'Show metadata overlay',
    'Playback speed (images per second):',
  ])
  await level(page).focus()
  await page.keyboard.press('Tab')
  await expect(overlay(page)).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(rate(page)).toBeFocused()
  // The box starts where the inputs do.
  const left = async (field: typeof level) => (await field(page).boundingBox())!.x
  expect(Math.abs((await left(overlay)) - (await left(level)))).toBeLessThanOrEqual(1)
})

test('draws no text on the image, with the metadata overlay on or off', async ({ app, page }) => {
  await aside(app)
  await page.getByRole('button', { name: 'Open the sample study' }).click()
  await prepared(page)
  await expect(windowText(page)).toHaveText(/^W /)
  await page.evaluate(() => new Promise(requestAnimationFrame))
  const looks = async () => {
    await expect(area(page)).toHaveText('')
    return area(page).screenshot()
  }
  const on = await looks()
  await showViewer(page)
  await overlay(page).uncheck()
  await save(page)
  expect((await looks()).equals(on)).toBe(true)
})

// The Analysis and Summary tabs, written out as recorded.
const BOXES = {
  auto: 'Auto-analyze on open',
  measure: 'Enable AI auto-measurements (approximate)',
  sample: 'Use representative slices (fast)',
  score: 'Use content-aware scoring (skip air/background slices)',
  withMeasurements: 'Include measurements in summary',
  withImages: 'Include key images in summary',
} as const
/** Text, default, limits and another good value of each number field. */
const NUMBERS = {
  percent: ['Representative sample percent:', '10', 1, 100, '25'],
  min: ['Representative min slices:', '6', 1, 32, '4'],
  max: ['Representative max slices:', '30', 1, 32, '20'],
  threshold: ['Content score threshold:', '0.15', 0, 1, '0.4'],
  batch: ['Slides per batch:', '10', 1, 50, '5'],
  delay: ['Delay between slides (ms):', '500', 0, 10000, '250'],
  tokens: ['Max tokens:', '4096', 256, 32768, '2000'],
} as const
type Numbered = keyof typeof NUMBERS
const box = (page: Page, key: keyof typeof BOXES) =>
  dialog(page).getByRole('checkbox', { name: BOXES[key], exact: true })
const numberField = (page: Page, key: Numbered) =>
  dialog(page).getByLabel(NUMBERS[key][0], { exact: true })
const language = (page: Page) => dialog(page).getByLabel('Summary language:')
const analysis = (page: Page) => dialog(page).getByRole('tabpanel', { name: 'Analysis' })

async function showTab(page: Page, name: string) {
  await show(page)
  await advanced(page).check()
  await tab(page, name).click()
}

async function expectAnalysisDefaults(page: Page) {
  await tab(page, 'Analysis').click()
  for (const key of ['auto', 'measure', 'sample', 'score'] as const)
    await expect(box(page, key)).not.toBeChecked()
  for (const key of Object.keys(NUMBERS) as Numbered[])
    await expect(numberField(page, key)).toHaveValue(NUMBERS[key][1])
  await expect(language(page)).toHaveValue('en')
  await tab(page, 'Summary').click()
  await expect(box(page, 'withMeasurements')).toBeChecked()
  await expect(box(page, 'withImages')).toBeChecked()
}

/** Every value of both tabs, away from its default. */
async function changeAll(page: Page) {
  await tab(page, 'Analysis').click()
  for (const key of ['auto', 'measure', 'sample', 'score'] as const) await box(page, key).check()
  for (const key of Object.keys(NUMBERS) as Numbered[])
    await numberField(page, key).fill(NUMBERS[key][4])
  await language(page).selectOption('Arabic')
  await tab(page, 'Summary').click()
  await box(page, 'withMeasurements').uncheck()
  await box(page, 'withImages').uncheck()
}

async function expectChanged(page: Page) {
  await tab(page, 'Analysis').click()
  for (const key of ['auto', 'measure', 'sample', 'score'] as const)
    await expect(box(page, key)).toBeChecked()
  for (const key of Object.keys(NUMBERS) as Numbered[])
    await expect(numberField(page, key)).toHaveValue(NUMBERS[key][4])
  await expect(language(page)).toHaveValue('ar')
  await tab(page, 'Summary').click()
  await expect(box(page, 'withMeasurements')).not.toBeChecked()
  await expect(box(page, 'withImages')).not.toBeChecked()
}

test('shows the Analysis and Summary tabs as recorded, with their defaults', async ({ page }) => {
  await showTab(page, 'Analysis')
  await expect(analysis(page).locator('label')).toHaveText([
    BOXES.auto,
    BOXES.measure,
    BOXES.sample,
    NUMBERS.percent[0],
    NUMBERS.min[0],
    NUMBERS.max[0],
    BOXES.score,
    NUMBERS.threshold[0],
    NUMBERS.batch[0],
    NUMBERS.delay[0],
    'Summary language:',
    NUMBERS.tokens[0],
  ])
  await expect(language(page).locator('option')).toHaveText([
    'English',
    'Spanish',
    'French',
    'German',
    'Chinese',
    'Japanese',
    'Arabic',
  ])
  expect(
    await language(page)
      .locator('option')
      .evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value)),
  ).toEqual(['en', 'es', 'fr', 'de', 'zh', 'ja', 'ar'])
  await expectAnalysisDefaults(page)
  await expect(dialog(page).getByRole('tabpanel', { name: 'Summary' }).locator('label')).toHaveText([
    BOXES.withMeasurements,
    BOXES.withImages,
  ])

  // By the keyboard, in the order shown; the disabled box is passed over.
  await tab(page, 'Analysis').click()
  const tabbed = async (targets: Locator[]) => {
    for (const target of targets) {
      await page.keyboard.press('Tab')
      await expect(target).toBeFocused()
    }
  }
  await tabbed([
    box(page, 'auto'),
    box(page, 'measure'),
    box(page, 'sample'),
    numberField(page, 'batch'),
    numberField(page, 'delay'),
    language(page),
    numberField(page, 'tokens'),
  ])
  await tab(page, 'Summary').click()
  await tabbed([box(page, 'withMeasurements'), box(page, 'withImages')])
})

test('greys the sample fields without representative slices, and keeps their values', async ({
  page,
}) => {
  await showTab(page, 'Analysis')
  await expect(analysis(page).locator('.muted')).toHaveText(
    'Slides per batch and AI auto-measurements have no effect yet.',
  )
  const greyed = [
    box(page, 'score'),
    ...(['percent', 'min', 'max', 'threshold'] as const).map((key) => numberField(page, key)),
  ]
  for (const control of greyed) await expect(control).toBeDisabled()
  for (const key of ['batch', 'delay', 'tokens'] as const)
    await expect(numberField(page, key)).toBeEnabled()
  await box(page, 'sample').check()
  for (const control of greyed) await expect(control).toBeEnabled()
  await box(page, 'score').check()
  await numberField(page, 'percent').fill('25')
  await numberField(page, 'max').fill('10')
  await box(page, 'sample').uncheck()
  for (const control of greyed) await expect(control).toBeDisabled()
  await expect(box(page, 'score')).toBeChecked()
  await expect(numberField(page, 'percent')).toHaveValue('25')
  await save(page)
  await showTab(page, 'Analysis')
  await expect(box(page, 'score')).toBeDisabled()
  await expect(box(page, 'score')).toBeChecked()
  await expect(numberField(page, 'percent')).toHaveValue('25')
  await expect(numberField(page, 'max')).toHaveValue('10')

  // Text left wrong in a greyed field does not stop Save: the stored value stays.
  await box(page, 'sample').check()
  await numberField(page, 'percent').fill('0')
  await numberField(page, 'threshold').fill('2')
  await button(page, 'Save').click()
  await expect(dialog(page).getByRole('alert')).toBeVisible()
  await box(page, 'sample').uncheck()
  // The message goes with its field's greying.
  await expect(dialog(page).getByRole('alert')).toHaveCount(0)
  await expect(numberField(page, 'percent')).toHaveAttribute('aria-invalid', 'false')
  await save(page)
  await showTab(page, 'Analysis')
  await expect(numberField(page, 'percent')).toHaveValue('25')
  await expect(numberField(page, 'threshold')).toHaveValue('0.15')

  // A minimum typed above the stored maximum, beside a wrong one: both stored values stay.
  await box(page, 'sample').check()
  await numberField(page, 'min').fill('20')
  await numberField(page, 'max').fill('')
  await box(page, 'sample').uncheck()
  await save(page)
  await showTab(page, 'Analysis')
  await expect(numberField(page, 'min')).toHaveValue('6')
  await expect(numberField(page, 'max')).toHaveValue('10')
})

test('refuses a wrong value of the Analysis tab at its field', async ({ page }) => {
  await showTab(page, 'Analysis')
  // The sample fields take no text without representative slices.
  await box(page, 'sample').check()
  const whole = (key: Numbered) => `Enter a whole number from ${NUMBERS[key][2]} to ${NUMBERS[key][3]}.`
  const share = 'Enter a number from 0 to 1, with at most two decimals.'
  const refused = async (key: Numbered, message: string) => {
    await button(page, 'Save').click()
    await expect(dialog(page).getByRole('alert')).toHaveText(message)
    await expect(numberField(page, key)).toBeFocused()
    await expect(numberField(page, key)).toHaveAttribute('aria-invalid', 'true')
    await expect(numberField(page, key)).toHaveAccessibleDescription(message)
    expect(await stored(page)).toBeNull()
  }
  for (const key of Object.keys(NUMBERS) as Numbered[]) {
    const [, good, low, high] = NUMBERS[key]
    const [wrong, message] =
      key === 'threshold'
        ? [['', '-0.01', '1.01', '0.155'], share]
        : [['', String(low - 1), String(high + 1), `${low + 1}.5`], whole(key)]
    for (const value of wrong) {
      await numberField(page, key).fill(value)
      await refused(key, message)
    }
    // What is no number at all.
    await numberField(page, key).fill('')
    await numberField(page, key).pressSequentially('1e')
    await refused(key, message)
    await numberField(page, key).fill(good)
    await expect(dialog(page).getByRole('alert')).toHaveCount(0)
  }

  // A minimum above the maximum; the message goes when either changes.
  for (const mended of ['min', 'max'] as const) {
    await numberField(page, 'min').fill('21')
    await numberField(page, 'max').fill('20')
    await refused('max', 'Enter at least the minimum of 21.')
    await numberField(page, mended).fill(mended === 'min' ? '20' : '21')
    await expect(dialog(page).getByRole('alert')).toHaveCount(0)
    await expect(numberField(page, 'max')).toHaveAttribute('aria-invalid', 'false')
  }

  // From another tab, also a hidden one; the Analysis tab comes before the Viewer tab.
  await numberField(page, 'tokens').fill('1')
  await tab(page, 'Viewer').click()
  await rate(page).fill('61')
  for (const from of ['Viewer', 'Summary', 'Appearance']) {
    await tab(page, from).click()
    if (from === 'Appearance') await advanced(page).uncheck()
    await button(page, 'Save').click()
    await expect(tab(page, 'Analysis')).toHaveAttribute('aria-selected', 'true')
    await expect(numberField(page, 'tokens')).toBeFocused()
    await expect(dialog(page).getByRole('alert')).toHaveText(whole('tokens'))
  }
  await numberField(page, 'tokens').fill('256')
  await button(page, 'Save').click()
  await expect(tab(page, 'Viewer')).toHaveAttribute('aria-selected', 'true')
  await expect(rate(page)).toBeFocused()
  await rate(page).fill('10')

  // Both ends of each range are taken.
  for (const end of [2, 3] as const) {
    await tab(page, 'Analysis').click()
    for (const key of Object.keys(NUMBERS) as Numbered[])
      await numberField(page, key).fill(String(NUMBERS[key][end]))
    await save(page)
    await showTab(page, 'Analysis')
    for (const key of Object.keys(NUMBERS) as Numbered[])
      await expect(numberField(page, key)).toHaveValue(String(NUMBERS[key][end]))
  }
  await numberField(page, 'threshold').fill('0.15')
  await save(page)
  expect(JSON.parse((await stored(page))!)).toMatchObject({ threshold: 0.15, min: 32, max: 32 })
})

test('keeps the Analysis and Summary values only at Save, and Reset gives the defaults', async ({
  page,
}) => {
  await expect(menu(page, 'File')).toBeVisible()
  const requests: string[] = []
  page.on('request', (request) => requests.push(request.url()))
  for (const close of [
    () => page.keyboard.press('Escape'),
    () => button(page, 'Cancel').click(),
  ]) {
    await showTab(page, 'Analysis')
    await changeAll(page)
    await close()
    expect(await stored(page)).toBeNull()
    await showTab(page, 'Analysis')
    await expectAnalysisDefaults(page)
    await page.keyboard.press('Escape')
  }
  await showTab(page, 'Analysis')
  await changeAll(page)
  await save(page)
  await showTab(page, 'Analysis')
  await expectChanged(page)

  const before = await stored(page)
  await button(page, 'Reset to defaults').click()
  await expectAnalysisDefaults(page)
  expect(await stored(page)).toBe(before)
  await save(page)
  await showTab(page, 'Analysis')
  await expectAnalysisDefaults(page)
  expect(requests).toEqual([])
})

test('keeps the Analysis and Summary values over a restart, and reads what is damaged or old', async ({
  userData,
}) => {
  const run = async (act: (page: Page) => Promise<void>) => {
    const app = await launch(userData)
    try {
      const page = await app.firstWindow()
      await page.waitForLoadState('domcontentloaded')
      await act(page)
    } finally {
      await app.close()
    }
  }
  const put = (page: Page, value: object) =>
    page.evaluate((text) => localStorage.setItem('settings', text), JSON.stringify(value))
  await run(async (page) => {
    await showTab(page, 'Analysis')
    await changeAll(page)
    await save(page)
  })
  await run(async (page) => {
    await showTab(page, 'Analysis')
    await expectChanged(page)
    await put(page, {
      advanced: true,
      auto: 'true',
      measure: 1,
      sample: null,
      percent: 101,
      min: 20,
      max: 10,
      score: 'yes',
      threshold: 0.155,
      batch: '5',
      delay: -1,
      language: 'it',
      tokens: 255,
      withMeasurements: 0,
      withImages: 'false',
    })
  })
  await run(async (page) => {
    await show(page)
    await expectAnalysisDefaults(page)
    // As the release before stored it, without these keys.
    await put(page, { width: 1500, center: -600, rate: 30, advanced: true, overlay: false })
  })
  await run(async (page) => {
    await show(page)
    await expectAnalysisDefaults(page)
    await tab(page, 'Viewer').click()
    await expectValues(page, ['1500', '-600', '30'])
    await expect(overlay(page)).not.toBeChecked()
  })
})

test('keeps one height of all tabs, and scrolls where the page is low', async ({ app, page }) => {
  const size = async (width: number, height: number) => {
    await app.evaluate(
      ({ BrowserWindow }, [width, height]) =>
        BrowserWindow.getAllWindows()[0]!.setContentSize(width!, height!),
      [width, height],
    )
    await expect.poll(() => page.evaluate(() => innerHeight)).toBe(height)
  }
  await size(1440, 900)
  await showTab(page, 'Analysis')
  const measure = async () => {
    const found = []
    for (const name of SHOWN) {
      await tab(page, name).click()
      const panel = await dialog(page)
        .getByRole('tabpanel')
        .evaluate((element) => [element.clientHeight, element.scrollHeight])
      found.push({ name, box: (await dialog(page).boundingBox())!.height, fits: panel[1]! <= panel[0]! })
    }
    return found
  }
  const tall = await measure()
  expect(new Set(tall.map((t) => t.box)).size).toBe(1)
  expect(tall.filter((t) => !t.fits)).toEqual([])
  // The tab names are in one row, each on one line.
  const names = await tabs(page).evaluateAll((all) =>
    all.map((one) => {
      const text = document.createRange()
      text.selectNodeContents(one)
      return { top: one.getBoundingClientRect().top, lines: text.getClientRects().length }
    }),
  )
  expect(new Set(names.map((name) => name.top)).size).toBe(1)
  expect(names.map((name) => name.lines)).toEqual(SHOWN.map(() => 1))

  // All of it still fits at the smallest window.
  await size(1024, 700)
  expect((await measure()).filter((t) => !t.fits)).toEqual([])
  // Zoomed there, the page is lower than the tab, which scrolls.
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]!.webContents.setZoomFactor(1.25),
  )
  await expect.poll(() => page.evaluate(() => innerHeight)).toBe(560)
  const low = await measure()
  expect(new Set(low.map((t) => t.box)).size).toBe(1)
  expect(low.find((t) => t.name === 'Analysis')!.fits).toBe(false)
  await tab(page, 'Analysis').click()
  await numberField(page, 'tokens').focus()
  for (const target of [
    numberField(page, 'tokens'),
    button(page, 'Save'),
    button(page, 'Cancel'),
    advanced(page),
    tab(page, 'Analysis'),
  ])
    await expect(target).toBeInViewport({ ratio: 1 })
})

/** Notes when each image number is shown. */
const record = (page: Page) =>
  page.evaluate(() => {
    const times: number[] = []
    const bar = document.querySelector('[aria-label="Playback"]')!
    const number = () => /Image (\d+) of/.exec(bar.textContent!)![1]
    let last = number()
    new MutationObserver(() => {
      if (number() === last) return
      last = number()
      times.push(performance.now())
    }).observe(bar, { subtree: true, childList: true, characterData: true })
    Object.assign(window, { times })
  })
const times = (page: Page) => page.evaluate(() => (window as unknown as { times: number[] }).times)

const slices = Object.fromEntries(
  Array.from({ length: 5 }, (_, n) => [`s${n}`, dicom({ ...plain, instanceNumber: n + 1 })]),
)

// A step is never early and can be late: the upper limit is close, the lower one tolerant.
for (const [speed, count, low, high] of [
  [2, 5, 1.6, 2.1],
  [30, 40, 15, 31.5],
] as const)
  test(`plays at ${speed} images a second when that is set`, async ({ app, page, data }) => {
    await open(app, page, data, slices)
    await set(page, { rate: speed })
    await record(page)
    await playback(page).getByRole('button', { name: 'Play' }).click()
    await expect.poll(async () => (await times(page)).length, { timeout: 15_000 }).toBeGreaterThan(count)
    const seen = await times(page)
    const measured = ((seen.length - 1) * 1000) / (seen.at(-1)! - seen[0]!)
    expect(measured).toBeGreaterThan(low)
    expect(measured).toBeLessThan(high)
  })

test('gives a running playback the new speed at once', async ({ app, page, data }) => {
  await open(app, page, data, slices)
  await set(page, { rate: 1 })
  // The clock stands, so that no step pauses the playback for the dialog before Save.
  await page.clock.install()
  await page.clock.pauseAt(Date.now() + 60_000)
  await playback(page).getByRole('button', { name: 'Play' }).click()
  await expect(playback(page).getByRole('button', { name: 'Pause' })).toBeVisible()
  await show(page)
  await tab(page, 'Viewer').click()
  await rate(page).fill('5')
  await save(page)
  await page.clock.runFor(250)
  // The number is that of the picture, and the held clock holds its frames too. Single frames
  // draw it: at most 378 ms in all, before the second step at 400 ms.
  const second = playback(page).getByText('Image 2 of 5')
  for (let ms = 250; ms < 370 && !(await second.isVisible()); ms += 16) await page.clock.runFor(16)
  await expect(playback(page)).toContainText('Image 2 of 5')
  await expect(playback(page).getByRole('button', { name: 'Pause' })).toBeVisible()
})

/** The linear VOI function of PS3.3 C.11.2.1.2. */
const voi = (x: number, center: number, width: number) =>
  Math.round(Math.min(255, Math.max(0, ((x - (center - 0.5)) / (width - 1) + 0.5) * 255)))

/** Two halves of 40 and 140 after rescale, and no window. */
const LOW = 40
const HIGH = 140
const bare: Fields = {
  values: Array.from({ length: SIZE * SIZE }, (_, i) => 1024 + (i % SIZE < SIZE / 2 ? LOW : HIGH)),
  intercept: -1024,
  center: undefined,
  width: undefined,
}
/** The greys of the two halves in a window. */
const greys = (width: number, center: number) => [voi(LOW, center, width), voi(HIGH, center, width)]
/** Without any window: from the smallest value to the largest, as before. */
const OWN = greys(HIGH - LOW + 1, (HIGH + LOW + 1) / 2)

/** The text and the two halves on the screen. */
async function expectShown(
  app: ElectronApplication,
  page: Page,
  text: string,
  wanted: number[],
) {
  await expect(windowText(page)).toHaveText(text)
  const place = await fitted(page)
  await expect(async () => {
    for (const [i, x] of [SIZE / 4, (SIZE * 3) / 4].entries()) {
      const grey = wanted[i]!
      const found = await colour(app, page, canvas(place, x, SIZE / 2), [grey, grey, grey])
      for (const channel of found) expect(Math.abs(channel - grey), `half ${i}`).toBeLessThanOrEqual(2)
    }
  }).toPass()
}

/** The greys of the two halves of a row's thumbnail. */
async function expectThumbnail(page: Page, row: number, wanted: number[]) {
  await expect(async () => {
    const found = await rows(page)
      .nth(row)
      .locator('img.thumb')
      .evaluate(async (image: HTMLImageElement) => {
        await image.decode()
        const canvas = document.createElement('canvas')
        const { naturalWidth: w, naturalHeight: h } = image
        Object.assign(canvas, { width: w, height: h })
        const context = canvas.getContext('2d')!
        context.drawImage(image, 0, 0)
        return [w / 4, (w * 3) / 4].map((x) => context.getImageData(x, h / 2, 1, 1).data[0]!)
      }, undefined, { timeout: 1000 })
    found.forEach((grey, i) => expect(Math.abs(grey - wanted[i]!), `half ${i}`).toBeLessThanOrEqual(2))
  }).toPass()
}

test('gives a CT image without a usable window the default one, also its thumbnail', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, {
    a: series(1, bare),
    // A width of zero, and a level alone, are no window.
    b: series(2, { ...bare, center: [500], width: [0] }),
    c: series(3, { ...bare, center: [500] }),
  })
  for (const row of [1, 2, 0]) {
    await rows(page).nth(row).click()
    await expectShown(app, page, 'W 400 · L 40', greys(400, 40))
  }
  await expectThumbnail(page, 0, greys(400, 40))

  await set(page, { width: 200, level: 90 })
  await expectShown(app, page, 'W 200 · L 90', greys(200, 90))
  for (const row of [0, 1, 2]) await expectThumbnail(page, row, greys(200, 90))

  // Image default and Fit come back to it.
  const preset = page.getByRole('combobox', { name: 'Window preset' })
  await preset.selectOption('Lung')
  await expect(windowText(page)).toHaveText('W 1500 · L -600')
  await preset.selectOption('Image default')
  await expectShown(app, page, 'W 200 · L 90', greys(200, 90))
  await preset.selectOption('Lung')
  await expect(windowText(page)).toHaveText('W 1500 · L -600')
  await tools(page).getByRole('button', { name: 'Fit' }).click()
  await expectShown(app, page, 'W 200 · L 90', greys(200, 90))
  await expect(tool(page, 'Select')).toHaveAttribute('aria-pressed', 'true')

  // Also a series that is opened after the change.
  await rows(page).nth(1).click()
  await expectShown(app, page, 'W 200 · L 90', greys(200, 90))
})

test('leaves a file window, other modalities and colour images as they were', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, {
    a: series(1, { ...bare, center: [90], width: [300] }),
    b: series(2, { ...bare, modality: 'MR' }),
    c: series(3, { ...bare, values: undefined, colour: true }),
  })
  const check = async () => {
    await rows(page).nth(0).click()
    await expectShown(app, page, 'W 300 · L 90', greys(300, 90))
    await expectThumbnail(page, 0, greys(300, 90))
    await rows(page).nth(1).click()
    await expectShown(app, page, `W ${HIGH - LOW + 1} · L ${(HIGH + LOW + 1) / 2}`, OWN)
    await expectThumbnail(page, 1, OWN)
    await rows(page).nth(2).click()
    // The grey of the file's colour samples.
    await expectShown(app, page, 'W 256 · L 128', [90, 90])
    await expectThumbnail(page, 2, [90, 90])
  }
  await check()
  await set(page, { width: 200, level: 0 })
  await check()
})

test('takes the default for only the images of a series that lack a window', async ({
  app,
  page,
  data,
}) => {
  await aside(app)
  await write(join(data, 'study'), {
    a: dicom({ ...plain, ...bare, seriesNumber: 1, instanceNumber: 1, center: [90], width: [300] }),
    b: dicom({ ...plain, ...bare, seriesNumber: 1, instanceNumber: 2 }),
    c: dicom({ ...plain, ...bare, seriesNumber: 1, instanceNumber: 3, center: [90], width: [300] }),
  })
  await openFolder(app, page, join(data, 'study'))
  const shown = async (n: number, width: number, center: number) => {
    await expect(playback(page)).toContainText(`Image ${n} of 3`)
    await expectShown(app, page, `W ${width} · L ${center}`, greys(width, center))
  }
  await shown(1, 300, 90)
  await area(page).click()
  await page.keyboard.press('ArrowDown')
  await shown(2, 400, 40)
  await page.keyboard.press('ArrowDown')
  await shown(3, 300, 90)
})

test('is readable in both themes and fits a narrow window', async ({ app, page }) => {
  await expect(menu(page, 'File')).toBeVisible()
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]!.setContentSize(1024, 700),
  )
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(1024)
  for (const name of ['light', 'dark']) {
    await expect(html(page)).toHaveAttribute('data-theme', name)
    await showViewer(page)
    await rate(page).fill('61')
    await button(page, 'Save').click()
    for (const shown of SHOWN) {
      await tab(page, shown).click()
      expect(await page.evaluate(lowContrast), `${shown}, ${name}`).toEqual([])
      const cut = await dialog(page).evaluate((element) => {
        const box = element.getBoundingClientRect()
        return [element, ...element.querySelectorAll('*')]
          .filter((child) => {
            const { left, right, bottom, width } = child.getBoundingClientRect()
            return (
              width > 0 &&
              (left < box.left ||
                right > box.right ||
                bottom > box.bottom ||
                (child.clientWidth > 0 &&
                  child.tagName !== 'INPUT' &&
                  child.scrollWidth > child.clientWidth))
            )
          })
          .map((child) => `${child.tagName}.${child.className}`)
      })
      expect(cut, `${shown}, ${name}`).toEqual([])
      const box = (await dialog(page).boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(1024)
      expect(box.y + box.height).toBeLessThanOrEqual(700)
    }
    await page.keyboard.press('Escape')
    await page.keyboard.press('Control+Shift+L')
  }
})
