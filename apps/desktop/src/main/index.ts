import { app, BrowserWindow, dialog, ipcMain, Menu, shell, utilityProcess } from 'electron'
import { join } from 'node:path'
import iconPng from '../../resources/icon.png?asset'
import indexerPath from '../indexer/index?modulePath'
import { COMPANY_PAGE } from '../core/company'
import { channels } from '../shared/ipc'
import { appOrigin } from './app-path'
import { readConfig, type Config } from './config'
import { exportIpc } from './export-ipc'
import { handle, type Handle, none } from './ipc'
import { appId, writeLauncher } from './launcher'
import { modelIpc } from './model-ipc'
import { studySession } from './open'
import { handleProtocols, registerSchemes } from './protocols'
import { providerIpc } from './provider-ipc'
import { fixedProxy } from './proxy'
import { serverStatus } from './server-status'
import { lockSessions } from './sessions'
import { signInIpc } from './sign-in-ipc'
import { studyIpc } from './study-ipc'
import { appWindow, createWindow, reveal } from './window'

// Chromium may start proxy discovery before either session gets its settings.
app.commandLine.appendSwitch('no-proxy-server')

let proxy: string | undefined
let config: Config
let startError: string | undefined
try {
  config = readConfig(process.env)
  proxy = fixedProxy(process.env)
} catch (error) {
  startError = (error as Error).message
  console.error(startError)
}

const devUrl = app.isPackaged ? undefined : process.env['ELECTRON_RENDERER_URL']
const pageOrigin = devUrl ? new URL(devUrl).origin : appOrigin

// The taskbar groups windows and picks their icon by this id (Windows only).
app.setAppUserModelId(appId)
// `pnpm dev` only: not tests, which run the built files, nor CI.
if (process.platform === 'linux' && devUrl && !process.env['CI'])
  writeLauncher(process.env, iconPng, [process.execPath, app.getAppPath()])

registerSchemes()

const handleOurs: Handle = (channel, valid, handler) =>
  handle(ipcMain, channel, pageOrigin, valid, handler)

// Nothing of the helper reaches a log: its messages could hold names or paths.
const study = studySession(() =>
  utilityProcess.fork(indexerPath, [], { serviceName: 'basira-indexer', stdio: 'ignore' }),
)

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

if (startError !== undefined) {
  const message = startError
  // After "ready": before it, Linux only writes the box to stderr, which an installed app hides.
  void app.whenReady().then(() => {
    dialog.showErrorBox('Basira cannot start', message)
    app.exit(1)
  })
} else if (app.requestSingleInstanceLock()) {
  app.on('second-instance', () => reveal(appWindow()))

  void app.whenReady().then(async () => {
    // The default menu links to external sites.
    Menu.setApplicationMenu(null)
    handleProtocols(join(import.meta.dirname, '../renderer'), study.source)
    studyIpc(handleOurs, study, appWindow)
    exportIpc(handleOurs, appWindow)
    const sessions = lockSessions(config, devUrl)
    if (proxy) await sessions.useProxy(proxy)
    const { provider, own } = providerIpc(handleOurs, sessions.providers, sessions.ownServer)
    await sessions.nearDirect()
    modelIpc(handleOurs, sessions.local, provider, own, appWindow)
    handleOurs(channels.serverStatus, none, () => serverStatus(config.orchestrator, sessions.server))
    const user = signInIpc(handleOurs, {
      config,
      fetch: sessions.server,
      forget: () => study.recent.clear(),
      appWindow,
    })
    // Development needs a way out of the window's session.
    if (!devUrl) await sessions.closeWindowSession()
    // Closing the windows takes the normal quit path.
    handleOurs(channels.exit, none, () =>
      BrowserWindow.getAllWindows().forEach((window) => window.close()),
    )
    // A fixed address: the page cannot make the system open another one.
    handleOurs(channels.openCompanyPage, none, () => shell.openExternal(COMPANY_PAGE))
    createWindow(devUrl)
    // Every key, click, move, wheel and touch in the window counts against the idle lock.
    appWindow()!.webContents.on('input-event', () => user.used())
    // electron-vite stops the app with a signal, also to restart it after a change: in
    // development that does not wait for the question about unsaved measurements.
    if (devUrl) for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(signal, () => app.exit())
  })
} else {
  app.quit()
}
