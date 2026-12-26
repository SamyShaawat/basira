import { contextBridge, ipcRenderer } from 'electron'
import { channels, type Bridge } from '../shared/ipc'

// One function per channel. The page never gets ipcRenderer itself.
const bridge: Bridge = { serverStatus: () => ipcRenderer.invoke(channels.serverStatus) }
contextBridge.exposeInMainWorld('baseerah', bridge)
