import { contextBridge, ipcRenderer, webUtils, type IpcRendererEvent } from 'electron'
import { channels, type Bridge } from '../shared/ipc'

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
}
contextBridge.exposeInMainWorld('basira', bridge)
