// The user's own Ollama on this PC. What it answers is not trusted, and its own words are never
// shown or logged.
import { cloudName, localName, OLLAMA_ADDRESS } from '../core/local-models'
import type { LocalCheck, LocalDownload, LocalList } from '../shared/ipc'
import type { Fetch } from './key-test'
import { json } from './models'

/** One line of a download's progress, and the layers of one model, at most. */
export const MAX_LINE = 1024 * 1024
const MAX_LAYERS = 1000

const field = (value: unknown, name: string) =>
  (value as Record<string, unknown> | null | undefined)?.[name]
/** Ollama names the server of a model it does not run here. Anything there counts. */
const remote = (value: unknown) => !!(field(value, 'remote_host') || field(value, 'remote_model'))

export function readList(body: unknown): LocalList {
  const entries = field(body, 'models')
  if (!Array.isArray(entries)) return { state: 'error' }
  const models = new Map<string, number>()
  let cloud = 0
  for (const entry of entries) {
    const name = field(entry, 'name')
    const size = field(entry, 'size')
    if (remote(entry) || (typeof name === 'string' && cloudName(name))) cloud++
    else if (localName(name) && Number.isSafeInteger(size) && (size as number) >= 0)
      models.set(name, size as number)
  }
  return { state: 'running', models: [...models].map(([name, size]) => ({ name, size })), cloud }
}

async function* lines(body: ReadableStream<Uint8Array>) {
  const decoder = new TextDecoder()
  let rest = ''
  for await (const chunk of body) {
    const found = (rest + decoder.decode(chunk, { stream: true })).split('\n')
    rest = found.pop()!
    if ([rest, ...found].some((line) => line.length > MAX_LINE)) throw new Error('line too long')
    yield* found
  }
  if (rest) yield rest
}

/** `changed` is told the download's state: at once when it starts or ends, else a few times a second. */
export function ollama(fetch: Fetch, changed: (download: LocalDownload) => void) {
  const ask = (path: string, signal: AbortSignal, body?: object) =>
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

  let download: LocalDownload = null
  let running: AbortController | undefined
  let waiting: NodeJS.Timeout | undefined

  function tell(next: LocalDownload) {
    clearTimeout(waiting)
    waiting = undefined
    changed((download = next))
  }

  /** Returns only when Ollama says the model is there; else throws. */
  async function pull(model: string, signal: AbortSignal) {
    const response = await ask('/api/pull', signal, { model })
    if (!response.ok) throw new Error('refused')
    const layers = new Map<string, { done: number; total: number }>()
    let start: number | undefined
    // What a stopped download had left behind does not count for the speed.
    let before = 0
    for await (const line of lines(response.body!)) {
      if (!line.trim()) continue
      const event: unknown = JSON.parse(line)
      if (field(event, 'error')) throw new Error('failed')
      if (field(event, 'status') === 'success') return
      const digest = field(event, 'digest')
      const total = field(event, 'total')
      const completed = field(event, 'completed') ?? 0
      if (typeof digest !== 'string' || !Number.isSafeInteger(total)) continue
      if (!Number.isSafeInteger(completed)) continue
      const done = Math.max(0, Math.min(completed as number, total as number))
      start ??= Date.now()
      if (!layers.has(digest)) before += done
      layers.set(digest, { done, total: total as number })
      if (layers.size > MAX_LAYERS) throw new Error('too many')
      const sum = { done: 0, total: 0 }
      for (const layer of layers.values()) {
        sum.done += layer.done
        sum.total += layer.total
      }
      const seconds = (Date.now() - start) / 1000
      const speed = seconds ? Math.max(0, sum.done - before) / seconds : 0
      download = { model, state: 'running', ...sum, speed }
      // The latest is sent when the wait is over, so the last one is never lost.
      waiting ??= setTimeout(() => tell(download), 250)
    }
    throw new Error('ended early')
  }

  return {
    async list(): Promise<LocalList> {
      const signal = AbortSignal.timeout(10_000)
      let response: Response | undefined
      try {
        response = await ask('/api/tags', signal)
        if (!response.ok) {
          void response.body?.cancel()
          return { state: 'error' }
        }
        return readList(await json(response))
      } catch {
        // Without an answer it is not running; with one that cannot be read it is something else.
        return { state: !response || signal.aborted ? 'offline' : 'error' }
      }
    },

    async check(name: string): Promise<LocalCheck> {
      if (!localName(name)) return 'error'
      const signal = AbortSignal.timeout(10_000)
      let response: Response | undefined
      try {
        response = await ask('/api/show', signal, { model: name })
        if (!response.ok) {
          void response.body?.cancel()
          return response.status === 404 ? 'missing' : 'error'
        }
        const body = await json(response)
        if (remote(body)) return 'cloud'
        const can = field(body, 'capabilities')
        return Array.isArray(can) && can.includes('vision') ? 'ok' : 'no-images'
      } catch {
        return !response || signal.aborted ? 'offline' : 'error'
      }
    },

    /** One at a time, for as long as it takes. */
    download(model: string): boolean {
      if (running) return false
      const mine = (running = new AbortController())
      tell({ model, state: 'running', done: 0, total: 0, speed: 0 })
      // After a cancel the state belongs to no one, or to the next download.
      const end = (next: LocalDownload) => {
        // Ends the transfer also where the answer was given up half way.
        mine.abort()
        if (running !== mine) return
        running = undefined
        tell(next)
      }
      void pull(model, mine.signal).then(
        () => end(null),
        () => end({ model, state: 'failed' }),
      )
      return true
    },

    /** Ollama keeps the part it has, so a later download goes on from there. */
    cancel(): void {
      running?.abort()
      running = undefined
      tell(null)
    },

    state: () => download,
  }
}
