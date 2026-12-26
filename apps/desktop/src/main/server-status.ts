import type { components } from 'contracts'
import type { ServerStatus } from '../shared/ipc'

type Fetch = (url: string, init: RequestInit) => Promise<Response>

export async function serverStatus(server: URL | undefined, fetch: Fetch): Promise<ServerStatus> {
  if (!server) return { state: 'not-configured' }
  const url = new URL(server)
  url.pathname = url.pathname.replace(/\/?$/, '/health')
  try {
    // A redirect could name any host.
    const response = await fetch(url.href, {
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    })
    if (response.ok) {
      const body = (await response.json()) as Partial<components['schemas']['Health']>
      if (body.status === 'ok' && typeof body.version === 'string' && body.version.length <= 64)
        return { state: 'ok', version: body.version }
    }
  } catch {
    // Refused, timed out, redirected or not JSON: all the same to the user.
  }
  return { state: 'unreachable' }
}
