import type { Page } from '@playwright/test'
import { NOTICE, endsApp, expect, launch, lowContrast, test, prepared, resize, SIZES } from './app'
import { aside, HINT } from './drawing'
import { item as title, html } from './locators'
import { callers } from './callers'
import { company, noBrowser, onWhite, opensByKeys, saysWhereToGo, showsAndOpens } from './company'

/** Label, shortcut and state of each entry of the open menu, '-' for a separator. */
function entries(page: Page, name: string) {
  return page.getByRole('menu', { name }).evaluate((menu) =>
    [...menu.children].map((child) => {
      if (child.getAttribute('role') === 'separator') return '-'
      const [label, keys] = [...child.children].map((part) => part.textContent)
      const off = child.getAttribute('aria-disabled') === 'true'
      return [label, keys, off ? 'off' : 'on'].join('|')
    }),
  )
}

const open = [
  'Open folder...|Ctrl+O|on',
  'Open DICOMDIR...|Ctrl+Shift+O|on',
  'Open sample study||on',
]
const menus = {
  File: [
    ...open,
    'Open recent|▸|off',
    '-',
    'Close study|Ctrl+W|off',
    '-',
    'Settings...|Ctrl+,|on',
    '-',
    'Exit|Ctrl+Q|on',
  ],
  View: ['Dark mode|Ctrl+Shift+L|on', 'Start page||off'],
  Analyze: [
    'Start analysis|Ctrl+Return|off',
    '-',
    'Analyze this image||off',
    'Analyze a quick sample of this series||off',
    'Analyze every image in this series||off',
    'Analyze every series in this study||off',
    'Let AI choose the series...||off',
    '-',
    'Stop analysis|Ctrl+.|off',
    '-',
    'Add study context...||off',
    'Create summary|Ctrl+Shift+S|off',
  ],
  Help: [
    'Interactive tour|F1|on',
    'Welcome and tutorial...||on',
    "What's new||on",
    'Open sample study||on',
    'Keyboard shortcuts|Ctrl+/|on',
    '-',
    'About and terms||on',
  ],
}

test('every menu lists its entries, and only what works is enabled', async ({ page }) => {
  for (const [name, expected] of Object.entries(menus)) {
    await title(page, name).click()
    expect(await entries(page, name)).toEqual(expected)
    await expect(page.getByRole('menu')).toHaveCount(1)
  }
})

test('the Open button lists the ways to open, recent disabled', async ({ page }) => {
  await page.getByRole('button', { name: 'Open', exact: true }).click()
  expect(await entries(page, 'Open')).toEqual([...open, '-', 'Open recent|▸|off'])
})

test('shows the start page', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Basira')
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Start by opening a study')
  await expect(page.getByText('No study open')).toBeVisible()
  await expect(page.getByText('Observations: 0')).toBeVisible()
  await expect(page.getByText('Ready', { exact: true })).toBeVisible()
  // The model's button works, and names the chosen model.
  await expect(
    page.getByRole('button', { name: 'Needs key · GPT-6.3 Astra', exact: true }),
  ).toBeEnabled()
  for (const name of ['Tour', 'Take the guided tour'])
    await expect(page.getByRole('button', { name, exact: true })).toBeEnabled()
  for (const name of [/^Open a folder/, /^Open a DICOMDIR/, 'Open the sample study', /^Try the sample studies/, 'Keyboard shortcuts'])
    await expect(page.getByRole('button', { name })).toBeEnabled()
})

test('the start page ends with who it is powered by, and only the logo opens their page', async ({
  app,
  page,
}) => {
  await resize(app, page, 1440, 900)
  const main = page.getByRole('main')
  // Seen without scrolling, below the cards.
  await expect(company(main)).toBeInViewport({ ratio: 1 })
  const card = (await page.getByRole('button', { name: /^Try the sample studies/ }).boundingBox())!
  expect((await company(main).boundingBox())!.y).toBeGreaterThan(card.y + card.height)
  await showsAndOpens(app, page, main)
  // The last stop of the start page.
  await opensByKeys(app, page, main, async () => {
    await page.getByRole('button', { name: 'Keyboard shortcuts' }).focus()
    await page.keyboard.press('Tab')
  })
  await page.keyboard.press('Tab')
  expect(await main.evaluate((main) => main.contains(document.activeElement))).toBe(false)
  expect(app.windows()).toHaveLength(1)

  // Gone with a study open, and back after it is closed.
  await page.getByRole('button', { name: 'Open the sample study' }).click()
  await prepared(page)
  await expect(company(page)).toHaveCount(0)
  await expect(page.getByText('Powered by')).toHaveCount(0)
  await page.keyboard.press('Control+w')
  await expect(company(page)).toBeVisible()
})

test('says where to go when the browser cannot be opened for the logo', async ({ app, page }) => {
  await saysWhereToGo(app, page.getByRole('main'))
})

test('the logo stays on white, large enough and readable in both themes and every size', async ({
  app,
  page,
}) => {
  const main = page.getByRole('main')
  await noBrowser(app)
  await company(main).click()
  await expect(main.getByRole('alert')).toBeVisible()
  for (const theme of ['light', 'dark']) {
    await page.evaluate((theme) => (document.documentElement.dataset['theme'] = theme), theme)
    for (const [width, height, zoom] of SIZES) {
      const at = `${theme} ${width} ${zoom}`
      await resize(app, page, width, height, zoom)
      await company(main).scrollIntoViewIfNeeded()
      await onWhite(main, at)
      await expect(main.getByRole('alert'), at).toBeInViewport({ ratio: 1 })
      // The words stay on one line beside a long message.
      expect((await main.getByText('Powered by').boundingBox())!.height, at).toBeLessThan(30)
      expect(await page.evaluate(lowContrast), at).toEqual([])
      // Nothing is wider than the page.
      expect(await main.evaluate((main) => main.scrollWidth <= main.clientWidth), at).toBe(true)
    }
  }
})

test('works the menus from the keyboard', async ({ page }) => {
  await expect(title(page, 'File')).toBeVisible()
  const item = (name: string) => page.getByRole('menuitem', { name, exact: true })

  await page.keyboard.press('Alt+f')
  await expect(item('Open folder...')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(item('Open DICOMDIR...')).toBeFocused()
  await page.keyboard.press('End')
  await expect(item('Exit')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(item('Open folder...')).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(item('Exit')).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(item('Dark mode')).toBeFocused()
  await expect(page.getByRole('menu')).toHaveCount(1)
  await page.keyboard.press('ArrowLeft')
  await expect(item('Open folder...')).toBeFocused()

  // A disabled entry does nothing and the menu stays.
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown')
  await expect(item('Open recent')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menu', { name: 'File' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(title(page, 'File')).toBeFocused()

  // On the bar: move, open with the arrow and with Enter.
  await page.keyboard.press('ArrowLeft')
  await expect(title(page, 'Help')).toBeFocused()
  await expect(page.getByRole('menu')).toHaveCount(0)
  await page.keyboard.press('ArrowUp')
  await expect(item('About and terms')).toBeFocused()
  await page.keyboard.press('Escape')
  await page.keyboard.press('Enter')
  await expect(item('Interactive tour')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('menu')).toHaveCount(0)

  for (const [key, name] of [
    ['v', 'View'],
    ['a', 'Analyze'],
    ['h', 'Help'],
  ]) {
    await page.keyboard.press(`Alt+${key}`)
    await expect(page.getByRole('menu', { name })).toBeVisible()
    await expect(page.getByRole('menu')).toHaveCount(1)
  }

  // Enter activates.
  await page.keyboard.press('Alt+v')
  await page.keyboard.press('Enter')
  await expect(html(page)).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(title(page, 'View')).toBeFocused()
})

test('keeps one menu open and closes it on a click outside', async ({ page }) => {
  await title(page, 'Help').click()
  // A menu opened by mouse marks no entry.
  await expect(page.locator('.menu button:focus')).toHaveCount(0)
  await page.getByRole('button', { name: 'Open', exact: true }).click()
  await expect(page.getByRole('menu')).toHaveCount(1)
  await expect(page.getByRole('menu', { name: 'Open' })).toBeVisible()
  await page.getByText('No study open').click()
  await expect(page.getByRole('menu')).toHaveCount(0)
  await title(page, 'File').click()
  await title(page, 'File').click()
  await expect(page.getByRole('menu')).toHaveCount(0)
})

test('the shortcuts of disabled commands do nothing', async ({ app, page }) => {
  await expect(title(page, 'File')).toBeVisible()
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))
  const before = await page.locator('body').innerHTML()
  for (const keys of ['Control+w', 'Control+Enter', 'Control+Period', 'Control+Shift+S'])
    await page.keyboard.press(keys)
  expect(await page.locator('body').innerHTML()).toBe(before)
  expect(errors).toEqual([])
  expect(app.windows()).toHaveLength(1)
})

test('the banner drawing fades out where it meets the text', async ({ app, page }) => {
  await expect(title(page, 'File')).toBeVisible()
  for (const [width, height] of [
    [1440, 900],
    [1024, 700],
  ] as const) {
    await resize(app, page, width, height)
    const art = page.locator('.art')
    await expect(art).toHaveCSS('mask-image', /linear-gradient/)
    const drawing = (await art.boundingBox())!
    const text = (await page.locator('.banner p').boundingBox())!
    // The first 35% of the drawing is the fade: the text never reaches past it.
    expect(text.x + text.width).toBeLessThanOrEqual(drawing.x + drawing.width * 0.35)
  }
})

test('a press with Alt never runs a shortcut', async ({ app, page }) => {
  await expect(title(page, 'File')).toBeVisible()
  await page.keyboard.press('Control+Alt+q')
  await page.keyboard.press('Control+Alt+Shift+L')
  await expect(html(page)).toHaveAttribute('data-theme', 'light')
  await expect(page.getByRole('menu')).toHaveCount(0)
  expect(app.windows()).toHaveLength(1)
})

test('a held shortcut acts once', async ({ page }) => {
  await expect(title(page, 'File')).toBeVisible()
  await page.keyboard.down('Control')
  await page.keyboard.down('Shift')
  await page.keyboard.down('L')
  // Down again without up is a repeat.
  await page.keyboard.down('L')
  await expect(html(page)).toHaveAttribute('data-theme', 'dark')
  await page.keyboard.up('L')
  await page.keyboard.up('Shift')
  await page.keyboard.up('Control')
})

test('a shortcut works from the moment the menu bar shows', async ({ page }) => {
  await expect(html(page)).toHaveAttribute('data-theme', 'light')
  // Pressed once, in the first microtask after the menu bar is in the document.
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      if (!document.querySelector('.menubar')) return
      observer.disconnect()
      const init = { key: 'L', code: 'KeyL', ctrlKey: true, shiftKey: true, bubbles: true }
      window.dispatchEvent(new KeyboardEvent('keydown', init))
    })
    observer.observe(document, { childList: true, subtree: true })
  })
  await page.reload()
  await expect(html(page)).toHaveAttribute('data-theme', 'dark')
})

test('a shortcut used in an open menu leaves the focus on its button', async ({ page }) => {
  await expect(title(page, 'File')).toBeVisible()
  await page.keyboard.press('Alt+f')
  await expect(page.getByRole('menuitem', { name: 'Open folder...' })).toBeFocused()
  await page.keyboard.press('Control+Shift+L')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(title(page, 'File')).toBeFocused()
})

test('a click on a separator or the padding keeps the menu working', async ({ page }) => {
  await title(page, 'File').click()
  const menu = page.getByRole('menu', { name: 'File' })
  for (const target of [menu.getByRole('separator').first(), menu]) {
    await target.click({ position: { x: 2, y: 0 } })
    await page.keyboard.press('ArrowDown')
    await expect(menu.locator('button:focus')).toHaveCount(1)
  }
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
})

test('closes the open menu when the window loses focus', async ({ page }) => {
  await title(page, 'File').click()
  await expect(page.getByRole('menu')).toHaveCount(1)
  // Dispatched: without a window manager there is no real loss of focus.
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect(page.getByRole('menu')).toHaveCount(0)
})

test('changes the theme and keeps it after a restart', async ({ userData }) => {
  const run = async (body: (page: Page) => Promise<void>) => {
    const app = await launch(userData)
    try {
      const page = await app.firstWindow()
      // data-theme is set from the head, so it can show before the body exists.
      await page.waitForLoadState('domcontentloaded')
      await body(page)
    } finally {
      await app.close()
    }
  }
  const background = (page: Page) =>
    page.evaluate(() => getComputedStyle(document.body).backgroundColor)

  await run(async (page) => {
    await expect(html(page)).toHaveAttribute('data-theme', 'light')
    const light = await background(page)
    await page.getByRole('button', { name: 'Dark mode' }).click()
    await expect(html(page)).toHaveAttribute('data-theme', 'dark')
    expect(await background(page)).not.toBe(light)
    await title(page, 'View').click()
    await page.getByRole('menuitem', { name: 'Light mode' }).click()
    await expect(html(page)).toHaveAttribute('data-theme', 'light')
    await page.keyboard.press('Control+Shift+L')
    await expect(html(page)).toHaveAttribute('data-theme', 'dark')
  })

  await run(async (page) => {
    await expect(page.getByRole('button', { name: 'Light mode' })).toBeVisible()
    await expect(html(page)).toHaveAttribute('data-theme', 'dark')

    // The theme is already set when the body appears, so nothing is painted without it.
    await page.addInitScript(() => {
      new MutationObserver((_changes, observer) => {
        if (!document.body) return
        Object.assign(window, { early: document.documentElement.dataset['theme'] ?? 'none' })
        observer.disconnect()
      }).observe(document, { childList: true, subtree: true })
    })
    await page.reload()
    await expect(page.getByRole('button', { name: 'Light mode' })).toBeVisible()
    expect(await page.evaluate(() => (window as unknown as { early: string }).early)).toBe('dark')

    await page.evaluate(() => localStorage.setItem('theme', 'purple'))
    await page.reload()
    await expect(page.getByRole('button', { name: 'Dark mode' })).toBeVisible()
    await expect(html(page)).toHaveAttribute('data-theme', 'light')
  })
})

test('File > Exit closes the app', async ({ app, page }) => {
  await title(page, 'File').click()
  await endsApp(app, () => page.getByRole('menuitem', { name: 'Exit' }).click())
})

test('Ctrl+Q closes the app', async ({ app, page }) => {
  await expect(title(page, 'File')).toBeVisible()
  await endsApp(app, () => page.keyboard.press('Control+q'))
})

test('exit refuses another origin and a payload', async ({ app, page }) => {
  await expect(title(page, 'File')).toBeVisible()
  const { other, raw } = await callers(app, {
    other: ['window.basira.exit()'],
    raw: ["'app:exit', 'payload'"],
  })
  const refused = expect.stringMatching(/: Error: refused$/)
  expect([...other, ...raw]).toEqual([refused, refused])
  expect(app.windows().filter((window) => !window.isClosed()).length).toBeGreaterThan(0)
  await expect(title(page, 'File')).toBeVisible()
})

test('keeps the notice in view and nothing cut off at both sizes and themes', async ({
  app,
  page,
}) => {
  await expect(title(page, 'File')).toBeVisible()
  for (const [width, height] of [
    [1440, 900],
    [1024, 700],
  ] as const) {
    await resize(app, page, width, height)
    for (const theme of ['first', 'second']) {
      const notice = page.getByText(NOTICE, { exact: true })
      await expect(notice).toBeVisible()
      await expect(
        page.getByText(
          `${NOTICE}. This app is not a medical device and AI output is not a diagnosis.`,
          { exact: true },
        ),
      ).toBeVisible()
      const box = (await notice.boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(width)
      expect(box.y + box.height).toBeLessThanOrEqual(height)

      const cut = await page.evaluate(() =>
        [...document.querySelectorAll('body *:not(svg, svg *, u)')]
          .filter((element) => {
            const { left, right, bottom } = element.getBoundingClientRect()
            return (
              left < 0 ||
              right > innerWidth ||
              bottom > innerHeight ||
              (element.clientWidth > 0 && element.scrollWidth > element.clientWidth) ||
              (element.clientHeight > 0 && element.scrollHeight > element.clientHeight)
            )
          })
          .map((element) => `${element.tagName}.${element.className}`),
      )
      // The smallest window scrolls the start page down to the maker's logo at its end.
      const scrolls = height === 700 ? ['MAIN.start', 'DIV.column'] : []
      expect(cut, `${width}x${height}, ${theme} theme`).toEqual(scrolls)
      await page.keyboard.press('Control+Shift+L')
    }
  }
})

test('text that is not greyed has a contrast of at least 4.5:1 in both themes', async ({ page }) => {
  await expect(title(page, 'File')).toBeVisible()
  for (const theme of ['light', 'dark']) {
    await expect(html(page)).toHaveAttribute('data-theme', theme)
    // With a menu open, so that its enabled entry and the highlights are measured too.
    await page.keyboard.press('Alt+f')
    await page.keyboard.press('End')
    expect(await page.evaluate(lowContrast), theme).toEqual([])
    await page.keyboard.press('Escape')
    await page.keyboard.press('Control+Shift+L')
  }
})

const shortcuts = (page: Page) => page.getByRole('dialog', { name: 'Keyboard shortcuts' })

const listed = [
  ['Ctrl+O', 'Open a folder'],
  ['Ctrl+Shift+O', 'Open a DICOMDIR'],
  ['Ctrl+W', 'Close the study'],
  ['Mouse wheel, Up, Down', 'Previous or next image'],
  ['Home, End', 'First or last image'],
  ['Ctrl + mouse wheel', 'Zoom in or out'],
  ['F', 'Fit the image to the window'],
  ['Esc', 'Select tool'],
  ['P', 'Pan the image'],
  ['R', 'Measure an oval region (ROI)'],
  ['Space', 'Play or pause the images'],
  ['M', 'Measure a distance'],
  ['A', 'Measure an angle'],
  ['Ctrl+Z, Ctrl+Y', 'Undo or redo a measurement'],
  ['C', 'Drag to adjust contrast'],
  ['Ctrl+Enter', 'Start the analysis'],
  ['Ctrl+.', 'Stop the analysis'],
  ['Ctrl+Shift+S', 'Create a summary'],
  ['1 to 5', 'CT presets: soft tissue, lung, bone, brain, liver'],
  ['Ctrl+,', 'Settings'],
  ['Ctrl+Shift+L', 'Switch light or dark mode'],
  ['F1', 'Interactive tour'],
  ['Ctrl+/', 'Keyboard shortcuts'],
  ['Ctrl+Q', 'Exit the application'],
]

test('Keyboard shortcuts opens in three ways, closes in three, and gives the focus back', async ({
  page,
}) => {
  await expect(title(page, 'File')).toBeVisible()
  const dialog = shortcuts(page)
  const link = page.getByRole('button', { name: 'Keyboard shortcuts', exact: true })
  const elsewhere = page.getByRole('button', { name: 'Dark mode' })
  const ways = [
    {
      back: elsewhere,
      open: async () => {
        await elsewhere.focus()
        await page.keyboard.press('Control+Slash')
      },
    },
    {
      back: title(page, 'Help'),
      open: async () => {
        await title(page, 'Help').click()
        await page.getByRole('menuitem', { name: 'Keyboard shortcuts' }).click()
      },
    },
    { back: link, open: () => link.click() },
  ]
  const closers = [
    () => page.keyboard.press('Escape'),
    () => dialog.getByRole('button', { name: 'Close', exact: true }).click(),
    () => dialog.getByRole('button', { name: 'Close dialog' }).click(),
    // Also after a click on the list itself.
    async () => {
      await dialog.getByText('Open a folder').click()
      await page.keyboard.press('Escape')
    },
  ]
  for (const { back, open } of ways)
    for (const close of closers) {
      await open()
      await expect(dialog).toBeVisible()
      await expect(dialog.getByRole('button', { name: 'Close', exact: true })).toBeFocused()
      await close()
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect(back).toBeFocused()
    }
})

test('Keyboard shortcuts keeps the keyboard to itself and leaves the open study alone', async ({
  app,
  page,
}) => {
  // The line under the image follows the pointer, also the real one of the shared screen.
  await aside(app)
  await page.getByRole('button', { name: 'Open the sample study' }).click()
  await prepared(page)
  // The image is drawn: until then the viewer still changes by itself.
  await expect(page.getByRole('main').locator('.window')).toHaveText(/^W /)
  // And so are the thumbnails.
  await expect(page.locator('img.thumb')).toHaveCount(5)
  // The click left the pointer where the image is now: it goes off it, so that no dialog changes the line.
  await page.mouse.move(1, 1)
  await expect(page.locator('.readout')).toHaveText(HINT)
  const before = await page.locator('body').innerHTML()
  await page.keyboard.press('Control+Slash')
  await expect(shortcuts(page)).toBeVisible()
  const open = await page.locator('body').innerHTML()
  for (const keys of ['Control+Slash', 'Control+w', 'Control+Shift+L', 'Control+o', 'Control+q', 'ArrowDown', 'End'])
    await page.keyboard.press(keys)
  await page.keyboard.press('Alt+f')
  await expect(page.getByRole('dialog')).toHaveCount(1)
  expect(await page.locator('body').innerHTML()).toBe(open)
  expect(app.windows()).toHaveLength(1)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await page.locator('body').innerHTML()).toBe(before)
})

test('the shortcuts list names the keys that work, and no others', async ({ page }) => {
  // With a study open, so that Close study is enabled, and a model on this PC, so that Start
  // analysis is.
  await page.getByRole('button', { name: 'Open the sample study' }).click()
  await prepared(page)
  await page.getByRole('complementary', { name: 'AI' }).getByLabel('Provider').selectOption('ollama')
  const inMenus: string[] = []
  const enabled: string[] = []
  for (const name of Object.keys(menus)) {
    await title(page, name).click()
    for (const entry of await entries(page, name)) {
      const [, keys, state] = entry.split('|')
      if (!keys || keys === '▸') continue
      // As recorded, the menu says Return where the list says Enter.
      if (keys === 'Ctrl+Return') {
        inMenus.push('Ctrl+Enter')
        if (state === 'on') enabled.push('Ctrl+Enter')
        continue
      }
      inMenus.push(keys)
      if (state === 'on') enabled.push(keys)
    }
    await page.keyboard.press('Escape')
    await title(page, name).press('Escape')
    await expect(page.getByRole('menu')).toHaveCount(0)
  }
  await page.keyboard.press('Control+Slash')
  const rows = await shortcuts(page)
    .getByRole('row')
    .evaluateAll((rows) => rows.map((row) => [...row.children].map((cell) => cell.textContent)))
  expect(rows).toEqual(listed)
  await expect(shortcuts(page).locator('kbd')).toHaveText(listed.map(([keys]) => keys!))
  const keys = rows.map(([keys]) => keys!)
  // Stop analysis is enabled only while an analysis runs (analysis.spec.ts), Create summary only
  // with an observation (summary.spec.ts).
  const working = [...new Set([...enabled, 'Ctrl+.', 'Ctrl+Shift+S'])]
  expect(keys.filter((key) => inMenus.includes(key)).sort()).toEqual(working.sort())
})

test('the shortcuts list is readable in both themes and scrolls when it is long', async ({
  app,
  page,
}) => {
  await expect(title(page, 'File')).toBeVisible()
  const dialog = shortcuts(page)
  for (const [width, height] of [
    [1440, 900],
    [1024, 700],
  ] as const) {
    await resize(app, page, width, height)
    for (const theme of ['first', 'second']) {
      await page.keyboard.press('Control+Slash')
      await expect(dialog).toBeVisible()
      expect(await page.evaluate(lowContrast), `${width}, ${theme} theme`).toEqual([])
      // As later versions will have it: many more lines.
      const list = dialog.locator('.shortcuts')
      await list.locator('tbody').evaluate((body) => {
        for (let i = 0; i < 40; i++) body.append(body.firstElementChild!.cloneNode(true))
      })
      expect(await list.evaluate((e) => e.scrollHeight > e.clientHeight)).toBe(true)
      const close = dialog.getByRole('button', { name: 'Close', exact: true })
      for (const part of [dialog, close]) {
        const box = (await part.boundingBox())!
        expect(box.y).toBeGreaterThanOrEqual(0)
        expect(box.y + box.height).toBeLessThanOrEqual(height)
      }
      await list.focus()
      await page.keyboard.press('End')
      await expect(dialog.getByRole('row').last()).toBeInViewport()
      await page.keyboard.press('Escape')
      await page.keyboard.press('Control+Shift+L')
    }
  }
})
