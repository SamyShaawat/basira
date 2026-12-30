// The cloud AI providers: how each is asked for one streamed answer and how that answer is read
// (ADR 0020). What a provider sends is not trusted, and its own words are never shown or logged.
import { type Depth } from '../core/analysis'
import { isOwnLine, type ProviderId } from '../core/providers'
import type { CloudAnswer, CloudFailure } from '../shared/ipc'
import { MAX_ANSWER, type Message, type Options } from './assistant'
import { ask, type Fetch } from './key-test'
import { json } from './models'
import { field, lines } from './stream'

/** One piece of a stream. `end`: it is the closing event. */
export type Step = { text?: string; cut?: boolean; failed?: CloudFailure; end?: boolean }
type Request = { model: string; messages: Message[]; tokens: number; effort?: Effort }
type Effort = 'low' | 'medium' | 'high'
type Api = {
  url: (model: string) => string
  body: (request: Request) => object
  read: (event: unknown) => Step
}

const efforts: Record<Depth, Effort> = { fast: 'low', balanced: 'medium', deep: 'high' }

/** The codes and types by which a provider says what went wrong. */
const codes: Record<string, CloudFailure> = {
  authentication: 'refused',
  authentication_error: 'refused',
  permission_error: 'refused',
  API_KEY_INVALID: 'refused',
  billing_error: 'limit',
  payment_required: 'limit',
  insufficient_quota: 'limit',
  rate_limit_error: 'limit',
  rate_limit_exceeded: 'limit',
  RESOURCE_EXHAUSTED: 'limit',
  model_not_found: 'unavailable',
  not_found_error: 'unavailable',
  NOT_FOUND: 'unavailable',
  context_length_exceeded: 'too-large',
  request_too_large: 'too-large',
  payload_too_large: 'too-large',
  overloaded_error: 'overloaded',
  provider_overloaded: 'overloaded',
  server_is_overloaded: 'overloaded',
  UNAVAILABLE: 'overloaded',
  image_content_policy_violation: 'declined',
}

const statuses: Record<number, CloudFailure> = {
  401: 'refused',
  402: 'limit',
  403: 'refused',
  404: 'unavailable',
  413: 'too-large',
  429: 'limit',
  502: 'overloaded',
  503: 'overloaded',
  529: 'overloaded',
}

/** What an error object says, by the first of these that is known. */
function failure(...said: unknown[]): CloudFailure {
  for (const word of said)
    if (typeof word === 'string' && Object.hasOwn(codes, word)) return codes[word]!
  return 'error'
}

export const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
export const string = (value: unknown) => (typeof value === 'string' ? value : undefined)

const dataUrl = (image: string) => `data:image/png;base64,${image}`

/** OpenAI's Responses API, which OpenRouter speaks too. */
const responses = (url: string, more?: object): Api => ({
  url: () => url,
  body: ({ model, messages, tokens, effort }) => ({
    model,
    instructions: messages.find(({ role }) => role === 'system')?.content,
    input: messages
      .filter(({ role }) => role !== 'system')
      .map(({ role, content, images = [] }, at) =>
        role === 'assistant'
          ? {
              type: 'message',
              role,
              id: `msg_${at}`,
              status: 'completed',
              content: [{ type: 'output_text', text: content, annotations: [] }],
            }
          : {
              type: 'message',
              role,
              content: [
                { type: 'input_text', text: content },
                ...images.map((image) => ({
                  type: 'input_image',
                  image_url: dataUrl(image),
                  detail: 'auto',
                })),
              ],
            },
      ),
    max_output_tokens: tokens,
    stream: true,
    store: false,
    ...(effort && { reasoning: { effort } }),
    ...more,
  }),
  read(event) {
    const response = field(event, 'response')
    switch (field(event, 'type')) {
      case 'response.output_text.delta':
        return { text: string(field(event, 'delta')) }
      case 'response.refusal.delta':
        return { failed: 'declined' }
      case 'response.completed':
        return { end: true }
      case 'response.incomplete': {
        const reason = field(field(response, 'incomplete_details'), 'reason')
        if (reason === 'max_output_tokens') return { cut: true, end: true }
        return { failed: reason === 'content_filter' ? 'declined' : 'error' }
      }
      case 'response.failed': {
        const error = field(response, 'error')
        return { failed: failure(field(response, 'error_type'), field(error, 'code')) }
      }
      case 'error':
        return { failed: failure(field(event, 'code'), field(field(event, 'error'), 'code')) }
      default:
        return {}
    }
  },
})

const gemini: Api = {
  url: (model) =>
    'https://generativelanguage.googleapis.com/v1beta/models/' +
    `${encodeURIComponent(model)}:streamGenerateContent?alt=sse`,
  body: ({ messages, tokens, effort }) => {
    const system = messages.find(({ role }) => role === 'system')
    return {
      ...(system && { systemInstruction: { parts: [{ text: system.content }] } }),
      contents: messages
        .filter(({ role }) => role !== 'system')
        .map(({ role, content, images = [] }) => ({
          role: role === 'assistant' ? 'model' : 'user',
          parts: [
            { text: content },
            ...images.map((data) => ({ inline_data: { mime_type: 'image/png', data } })),
          ],
        })),
      generationConfig: {
        maxOutputTokens: tokens,
        ...(effort && { thinkingConfig: { thinkingLevel: effort.toUpperCase() } }),
      },
      store: false,
    }
  },
  read(event) {
    const error = field(event, 'error')
    if (error) return { failed: failure(field(error, 'status')) }
    const blocked = field(field(event, 'promptFeedback'), 'blockReason')
    if (blocked && blocked !== 'BLOCK_REASON_UNSPECIFIED') return { failed: 'declined' }
    const candidate = list(field(event, 'candidates'))[0]
    const text = list(field(field(candidate, 'content'), 'parts'))
      // What the model thinks is not part of its answer.
      .map((part) => (field(part, 'thought') ? '' : (string(field(part, 'text')) ?? '')))
      .join('')
    // There is no closing event: the last piece says why the answer ended.
    switch (field(candidate, 'finishReason')) {
      case undefined:
      case 'FINISH_REASON_UNSPECIFIED':
        return { text }
      case 'STOP':
        return { text, end: true }
      case 'MAX_TOKENS':
        return { text, cut: true, end: true }
      case 'SAFETY':
      case 'RECITATION':
      case 'BLOCKLIST':
      case 'PROHIBITED_CONTENT':
      case 'SPII':
      case 'IMAGE_SAFETY':
        return { failed: 'declined' }
      default:
        return { failed: 'error' }
    }
  },
}

const claude: Api = {
  url: () => 'https://api.anthropic.com/v1/messages',
  body: ({ model, messages, tokens, effort }) => ({
    model,
    max_tokens: tokens,
    stream: true,
    system: messages.find(({ role }) => role === 'system')?.content,
    messages: messages
      .filter(({ role }) => role !== 'system')
      .map(({ role, content, images = [] }) => ({
        role,
        content: [
          ...images.map((data) => ({
            type: 'image',
            source: { type: 'base64', media_type: 'image/png', data },
          })),
          { type: 'text', text: content },
        ],
      })),
    ...(effort && { output_config: { effort } }),
  }),
  read(event) {
    const delta = field(event, 'delta')
    switch (field(event, 'type')) {
      case 'content_block_delta':
        return field(delta, 'type') === 'text_delta' ? { text: string(field(delta, 'text')) } : {}
      case 'message_delta': {
        const reason = field(delta, 'stop_reason')
        if (reason === 'refusal') return { failed: 'declined' }
        return { cut: reason === 'max_tokens' || reason === 'model_context_window_exceeded' }
      }
      case 'message_stop':
        return { end: true }
      case 'error':
        return { failed: failure(field(field(event, 'error'), 'type')) }
      default:
        return {}
    }
  },
}

const apis: Record<ProviderId, Api> = {
  openai: responses('https://api.openai.com/v1/responses'),
  gemini,
  claude,
  // Only to hosts behind it that do not collect what is sent.
  openrouter: responses('https://openrouter.ai/api/v1/responses', {
    provider: { data_collection: 'deny' },
  }),
}

/** Why a request was refused. The body is read only for its codes. */
async function refusal(response: Response): Promise<CloudFailure> {
  const known = statuses[response.status]
  if (known || response.status !== 400) {
    void response.body?.cancel()
    return known ?? 'error'
  }
  const error = field(await json(response).catch(() => undefined), 'error')
  return failure(
    field(error, 'code'),
    field(error, 'type'),
    ...list(field(error, 'details')).map((detail) => field(detail, 'reason')),
  )
}

/** The text of each `data:` line of a stream of server-sent events. */
async function* events(body: ReadableStream<Uint8Array>): AsyncGenerator<unknown> {
  for await (const line of lines(body)) {
    if (!line.startsWith('data:')) continue
    const data = line.slice(5).trim()
    if (data && data !== '[DONE]') yield JSON.parse(data)
  }
}

/** One streamed answer, from the request to its end. */
export async function answered(
  request: (signal: AbortSignal) => Promise<Response>,
  read: (event: unknown) => Step,
  { signal, onText }: Pick<Options, 'signal' | 'onText'>,
): Promise<CloudAnswer> {
  const failed = (reason: CloudFailure): CloudAnswer => ({ state: 'failed', reason })
  // Ends the transfer also where the answer is left half way.
  const left = new AbortController()
  let response: Response | undefined
  let text = ''
  let cut = false
  try {
    response = await request(AbortSignal.any([signal, left.signal]))
    if (!response.ok) return failed(await refusal(response))
    for await (const event of events(response.body!)) {
      const step = read(event)
      if (step.failed) return failed(step.failed)
      cut ||= !!step.cut
      if (step.text) {
        text += step.text
        if (text.length > MAX_ANSWER)
          return { state: 'done', text: text.slice(0, MAX_ANSWER), cut: true }
        onText(text)
      }
      if (step.end) return { state: 'done', text, cut }
    }
    // Without the closing event the answer is not complete, also with a status of 200.
    throw new Error('ended early')
  } catch {
    if (signal.aborted) return { state: 'stopped' }
    return failed(response ? 'error' : 'offline')
  } finally {
    left.abort()
  }
}

export function cloud(
  fetch: Fetch,
  key: (provider: ProviderId) => Promise<string | undefined>,
  models: () => Record<ProviderId, Record<string, string>>,
) {
  /** One answer: of the model of this line or family, or with '=' of this id. */
  return async function chat(
    provider: ProviderId,
    choice: string,
    messages: Message[],
    { depth, tokens, signal, onText }: Options & { depth?: Depth },
  ): Promise<CloudAnswer> {
    const failed = (reason: CloudFailure): CloudAnswer => ({ state: 'failed', reason })
    const secret = await key(provider)
    if (signal.aborted) return { state: 'stopped' }
    if (!secret) return failed('no-key')
    const listed = models()[provider]
    const model = choice.startsWith('=')
      ? choice.slice(1)
      : Object.hasOwn(listed, choice)
        ? listed[choice]!
        : undefined
    if (!model) return failed('unavailable')
    // Only our own lines are known to take an effort: another model may refuse the whole request.
    const effort = depth && isOwnLine(provider, model) ? efforts[depth] : undefined
    const api = apis[provider]
    return answered(
      (signal) =>
        ask(provider, api.url(model), secret, fetch, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(api.body({ model, messages, tokens, effort })),
          signal,
        }),
      (event) => api.read(event),
      { signal, onText },
    )
  }
}
