// The Custom provider: a server the user names, asked by OpenAI's chat completions (ADR 0024). What
// it sends is not trusted, and its own words are never shown or logged.
import type { Session } from 'electron'
import { keyFor, nearby, reachable, readChoice } from '../core/endpoint'
import type { CloudAnswer, KeyTest } from '../shared/ipc'
import type { Message, Options } from './assistant'
import { answered, list, type Step, string } from './cloud'
import type { Fetch } from './key-test'
import { lock } from './network'
import { field } from './stream'

function read(event: unknown): Step {
  if (field(event, 'error')) return { failed: 'error' }
  const choice = list(field(event, 'choices'))[0]
  const text = string(field(field(choice, 'delta'), 'content'))
  switch (field(choice, 'finish_reason')) {
    case undefined:
    case null:
      return { text }
    case 'stop':
      return { text, end: true }
    case 'length':
      return { text, cut: true, end: true }
    case 'content_filter':
      return { failed: 'declined' }
    default:
      return { failed: 'error' }
  }
}

/**
 * The way to the server: a near one is asked through `near`, which is direct, any other through
 * `far`, which has the proxy's rule. Never one for the other, and each lets through only what is
 * being asked.
 */
export function ownFetch(near: Session, far: Session): Fetch {
  // One entry for each request on its way: an answer and a key check can run at once.
  const asking: string[] = []
  for (const [target, direct] of [[near, true], [far, false]] as const)
    lock(target, (url) => reachable(url) && nearby(url) === direct && asking.includes(url.origin))
  return async (address, init) => {
    const url = new URL(address)
    asking.push(url.origin)
    try {
      return await (nearby(url) ? near : far).fetch(address, init)
    } finally {
      // The request has passed the filter: what follows is its answer.
      asking.splice(asking.indexOf(url.origin), 1)
    }
  }
}

/** Every request to the server goes by these rules. */
const send = (fetch: Fetch, url: string, key: string | undefined, init: RequestInit) =>
  fetch(url, {
    ...init,
    headers: { ...init.headers, ...(key && { authorization: `Bearer ${key}` }) },
    // A redirect could name any host, and take the key there.
    redirect: 'error',
    cache: 'no-store',
    credentials: 'omit',
  })

/** Asks for the server's model list, which costs nothing and holds no study data. */
export async function testOwnKey(url: string, key: string | undefined, fetch: Fetch): Promise<KeyTest> {
  if (!key) return 'no-key'
  try {
    const response = await send(fetch, `${url}/models`, key, { signal: AbortSignal.timeout(10_000) })
    void response.body?.cancel()
    const { status } = response
    if (response.ok) return 'works'
    if (status === 401 || status === 403) return 'refused'
    if (status === 404) return 'no-list'
    return status === 429 ? 'limit' : 'error'
  } catch {
    return 'offline'
  }
}

/** `sealed` reads the stored key, which goes only to the server it was saved for. */
export const custom =
  (fetch: Fetch, sealed: () => Promise<string | undefined>) =>
  async (choice: string, messages: Message[], { tokens, ...options }: Options): Promise<CloudAnswer> => {
    const { model, url } = readChoice(choice)!
    const key = keyFor(await sealed(), url)
    const body = {
      model,
      messages: messages.map(({ role, content, images }) => ({
        role,
        content: images?.length
          ? [
              { type: 'text', text: content },
              ...images.map((image) => ({
                type: 'image_url',
                image_url: { url: `data:image/png;base64,${image}` },
              })),
            ]
          : content,
      })),
      max_tokens: tokens,
      stream: true,
    }
    return answered(
      (signal) =>
        send(fetch, `${url}/chat/completions`, key, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
          signal,
        }),
      read,
      options,
    )
  }
