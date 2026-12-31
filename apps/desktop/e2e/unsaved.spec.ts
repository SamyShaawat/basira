// The question before measurements are lost: every way there, and what each answer does.
import type { ElectronApplication, Page } from '@playwright/test'
import { join } from 'node:path'
import { choose, drop, expect, launch, lowContrast, prepared, test, write } from './app'
import {
  area,
  canvas,
  draw,
  fitted,
  labels,
  lines,
  moveTo,
  open,
  playback,
  series,
  slices,
  tool,
} from './drawing'
import { serve } from './servers'

const question = (page: Page) => page.getByRole('dialog', { name: 'Unsaved work' })
const answer = (page: Page, name: string) =>
  question(page).getByRole('button', { name, exact: true })
const cancel = (page: Page) => answer(page, 'Cancel').click()
const discard = (page: Page) => answer(page, 'Discard and continue').click()
const text = (count: number) =>
  `This study has ${count === 1 ? '1 measurement. It is' : `${count} measurements. They are`} not saved and will be lost.`
const item = (page: Page, name: string) => page.getByRole('menuitem', { name, exact: true })
const drawnAgain = (page: Page) => expect(playback(page).locator('.window')).toHaveText(/^W /)

async function menu(page: Page, name: string, entry: string) {
  await item(page, name).click()
  await item(page, entry).click()
}
async function openButton(page: Page, entry: string) {
  await page.getByRole('button', { name: 'Open', exact: true }).click()
  await item(page, entry).click()
}
async function startPage(page: Page, card: string | RegExp) {
  await menu(page, 'View', 'Start page')
  await page.getByRole('button', { name: card }).click()
}
/** Back to the study, where an action was started from the start page. */
async function back(page: Page) {
  const button = page.getByRole('button', { name: 'Return to the open study' })
  if (await button.isVisible()) await button.click()
  await drawnAgain(page)
}

/** One length at row `y` of the image on the screen. */
async function measure(page: Page, y = 16) {
  await drawnAgain(page)
  await page.keyboard.press('m')
  await expect(tool(page, 'Measure')).toHaveAttribute('aria-pressed', 'true')
  await page.evaluate(() => new Promise(requestAnimationFrame))
  const place = await fitted(page)
  const before = await labels(page).count()
  await draw(page, canvas(place, 8, y), canvas(place, 40, y))
  await expect(labels(page)).toHaveCount(before + 1)
}

/** What the native file dialog was asked for since the last call. */
const chosen = (app: ElectronApplication) =>
  app.evaluate(() => {
    const global = globalThis as { asked?: { title?: string } }
    const title = global.asked?.title
    delete global.asked
    return title
  })
const folderTitle = 'Select DICOM folder'
const dicomdirTitle = 'Select DICOMDIR file'

/** Asks the window to close, as its close button does. */
const closeWindow = (app: ElectronApplication) =>
  app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.close())
const windows = (app: ElectronApplication) =>
  app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)
const ended = (app: ElectronApplication) => app.waitForEvent('close', { timeout: 20_000 })

/** The native dialog stays open until `release` gives it a folder. */
const hold = (app: ElectronApplication) =>
  app.evaluate(({ dialog }) => {
    dialog.showOpenDialog = (() =>
      new Promise((resolve) =>
        Object.assign(globalThis, {
          release: (path: string) => resolve({ canceled: false, filePaths: [path] }),
        }),
      )) as typeof dialog.showOpenDialog
  })

type Way = {
  name: string
  run: (page: Page, data: string) => Promise<void>
  /** The action was done: its file dialog was asked for, or what it shows is there. */
  done: (app: ElectronApplication, page: Page) => Promise<unknown>
}
/** The name of a folder with two images, opened before, which drop and recent open. */
const OTHER = 'other'
const otherIn = (data: string) => join(data, OTHER)
const asks = (title: string) => async (app: ElectronApplication) =>
  expect.poll(() => chosen(app)).toBe(title)
const closed = async (_app: ElectronApplication, page: Page) =>
  expect(page.getByText('No study open')).toBeVisible()
const samples = async (_app: ElectronApplication, page: Page) => prepared(page)
/** The other folder's study came in place of the one with one image. */
const replaced = async (_app: ElectronApplication, page: Page) => {
  await expect(page.getByText('Loaded 2 images')).toBeVisible()
  await drawnAgain(page)
  await expect(lines(page)).toHaveCount(0)
}
const ways: Way[] = [
  { name: 'File > Close study', run: (page) => menu(page, 'File', 'Close study'), done: closed },
  { name: 'Ctrl+W', run: (page) => page.keyboard.press('Control+w'), done: closed },
  { name: 'File > Open folder', run: (page) => menu(page, 'File', 'Open folder...'), done: asks(folderTitle) },
  { name: 'Ctrl+O', run: (page) => page.keyboard.press('Control+o'), done: asks(folderTitle) },
  { name: 'Open button, folder', run: (page) => openButton(page, 'Open folder...'), done: asks(folderTitle) },
  { name: 'start page, folder', run: (page) => startPage(page, /^Open a folder/), done: asks(folderTitle) },
  { name: 'File > Open DICOMDIR', run: (page) => menu(page, 'File', 'Open DICOMDIR...'), done: asks(dicomdirTitle) },
  { name: 'Ctrl+Shift+O', run: (page) => page.keyboard.press('Control+Shift+O'), done: asks(dicomdirTitle) },
  { name: 'Open button, DICOMDIR', run: (page) => openButton(page, 'Open DICOMDIR...'), done: asks(dicomdirTitle) },
  { name: 'start page, DICOMDIR', run: (page) => startPage(page, /^Open a DICOMDIR/), done: asks(dicomdirTitle) },
  { name: 'File > Open sample study', run: (page) => menu(page, 'File', 'Open sample study'), done: samples },
  { name: 'Help > Open sample study', run: (page) => menu(page, 'Help', 'Open sample study'), done: samples },
  { name: 'Open button, samples', run: (page) => openButton(page, 'Open sample study'), done: samples },
  { name: 'start page, sample card', run: (page) => startPage(page, /^Try the sample studies/), done: samples },
  { name: 'start page, banner button', run: (page) => startPage(page, 'Open the sample study'), done: samples },
  {
    name: 'File > Open recent',
    run: async (page) => {
      await menu(page, 'File', 'Open recent')
      await item(page, OTHER).click()
    },
    done: replaced,
  },
  {
    name: 'Open button, recent',
    run: async (page) => {
      await openButton(page, 'Open recent')
      await item(page, OTHER).click()
    },
    done: replaced,
  },
  { name: 'a drop', run: (page, data) => drop(page, [join(otherIn(data), 's0'), join(otherIn(data), 's1')]), done: replaced },
]

for (const { name, run, done } of ways)
  test(`asks before ${name}, only with measurements`, async ({ app, page, data }) => {
    /** Opens a folder, and waits until its study is the open one. */
    const study = async (folder: string, files: Record<string, Buffer>, images: number) => {
      await open(app, page, join(data, folder), files)
      await expect(page.getByText(`Loaded ${images} image${images === 1 ? '' : 's'}`)).toBeVisible()
    }
    const first = () => study('first', { a: series(1, {}) }, 1)
    if (done === replaced) await study(OTHER, slices(2), 2)
    await first()
    await choose(app, null)
    await chosen(app)

    // Nothing to lose: it happens at once.
    await run(page, data)
    await done(app, page)
    await expect(question(page)).toHaveCount(0)

    // The first study again for the actions that replaced or closed it.
    if (done === closed || done === samples || done === replaced) await first()
    else await back(page)
    await choose(app, null)
    await chosen(app)
    await measure(page)
    await run(page, data)
    await expect(question(page)).toBeVisible()
    await expect(question(page)).toContainText(text(1))
    // Nothing has started: no file dialog, no reading.
    expect(await chosen(app)).toBeUndefined()
    await expect(page.getByRole('dialog')).toHaveCount(1)
    await cancel(page)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    expect(await chosen(app)).toBeUndefined()
    await back(page)
    await expect(lines(page)).toHaveCount(1)

    await run(page, data)
    await discard(page)
    await done(app, page)
    await expect(question(page)).toHaveCount(0)
  })

test('counts all images, and keeps everything at Cancel, Escape and the close button', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, data, slices(2))
  await choose(app, null)
  await chosen(app)
  await measure(page, 16)
  await page.keyboard.press('ArrowDown')
  await expect(playback(page)).toContainText('Image 2 of 2')
  await expect(lines(page)).toHaveCount(0)
  await measure(page, 24)
  await measure(page, 40)
  const values = await labels(page).allTextContents()
  await area(page).focus()

  const escape = () => page.keyboard.press('Escape')
  const cross = () => question(page).getByRole('button', { name: 'Close dialog' }).click()
  for (const close of [() => cancel(page), escape, cross]) {
    await page.keyboard.press('Control+w')
    await expect(question(page)).toContainText(text(3))
    await expect(answer(page, 'Cancel')).toBeFocused()
    await expect(question(page).locator('.dialog-actions button')).toHaveText([
      'Cancel',
      'Discard and continue',
    ])
    await close()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(area(page)).toBeFocused()
    await expect(playback(page)).toContainText('Image 2 of 2')
    await expect(tool(page, 'Measure')).toHaveAttribute('aria-pressed', 'true')
    await expect(labels(page)).toHaveText(values)
    await expect(page.locator('.study')).toHaveText('Unnamed study')
  }
  expect(await chosen(app)).toBeUndefined()

  // From a menu the focus goes back to its button.
  await menu(page, 'File', 'Close study')
  await expect(answer(page, 'Cancel')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(item(page, 'File')).toBeFocused()

  // What is there now counts, not what was done.
  await page.keyboard.press('Control+z')
  await page.keyboard.press('Control+w')
  await expect(question(page)).toContainText(text(2))
  await escape()
  await page.keyboard.press('Control+z')
  await page.keyboard.press('Control+w')
  await expect(question(page)).toContainText(text(1))
  await escape()

  // Cleared: nothing to lose, although it can be undone.
  await area(page).focus()
  await page.keyboard.press('ArrowUp')
  await expect(playback(page)).toContainText('Image 1 of 2')
  await expect(lines(page)).toHaveCount(1)
  await tool(page, 'Clear').click()
  await expect(lines(page)).toHaveCount(0)
  await page.keyboard.press('Control+w')
  await expect(page.getByText('No study open')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('does not count a drawing that is not finished', async ({ app, page, data }) => {
  await open(app, page, data, { a: series(1, {}) })
  const half = async () => {
    await page.keyboard.press('a')
    await expect(tool(page, 'Angle')).toHaveAttribute('aria-pressed', 'true')
    const place = await fitted(page)
    for (const at of [[50, 44], [20, 52]] as [number, number][]) {
      await moveTo(page, canvas(place, ...at))
      await page.mouse.down()
      await page.mouse.up()
    }
    await moveTo(page, canvas(place, 52, 60))
  }
  await measure(page)
  await half()
  await expect(lines(page)).toHaveCount(3)
  await page.keyboard.press('Control+w')
  await expect(question(page)).toContainText(text(1))
  await cancel(page)

  await tool(page, 'Clear').click()
  await expect(lines(page)).toHaveCount(0)
  await half()
  await expect(lines(page)).toHaveCount(2)
  // A line after its first click is not counted either.
  await page.keyboard.press('m')
  const place = await fitted(page)
  await moveTo(page, canvas(place, 8, 16))
  await page.mouse.down()
  await page.mouse.up()
  await moveTo(page, canvas(place, 48, 46))
  await expect(lines(page)).toHaveCount(1)
  await page.keyboard.press('Control+w')
  await expect(page.getByText('No study open')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('keeps the measurements when the open is cancelled or fails after Discard', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, join(data, 'study'), { a: series(1, {}) })
  await measure(page)
  const empty = await write(join(data, 'empty'), { 'notes.txt': 'not an image' })
  const ask = async () => {
    await page.keyboard.press('Control+o')
    await expect(question(page)).toContainText(text(1))
  }

  await choose(app, null)
  await chosen(app)
  await ask()
  await discard(page)
  await asks(folderTitle)(app)
  await expect(lines(page)).toHaveCount(1)

  await choose(app, empty)
  await ask()
  await discard(page)
  await page.getByRole('dialog', { name: 'No DICOM Files' }).getByRole('button', { name: 'Close', exact: true }).click()
  await expect(lines(page)).toHaveCount(1)
  await ask()
  await cancel(page)

  // The window is still asked for too.
  await closeWindow(app)
  await expect(question(page)).toContainText(text(1))
})

const quits = [
  { name: 'the close button of the window', run: (app: ElectronApplication) => closeWindow(app) },
  {
    name: 'a quit of the application',
    run: (app: ElectronApplication) => app.evaluate(({ app }) => app.quit()),
  },
  {
    name: 'File > Exit',
    run: (_app: ElectronApplication, page: Page) => menu(page, 'File', 'Exit'),
  },
  {
    name: 'Ctrl+Q',
    run: (_app: ElectronApplication, page: Page) => page.keyboard.press('Control+q'),
  },
]

for (const { name, run } of quits) {
  test(`ends at once at ${name} without measurements`, async ({ app, page, data }) => {
    await open(app, page, data, { a: series(1, {}) })
    const end = ended(app)
    // The application can be gone before the call returns.
    await run(app, page).catch(() => {})
    await end
  })

  test(`asks at ${name}, and ends only after Discard`, async ({ app, page, data }) => {
    await open(app, page, data, { a: series(1, {}) })
    await measure(page)
    await run(app, page)
    await expect(question(page)).toContainText(text(1))
    await expect(answer(page, 'Cancel')).toBeFocused()
    await cancel(page)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(lines(page)).toHaveCount(1)
    expect(await windows(app)).toBe(1)

    await run(app, page)
    const end = ended(app)
    // The application can be gone before the click returns; without the click it would not end.
    await discard(page).catch(() => {})
    await end
  })
}

// Chromium asks at the first signal only: the next one ends the process.
for (const { name, second } of [
  { name: 'ends after Discard', second: false },
  { name: 'ends at a second signal', second: true },
])
  test(`asks at a signal to end, and ${name}`, async ({ app, page, data }) => {
    test.skip(process.platform === 'win32', 'No signals on Windows')
    await open(app, page, data, { a: series(1, {}) })
    await measure(page)
    app.process().kill('SIGTERM')
    await expect(question(page)).toContainText(text(1))
    const end = ended(app)
    if (second) app.process().kill('SIGTERM')
    // Gone, perhaps, before the click returns.
    else await discard(page).catch(() => {})
    await end
  })

test('shows a minimised window for the question', async ({ app, page, data }) => {
  await open(app, page, data, { a: series(1, {}) })
  await measure(page)
  // A virtual screen has no window manager, so the minimised window is stubbed.
  await app.evaluate(({ BrowserWindow }) => {
    const [window] = BrowserWindow.getAllWindows()
    const calls: string[] = []
    Object.assign(globalThis, { calls })
    window!.isMinimized = () => true
    window!.restore = () => void calls.push('restore')
    window!.focus = () => void calls.push('focus')
  })
  await closeWindow(app)
  await expect(question(page)).toBeVisible()
  await expect
    .poll(() => app.evaluate(() => (globalThis as unknown as { calls: string[] }).calls))
    .toEqual(['restore', 'focus'])
})

test('keeps one question while it is open, and nothing else is taken', async ({
  app,
  page,
  data,
}) => {
  await open(app, page, join(data, 'study'), slices(2))
  await choose(app, null)
  await chosen(app)
  await measure(page)
  await closeWindow(app)
  await expect(question(page)).toBeVisible()
  await closeWindow(app)
  await drop(page, [await write(join(data, 'other'), { b: series(2, {}) })])
  for (const key of ['Control+o', 'Control+w', 'Control+q', 'Control+Comma', 'Alt+f', 'p', 'ArrowDown'])
    await page.keyboard.press(key)
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await expect(page.getByRole('menu')).toHaveCount(0)
  await cancel(page)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await windows(app)).toBe(1)
  expect(await chosen(app)).toBeUndefined()
  await expect(tool(page, 'Measure')).toHaveAttribute('aria-pressed', 'true')
  await expect(playback(page)).toContainText('Image 1 of 2')
  await expect(lines(page)).toHaveCount(1)

  // The close button was pressed during an opening question: the question stays that one.
  await page.keyboard.press('Control+w')
  await closeWindow(app)
  await discard(page)
  await expect(page.getByText('No study open')).toBeVisible()
  expect(await windows(app)).toBe(1)
})

test('lies over the Settings window and gives the focus back', async ({ app, page, data }) => {
  await open(app, page, data, { a: series(1, {}) })
  await measure(page)
  await page.keyboard.press('Control+Comma')
  const settings = page.getByRole('dialog', { name: 'Settings' })
  const tab = settings.getByRole('tab', { name: 'AI providers' })
  await expect(tab).toBeFocused()

  await closeWindow(app)
  await expect(answer(page, 'Cancel')).toBeFocused()
  // Escape closes the question only.
  await page.keyboard.press('Escape')
  await expect(question(page)).toHaveCount(0)
  await expect(tab).toBeFocused()

  // Over the second window of the custom models too, which keeps what was typed.
  await settings.getByRole('checkbox', { name: 'Show advanced settings' }).check()
  await settings.getByRole('tab', { name: 'Custom models' }).click()
  await settings.getByRole('button', { name: 'Add custom model' }).click()
  const second = page.getByRole('dialog', { name: 'Add custom model' })
  const name = second.getByLabel('Display name:')
  const id = second.getByLabel('Model ID:')
  await name.fill('My model')
  await id.fill('my-model-1')
  for (const keep of [() => cancel(page), () => page.keyboard.press('Escape')]) {
    await closeWindow(app)
    await expect(answer(page, 'Cancel')).toBeFocused()
    await keep()
    await expect(question(page)).toHaveCount(0)
    await expect(second).toBeVisible()
    await expect(name).toHaveValue('My model')
    await expect(id).toHaveValue('my-model-1')
    await expect(id).toBeFocused()
  }

  await closeWindow(app)
  const end = ended(app)
  await discard(page)
  await end
})

test('lies over the progress of a reading', async ({ app, page, data }) => {
  await open(app, page, data, { a: series(1, {}) })
  await measure(page)
  // A reading that lasts until the test ends it.
  await app.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('study:open-samples')
    ipcMain.handle(
      'study:open-samples',
      () =>
        new Promise((resolve) =>
          Object.assign(globalThis, { release: () => resolve({ state: 'cancelled' }) }),
        ),
    )
  })
  await menu(page, 'Help', 'Open sample study')
  await discard(page)
  const progress = page.getByRole('dialog', { name: 'Sample studies' })
  await expect(progress).toBeVisible()
  // While it runs nothing else is opened, so there is nothing to ask.
  await drop(page, [join(data, 'a')])
  await expect(page.getByRole('dialog')).toHaveCount(1)

  await closeWindow(app)
  await expect(answer(page, 'Cancel')).toBeFocused()
  await cancel(page)
  await expect(progress.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await app.evaluate(() => (globalThis as unknown as { release: () => void }).release())
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(lines(page)).toHaveCount(1)
})

test('takes the question away when the reading has replaced the study', async ({
  app,
  page,
  data,
}) => {
  const other = await write(join(data, OTHER), slices(2))
  await open(app, page, join(data, 'first'), { a: series(1, {}) })
  await measure(page)
  await hold(app)
  await page.keyboard.press('Control+o')
  await discard(page)
  await closeWindow(app)
  await expect(question(page)).toBeVisible()

  await app.evaluate((_, path) => (globalThis as unknown as { release: (p: string) => void }).release(path), other)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await replaced(app, page)
  await expect(area(page)).toBeFocused()
  expect(await windows(app)).toBe(1)
})

test('is readable in both themes', async ({ app, page, data }) => {
  await open(app, page, data, { a: series(1, {}) })
  await measure(page)
  for (const theme of ['light', 'dark']) {
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await page.keyboard.press('Control+w')
    await expect(question(page)).toBeVisible()
    expect(await page.evaluate(lowContrast), theme).toEqual([])
    await cancel(page)
    await page.keyboard.press('Control+Shift+L')
  }
})

for (const { name, stop } of [
  {
    name: 'hangs',
    stop: (app: ElectronApplication) =>
      app.evaluate(async ({ BrowserWindow }) => {
        const { webContents } = BrowserWindow.getAllWindows()[0]!
        // The loop starts right after the message: from then on the page answers nothing.
        const stuck = new Promise((resolve) => webContents.once('console-message', resolve))
        void webContents.executeJavaScript("setTimeout(() => { console.log('stuck'); for (;;); })")
        await stuck
      }),
  },
  {
    name: 'has crashed',
    stop: (app: ElectronApplication) =>
      app.evaluate(async ({ BrowserWindow }) => {
        const { webContents } = BrowserWindow.getAllWindows()[0]!
        const gone = new Promise((resolve) => webContents.once('render-process-gone', resolve))
        // Not forcefullyCrashRenderer(): on a CI runner 'render-process-gone' did not come within 30 s
        // of it (docs/slices/M3-7b-unsaved-question.md).
        process.kill(webContents.getOSProcessId(), 'SIGKILL')
        await gone
      }),
  },
])
  test(`closes a window whose page ${name}, despite measurements`, async ({ app, page, data }) => {
    await open(app, page, data, { a: series(1, {}) })
    await measure(page)
    await stop(app)
    const end = ended(app)
    await closeWindow(app).catch(() => {})
    await end
  })

// Only a close that waits for the page ends a hung window; the event is sent by hand here.
test('keeps the window when the page stops answering after Cancel', async ({ app, page, data }) => {
  await open(app, page, data, { a: series(1, {}) })
  await measure(page)
  await closeWindow(app)
  await cancel(page)
  await app.evaluate(({ BrowserWindow }) => void BrowserWindow.getAllWindows()[0]!.emit('unresponsive'))
  expect(await windows(app)).toBe(1)
  await expect(lines(page)).toHaveCount(1)
})

test('ends at a signal in development, where the dev server restarts it', async ({ userData }) => {
  test.skip(process.platform === 'win32', 'No signals on Windows')
  // A page that holds its window as the one with measurements does.
  const server = await serve((_request, response) => {
    response.setHeader('content-type', 'text/html')
    response.end(
      '<!doctype html><title>held</title><body>held<script>onbeforeunload = (e) => e.preventDefault()</script>',
    )
  })
  const app = await launch(userData, { ELECTRON_RENDERER_URL: server.url, CI: 'true' })
  try {
    const page = await app.firstWindow()
    // The page may hold its window only after a press.
    await page.getByText('held').click()
    await closeWindow(app)
    expect(await windows(app)).toBe(1)
    const end = ended(app)
    app.process().kill('SIGTERM')
    await end
  } finally {
    await app.close()
    server.close()
  }
})
