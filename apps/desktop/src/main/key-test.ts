// One request that only checks a key: it costs nothing and holds no study data.
import type { ProviderId } from '../core/providers'
import type { KeyTest } from '../shared/ipc'

type Fetch = (url: string, init: RequestInit) => Promise<Response>

const bearer = (key: string) => ({ authorization: `Bearer ${key}` })

// The key goes in a header, never in the address.
const checks: Record<ProviderId, { url: string; headers: (key: string) => HeadersInit }> = {
  openai: { url: 'https://api.openai.com/v1/models', headers: bearer },
  gemini: {
    url: 'https://generativelanguage.googleapis.com/v1beta/models',
    headers: (key) => ({ 'x-goog-api-key': key }),
  },
  claude: {
    url: 'https://api.anthropic.com/v1/models',
    headers: (key) => ({ ...bearer(key), 'anthropic-version': '2026-10-21' }),
  },
  // Its model list is public: this one describes the key that asks.
  openrouter: { url: 'https://openrouter.ai/api/v1/key', headers: bearer },
}

/** The only origins the providers' session may reach. */
export const providerOrigins = Object.values(checks).map(({ url }) => new URL(url).origin)

export async function testKey(
  id: ProviderId,
  key: string | undefined,
  fetch: Fetch,
): Promise<KeyTest> {
  if (!key) return 'no-key'
  const { url, headers } = checks[id]
  try {
    const response = await fetch(url, {
      headers: headers(key),
      // A redirect could name any host.
      redirect: 'error',
      cache: 'no-store',
      credentials: 'omit',
      signal: AbortSignal.timeout(10_000),
    })
    // Only the status is used; the provider's words are never shown.
    void response.body?.cancel()
    const { status } = response
    if (response.ok) return 'works'
    // Gemini has answered a bad key with 400: the request holds nothing else to be wrong.
    if (status === 401 || status === 403 || (id === 'gemini' && status === 400)) return 'refused'
    // An Anthropic key for a whole organization needs a workspace header, which is not sent.
    if (id === 'claude' && status === 400) return 'workspace'
    return status === 429 ? 'limit' : 'error'
  } catch {
    // Refused, timed out or redirected: all the same to the user.
    return 'offline'
  }
}
