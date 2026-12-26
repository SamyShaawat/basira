// What main, preload and renderer agree on. No Electron or Node here.
export const channels = { serverStatus: 'server:status', exit: 'app:exit' } as const

export type ServerStatus =
  | { state: 'ok'; version: string }
  | { state: 'unreachable' }
  | { state: 'not-configured' }

export type Bridge = { serverStatus(): Promise<ServerStatus>; exit(): Promise<void> }
