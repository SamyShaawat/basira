// The network locks and proxies of all sessions: the only ways out of the application.
import { session, type Session } from 'electron'
import { OLLAMA_ADDRESS } from '../core/local-models'
import type { Config } from './config'
import { ownFetch } from './custom'
import { type Fetch, providerOrigins } from './key-test'
import { lock } from './network'

/** Locks every session, before anything is awaited, and gives what each reaches a server with. */
export function lockSessions(config: Config, devUrl: string | undefined) {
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
  const fetchOf =
    (target: Session): Fetch =>
    (url, init) =>
      target.fetch(url, init)
  return {
    server: fetchOf(server),
    providers: fetchOf(providers),
    local: fetchOf(local),
    ownServer,
    /** For what may go through the proxy. */
    async useProxy(proxy: string): Promise<void> {
      for (const target of [server, providers, far])
        await target.setProxy({ mode: 'fixed_servers', proxyRules: `https=${proxy}` })
    },
    nearDirect: () => near.setProxy({ mode: 'direct' }),
    /** Nothing listens there, so the window's session has no way out. */
    closeWindowSession: () =>
      session.defaultSession.setProxy({
        proxyRules: 'http://127.0.0.1:9',
        proxyBypassRules: '<-loopback>',
      }),
  }
}
