import type { ElectronApplication, Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, symlink, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { dicom } from '../test/dicom'
import { appDir, expect, launch, lowContrast, test as base } from './app'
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

async function write(root: string, files: Record<string, Buffer | string>): Promise<string> {
  for (const [name, content] of Object.entries(files)) {
    const path = join(root, name)
    await mkdir(join(path, '..'), { recursive: true })
    await writeFile(path, content)
  }
  return root
}

/** Three images in one series and one in another, three folders deep, under any names. */
const chest = (root: string) => {
  const series = { seriesUid: '1.2.3.1.2', seriesDescription: 'Scout', seriesNumber: 1 }
  const axial = {
    studyDescription: 'CT chest (synthetic)',
    patient: 'SAMPLE^SYNTHETIC',
    date: '20260112',
    seriesDescription: 'Axial 5 mm',
    seriesNumber: 2,
  }
  return write(root, {
    'a/b/c/one.txt': dicom({ ...axial, instanceNumber: 1 }),
    'a/b/two': dicom({ ...axial, instanceNumber: 2 }),
    'a/three.dcm': dicom({ ...axial, instanceNumber: 3 }),
    'four.dcm': dicom({ ...axial, ...series }),
  })
}

/** The native dialog cannot be driven: main's call to it is answered here. */
const choose = (app: ElectronApplication, path: string | null) =>
  app.evaluate(({ dialog }, path) => {
    dialog.showOpenDialog = (async (_window: unknown, options: unknown) => {
      Object.assign(globalThis, { asked: options })
      return { canceled: !path, filePaths: path ? [path] : [] }
    }) as typeof dialog.showOpenDialog
  }, path)

async function openFolder(app: ElectronApplication, page: Page, path: string | null) {
  await choose(app, path)
  await expect(page.getByRole('menuitem', { name: 'File' })).toBeVisible()
  await page.keyboard.press('Control+o')
}

async function drop(page: Page, files: string[]) {
  const cdp = await page.context().newCDPSession(page)
  const data = { items: [], files, dragOperationsMask: 1 }
  for (const type of ['dragEnter', 'dragOver', 'drop'] as const)
    await cdp.send('Input.dispatchDragEvent', { type, x: 700, y: 500, data })
  await cdp.detach()
}

const rows = (page: Page) => page.getByRole('complementary', { name: 'Series' }).locator('.row')
const status = (page: Page) => page.getByRole('status')
const dialog = (page: Page) => page.getByRole('dialog')
const close = (page: Page) =>
  dialog(page).getByRole('button', { name: /^(OK|Close)$/ }).click()
/** The first instance id of the open study, as the page received it. */
const firstId = (page: Page) =>
  page.evaluate(() => {
    const seen = (window as unknown as { seen: { studies: { series: { instances: string[] }[] }[] } })
      .seen
    return seen.studies[0]!.series[0]!.instances[0]!
  })
const fetchInstance = (page: Page, id: string) =>
  page.evaluate(async (id) => {
    const response = await fetch(`dicom://instance/${id}`)
    return { status: response.status, bytes: [...new Uint8Array(await response.arrayBuffer())] }
  }, id)

/** Opens through the bridge and keeps what the page got; the window does not change. */
async function openBehind(app: ElectronApplication, page: Page, path: string) {
  await choose(app, path)
  await expect(page.getByRole('menuitem', { name: 'File' })).toBeVisible()
  return page.evaluate(async () => {
    const seen = await window.baseerah.openFolder()
    Object.assign(window, { seen })
    return seen
  })
}

const indexer = (app: ElectronApplication) =>
  app.evaluate(({ app }) =>
    app.getAppMetrics().find((process) => process.name === 'baseerah-indexer')?.pid,
  )

test('opens a nested folder by content and lists its series', async ({ app, page, data }) => {
  await chest(data)
  await openFolder(app, page, data)

  await expect(status(page)).toHaveText('Loaded 1 image')
  expect(await app.evaluate(() => (globalThis as unknown as { asked: unknown }).asked)).toEqual({
    title: 'Select DICOM folder',
    properties: ['openDirectory'],
  })
  await expect(dialog(page)).toHaveCount(0)
  await expect(page.locator('.study')).toHaveText('CT chest (synthetic)')
  await expect(page.locator('summary')).toHaveText('CT chest (synthetic)SAMPLE SYNTHETIC · 2026-01-12')
  await expect(rows(page)).toHaveText(['ScoutCT · 1 image', 'Axial 5 mmCT · 3 images'])
  await expect(rows(page).first()).toHaveAttribute('aria-current', 'true')
  await expect(page.getByRole('main')).toHaveText('Images are shown in a later version.')

  await rows(page).nth(1).click()
  await expect(status(page)).toHaveText('Loaded 3 images')
  await expect(rows(page).nth(1)).toHaveAttribute('aria-current', 'true')
  await expect(rows(page).first()).toHaveAttribute('aria-current', 'false')
  await page.keyboard.press('ArrowUp')
  await expect(rows(page).first()).toBeFocused()
  await expect(status(page)).toHaveText('Loaded 1 image')
  await page.keyboard.press('ArrowDown')
  await expect(status(page)).toHaveText('Loaded 3 images')
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Enter')
  await expect(status(page)).toHaveText('Loaded 1 image')
  // A collapsed study hides its series.
  await page.locator('summary').click()
  await expect(rows(page).first()).toBeHidden()
})

test('lists skipped files by name, and keeps the dialog in hand', async ({ app, page, data }) => {
  await chest(data)
  await write(data, { 'a/notes.dcm': 'plain text' })
  await choose(app, data)
  await page.getByRole('button', { name: 'Open', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Open folder...' }).click()

  const box = page.getByRole('dialog', { name: 'Skipped files' })
  await expect(box).toContainText('Opened 4 files. Skipped 1 file.')
  await expect(box.getByRole('listitem')).toHaveText(['notes.dcmNot a DICOM file'])
  expect(await page.content()).not.toContain(data)
  const done = box.getByRole('button', { name: 'Close', exact: true })
  await expect(done).toBeFocused()
  // Focus stays inside, and the menus do not answer.
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => !!document.activeElement?.closest('.menubar, .topbar, aside'))).toBe(false)
  }
  await page.keyboard.press('Alt+f')
  await page.keyboard.press('Control+w')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(rows(page)).toHaveCount(2)
  await page.keyboard.press('Escape')
  await expect(box).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Open', exact: true })).toBeFocused()
})

test('says when there is nothing to open', async ({ app, page, data }) => {
  await write(data, { 'text/a.txt': 'x', 'text/b.dcm': 'y' })
  await mkdir(join(data, 'empty'))
  await openFolder(app, page, join(data, 'empty'))
  const box = page.getByRole('dialog', { name: 'No DICOM Files' })
  await expect(box).toContainText('No DICOM files were found in the chosen folder or files.')
  await expect(box.getByRole('list')).toHaveCount(0)
  await box.getByRole('button', { name: 'OK' }).click()

  await openFolder(app, page, join(data, 'text'))
  await expect(box).toContainText('No image could be opened. Skipped 2 files.')
  await expect(box.getByRole('listitem')).toHaveCount(2)
  await close(page)
  await expect(page.getByText('No study open')).toBeVisible()
  await expect(status(page)).toHaveText('Ready')
})

test('cancelled and failed opens keep the open study', async ({ app, page, data }) => {
  await chest(join(data, 'good'))
  await mkdir(join(data, 'empty'))
  await openFolder(app, page, join(data, 'good'))
  await rows(page).nth(1).click()
  const unchanged = async () => {
    await expect(rows(page)).toHaveCount(2)
    await expect(rows(page).nth(1)).toHaveAttribute('aria-current', 'true')
    await expect(status(page)).toHaveText('Loaded 3 images')
  }

  await openFolder(app, page, null)
  await unchanged()
  await expect(dialog(page)).toHaveCount(0)

  await openFolder(app, page, join(data, 'empty'))
  await expect(dialog(page)).toContainText('No DICOM files were found in the chosen folder or files.')
  await close(page)
  await unchanged()

  await openFolder(app, page, join(data, 'gone'))
  await expect(page.getByRole('dialog', { name: 'Error' })).toContainText('could not be read')
  await close(page)
  await unchanged()
})

test('does not follow a symbolic link back into the folder', async ({ app, page, data }) => {
  await chest(data)
  await symlink(data, join(data, 'a/loop'), 'junction')
  await openFolder(app, page, data)
  await expect(dialog(page)).toContainText('Opened 4 files. Skipped 1 file.')
  await expect(dialog(page).getByRole('listitem')).toHaveText([
    'loopA symbolic link, which is not followed',
  ])
})

test('opens dropped folders and files and never navigates', async ({ page, data }) => {
  await chest(join(data, 'folder'))
  await write(data, { 'x.dat': dicom({ studyUid: '9.9', studyDescription: 'Single file' }), 'y.txt': 'y' })
  await expect(page.getByText('No study open')).toBeVisible()
  await page.evaluate(() => Object.assign(window, { marker: true }))
  const stayed = async () => {
    expect(await page.evaluate(() => 'marker' in window)).toBe(true)
    expect(page.url()).toBe('app://baseerah/')
  }

  await drop(page, [join(data, 'folder')])
  await expect(rows(page)).toHaveCount(2)
  await stayed()

  await drop(page, [join(data, 'x.dat'), join(data, 'y.txt')])
  await expect(page.locator('.study')).toHaveText('Single file')
  await expect(dialog(page)).toContainText('Opened 1 file. Skipped 1 file.')
  await stayed()

  // Neither a dropped link nor a File made by script opens anything or moves the page.
  const prevented = await page.evaluate(() => {
    const transfer = new DataTransfer()
    transfer.setData('text/uri-list', 'https://example.invalid/')
    const events = ['dragover', 'drop'].map(
      (type) => new DragEvent(type, { dataTransfer: transfer, bubbles: true, cancelable: true }),
    )
    return events.map((event) => !document.body.dispatchEvent(event))
  })
  expect(prevented).toEqual([true, true])
  expect(
    await page.evaluate(() => window.baseerah.openDropped([new File(['x'], '/etc/hostname')])),
  ).toEqual({ state: 'cancelled' })
  await expect(page.locator('.study')).toHaveText('Single file')
  await stayed()
})

/** Enough files that reading them takes a while. */
async function many(root: string) {
  await mkdir(root, { recursive: true })
  for (let at = 0; at < 8000; at += 200)
    await Promise.all(
      Array.from({ length: 200 }, (_, i) => writeFile(join(root, `${at + i}`), dicom({ studyUid: '7.7' }))),
    )
}

test('shows progress, and Cancel ends the reading', async ({ app, page, data }) => {
  await chest(join(data, 'good'))
  await many(join(data, 'many'))
  await openFolder(app, page, join(data, 'good'))
  await expect(rows(page)).toHaveCount(2)

  await openFolder(app, page, join(data, 'many'))
  const box = page.getByRole('dialog', { name: 'Reading files' })
  await expect(box).toContainText(/[1-9]\d* files read/)
  const first = Number((await box.locator('p').textContent())!.split(' ')[0])
  await expect(status(page)).toHaveText(/^Reading files: \d+$/)
  await expect
    .poll(async () => Number((await box.locator('p').textContent())!.split(' ')[0]))
    .toBeGreaterThan(first)
  await expect(box.getByRole('button', { name: 'Cancel' })).toBeFocused()
  expect(await indexer(app)).toBeDefined()
  await page.keyboard.press('Escape')

  await expect(dialog(page)).toHaveCount(0)
  await expect(rows(page)).toHaveCount(2)
  await expect(status(page)).toHaveText('Loaded 1 image')
  await expect.poll(() => indexer(app)).toBeUndefined()

  // And by the button.
  await openFolder(app, page, join(data, 'many'))
  await box.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(rows(page)).toHaveCount(2)
})

test('a crash of the reading process is a message, not a dead app', async ({ app, page, data }) => {
  await chest(join(data, 'good'))
  await many(join(data, 'many'))
  await openFolder(app, page, join(data, 'good'))
  await expect(rows(page)).toHaveCount(2)
  await openFolder(app, page, join(data, 'many'))
  await expect(page.getByRole('dialog', { name: 'Reading files' })).toBeVisible()
  process.kill((await indexer(app))!, 'SIGKILL')

  await expect(page.getByRole('dialog', { name: 'Error' })).toContainText('stopped before it finished')
  await close(page)
  await expect(rows(page)).toHaveCount(2)
  await openFolder(app, page, join(data, 'good'))
  await expect(status(page)).toHaveText('Loaded 1 image')
})

test('shows hostile text from files as plain, bounded text', async ({ app, page, data }) => {
  const script = '<img src=x onerror="window.pwned=1">'
  const name = process.platform === 'win32' ? 'a&amp;b.txt' : '<img src=x onerror=window.pwned=1>.txt'
  await write(data, {
    one: dicom({
      charset: 'ISO_IR 192',
      studyDescription: script,
      patient: 'W'.repeat(5000),
      seriesDescription: 'a\u0007b\nc\u202ed',
      modality: '<b>',
      date: '<i>',
    }),
    [name]: 'x',
  })
  await openFolder(app, page, data)

  await expect(dialog(page).getByRole('listitem')).toHaveText([`${name}Not a DICOM file`])
  await close(page)
  await expect(page.locator('.study')).toHaveText(script)
  await expect(page.locator('summary span').nth(1)).toHaveText(`${'W'.repeat(256)} · <i>`)
  await expect(rows(page)).toHaveText(['a b c d<b> · 1 image'])
  expect(await page.evaluate(() => ['pwned' in window, document.querySelectorAll('img, b, i').length])).toEqual([false, 0])
  await expect(page.getByRole('button', { name: 'Dark mode' })).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true)
})

test('dicom: serves the open study only, and the page gets no path', async ({ app, page, data }) => {
  const one = dicom({ studyUid: '1' })
  await write(data, { 'first/one': one, 'first/text': 'x', 'second/two': dicom({ studyUid: '2' }) })
  const seen = await openBehind(app, page, join(data, 'first'))
  expect(seen).toMatchObject({ state: 'done', opened: 1, skipped: [{ name: 'text' }] })
  expect(JSON.stringify(seen)).not.toContain(data)
  const id = await firstId(page)
  expect(await fetchInstance(page, id)).toEqual({ status: 200, bytes: [...one] })

  // An open that finds nothing leaves the ids of the open study alone.
  await mkdir(join(data, 'empty'))
  expect(await openBehind(app, page, join(data, 'empty'))).toMatchObject({ opened: 0 })
  expect((await fetchInstance(page, id)).status).toBe(200)

  await openBehind(app, page, join(data, 'second'))
  expect((await fetchInstance(page, id)).status).toBe(404)
  const second = await firstId(page)
  expect((await fetchInstance(page, second)).status).toBe(200)

  // No longer a regular file: a folder in its place, and where the system has them, a pipe
  // or a link, which is not followed.
  const two = join(data, 'second/two')
  await unlink(two)
  await mkdir(two)
  expect((await fetchInstance(page, second)).status).toBe(404)
  if (process.platform !== 'win32') {
    await rm(two, { recursive: true })
    execFileSync('mkfifo', [two])
    expect((await fetchInstance(page, second)).status).toBe(404)
    await unlink(two)
    await symlink(join(data, 'first/one'), two)
    expect((await fetchInstance(page, second)).status).toBe(404)
  }

  await openBehind(app, page, join(data, 'first'))
  const third = await firstId(page)
  await page.evaluate(() => window.baseerah.closeStudy())
  expect((await fetchInstance(page, third)).status).toBe(404)
})

test('closes the study, and shows the start page and back', async ({ app, page, data }) => {
  await chest(data)
  await openBehind(app, page, data)
  const id = await firstId(page)
  await openFolder(app, page, data)
  await rows(page).nth(1).click()

  await page.getByRole('menuitem', { name: 'View', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Start page' }).click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Start by opening a DICOM study')
  await expect(status(page)).toHaveText('Loaded 3 images')
  await page.getByRole('button', { name: 'Return to the open study' }).click()
  await expect(rows(page).nth(1)).toHaveAttribute('aria-current', 'true')

  const current = await openBehind(app, page, data).then(() => firstId(page))
  await page.keyboard.press('Control+w')
  await expect(page.getByText('No study open')).toBeVisible()
  await expect(status(page)).toHaveText('Ready')
  await expect(page.getByRole('button', { name: 'Return to the open study' })).toHaveCount(0)
  expect((await fetchInstance(page, current)).status).toBe(404)
  expect((await fetchInstance(page, id)).status).toBe(404)

  // The card opens too, and File > Close study closes.
  await page.getByRole('button', { name: /^Open a folder/ }).click()
  await expect(rows(page)).toHaveCount(2)
  await page.getByRole('menuitem', { name: 'File', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Close study' }).click()
  await expect(page.getByText('No study open')).toBeVisible()
})

test('fits both sizes and themes with contrast, open study and dialog', async ({ app, page, data }) => {
  await chest(data)
  await write(data, Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`skip-${i}`, 'x'])))
  await openFolder(app, page, data)
  await expect(dialog(page)).toBeVisible()
  for (const [width, height] of [[1440, 900], [1024, 700]] as const) {
    await app.evaluate(
      ({ BrowserWindow }, [width, height]) =>
        BrowserWindow.getAllWindows()[0]!.setContentSize(width!, height!),
      [width, height],
    )
    await page.waitForFunction((width) => innerWidth === width, width)
    const box = (await dialog(page).boundingBox())!
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.y + box.height).toBeLessThanOrEqual(height)
    // A long list scrolls inside the dialog.
    expect(await dialog(page).getByRole('list').evaluate((l) => l.scrollHeight > l.clientHeight)).toBe(true)
    for (const theme of ['first', 'second']) {
      expect(await page.evaluate(lowContrast), `${width} ${theme}`).toEqual([])
      await page.evaluate(() => {
        const root = document.documentElement
        root.dataset['theme'] = root.dataset['theme'] === 'dark' ? 'light' : 'dark'
      })
    }
    for (const part of [page.getByRole('main'), page.locator('.statusbar strong')]) {
      const area = (await part.boundingBox())!
      expect(area.x + area.width).toBeLessThanOrEqual(width)
      expect(area.y + area.height).toBeLessThanOrEqual(height)
    }
  }
})

test('refuses open calls from elsewhere or with wrong arguments', async ({ app, page, data }) => {
  await chest(data)
  await choose(app, data)
  await expect(page.getByRole('menuitem', { name: 'File' })).toBeVisible()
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
        await raw.loadURL('app://baseerah/')
        const invoke = (channel: string, args: string) =>
          attempt(raw, `require('electron').ipcRenderer.invoke('${channel}'${args})`)
        const good = JSON.stringify([path])
        const results = [
          await attempt(other, 'window.baseerah.openFolder()'),
          await invoke('study:open-folder', `, ${good}`),
          await invoke('study:open-dropped', ''),
          await invoke('study:open-dropped', ', []'),
          await invoke('study:open-dropped', `, '/etc'`),
          await invoke('study:open-dropped', `, ['etc']`),
          await invoke('study:open-dropped', ', [1]'),
          await invoke('study:open-dropped', `, ${good}, 1`),
          await invoke('study:open-dropped', `, Array(20001).fill('/x')`),
          await invoke('study:cancel', ', 1'),
          await invoke('study:close', ', 1'),
        ]
        other.destroy()
        raw.destroy()
        return results
      },
      { preload: join(appDir, 'out/preload/index.cjs'), url: elsewhere.url, path: data },
    )
    expect(results).toEqual(Array(11).fill(expect.stringMatching(/: Error: refused$/)))
  } finally {
    elsewhere.close()
  }
})

test('opening and reading files connects nowhere', async ({ userData, data }) => {
  await chest(data)
  const file = join(userData, 'net-log.json')
  const app = await launch(userData, {}, [`--log-net-log=${file}`])
  try {
    const page = await app.firstWindow()
    await openBehind(app, page, data)
    expect((await fetchInstance(page, await firstId(page))).status).toBe(200)
  } finally {
    await app.close()
  }
  const log = JSON.parse(await readFile(file, 'utf8')) as {
    constants: { logEventTypes: Record<string, number> }
    events: { type: number; params?: Record<string, unknown> }[]
  }
  const names = new Map(Object.entries(log.constants.logEventTypes).map(([k, v]) => [v, k]))
  const targets = log.events.flatMap(({ type, params }) => {
    const target = params?.['address'] ?? params?.['host']
    return /CONNECT|HOST_RESOLVER|DNS/.test(names.get(type)!) && target ? [String(target)] : []
  })
  // Chromium's IPv6 route check connects a UDP socket to this address and sends nothing.
  expect(targets.filter((target) => target !== '[2001:4860:4860::8888]:443')).toEqual([])
})
