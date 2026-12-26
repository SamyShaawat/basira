import { app, BrowserWindow, ipcMain, Menu, nativeImage, session } from 'electron'
import { join } from 'node:path'
import iconIco from '../../resources/icon.ico?asset'
import iconPng from '../../resources/icon.png?asset'
import { channels } from '../shared/ipc'
import { appOrigin } from './app-path'
import { readConfig, type Config } from './config'
import { handle } from './ipc'
import { appId, writeLauncher } from './launcher'
import { lock } from './network'
import { handleProtocols, registerSchemes } from './protocols'
import { fixedProxy } from './proxy'
import { serverStatus } from './server-status'

// Chromium may start proxy discovery before either session gets its settings.
app.commandLine.appendSwitch('no-proxy-server')

let proxy: string | undefined
let config: Config
try {
  config = readConfig(process.env)
  proxy = fixedProxy(process.env)
} catch (error) {
  console.error((error as Error).message)
  process.exit(1)
}

const devUrl = app.isPackaged ? undefined : process.env['ELECTRON_RENDERER_URL']
const pageOrigin = devUrl ? new URL(devUrl).origin : appOrigin

// The taskbar groups windows and picks their icon by this id (Windows only).
app.setAppUserModelId(appId)
// `pnpm dev` only: not tests, which run the built files, nor CI.
if (process.platform === 'linux' && devUrl && !process.env['CI'])
  writeLauncher(process.env, iconPng, [process.execPath, app.getAppPath()])

registerSchemes()

async function lockSessions(): Promise<void> {
  // The window's session reaches the app's own schemes and, in development, the dev server
  // and DevTools.
  const dev = devUrl ? new URL(devUrl).host : undefined
  lock(session.defaultSession, ({ protocol, host }) =>
    ['app:', 'dicom:'].includes(protocol) ||
    (!!dev && (protocol === 'devtools:' || (host === dev && ['http:', 'ws:'].includes(protocol)))),
  )

  // Main's own session, held in memory, is the only way to a server.
  const server = session.fromPartition('server')
  // Locked before any await, or a spelling dictionary download can use the proxy first.
  const origins = [config.orchestrator, config.identityProvider].map((url) => url?.origin)
  lock(server, ({ origin }) => origins.includes(origin))
  if (proxy) await server.setProxy({ mode: 'fixed_servers', proxyRules: `https=${proxy}` })
  handle(
    ipcMain,
    channels.serverStatus,
    pageOrigin,
    (args) => args.length === 0,
    () => serverStatus(config.orchestrator, (url, init) => server.fetch(url, init)),
  )
}

function createWindow(): void {
  // Shown at once: without a GPU, ready-to-show may never fire.
  const window = new BrowserWindow({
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
  })

  void window.loadURL(devUrl ?? `${appOrigin}/`)
}

app.on('web-contents-created', (_event, contents) => {
  // WebRTC goes past the request filter. No UDP here; TCP ends at the dead proxy below.
  contents.setWebRTCIPHandlingPolicy('disable_non_proxied_udp')
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  // A reload of the current page is allowed (dev server); anything else is not.
  contents.on('will-navigate', (event) => {
    if (event.url !== contents.getURL()) event.preventDefault()
  })
  contents.on('will-redirect', (event) => event.preventDefault())
})

app.on('window-all-closed', () => app.quit())

if (app.requestSingleInstanceLock()) {
  app.on('second-instance', () => {
    const [window] = BrowserWindow.getAllWindows()
    if (window?.isMinimized()) window.restore()
    window?.focus()
  })

  void app.whenReady().then(async () => {
    // The default menu links to external sites.
    Menu.setApplicationMenu(null)
    handleProtocols(join(import.meta.dirname, '../renderer'))
    await lockSessions()
    // Nothing listens there, so the window's session has no way out. Development needs one.
    if (!devUrl)
      await session.defaultSession.setProxy({
        proxyRules: 'http://127.0.0.1:9',
        proxyBypassRules: '<-loopback>',
      })
    // Closing the windows takes the normal quit path.
    handle(
      ipcMain,
      channels.exit,
      pageOrigin,
      (args) => args.length === 0,
      () => BrowserWindow.getAllWindows().forEach((window) => window.close()),
    )
    createWindow()
  })
} else {
  app.quit()
}
