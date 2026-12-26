import type { ElectronApplication, Page } from '@playwright/test'
import { mkdir, mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { dicom, dicomdir } from '../test/dicom'
import {
  appDir,
  choose,
  drop,
  expect,
  launch,
  lowContrast,
  test as base,
  write,
} from './app'
import { serve } from './servers'

const test = base.extend<{ data: string }>({
  // Playwright requires a destructuring pattern, even an empty one.
  // eslint-disable-next-line no-empty-pattern
  data: async ({}, use) => {
    const data = await mkdtemp(join(tmpdir(), 'desktop-e2e-data-'))
    await use(data)
    await rm(data, { recursive: true, force: true, maxRetries: 10 })
  },
})

const top = (page: Page) => page.locator('.study')
const dialog = (page: Page) => page.getByRole('dialog')
const item = (page: Page, name: string) => page.getByRole('menuitem', { name, exact: true })
const submenu = (page: Page) => page.getByRole('menu', { name: 'Open recent' })
const ready = (page: Page) => expect(item(page, 'File')).toBeVisible()

/** A folder of one image, its study named after `name`. */
const folder = async (path: string, name = basename(path)) => {
  await write(path, { image: dicom({ studyUid: `1.${name.length}`, studyDescription: name }) })
  return path
}
/** A media set; the answer is the path of its DICOMDIR. */
const disc = async (path: string) => {
  await write(path, {
    DICOMDIR: dicomdir(['IM1']),
    IM1: dicom({ studyDescription: basename(path) }),
  })
  return join(path, 'DICOMDIR')
}

async function open(app: ElectronApplication, page: Page, path: string | null, keys = 'Control+o') {
  await choose(app, path)
  await ready(page)
  await page.keyboard.press(keys)
}
/** Opens and waits until the study shows. */
async function opened(app: ElectronApplication, page: Page, path: string, keys?: string) {
  await open(app, page, path, keys)
  await expect(top(page)).toHaveText(basename(keys ? join(path, '..') : path))
}
const openDisc = 'Control+Shift+O'

/** The submenu of File, opened by mouse. */
async function recent(page: Page) {
  await item(page, 'File').click()
  await item(page, 'Open recent').click()
  return submenu(page)
}
const closeMenus = async (page: Page) => {
  await page.getByText('Observations: 0').click()
  await expect(page.getByRole('menu')).toHaveCount(0)
}
async function expectList(page: Page, names: string[]) {
  const list = await recent(page)
  await expect(list.getByRole('menuitem')).toHaveText([...names, 'Clear list'])
  await expect(list.getByRole('separator')).toHaveCount(1)
  await closeMenus(page)
}
async function expectGreyed(page: Page) {
  await item(page, 'File').click()
  await expect(item(page, 'Open recent')).toHaveAttribute('aria-disabled', 'true')
  await item(page, 'Open recent').click({ force: true })
  await item(page, 'Open recent').press('ArrowDown')
  await expect(page.getByRole('menu')).toHaveCount(1)
  await closeMenus(page)
  await page.getByRole('button', { name: 'Open', exact: true }).click()
  await expect(item(page, 'Open recent')).toHaveAttribute('aria-disabled', 'true')
  await closeMenus(page)
}

test('lists folders and discs newest first by name, and opens one again', async ({
  app,
  page,
  data,
}) => {
  const alpha = await folder(join(data, 'alpha'))
  const beta = await folder(join(data, 'beta'))
  const cd = await disc(join(data, 'CD1'))
  await ready(page)
  await expectGreyed(page)

  await opened(app, page, alpha)
  await opened(app, page, cd, openDisc)
  await opened(app, page, beta)
  await expectList(page, ['beta', 'CD1', 'alpha'])

  // By mouse, from File: it moves to the top and is not listed twice.
  await (await recent(page)).getByRole('menuitem', { name: 'alpha' }).click()
  await expect(top(page)).toHaveText('alpha')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expectList(page, ['alpha', 'beta', 'CD1'])

  // By keyboard, from the Open button: a disc.
  await page.getByRole('button', { name: 'Open', exact: true }).focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('End')
  await page.keyboard.press('ArrowRight')
  await expect(item(page, 'alpha')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(top(page)).toHaveText('CD1')
  await expect(page.getByRole('button', { name: 'Open', exact: true })).toBeFocused()
  await expectList(page, ['CD1', 'alpha', 'beta'])

  // Closing the study keeps the list.
  await page.keyboard.press('Control+w')
  await expectList(page, ['CD1', 'alpha', 'beta'])
})

test('adds a dropped folder or DICOMDIR, and two folders of one name', async ({
  app,
  page,
  data,
}) => {
  const one = await folder(join(data, 'a/scan'), 'first')
  const two = await folder(join(data, 'b/scan'), 'second')
  const cd = await disc(join(data, 'CD2'))
  await ready(page)

  await drop(page, [one])
  await expect(top(page)).toHaveText('first')
  await drop(page, [cd])
  await expect(top(page)).toHaveText('CD2')
  // Closed first, so that the wait below is for this open.
  await page.keyboard.press('Control+w')
  await opened(app, page, cd, openDisc)
  await drop(page, [two])
  await expect(top(page)).toHaveText('second')
  await expectList(page, ['scan', 'CD2', 'scan'])

  // Each of the two opens its own folder.
  await (await recent(page)).getByRole('menuitem', { name: 'scan' }).nth(1).click()
  await expect(top(page)).toHaveText('first')
})

test('keeps the last 8', async ({ app, page, data }) => {
  const paths = []
  for (let at = 1; at <= 9; at++) paths.push(await folder(join(data, `f${at}`)))
  for (const path of paths) await opened(app, page, path)
  await expectList(page, ['f9', 'f8', 'f7', 'f6', 'f5', 'f4', 'f3', 'f2'])
})

test('lists nothing that was not opened, and no samples or files', async ({ app, page, data }) => {
  await mkdir(join(data, 'empty'))
  await write(data, { 'text/a.txt': 'x', 'text/DICOMDIR': 'plain text' })
  const one = join(await folder(join(data, 'one')), 'image')
  const two = await folder(join(data, 'two'))
  await ready(page)

  await open(app, page, null)
  await open(app, page, null, openDisc)
  for (const [path, keys] of [
    ['empty'],
    ['text'],
    ['gone'],
    ['text/DICOMDIR', openDisc],
  ] as const) {
    await open(app, page, join(data, path), keys)
    await dialog(page).getByRole('button', { name: /^(OK|Close)$/ }).click()
  }
  await page.getByRole('button', { name: 'Open the sample study' }).click()
  await expect(page.getByText('Loaded 12 images')).toBeVisible()
  await drop(page, [one])
  await expect(top(page)).toHaveText('one')
  await drop(page, [two, one])
  await expect(top(page)).toHaveText('two')
  await expectGreyed(page)
})

test('a missing folder or disc, or a failed drop, keeps the open study', async ({
  app,
  page,
  data,
}) => {
  const gone = await folder(join(data, 'gone'))
  const cd = await disc(join(data, 'CD3'))
  const kept = await folder(join(data, 'kept'))
  await mkdir(join(data, 'empty'))
  await opened(app, page, gone)
  await opened(app, page, cd, openDisc)
  await opened(app, page, kept)
  await rm(gone, { recursive: true })
  await rm(join(data, 'CD3'), { recursive: true })

  for (const [name, text] of [
    ['gone', 'The folder or file could not be read.'],
    ['CD3', 'Failed to load DICOMDIR file.'],
  ] as const) {
    await (await recent(page)).getByRole('menuitem', { name }).click()
    await expect(page.getByRole('dialog', { name: 'Error' })).toContainText(text)
    await dialog(page).getByRole('button', { name: 'OK' }).click()
    await expect(top(page)).toHaveText('kept')
    await expectList(page, ['kept', 'CD3', 'gone'])
  }

  await drop(page, [join(data, 'empty')])
  await expect(page.getByRole('dialog', { name: 'No DICOM Files' })).toBeVisible()
  await dialog(page).getByRole('button', { name: 'OK' }).click()
  await expect(top(page)).toHaveText('kept')

  // The disc is put back.
  await disc(join(data, 'CD3'))
  await (await recent(page)).getByRole('menuitem', { name: 'CD3' }).click()
  await expect(top(page)).toHaveText('CD3')
})

test('Clear list empties the list, and so does a restart', async ({ userData, data }) => {
  const alpha = await folder(join(data, 'alpha'))
  const run = async (body: (app: ElectronApplication, page: Page) => Promise<void>) => {
    const app = await launch(userData)
    try {
      const page = await app.firstWindow()
      await page.waitForLoadState('domcontentloaded')
      await body(app, page)
    } finally {
      await app.close()
    }
  }
  await run(async (app, page) => {
    await opened(app, page, alpha)
    // A reload of the page keeps the list: it is the application's.
    await page.reload()
    await ready(page)
    await expectList(page, ['alpha'])
    await (await recent(page)).getByRole('menuitem', { name: 'Clear list' }).click()
    await expectGreyed(page)
    await page.reload()
    await ready(page)
    await expectGreyed(page)
    await opened(app, page, alpha)
  })
  await run(async (_app, page) => {
    await ready(page)
    await expectGreyed(page)
  })
})

/** The bytes of every file below a folder. */
async function everything(root: string): Promise<Buffer[]> {
  const entries = await readdir(root, { recursive: true, withFileTypes: true })
  return Promise.all(
    entries.filter((e) => e.isFile()).map((e) => readFile(join(e.parentPath, e.name))),
  )
}

test('writes no path or name to disk, and gives the page no path', async ({ userData, data }) => {
  const names = ['Roe-Synthetic-folder', 'Roe-Synthetic-disc'] as const
  const app = await launch(userData)
  try {
    const page = await app.firstWindow()
    await page.waitForLoadState('domcontentloaded')
    await opened(app, page, await folder(join(data, names[0])))
    await opened(app, page, await disc(join(data, names[1])), openDisc)
    const list = await recent(page)
    await list.getByRole('menuitem', { name: names[0] }).hover()
    // The folder of this run: a whole Windows path would be escaped and never match.
    expect(await page.content()).not.toContain(basename(data))
    expect(JSON.stringify(await page.evaluate(() => window.basira.recent()))).not.toContain(
      basename(data),
    )
  } finally {
    await app.close()
  }
  const files = await everything(userData)
  expect(files.length).toBeGreaterThan(0)
  for (const text of [basename(data), ...names])
    for (const encoding of ['utf8', 'utf16le'] as const)
      expect(files.filter((bytes) => bytes.includes(Buffer.from(text, encoding)))).toEqual([])
})

test('the submenu works from the keyboard and the pointer', async ({ app, page, data }) => {
  await opened(app, page, await folder(join(data, 'alpha')))
  await opened(app, page, await folder(join(data, 'beta')))
  const entry = item(page, 'Open recent')
  await expect(page.getByRole('menu')).toHaveCount(0)

  await page.keyboard.press('Alt+f')
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown')
  await expect(entry).toBeFocused()
  await expect(entry).toHaveAttribute('aria-haspopup', 'menu')
  await expect(entry).toHaveAttribute('aria-expanded', 'false')
  for (const key of ['ArrowRight', 'Enter', 'Space']) {
    await page.keyboard.press(key)
    await expect(entry).toHaveAttribute('aria-expanded', 'true')
    await expect(item(page, 'beta')).toBeFocused()
    await page.keyboard.press('ArrowUp')
    await expect(item(page, 'Clear list')).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(item(page, 'beta')).toBeFocused()
    await page.keyboard.press('End')
    await expect(item(page, 'Clear list')).toBeFocused()
    await page.keyboard.press('Home')
    await expect(item(page, 'beta')).toBeFocused()
    // Right does not move along the menu bar from here.
    await page.keyboard.press('ArrowRight')
    await expect(item(page, 'beta')).toBeFocused()
    await page.keyboard.press(key === 'Enter' ? 'Escape' : 'ArrowLeft')
    await expect(submenu(page)).toHaveCount(0)
    await expect(entry).toBeFocused()
  }
  // The arrows of the parent menu go on as before.
  await page.keyboard.press('ArrowDown')
  await expect(item(page, 'Close study')).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('menu')).toHaveCount(0)

  // The pointer: over the entry opens, without taking the focus; another entry closes.
  await item(page, 'File').click()
  await entry.hover()
  await expect(submenu(page)).toBeVisible()
  await expect(submenu(page).locator('button:focus')).toHaveCount(0)
  await item(page, 'beta').hover()
  await expect(submenu(page)).toBeVisible()
  await item(page, 'Open folder...').hover()
  await expect(submenu(page)).toHaveCount(0)
  await entry.hover()
  await entry.click()
  await expect(submenu(page)).toBeVisible()
  // A menu opened again starts with its submenu closed.
  await closeMenus(page)
  await item(page, 'File').click()
  await expect(submenu(page)).toHaveCount(0)
  // Hovered open with the focus still on the entry: Escape closes the submenu first.
  await entry.focus()
  await entry.hover()
  await page.keyboard.press('Escape')
  await expect(submenu(page)).toHaveCount(0)
  await expect(page.getByRole('menu', { name: 'File' })).toBeVisible()

  // Hovered open again: End from the entry goes to the end of File, not into the submenu.
  await item(page, 'Open folder...').hover()
  await entry.hover()
  await expect(submenu(page)).toBeVisible()
  await page.keyboard.press('End')
  await expect(item(page, 'Exit')).toBeFocused()
  await expect(submenu(page)).toHaveCount(0)

  // With the focus inside, a hover elsewhere closes it and keeps the keyboard in the menu.
  await entry.focus()
  await page.keyboard.press('ArrowRight')
  await expect(item(page, 'beta')).toBeFocused()
  await item(page, 'Open DICOMDIR...').hover()
  await expect(submenu(page)).toHaveCount(0)
  await expect(entry).toBeFocused()
})

test('the submenu stays in the smallest window, readable in both themes', async ({
  app,
  page,
  data,
}) => {
  const long = 'Synthetic study with a very long folder name '.repeat(3).trim()
  await open(app, page, await folder(join(data, long), 'long'))
  await expect(top(page)).toHaveText('long')
  for (let at = 1; at <= 8; at++) await opened(app, page, await folder(join(data, `f${at}`)))
  await open(app, page, join(data, long))
  await expect(top(page)).toHaveText('long')
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]!.setContentSize(1024, 700),
  )
  await page.waitForFunction(() => innerWidth === 1024 && innerHeight === 700)

  for (const theme of ['light', 'dark']) {
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    for (const button of [item(page, 'File'), page.getByRole('button', { name: 'Open', exact: true })]) {
      await button.click()
      await item(page, 'Open recent').click()
      const box = (await submenu(page).boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.y).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(1024)
      expect(box.y + box.height).toBeLessThanOrEqual(700)
      await item(page, 'Clear list').hover()
      expect(await page.evaluate(lowContrast), theme).toEqual([])
      await closeMenus(page)
    }
    await page.keyboard.press('Control+Shift+L')
  }
})

test('refuses an unknown id, a path and calls from elsewhere', async ({ app, page, data }) => {
  await opened(app, page, await folder(join(data, 'alpha')))
  const elsewhere = await serve((_request, response) => response.end('<title>x</title>'))
  try {
    const results = await app.evaluate(
      async ({ BrowserWindow }, { preload, url, path }) => {
        const attempt = (window: Electron.BrowserWindow, script: string) =>
          window.webContents.executeJavaScript(
            `${script}.then(() => 'ran', (error) => error.message)`,
          )
        const other = new BrowserWindow({
          show: false,
          webPreferences: { preload, partition: 'other' },
        })
        await other.loadURL(url)
        const raw = new BrowserWindow({
          show: false,
          webPreferences: { nodeIntegration: true, contextIsolation: false, sandbox: false },
        })
        await raw.loadURL('app://basira/')
        const invoke = (channel: string, args: string) =>
          attempt(raw, `require('electron').ipcRenderer.invoke('${channel}'${args})`)
        const id = await raw.webContents.executeJavaScript(
          `require('electron').ipcRenderer.invoke('study:recent').then(([entry]) => entry.id)`,
        )
        const results = [
          await attempt(other, 'window.basira.recent()'),
          await attempt(other, `window.basira.openRecent('${id}')`),
          await attempt(other, 'window.basira.clearRecent()'),
          await invoke('study:recent', ', 1'),
          await invoke('study:clear-recent', ', 1'),
          await invoke('study:open-recent', ''),
          await invoke('study:open-recent', `, 'unknown'`),
          await invoke('study:open-recent', `, ${JSON.stringify(path)}`),
          await invoke('study:open-recent', `, ['${id}']`),
          await invoke('study:open-recent', `, '${id}', 1`),
        ]
        other.destroy()
        raw.destroy()
        return results
      },
      {
        preload: join(appDir, 'out/preload/index.cjs'),
        url: elsewhere.url,
        path: join(data, 'alpha'),
      },
    )
    expect(results).toEqual(Array(10).fill(expect.stringMatching(/: Error: refused$/)))
  } finally {
    elsewhere.close()
  }
})
