import { contextBridge, ipcRenderer, webUtils, type IpcRendererEvent } from 'electron'
import { channels, type Bridge, type LocalDownload, type SignInState } from '../shared/ipc'

// One function per channel. The page never gets ipcRenderer itself.
const bridge: Bridge = {
  serverStatus: () => ipcRenderer.invoke(channels.serverStatus),
  exit: () => ipcRenderer.invoke(channels.exit),
  openFolder: () => ipcRenderer.invoke(channels.openFolder),
  openDropped: async (files) => {
    // A File made by script has no path and is left out.
    const paths = files.map((file) => webUtils.getPathForFile(file)).filter(Boolean)
    return paths.length
      ? (ipcRenderer.invoke(channels.openDropped, paths) as ReturnType<Bridge['openDropped']>)
      : { state: 'cancelled' }
  },
  openDicomdir: () => ipcRenderer.invoke(channels.openDicomdir),
  openSamples: () => ipcRenderer.invoke(channels.openSamples),
  cancelOpen: () => ipcRenderer.invoke(channels.cancelOpen),
  closeStudy: () => ipcRenderer.invoke(channels.closeStudy),
  recent: () => ipcRenderer.invoke(channels.recent),
  openRecent: (id) => ipcRenderer.invoke(channels.openRecent, id),
  clearRecent: () => ipcRenderer.invoke(channels.clearRecent),
  onProgress: (listener) => {
    const forward = (_event: IpcRendererEvent, files: number) => listener(files)
    ipcRenderer.on(channels.progress, forward)
    return () => void ipcRenderer.removeListener(channels.progress, forward)
  },
  providerKeys: (choice) =>
    ipcRenderer.invoke(channels.providerKeys, ...(choice === undefined ? [] : [choice])),
  saveKey: (provider, key, choice) =>
    ipcRenderer.invoke(channels.saveKey, provider, key, ...(choice === undefined ? [] : [choice])),
  removeKey: (provider) => ipcRenderer.invoke(channels.removeKey, provider),
  testKey: (provider, key, choice) =>
    ipcRenderer.invoke(
      channels.testKey,
      provider,
      // Only 'custom' has a choice, and may have no typed key.
      ...(choice !== undefined ? [key, choice] : key === undefined ? [] : [key]),
    ),
  providerModels: (refresh) => ipcRenderer.invoke(channels.providerModels, refresh),
  localList: () => ipcRenderer.invoke(channels.localList),
  localCheck: (name) => ipcRenderer.invoke(channels.localCheck, name),
  localDownload: (id) => ipcRenderer.invoke(channels.localDownload, id),
  localCancel: () => ipcRenderer.invoke(channels.localCancel),
  localState: () => ipcRenderer.invoke(channels.localState),
  onLocalProgress: (listener) => {
    const forward = (_event: IpcRendererEvent, download: LocalDownload) => listener(download)
    ipcRenderer.on(channels.localProgress, forward)
    return () => void ipcRenderer.removeListener(channels.localProgress, forward)
  },
  localGet: () => ipcRenderer.invoke(channels.localGet),
  localTest: (name, provider) =>
    ipcRenderer.invoke(channels.localTest, name, ...(provider === undefined ? [] : [provider])),
  localStopTest: () => ipcRenderer.invoke(channels.localStopTest),
  onLocalTestText: (listener) => {
    const forward = (_event: IpcRendererEvent, text: string) => listener(text)
    ipcRenderer.on(channels.localTestText, forward)
    return () => void ipcRenderer.removeListener(channels.localTestText, forward)
  },
  localAnalyze: (request) => ipcRenderer.invoke(channels.localAnalyze, request),
  localStopAnalyze: () => ipcRenderer.invoke(channels.localStopAnalyze),
  onLocalAnalyzeText: (listener) => {
    const forward = (_event: IpcRendererEvent, written: number) => listener(written)
    ipcRenderer.on(channels.localAnalyzeText, forward)
    return () => void ipcRenderer.removeListener(channels.localAnalyzeText, forward)
  },
  localChat: (request) => ipcRenderer.invoke(channels.localChat, request),
  localStopChat: () => ipcRenderer.invoke(channels.localStopChat),
  onLocalChatText: (listener) => {
    const forward = (_event: IpcRendererEvent, text: string) => listener(text)
    ipcRenderer.on(channels.localChatText, forward)
    return () => void ipcRenderer.removeListener(channels.localChatText, forward)
  },
  localSummary: (request) => ipcRenderer.invoke(channels.localSummary, request),
  localStopSummary: () => ipcRenderer.invoke(channels.localStopSummary),
  localPlan: (request) => ipcRenderer.invoke(channels.localPlan, request),
  localStopPlan: () => ipcRenderer.invoke(channels.localStopPlan),
  signInState: () => ipcRenderer.invoke(channels.signInState),
  onSignInState: (listener) => {
    const forward = (_event: IpcRendererEvent, state: SignInState) => listener(state)
    ipcRenderer.on(channels.signInChanged, forward)
    return () => void ipcRenderer.removeListener(channels.signInChanged, forward)
  },
  signIn: () => ipcRenderer.invoke(channels.signIn),
  cancelSignIn: () => ipcRenderer.invoke(channels.cancelSignIn),
  reopenSignIn: () => ipcRenderer.invoke(channels.reopenSignIn),
  signOut: () => ipcRenderer.invoke(channels.signOut),
  workSignedOut: () => ipcRenderer.invoke(channels.workSignedOut),
  exportSummary: (request) => ipcRenderer.invoke(channels.exportSummary, request),
  printSummary: (request) => ipcRenderer.invoke(channels.printSummary, request),
  openCompanyPage: () => ipcRenderer.invoke(channels.openCompanyPage),
}
contextBridge.exposeInMainWorld('basira', bridge)
