import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  nativeImage,
  safeStorage,
  session,
  shell,
  utilityProcess,
  type OpenDialogOptions,
} from 'electron'
import { isAbsolute, join } from 'node:path'
import iconIco from '../../resources/icon.ico?asset'
import iconPng from '../../resources/icon.png?asset'
import type { AnalysisRequest } from '../core/analysis'
import type { ChatRequest } from '../core/chat'
import {
  type ExportRequest,
  exportRequest,
  type PrintRequest,
  printRequest,
} from '../core/report'
import type { PlanRequest } from '../core/plan'
import type { SummaryRequest } from '../core/summary'
import { MAX_FILES } from '../core/limits'
import { catalogue, localName, OLLAMA_ADDRESS, OLLAMA_DOWNLOAD } from '../core/local-models'
import { boundKey, keyFor, readChoice } from '../core/endpoint'
import { cloudChoice, keyText, providerIds, type ProviderId, type RemoteId } from '../core/providers'
import indexerPath from '../indexer/index?modulePath'
import type { IndexRequest } from '../indexer/read'
import { channels } from '../shared/ipc'
import { appOrigin } from './app-path'
import { analysisRequest, assistant, chatRequest, planRequest, summaryRequest } from './assistant'
import { cloud } from './cloud'
import { readConfig, type Config } from './config'
import { custom, ownFetch, testOwnKey } from './custom'
import { exportSummary, printSummary } from './export'
import { handle } from './ipc'
import { providerOrigins, testKey } from './key-test'
import { keyStore } from './keys'
import { appId, writeLauncher } from './launcher'
import { modelStore } from './models'
import { lock } from './network'
import { ollama } from './ollama'
import { studySession } from './open'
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

/** The app's window. The one that prints a PDF is never it. */
let main: BrowserWindow | undefined
const appWindow = () => (main?.isDestroyed() ? undefined : main)

// Nothing of the helper reaches a log: its messages could hold names or paths.
const study = studySession(() =>
  utilityProcess.fork(indexerPath, [], { serviceName: 'basira-indexer', stdio: 'ignore' }),
)

function handleStudy(): void {
  const none = (args: unknown[]) => args.length === 0
  let sent = 0
  const progress = (files: number) => {
    // A few updates a second are enough for the eye.
    if (Date.now() - sent < 50) return
    sent = Date.now()
    appWindow()?.webContents.send(channels.progress, files)
  }
  let choosing = false
  // One native dialog at a time.
  const choose = (
    channel: string,
    options: OpenDialogOptions,
    request: (paths: string[]) => IndexRequest,
  ) =>
    handle(ipcMain, channel, pageOrigin, none, async () => {
      if (choosing) return { state: 'cancelled' }
      choosing = true
      try {
        const { canceled, filePaths } = await dialog.showOpenDialog(
          appWindow()!,
          options,
        )
        if (canceled || !filePaths.length) return { state: 'cancelled' }
        return await study.open(request(filePaths), progress)
      } finally {
        choosing = false
      }
    })
  choose(
    channels.openFolder,
    { title: 'Select DICOM folder', properties: ['openDirectory'] },
    (paths) => paths,
  )
  choose(
    channels.openDicomdir,
    { title: 'Select DICOMDIR file', properties: ['openFile'] },
    ([path]) => ({ dicomdir: path! }),
  )
  // The preload made these from dropped File objects; the page cannot name a path.
  handle(
    ipcMain,
    channels.openDropped,
    pageOrigin,
    ([paths, ...rest]) =>
      !rest.length &&
      Array.isArray(paths) &&
      paths.length > 0 &&
      paths.length <= MAX_FILES &&
      paths.every((path) => typeof path === 'string' && isAbsolute(path)),
    (paths) => study.open(paths as string[], progress),
  )
  handle(ipcMain, channels.openSamples, pageOrigin, none, () => study.open('samples', progress))
  handle(ipcMain, channels.cancelOpen, pageOrigin, none, () => study.cancel())
  handle(ipcMain, channels.closeStudy, pageOrigin, none, () => study.close())
  handle(ipcMain, channels.recent, pageOrigin, none, () => study.recent.list())
  handle(ipcMain, channels.clearRecent, pageOrigin, none, () => study.recent.clear())
  // By id only: the page cannot name a path.
  handle(
    ipcMain,
    channels.openRecent,
    pageOrigin,
    ([id, ...rest]) => !rest.length && typeof id === 'string' && !!study.recent.get(id),
    (id) => {
      const { path, kind } = study.recent.get(id as string)!
      return study.open(kind === 'disc' ? { dicomdir: path } : [path], progress)
    },
  )
}

/** Returns what asks a provider for an answer: the key and the exact model stay in main. */
function handleKeys(
  fetch: Parameters<typeof testKey>[2],
  ownServer: Parameters<typeof testKey>[2],
): { provider: ReturnType<typeof cloud>; own: ReturnType<typeof custom> } {
  const keys = keyStore(join(app.getPath('userData'), 'provider-keys.json'), safeStorage)
  const models = modelStore(join(app.getPath('userData'), 'provider-models.json'), keys.get, fetch)
  const known = (id: unknown) => providerIds.includes(id as ProviderId)
  const sealed = () => keys.get('custom')
  /** The key of the Custom provider for the server of this choice. */
  const ownKey = async (choice: unknown) => keyFor(await sealed(), readChoice(choice)!.url)
  handle(
    ipcMain,
    channels.providerKeys,
    pageOrigin,
    // With a choice of the Custom provider: whether the key stored is for its server.
    ([choice, ...rest]) => !rest.length && (choice === undefined || !!readChoice(choice)),
    async (choice) => {
      const list = await keys.list()
      if (choice !== undefined && (await ownKey(choice))) list.keys.push('custom')
      return list
    },
  )
  handle(
    ipcMain,
    channels.saveKey,
    pageOrigin,
    ([id, key, choice, ...rest]) =>
      !rest.length &&
      !!keyText(key) &&
      (id === 'custom' ? !!readChoice(choice) : known(id) && choice === undefined),
    async (id, key, choice) => {
      // The page names the model; which server gets the key is main's own.
      if (id === 'custom')
        return keys.save('custom', boundKey(readChoice(choice)!.url, keyText(key)!))
      const saved = await keys.save(id as ProviderId, keyText(key)!)
      // Not waited for: the window closes at once.
      if (saved !== 'failed') void models.refresh(id as ProviderId, true)
      return saved
    },
  )
  handle(
    ipcMain,
    channels.providerModels,
    pageOrigin,
    ([refresh, ...rest]) => !rest.length && typeof refresh === 'boolean',
    async (refresh) => {
      if (refresh) await Promise.all(providerIds.map((id) => models.refresh(id)))
      return models.current()
    },
  )
  handle(
    ipcMain,
    channels.removeKey,
    pageOrigin,
    ([id, ...rest]) => !rest.length && (id === 'custom' || known(id)),
    (id) => keys.remove(id as RemoteId),
  )
  handle(
    ipcMain,
    channels.testKey,
    pageOrigin,
    ([id, key, choice, ...rest]) =>
      !rest.length &&
      (key === undefined || !!keyText(key)) &&
      (id === 'custom' ? !!readChoice(choice) : known(id) && choice === undefined),
    async (id, key, choice) =>
      id === 'custom'
        ? testOwnKey(readChoice(choice)!.url, keyText(key) ?? (await ownKey(choice)), ownServer)
        : testKey(id as ProviderId, keyText(key) ?? (await keys.get(id as ProviderId)), fetch),
  )
  return { provider: cloud(fetch, keys.get, models.current), own: custom(ownServer, sealed) }
}

function handleModels(
  fetch: Parameters<typeof ollama>[0],
  provider: ReturnType<typeof cloud>,
  own: ReturnType<typeof custom>,
): void {
  const send = (channel: string, value: unknown) =>
    appWindow()?.webContents.send(channel, value)
  const local = ollama(fetch, { changed: (download) => send(channels.localProgress, download) })
  const models = assistant({
    local: local.chat,
    cloud: (id, model, messages, options) =>
      id === 'custom'
        ? own(model, messages, options)
        : provider(id, model, messages, options),
  }, {
    wrote: (text) => send(channels.localTestText, text),
    counted: (written) => send(channels.localAnalyzeText, written),
    answered: (text) => send(channels.localChatText, text),
  })
  const stop = () => {
    models.stopTest()
    models.stopAnalysis()
    models.stopChat()
    models.stopSummary()
    models.stopPlan()
  }
  // A test, an analysis, a chat and a summary end with their page: closed, or loaded again.
  app.on('web-contents-created', (_event, contents) => {
    // Not with the page of a PDF that is being printed.
    if (contents.session !== session.defaultSession) return
    contents.on('did-start-navigation', ({ isMainFrame, isSameDocument }) => {
      if (isMainFrame && !isSameDocument) stop()
    })
    contents.on('destroyed', stop)
  })
  const none = (args: unknown[]) => args.length === 0
  handle(ipcMain, channels.localList, pageOrigin, none, () => local.list())
  handle(
    ipcMain,
    channels.localCheck,
    pageOrigin,
    ([name, ...rest]) => !rest.length && localName(name),
    (name) => local.check(name as string),
  )
  // Only the models Basira names can be downloaded.
  handle(
    ipcMain,
    channels.localDownload,
    pageOrigin,
    ([id, ...rest]) => !rest.length && catalogue.some((model) => model.id === id),
    (id) => local.download(id as string),
  )
  handle(ipcMain, channels.localCancel, pageOrigin, none, () => local.cancel())
  handle(ipcMain, channels.localState, pageOrigin, none, () => local.state())
  // A fixed address: the page cannot make the system open another one.
  handle(ipcMain, channels.localGet, pageOrigin, none, () => shell.openExternal(OLLAMA_DOWNLOAD))
  // The page names the model, and the provider of a cloud one: what is sent is main's own.
  handle(
    ipcMain,
    channels.localTest,
    pageOrigin,
    ([name, ...rest]) =>
      !rest.length
        ? localName(name)
        : rest.length === 1 &&
          (rest[0] === 'custom' ? !!readChoice(name) : cloudChoice(rest[0], name)),
    (name, provider) => models.test(name as string, provider as RemoteId | undefined),
  )
  handle(ipcMain, channels.localStopTest, pageOrigin, none, () => models.stopTest())
  // One picture and the user's notes: the words around them are main's own.
  handle(
    ipcMain,
    channels.localAnalyze,
    pageOrigin,
    ([request, ...rest]) => !rest.length && analysisRequest(request),
    (request) => models.analyze(request as AnalysisRequest),
  )
  handle(ipcMain, channels.localStopAnalyze, pageOrigin, none, () => models.stopAnalysis())
  // The typed questions, their answers and at most one picture: the rules are main's own.
  handle(
    ipcMain,
    channels.localChat,
    pageOrigin,
    ([request, ...rest]) => !rest.length && chatRequest(request),
    (request) => models.answer(request as ChatRequest),
  )
  handle(ipcMain, channels.localStopChat, pageOrigin, none, () => models.stopChat())
  // The notes of an analysis and measurements in a fixed form: the rules are main's own.
  handle(
    ipcMain,
    channels.localSummary,
    pageOrigin,
    ([request, ...rest]) => !rest.length && summaryRequest(request),
    (request) => models.summarize(request as SummaryRequest),
  )
  handle(ipcMain, channels.localStopSummary, pageOrigin, none, () => models.stopSummary())
  // The list of series: the rules are main's own.
  handle(
    ipcMain,
    channels.localPlan,
    pageOrigin,
    ([request, ...rest]) => !rest.length && planRequest(request),
    (request) => models.plan(request as PlanRequest),
  )
  handle(ipcMain, channels.localStopPlan, pageOrigin, none, () => models.stopPlan())
}

function handleExport(): void {
  let exporting = false
  handle(
    ipcMain,
    channels.exportSummary,
    pageOrigin,
    ([request, ...rest]) => !rest.length && exportRequest(request),
    async (request) => {
      // One native dialog at a time.
      if (exporting) return { state: 'cancelled' }
      exporting = true
      try {
        return await exportSummary(appWindow()!, request as ExportRequest)
      } finally {
        exporting = false
      }
    },
  )
  let printing = false
  handle(
    ipcMain,
    channels.printSummary,
    pageOrigin,
    ([request, ...rest]) => !rest.length && printRequest(request),
    async (request) => {
      if (printing) return 'cancelled'
      printing = true
      try {
        return await printSummary(appWindow()!, request as PrintRequest)
      } finally {
        printing = false
      }
    },
  )
}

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
  // And another for the cloud AI providers, which reaches nothing else.
  const providers = session.fromPartition('providers')
  lock(providers, ({ origin }) => providerOrigins.includes(origin))
  // And one for Ollama on this PC. It is never given the proxy.
  const local = session.fromPartition('ollama')
  lock(local, ({ origin }) => origin === OLLAMA_ADDRESS)
  // And two for a server the user names, locked to what is being asked: one for this PC and the
  // own network, never with the proxy, and one for any other https address.
  const near = session.fromPartition('custom')
  const far = session.fromPartition('custom-public')
  const ownServer = ownFetch(near, far)
  for (const target of proxy ? [server, providers, far] : [])
    await target.setProxy({ mode: 'fixed_servers', proxyRules: `https=${proxy}` })
  const { provider, own } = handleKeys((url, init) => providers.fetch(url, init), ownServer)
  await near.setProxy({ mode: 'direct' })
  handleModels((url, init) => local.fetch(url, init), provider, own)
  handle(
    ipcMain,
    channels.serverStatus,
    pageOrigin,
    (args) => args.length === 0,
    () => serverStatus(config.orchestrator, (url, init) => server.fetch(url, init)),
  )
}

/** Brings the window into view. */
function reveal(window: BrowserWindow | undefined): void {
  if (window?.isMinimized()) window.restore()
  window?.focus()
}

function createWindow(): void {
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
  app.on('second-instance', () => reveal(appWindow()))

  void app.whenReady().then(async () => {
    // The default menu links to external sites.
    Menu.setApplicationMenu(null)
    handleProtocols(join(import.meta.dirname, '../renderer'), study.source)
    handleStudy()
    handleExport()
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
    // electron-vite stops the app with a signal, also to restart it after a change: in
    // development that does not wait for the question about unsaved measurements.
    if (devUrl) for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(signal, () => app.exit())
  })
} else {
  app.quit()
}
