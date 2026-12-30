import { contextBridge, ipcRenderer, webUtils, type IpcRendererEvent } from 'electron'
import { channels, type Bridge, type LocalDownload } from '../shared/ipc'

// One function per channel. The page never gets ipcRenderer itself.
const bridge: Bridge = {
  serverStatus: () => ipcRenderer.invoke(channels.serverStatus),
  exit: () => ipcRenderer.invoke(channels.exit),
  openFolder: () => ipcRenderer.invoke(channels.openFolder),
  openDropped: async (files) => {
    // A File made by script has no path and is left out.
    const paths = files.map((file) => webUtils.getPathForFile(file)).filter(Boolean)
    return paths.length
      ? ipcRenderer.invoke(channels.openDropped, paths)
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
  providerKeys: () => ipcRenderer.invoke(channels.providerKeys),
  saveKey: (provider, key) => ipcRenderer.invoke(channels.saveKey, provider, key),
  removeKey: (provider) => ipcRenderer.invoke(channels.removeKey, provider),
  testKey: (provider, key) =>
    ipcRenderer.invoke(channels.testKey, provider, ...(key === undefined ? [] : [key])),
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
  exportSummary: (request) => ipcRenderer.invoke(channels.exportSummary, request),
  printSummary: (request) => ipcRenderer.invoke(channels.printSummary, request),
}
contextBridge.exposeInMainWorld('basira', bridge)
