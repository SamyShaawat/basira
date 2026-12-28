// The user's own Ollama on this PC. What it answers is not trusted, and its own words are never
// shown or logged.
import { cloudName, localName, OLLAMA_ADDRESS } from '../core/local-models'
import type { LocalCheck, LocalDownload, LocalList, LocalTest } from '../shared/ipc'
import type { Fetch } from './key-test'
import { json } from './models'

/** One line of a download's progress, and the layers of one model, at most. */
export const MAX_LINE = 1024 * 1024
const MAX_LAYERS = 1000
/** An answer of a model, in characters. A longer one is cut off there. */
export const MAX_ANSWER = 64 * 1024
/** All that a test sends: nothing of a study. */
const TEST = 'Reply with one short sentence to say that you are ready.'

type Refusal = Exclude<LocalCheck, 'ok'>
export type Message = { role: 'system' | 'user' | 'assistant'; content: string }
export type Answer =
  | { state: 'done'; text: string; cut: boolean }
  | { state: 'stopped' }
  | { state: 'failed'; reason: Refusal }
type Options = {
  /** Whether a model that can think should. */
  think?: boolean
  tokens: number
  signal: AbortSignal
  /** The answer so far. */
  onText: (text: string) => void
}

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

/**
 * `changed` is told the download's state: at once when it starts or ends, else a few times a
 * second. `wrote` is told a test's answer so far, at the same pace.
 */
export function ollama(
  fetch: Fetch,
  changed: (download: LocalDownload) => void,
  wrote: (text: string) => void = () => {},
) {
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

  /** Whether the model may be used, and whether it can think: one request for both. */
  async function show(name: string, stop?: AbortSignal) {
    const no = (result: LocalCheck) => ({ result, thinks: false, values: undefined })
    if (!localName(name)) return no('error')
    const limit = AbortSignal.timeout(10_000)
    const signal = stop ? AbortSignal.any([stop, limit]) : limit
    let response: Response | undefined
    try {
      response = await ask('/api/show', signal, { model: name })
      if (!response.ok) {
        void response.body?.cancel()
        return no(response.status === 404 ? 'missing' : 'error')
      }
      const body = await json(response)
      if (remote(body)) return no('cloud')
      const can = field(body, 'capabilities')
      if (!Array.isArray(can) || !can.includes('vision')) return no('no-images')
      // Some models also list what `think` may be: booleans, or names of levels.
      const values = field(field(body, 'thinking'), 'values')
      return { result: 'ok' as const, thinks: can.includes('thinking'), values }
    } catch {
      return no(!response || limit.aborted ? 'offline' : 'error')
    }
  }

  /**
   * One answer of a model on this PC. The model is checked first, each time (ADR 0019). There is no
   * time limit: loading a model can take minutes.
   */
  async function chat(
    model: string,
    messages: Message[],
    { think = false, tokens, signal, onText }: Options,
  ): Promise<Answer> {
    const { result, thinks, values } = await show(model, signal)
    if (signal.aborted) return { state: 'stopped' }
    if (result !== 'ok') return { state: 'failed', reason: result }
    // Ends the transfer also where the answer is left half way.
    const left = new AbortController()
    let response: Response | undefined
    let text = ''
    try {
      response = await ask('/api/chat', AbortSignal.any([signal, left.signal]), {
        model,
        messages,
        stream: true,
        // Ollama refuses `think` for a model that cannot, or that does not take this value.
        ...(thinks && (!Array.isArray(values) || values.includes(think)) && { think }),
        options: { num_predict: tokens },
      })
      if (!response.ok)
        return { state: 'failed', reason: response.status === 404 ? 'missing' : 'error' }
      for await (const line of lines(response.body!)) {
        if (!line.trim()) continue
        const event: unknown = JSON.parse(line)
        if (field(event, 'error')) throw new Error('failed')
        // What the model thinks is not part of its answer.
        const piece = field(field(event, 'message'), 'content')
        if (typeof piece === 'string' && piece) {
          text += piece
          if (text.length > MAX_ANSWER)
            return { state: 'done', text: text.slice(0, MAX_ANSWER), cut: true }
          onText(text)
        }
        if (field(event, 'done') === true)
          return { state: 'done', text, cut: field(event, 'done_reason') === 'length' }
      }
      // Without that line the answer is not complete, also with a status of 200.
      throw new Error('ended early')
    } catch {
      if (signal.aborted) return { state: 'stopped' }
      return { state: 'failed', reason: response ? 'error' : 'offline' }
    } finally {
      left.abort()
    }
  }

  /** The test that runs; there is one at a time. */
  let testing: AbortController | undefined

  return {
    chat,

    async test(model: string): Promise<LocalTest> {
      if (testing) throw new Error('refused')
      const mine = (testing = new AbortController())
      const start = Date.now()
      let latest: string | undefined
      let timer: NodeJS.Timeout | undefined
      const flush = () => {
        clearTimeout(timer)
        timer = undefined
        // Nothing of a stopped test reaches the page: it may be showing the next one.
        if (latest !== undefined && testing === mine) wrote(latest)
        latest = undefined
      }
      const answer = await chat(model, [{ role: 'user', content: TEST }], {
        tokens: 200,
        signal: mine.signal,
        onText: (text) => {
          latest = text
          timer ??= setTimeout(flush, 250)
        },
      })
      flush()
      if (testing === mine) testing = undefined
      return answer.state === 'done' ? { ...answer, seconds: (Date.now() - start) / 1000 } : answer
    },

    /** Ends the transfer, so that the model does not go on writing for nobody. */
    stopTest(): void {
      testing?.abort()
      testing = undefined
    },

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

    check: async (name: string): Promise<LocalCheck> => (await show(name)).result,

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
