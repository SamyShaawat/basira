import { contextBridge, ipcRenderer } from 'electron'
import { channels, type Bridge } from '../shared/ipc'

// One function per channel. The page never gets ipcRenderer itself.
const bridge: Bridge = {
  serverStatus: () => ipcRenderer.invoke(channels.serverStatus),
  exit: () => ipcRenderer.invoke(channels.exit),
}
contextBridge.exposeInMainWorld('baseerah', bridge)
