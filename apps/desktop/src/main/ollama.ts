// The user's own Ollama on this PC. What it answers is not trusted, and its own words are never
// shown or logged.
import {
  type AnalysisRequest,
  depths,
  MAX_CONTEXT,
  picture,
  prompt,
} from '../core/analysis'
import { type ChatRequest, chatRules, MAX_QUESTION, MAX_TURNS } from '../core/chat'
import { cloudName, localName, OLLAMA_ADDRESS } from '../core/local-models'
import { languages, limits, within } from '../core/settings'
import {
  contextSize,
  MAX_MEASUREMENT_LINES,
  MAX_NOTES,
  MAX_OBSERVATION_TEXT,
  MEASUREMENT_SENT,
  SLIDE_LABEL,
  type SummaryRequest,
  summaryMessages,
} from '../core/summary'
import type { LocalAnswer, LocalCheck, LocalDownload, LocalList, LocalTest } from '../shared/ipc'
import type { Fetch } from './key-test'
import { json } from './models'

/** One line of a download's progress, and the layers of one model, at most. */
export const MAX_LINE = 1024 * 1024
const MAX_LAYERS = 1000
/** An answer of a model, in characters. A longer one is cut off there. */
export const MAX_ANSWER = 64 * 1024
/** All that a test sends: nothing of a study. */
const TEST = 'Reply with one short sentence to say that you are ready.'

export type Message = {
  role: 'system' | 'user' | 'assistant'
  content: string
  /** Pictures as base64. */
  images?: string[]
}
type Options = {
  /** Whether a model that can think should. */
  think?: boolean
  tokens: number
  /** The room for the request and its answer, when Ollama's own may be too small. */
  room?: number
  signal: AbortSignal
  /** The answer so far. */
  onText: (text: string) => void
}

const field = (value: unknown, name: string) =>
  (value as Record<string, unknown> | null | undefined)?.[name]
/** Ollama names the server of a model it does not run here. Anything there counts. */
const remote = (value: unknown) => !!(field(value, 'remote_host') || field(value, 'remote_model'))

/** Whether the page asked for one picture, and nothing else, in the ways there are. */
export function analysisRequest(value: unknown): value is AnalysisRequest {
  if (typeof value !== 'object' || value === null) return false
  const { model, image, depth, tokens, context, ...rest } = value as Record<string, unknown>
  return (
    !Object.keys(rest).length &&
    localName(model) &&
    picture(image) &&
    typeof depth === 'string' &&
    Object.hasOwn(depths, depth) &&
    within(tokens, limits.tokens) &&
    typeof context === 'string' &&
    context.length <= MAX_CONTEXT
  )
}

/** Whether the page asked for one answer, and nothing else: a question after alternating turns. */
export function chatRequest(value: unknown): value is ChatRequest {
  if (typeof value !== 'object' || value === null) return false
  const { model, turns, image, depth, tokens, ...rest } = value as Record<string, unknown>
  return (
    !Object.keys(rest).length &&
    localName(model) &&
    Array.isArray(turns) &&
    turns.length <= MAX_TURNS &&
    // A question first and last, so an odd number of them.
    turns.length % 2 === 1 &&
    turns.every((turn: unknown, i) => {
      if (typeof turn !== 'object' || turn === null) return false
      const { role, text, ...rest } = turn as Record<string, unknown>
      return (
        !Object.keys(rest).length &&
        role === (i % 2 ? 'assistant' : 'user') &&
        typeof text === 'string' &&
        !!text.trim() &&
        text.length <= (i % 2 ? MAX_ANSWER : MAX_QUESTION)
      )
    }) &&
    (image === undefined || picture(image)) &&
    typeof depth === 'string' &&
    Object.hasOwn(depths, depth) &&
    within(tokens, limits.tokens)
  )
}

/** Whether the page asked for one summary of notes and measurements, and nothing else. */
export function summaryRequest(value: unknown): value is SummaryRequest {
  if (typeof value !== 'object' || value === null) return false
  const { model, observations, measurements, language, depth, tokens, context, ...rest } =
    value as Record<string, unknown>
  let total = 0
  return (
    !Object.keys(rest).length &&
    localName(model) &&
    Array.isArray(observations) &&
    observations.length > 0 &&
    observations.length <= MAX_NOTES &&
    observations.every((note: unknown) => {
      if (typeof note !== 'object' || note === null) return false
      const { label, text, ...rest } = note as Record<string, unknown>
      return (
        !Object.keys(rest).length &&
        typeof label === 'string' &&
        SLIDE_LABEL.test(label) &&
        typeof text === 'string' &&
        (total += text.length) <= MAX_OBSERVATION_TEXT
      )
    }) &&
    Array.isArray(measurements) &&
    measurements.length <= MAX_MEASUREMENT_LINES &&
    measurements.every((line) => typeof line === 'string' && MEASUREMENT_SENT.test(line)) &&
    typeof language === 'string' &&
    Object.hasOwn(languages, language) &&
    typeof depth === 'string' &&
    Object.hasOwn(depths, depth) &&
    within(tokens, limits.tokens) &&
    typeof context === 'string' &&
    context.length <= MAX_CONTEXT
  )
}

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

type Listeners = {
  /** The download's state: at once when it starts or ends, else a few times a second. */
  changed: (download: LocalDownload) => void
  /** A test's answer so far, at the same pace, as are the two below. */
  wrote: (text: string) => void
  /** How long an analysis's answer is. */
  counted: (written: number) => void
  /** A chat's answer so far. */
  answered: (text: string) => void
}

export function ollama(fetch: Fetch, listeners: Partial<Listeners> = {}) {
  const none = () => {}
  const { changed = none, wrote = none, counted = none, answered = none } = listeners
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
    { think = false, tokens, room, signal, onText }: Options,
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

  /** The answer that is being written, for a test, an analysis, a chat or a summary; there is one
   * at a time. */
  type Kind = 'test' | 'analysis' | 'chat' | 'summary'
  let talking: { kind: Kind; stop: AbortController } | undefined

  /** One answer, whose text is told a few times a second. */
  async function talk(
    kind: Kind,
    model: string,
    messages: Message[],
    options: { think?: boolean; tokens: number; room?: number },
    tell: (text: string) => void,
  ): Promise<LocalAnswer> {
    if (talking) throw new Error('refused')
    const mine = (talking = { kind, stop: new AbortController() })
    let latest: string | undefined
    let timer: NodeJS.Timeout | undefined
    const flush = () => {
      clearTimeout(timer)
      timer = undefined
      // Nothing of a stopped answer reaches the page: it may be showing the next one.
      if (latest !== undefined && talking === mine) tell(latest)
      latest = undefined
    }
    const answer = await chat(model, messages, {
      ...options,
      signal: mine.stop.signal,
      onText: (text) => {
        latest = text
        timer ??= setTimeout(flush, 250)
      },
    })
    flush()
    if (talking === mine) talking = undefined
    return answer
  }

  /** Ends the transfer, so that the model does not go on writing for nobody. */
  function stop(kind: Kind): void {
    if (talking?.kind !== kind) return
    talking.stop.abort()
    talking = undefined
  }

  return {
    chat,

    async test(model: string): Promise<LocalTest> {
      const start = Date.now()
      const messages: Message[] = [{ role: 'user', content: TEST }]
      const answer = await talk('test', model, messages, { tokens: 200 }, wrote)
      return answer.state === 'done' ? { ...answer, seconds: (Date.now() - start) / 1000 } : answer
    },

    stopTest: (): void => stop('test'),

    /** One picture, with the fixed words and the notes of the user: nothing else of the study. */
    analyze({ model, image, depth, tokens, context }: AnalysisRequest): Promise<LocalAnswer> {
      const [rules, ask] = prompt(context)
      const images = [Buffer.from(image).toString('base64')]
      const { think, tokens: most } = depths[depth]
      return talk(
        'analysis',
        model,
        [rules!, { ...ask!, images }],
        { think, tokens: Math.min(tokens, most) },
        (text) => counted(text.length),
      )
    },

    stopAnalysis: (): void => stop('analysis'),

    /** The typed questions and their answers, with the fixed words: nothing else of the study. */
    answer({ model, turns, image, depth, tokens }: ChatRequest): Promise<LocalAnswer> {
      const messages: Message[] = [
        { role: 'system', content: chatRules(!!image) },
        ...turns.map(({ role, text }) => ({ role, content: text })),
      ]
      // With the last question only: an earlier picture is never sent again.
      if (image) messages.at(-1)!.images = [Buffer.from(image).toString('base64')]
      const { think, tokens: most } = depths[depth]
      return talk('chat', model, messages, { think, tokens: Math.min(tokens, most) }, answered)
    },

    stopChat: (): void => stop('chat'),

    /** The notes and measurements of the page, with the fixed words: no picture and no header. */
    summarize(request: SummaryRequest): Promise<LocalAnswer> {
      const messages = summaryMessages(request)
      const { think, tokens: most } = depths[request.depth]
      const tokens = Math.min(request.tokens, most)
      const room = contextSize(messages, tokens)
      return talk('summary', request.model, messages, { think, tokens, room }, () => {})
    },

    stopSummary: (): void => stop('summary'),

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
