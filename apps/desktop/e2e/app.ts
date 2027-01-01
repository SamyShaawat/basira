import { _electron, expect, test as base, type ElectronApplication, type Page } from '@playwright/test'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { keepStart, record, recordStart } from './record'

export { expect }

export const appDir = join(import.meta.dirname, '..')

// Written out, not imported from the app, so a changed text there fails here.
export const NOTICE = 'Non-Diagnostic Viewer — For Educational & Reference Use Only'

/** The environment of a launch: nothing about servers is inherited from the shell. */
export function appEnv(env: Record<string, string> = {}): Record<string, string> {
  const inherited = Object.entries(process.env).filter(
    ([name]) => !/^(https?|all|no)_proxy$/i.test(name) && !name.startsWith('BASIRA_') && name !== 'ELECTRON_RENDERER_URL',
  ) as [string, string][]
  // No session bus: over it a hidden run opens the system's file and print windows on the real desktop.
  return { ...Object.fromEntries(inherited), HTTPS_PROXY: '', DBUS_SESSION_BUS_ADDRESS: 'disabled:', ...env }
}

// Sizes in the tests are for a display at 100 %, whatever the one of this computer is set to.
const sameScale = '--force-device-scale-factor=1'

export const welcome = (page: Page) => page.getByRole('dialog', { name: 'Welcome to Basira' })

// No name resolves, so a broken guard or a stray download reaches nothing outside.
export const offline = '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'

/** The application as it starts, with the welcome dialog if it is due. */
export async function start(userData: string, env?: Record<string, string>, args: string[] = []) {
  const app = await _electron.launch({
    // The owner's keyring is never used: Chromium keeps to its own plain store.
    // `-r` is read only before the app's folder; of two equal switches, the last one counts.
    args: [
      '-r',
      join(import.meta.dirname, 'performance.cjs'),
      appDir,
      `--user-data-dir=${userData}`,
      offline,
      '--password-store=basic',
      sameScale,
      ...args,
    ],
    env: appEnv(env),
    // Without this Playwright adds --no-sandbox on Linux.
    chromiumSandbox: true,
  })
  recordStart(app)
  // Workers share one screen: another's window over this one makes the system move the real pointer
  // out of the page, between the test's own events. Playwright's input does not go that way.
  await app.evaluate(({ app, BrowserWindow }) => {
    BrowserWindow.getAllWindows().forEach((window) => window.setIgnoreMouseEvents(true))
    app.on('browser-window-created', (_event, window) => window.setIgnoreMouseEvents(true))
  })
  // With measurements the page keeps its window open and asks, so close() would wait for ever.
  const close = app.close.bind(app)
  app.close = async () => {
    await app
      .evaluate(({ BrowserWindow }) => {
        for (const { webContents } of BrowserWindow.getAllWindows())
          webContents.on('will-prevent-unload', (event) => event.preventDefault())
      })
      // Gone already.
      .catch(() => {})
    await close()
  }
  return app
}

/** Started, and the welcome dialog closed with "Not now", as most tests need it. */
export async function launch(...given: Parameters<typeof start>) {
  const app = await start(...given)
  // Another address than ours shows a page that is not Basira's.
  if (given[1]?.['ELECTRON_RENDERER_URL']) return app
  try {
    const page = await app.firstWindow()
    // The dialog, if it is due, comes with the menus.
    await expect(page.getByRole('menubar', { includeHidden: true })).toBeAttached()
    const later = welcome(page).getByRole('button', { name: 'Not now' })
    if (await later.count()) await later.click()
    await expect(welcome(page)).toHaveCount(0)
  } catch (error) {
    await keepStart(app, test.info()).catch((lost) => console.error('No record of the start:', lost))
    await app.close()
    throw error
  }
  return app
}

export const test = base.extend<{
  env: Record<string, string>
  userData: string
  data: string
  app: ElectronApplication
  page: Page
}>({
  // Playwright requires a destructuring pattern, even an empty one.
  // eslint-disable-next-line no-empty-pattern
  env: async ({}, use) => use({}),
  // Playwright requires a destructuring pattern, even an empty one.
  // eslint-disable-next-line no-empty-pattern
  userData: async ({}, use) => {
    const userData = await mkdtemp(join(tmpdir(), 'desktop-e2e-'))
    await use(userData)
    // Windows holds files for a moment after the app exits.
    await rm(userData, { recursive: true, force: true, maxRetries: 10 })
  },
  // A folder for the files a test opens.
  // eslint-disable-next-line no-empty-pattern
  data: async ({}, use) => {
    const data = await mkdtemp(join(tmpdir(), 'desktop-e2e-data-'))
    await use(data)
    await rm(data, { recursive: true, force: true, maxRetries: 10 })
  },
  app: async ({ userData, env }, use) => {
    const app = await launch(userData, env)
    await use(app)
    await app.close()
  },
  page: async ({ app }, use, testInfo) => {
    const page = await app.firstWindow()
    // The title is in the head, so it can show before the body exists.
    await page.waitForLoadState('domcontentloaded')
    const keep = await record(app, page)
    await use(page)
    if (testInfo.status !== testInfo.expectedStatus) await keep(testInfo)
  },
})

/** Width, height and zoom: full, the smallest window, and that one zoomed. */
export const SIZES = [
  [1440, 900, 1],
  [1024, 700, 1],
  [1024, 700, 1.5],
] as const

/** The window's content at this size and zoom. */
export async function resize(
  app: ElectronApplication,
  page: Page,
  width: number,
  height: number,
  zoom = 1,
) {
  await app.evaluate(
    ({ BrowserWindow }, [width, height, zoom]) => {
      const window = BrowserWindow.getAllWindows()[0]!
      window.setContentSize(width!, height!)
      window.webContents.setZoomFactor(zoom!)
    },
    [width, height, zoom],
  )
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(Math.round(width / zoom))
  // The height too, which alone may have changed. Zoomed, it can be a pixel off the quotient.
  await page.waitForFunction((height) => Math.abs(innerHeight - height) <= 1, height / zoom)
}

/**
 * Does what ends the application, and waits for the end. The application can be gone before the act
 * returns, so its rejection says nothing: an act that did nothing leaves the application running,
 * and the wait fails.
 */
export async function endsApp(app: ElectronApplication, act: () => Promise<unknown>) {
  const end = app.waitForEvent('close', { timeout: 20_000 })
  await act().catch(() => {})
  await end
}

/** The native dialog cannot be driven: main's call to it is answered here. */
export const choose = (app: ElectronApplication, path: string | null) =>
  app.evaluate(({ dialog }, path) => {
    dialog.showOpenDialog = (async (_window: unknown, options: unknown) => {
      Object.assign(globalThis, { asked: options })
      return { canceled: !path, filePaths: path ? [path] : [] }
    }) as typeof dialog.showOpenDialog
  }, path)

/** The same for the save dialog. */
export const saveAs = (app: ElectronApplication, path: string | null) =>
  app.evaluate(({ dialog }, path) => {
    dialog.showSaveDialog = (async (_window: unknown, options: unknown) => {
      Object.assign(globalThis, { saving: options })
      return { canceled: !path, filePath: path ?? '' }
    }) as typeof dialog.showSaveDialog
  }, path)

/** The samples are generated at each open; slow machines need longer than the default to finish. */
export const prepared = (page: Page) =>
  expect(page.getByText('Loaded 12 images')).toBeVisible({ timeout: 20_000 })

export async function openFolder(app: ElectronApplication, page: Page, path: string | null) {
  await choose(app, path)
  await expect(page.getByRole('menuitem', { name: 'File' })).toBeVisible()
  await page.keyboard.press('Control+o')
}

/** Texts of elements that are not greyed and are below 4.5:1 against the nearest painted background. */
export function lowContrast(): string[] {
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

export const fetchInstance = (page: Page, id: string) =>
  page.evaluate(async (id) => {
    const response = await fetch(`dicom://instance/${id}`)
    return { status: response.status, bytes: [...new Uint8Array(await response.arrayBuffer())] }
  }, id)

export const indexer = (app: ElectronApplication) =>
  app.evaluate(({ app }) =>
    app.getAppMetrics().find((process) => process.name === 'basira-indexer')?.pid,
  )

/** Writes files under a folder, making the folders they need. */
export async function write(root: string, files: Record<string, Buffer | string>): Promise<string> {
  for (const [name, content] of Object.entries(files)) {
    const path = join(root, name)
    await mkdir(join(path, '..'), { recursive: true })
    await writeFile(path, content)
  }
  return root
}

/** A real drop of files from the system on the window. */
export async function drop(page: Page, files: string[]) {
  // A real pointer sends dragover all the time; these are three events. When the image is drawn
  // between them, the element under the pointer changes and Chromium discards the drop.
  await expect(page.getByText('Loading image...')).toHaveCount(0)
  const cdp = await page.context().newCDPSession(page)
  const data = { items: [], files, dragOperationsMask: 1 }
  for (const type of ['dragEnter', 'dragOver', 'drop'] as const)
    await cdp.send('Input.dispatchDragEvent', { type, x: 700, y: 500, data })
  await cdp.detach()
}

/** The addresses a finished run connected to, from the net log it wrote. */
export async function connections(netLog: string): Promise<string[]> {
  const log = JSON.parse(await readFile(netLog, 'utf8')) as {
    constants: { logEventTypes: Record<string, number> }
    events: { type: number; params?: { address?: string; host?: string } }[]
  }
  const names = new Map(Object.entries(log.constants.logEventTypes).map(([k, v]) => [v, k]))
  const targets = log.events.flatMap(({ type, params }) => {
    const target = params?.address ?? params?.host
    return /CONNECT|HOST_RESOLVER|DNS/.test(names.get(type)!) && target ? [String(target)] : []
  })
  // Chromium's IPv6 route check connects a UDP socket to this address and sends nothing.
  return targets.filter((target) => target !== '[2001:4860:4860::8888]:443')
}
