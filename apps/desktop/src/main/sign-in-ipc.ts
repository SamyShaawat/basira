// The channels of sign-in. The page gets the state, the name and the roles, never a token.
import { type BrowserWindow, shell } from 'electron'
import { channels } from '../shared/ipc'
import { account } from './account'
import type { Config } from './config'
import { type Handle, none } from './ipc'
import type { Fetch } from './server-fetch'

type Dependencies = {
  config: Config
  fetch: Fetch
  forget: () => void
  appWindow: () => BrowserWindow | undefined
}

export function signInIpc(handle: Handle, { config, fetch, forget, appWindow }: Dependencies) {
  const { orchestrator, identityProvider: issuer } = config
  const user = account({
    servers: orchestrator && issuer ? { fetch, issuer, orchestrator } : undefined,
    browse: (url) => shell.openExternal(url),
    forget,
    changed: (state) => appWindow()?.webContents.send(channels.signInChanged, state),
  })
  handle(channels.signInState, none, () => user.state())
  handle(channels.signIn, none, () => user.signIn())
  handle(channels.cancelSignIn, none, () => user.cancel())
  handle(channels.reopenSignIn, none, () => user.reopen())
  handle(channels.signOut, none, () => user.signOut())
  handle(channels.workSignedOut, none, () => user.workSignedOut())
  return user
}
