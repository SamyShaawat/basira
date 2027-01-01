// The user's own Ollama on this PC. What it answers is not trusted, and its own words are never
// shown or logged.
import { cloudName, localName } from '../core/local-models'
import type { LocalAnswer, LocalCheck, LocalDownload, LocalList } from '../shared/ipc'
import { MAX_ANSWER, type Message, type Options } from './assistant'
import type { Fetch } from './key-test'
import { json } from './models'
import { downloads } from './ollama-download'
import { asker, remote } from './ollama-request'
import { field, lines } from './stream'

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

type Listeners = {
  /** The download's state: at once when it starts or ends, else a few times a second. */
  changed: (download: LocalDownload) => void
}

export function ollama(fetch: Fetch, listeners: Partial<Listeners> = {}) {
  const none = () => {}
  const { changed = none } = listeners
  const ask = asker(fetch)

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
   * One answer of a model on this PC. The model is checked first, each time (ADR 0020). There is no
   * time limit: loading a model can take minutes.
   */
  async function chat(
    model: string,
    messages: Message[],
    { think = false, tokens, room, signal, onText }: Options & { think?: boolean; room?: number },
  ): Promise<LocalAnswer> {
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
        options: { num_predict: tokens, ...(room && { num_ctx: room }) },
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

  return {
    chat,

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

    ...downloads(ask, changed),
  }
}
