// What every request to the user's own Ollama goes by.
import { OLLAMA_ADDRESS } from '../core/local-models'
import type { Fetch } from './key-test'
import { field } from './stream'

/** Ollama names the server of a model it does not run here. Anything there counts. */
export const remote = (value: unknown) =>
  !!(field(value, 'remote_host') || field(value, 'remote_model'))

export type Ask = ReturnType<typeof asker>

export const asker = (fetch: Fetch) => (path: string, signal: AbortSignal, body?: object) =>
  fetch(`${OLLAMA_ADDRESS}${path}`, {
    ...(body && {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
    // A redirect could name any host.
    redirect: 'error',
    cache: 'no-store',
    credentials: 'omit',
    signal,
  })
