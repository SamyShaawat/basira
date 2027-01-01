// The application's window.
import { BrowserWindow, nativeImage } from 'electron'
import { join } from 'node:path'
import iconIco from '../../resources/icon.ico?asset'
import iconPng from '../../resources/icon.png?asset'
import { appOrigin } from './app-path'

/** The app's window. The one that prints a PDF is never it. */
let main: BrowserWindow | undefined
export const appWindow = () => (main?.isDestroyed() ? undefined : main)

/** Brings the window into view. */
export function reveal(window: BrowserWindow | undefined): void {
  if (window?.isMinimized()) window.restore()
  window?.focus()
}

export function createWindow(devUrl: string | undefined): void {
  // Shown at once: without a GPU, ready-to-show may never fire.
  const window = (main = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    // Windows and X11. Wayland ignores it and reads the .desktop file.
    // On X11, 256 pixels and more arrived as an empty icon, so 128.
    icon:
      process.platform === 'win32' ? iconIco : nativeImage.createFromPath(iconPng).resize({ width: 128 }),
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      spellcheck: false,
      preload: join(import.meta.dirname, '../preload/index.cjs'),
    },
  }))

  // With measurements the page decides whether the window closes. A page that hangs cannot
  // answer, and Electron then keeps the window: it is ended here.
  let closing = false
  window.on('close', () => (closing = true))
  window.webContents.on('will-prevent-unload', () => {
    closing = false
    // The page asks before it lets go: a minimised window would hide the question.
    reveal(window)
  })
  window.on('unresponsive', () => closing && window.destroy())

  // For app://basira/ Electron builds a Request, and Node then loads its fetch code. That load can
  // throw (#383): the page fails and the window stays empty. Another try loads the code anew.
  const load = () => void window.loadURL(devUrl ?? `${appOrigin}/`)
  let retries = 3
  window.webContents.on('did-fail-load', (_event, code, _description, _url, isMainFrame) => {
    // -3, ERR_ABORTED: another load took its place.
    if (isMainFrame && code !== -3 && retries-- > 0) load()
  })
  load()
}
