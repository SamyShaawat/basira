import type { ElectronApplication, Page } from '@playwright/test'
import { join } from 'node:path'
import { NOTICE, appDir, expect, launch, test } from './app'
import { serve } from './servers'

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
  'Open folder...|Ctrl+O|off',
  'Open DICOMDIR...|Ctrl+Shift+O|off',
  'Open sample study||off',
]
const menus = {
  File: [
    ...open,
    'Open recent|▸|off',
    '-',
    'Close study|Ctrl+W|off',
    '-',
    'Settings...|Ctrl+,|off',
    '-',
    'Exit|Ctrl+Q|on',
  ],
  View: ['Dark mode|Ctrl+Shift+L|on', 'Start page||off'],
  Analyze: [
    'Start analysis|Ctrl+Enter|off',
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
    'Interactive tour|F1|off',
    'Welcome and tutorial...||off',
    "What's new||off",
    'Open sample study||off',
    'Keyboard shortcuts|Ctrl+/|off',
    '-',
    'About and terms||off',
  ],
}

const title = (page: Page, name: string) => page.getByRole('menuitem', { name, exact: true })
const html = (page: Page) => page.locator('html')

async function resize(app: ElectronApplication, page: Page, width: number, height: number) {
  await app.evaluate(
    ({ BrowserWindow }, [width, height]) =>
      BrowserWindow.getAllWindows()[0]!.setContentSize(width!, height!),
    [width, height],
  )
  await page.waitForFunction(
    ([width, height]) => innerWidth === width && innerHeight === height,
    [width, height],
  )
}

test('every menu lists its entries, and only what works is enabled', async ({ page }) => {
  for (const [name, expected] of Object.entries(menus)) {
    await title(page, name).click()
    expect(await entries(page, name)).toEqual(expected)
    await expect(page.getByRole('menu')).toHaveCount(1)
  }
})

test('the Open button lists the ways to open, all disabled for now', async ({ page }) => {
  await page.getByRole('button', { name: 'Open', exact: true }).click()
  expect(await entries(page, 'Open')).toEqual([...open, '-', 'Open recent|▸|off'])
})

test('shows the start page with what does not work yet disabled', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Basira')
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Start by opening a study')
  await expect(page.getByText('No study open')).toBeVisible()
  await expect(page.getByText('Observations: 0')).toBeVisible()
  await expect(page.getByText('Ready', { exact: true })).toBeVisible()
  for (const name of [
    'No AI model',
    'Tour',
    'Take the guided tour',
    'Open the sample study',
    /^Open a folder/,
    /^Open a DICOMDIR/,
    /^Try the sample studies/,
    'Keyboard shortcuts',
  ])
    await expect(page.getByRole('button', { name, exact: true })).toBeDisabled()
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
  for (const keys of [
    'Control+o',
    'Control+Shift+O',
    'Control+w',
    'Control+Comma',
    'Control+Enter',
    'Control+Period',
    'Control+Shift+S',
    'Control+Slash',
    'F1',
  ])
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
      await body(await app.firstWindow())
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
  const closed = app.waitForEvent('close', { timeout: 10_000 })
  // The window may be gone before the click reports back.
  await page
    .getByRole('menuitem', { name: 'Exit' })
    .click()
    .catch(() => {})
  await closed
})

test('Ctrl+Q closes the app', async ({ app, page }) => {
  await expect(title(page, 'File')).toBeVisible()
  const closed = app.waitForEvent('close', { timeout: 10_000 })
  await page.keyboard.press('Control+q').catch(() => {})
  await closed
})

test('exit refuses another origin and a payload', async ({ app, page }) => {
  await expect(title(page, 'File')).toBeVisible()
  const elsewhere = await serve((_request, response) => response.end('<title>x</title>'))
  try {
    const results = await app.evaluate(
      async ({ BrowserWindow }, { preload, url }) => {
        const attempt = (window: Electron.BrowserWindow, script: string) =>
          window.webContents.executeJavaScript(
            `${script}.then(() => 'ran', (error) => error.message)`,
          )
        // Another origin with the same preload, outside the locked session.
        const other = new BrowserWindow({
          show: false,
          webPreferences: { preload, partition: 'other' },
        })
        await other.loadURL(url)
        // Our origin, but able to send anything.
        const raw = new BrowserWindow({
          show: false,
          webPreferences: { nodeIntegration: true, contextIsolation: false, sandbox: false },
        })
        await raw.loadURL('app://basira/')
        const results = [
          await attempt(other, 'window.basira.exit()'),
          await attempt(raw, `require('electron').ipcRenderer.invoke('app:exit', 'payload')`),
        ]
        other.destroy()
        raw.destroy()
        return results
      },
      { preload: join(appDir, 'out', 'preload', 'index.cjs'), url: elsewhere.url },
    )
    const refused = expect.stringMatching(/: Error: refused$/)
    expect(results).toEqual([refused, refused])
    expect(app.windows().filter((window) => !window.isClosed()).length).toBeGreaterThan(0)
    await expect(title(page, 'File')).toBeVisible()
  } finally {
    elsewhere.close()
  }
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
      expect(cut, `${width}x${height}, ${theme} theme`).toEqual([])
      await page.keyboard.press('Control+Shift+L')
    }
  }
})

/** Texts of elements that are not greyed and are below 4.5:1 against the nearest painted background. */
function lowContrast(): string[] {
  const rgb = (color: string) => color.match(/[\d.]+/g)!.map(Number)
  const luminance = (color: number[]) => {
    const [r, g, b] = color.slice(0, 3).map((value) => {
      const c = value / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
  }
  const background = (element: Element | null): number[] => {
    if (!element) return [255, 255, 255]
    const color = rgb(getComputedStyle(element).backgroundColor)
    return color[3] === 0 ? background(element.parentElement) : color
  }
  return [...document.querySelectorAll('body *:not(svg *)')].flatMap((element) => {
    const text = [...element.childNodes]
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.textContent)
      .join('')
      .trim()
    // Only the greyed menu entries: the disabled controls of the page look enabled.
    if (!text || element.closest('[aria-disabled="true"]')) return []
    const [light, dark] = [
      luminance(rgb(getComputedStyle(element).color)),
      luminance(background(element)),
    ].sort((a, b) => b - a)
    const ratio = (light! + 0.05) / (dark! + 0.05)
    return ratio < 4.5 ? [`${text}: ${ratio.toFixed(2)}`] : []
  })
}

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
