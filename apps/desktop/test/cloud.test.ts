import { expect, test, vi } from 'vitest'
import { providerIds, providers, type ProviderId, type RemoteId } from '../src/core/providers'
import { assistant, analysisRequest, chatRequest, MAX_ANSWER, type Message } from '../src/main/assistant'
import { cloud } from '../src/main/cloud'
import { providerOrigins } from '../src/main/key-test'
import { MAX_LINE } from '../src/main/stream'
import type { Depth } from '../src/core/analysis'

const own = Object.fromEntries(
  providers.map(({ id, models }) => [
    id,
    { ...Object.fromEntries(models.map((line) => [line.id, line.model])), '+old-%': 'old-1' },
  ]),
) as unknown as Record<ProviderId, Record<string, string>>

const messages: Message[] = [
  { role: 'system', content: 'rules' },
  { role: 'user', content: 'first' },
  { role: 'assistant', content: 'answered' },
  { role: 'user', content: 'describe', images: ['UE5H'] },
]

const data = (event: object) => `data: ${JSON.stringify(event)}\n\n`
const claudeText = (text: string) =>
  data({ type: 'content_block_delta', delta: { type: 'text_delta', text } })
const stopped = (reason: string) => data({ type: 'message_delta', delta: { stop_reason: reason } })
const candidate = (parts: object[], finishReason?: string) =>
  data({ candidates: [{ content: { parts }, finishReason }] })
const delta = (text: string) => data({ type: 'response.output_text.delta', delta: text })
const incomplete = (reason: string) =>
  data({ type: 'response.incomplete', response: { incomplete_details: { reason } } })
const completed = data({ type: 'response.completed', response: {} })

/** Each provider's stream of "ab", in pieces, with events that are not of the answer. */
const streams: Record<ProviderId, { whole: string; cut: string; declined: string[]; busy: string }> = {
  openai: {
    whole: `: ping\nevent: x\n${data({ type: 'response.created' })}${delta('a')}${delta('b')}${completed}`,
    cut: `${delta('a')}${incomplete('max_output_tokens')}`,
    declined: [
      `${delta('a')}${data({ type: 'response.refusal.delta', delta: 'no' })}${completed}`,
      incomplete('content_filter'),
    ],
    busy: data({
      type: 'response.failed',
      response: { error: { code: 'server_is_overloaded', message: 'words' } },
    }),
  },
  openrouter: {
    whole: `: OPENROUTER PROCESSING\n\n${delta('a')}${delta('b')}${completed}data: [DONE]\n\n`,
    cut: `${delta('a')}${incomplete('max_output_tokens')}`,
    declined: [incomplete('content_filter')],
    busy: data({
      type: 'response.failed',
      response: { error_type: 'provider_overloaded', error: { code: 'server_error' } },
    }),
  },
  gemini: {
    whole:
      candidate([{ text: 'hm', thought: true }, { text: 'a' }]) +
      data({ usageMetadata: {} }) +
      candidate([{ text: 'b' }], 'STOP'),
    cut: candidate([{ text: 'a' }], 'MAX_TOKENS'),
    declined: [
      data({ promptFeedback: { blockReason: 'SAFETY' } }),
      candidate([{ text: 'a' }], 'PROHIBITED_CONTENT'),
    ],
    busy: data({ error: { code: 503, status: 'UNAVAILABLE', message: 'words' } }),
  },
  claude: {
    whole:
      `event: message_start\n${data({ type: 'message_start' })}` +
      data({ type: 'content_block_delta', delta: { type: 'thinking_delta', thinking: 'hm' } }) +
      claudeText('a') +
      data({ type: 'ping' }) +
      claudeText('b') +
      stopped('end_turn') +
      data({ type: 'message_stop' }),
    cut: `${claudeText('a')}${stopped('max_tokens')}${data({ type: 'message_stop' })}`,
    declined: [`${claudeText('a')}${stopped('refusal')}`],
    busy: data({ type: 'error', error: { type: 'overloaded_error', message: 'words' } }),
  },
}

type Sent = { url: string; init: RequestInit; body: Record<string, unknown> }

/** An answer of a provider to one request, which is kept. */
async function asked(
  provider: ProviderId,
  reply: string | (() => Response | Promise<Response>),
  {
    choice = providers.find((p) => p.id === provider)!.models[0].id,
    key = 'sk-marker',
    depth = 'balanced',
    signal = new AbortController().signal,
    sent = messages,
  }: { choice?: string; key?: string; depth?: Depth | null; signal?: AbortSignal; sent?: Message[] } = {},
) {
  const requests: Sent[] = []
  const written: string[] = []
  const chat = cloud(
    async (url, init) => {
      requests.push({ url, init, body: JSON.parse(init.body as string) })
      return typeof reply === 'string' ? new Response(reply) : reply()
    },
    async () => key || undefined,
    () => own,
  )
  const answer = await chat(provider, choice, sent, {
    tokens: 99,
    depth: depth ?? undefined,
    signal,
    onText: (text) => written.push(text),
  })
  return { answer, requests, written }
}

const failed = (reason: string) => ({ state: 'failed', reason })
const png = `data:image/png;base64,UE5H`

test('asks each provider as its documentation says, with the key in a header only', async () => {
  const [openai, gemini, claude, openrouter] = await Promise.all(
    (['openai', 'gemini', 'claude', 'openrouter'] as const).map(
      async (id) => (await asked(id, streams[id].whole)).requests[0]!,
    ),
  )
  for (const { url, init } of [openai!, gemini!, claude!, openrouter!]) {
    expect(providerOrigins).toContain(new URL(url).origin)
    expect(url).not.toContain('sk-marker')
    expect(init.body as string).not.toContain('sk-marker')
    expect(init).toMatchObject({
      method: 'POST',
      redirect: 'error',
      cache: 'no-store',
      credentials: 'omit',
    })
  }
  const input = [
    { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'first' }] },
    {
      type: 'message',
      role: 'assistant',
      id: 'msg_1',
      status: 'completed',
      content: [{ type: 'output_text', text: 'answered', annotations: [] }],
    },
    {
      type: 'message',
      role: 'user',
      content: [
        { type: 'input_text', text: 'describe' },
        { type: 'input_image', image_url: png, detail: 'auto' },
      ],
    },
  ]
  const responses = {
    instructions: 'rules',
    input,
    max_output_tokens: 99,
    stream: true,
    store: false,
    reasoning: { effort: 'medium' },
  }
  expect(openai!.url).toBe('https://api.openai.com/v1/responses')
  expect(openai!.init.headers).toMatchObject({ authorization: 'Bearer sk-marker' })
  expect(openai!.body).toEqual({ model: 'gpt-6.3-astra', ...responses })
  expect(openrouter!.url).toBe('https://openrouter.ai/api/v1/responses')
  expect(openrouter!.body).toEqual({
    model: 'openai/gpt-6.2-sol',
    ...responses,
    provider: { data_collection: 'deny' },
  })
  expect(gemini!.url).toBe(
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:streamGenerateContent?alt=sse',
  )
  expect(gemini!.init.headers).toMatchObject({ 'x-goog-api-key': 'sk-marker' })
  expect(gemini!.body).toEqual({
    systemInstruction: { parts: [{ text: 'rules' }] },
    contents: [
      { role: 'user', parts: [{ text: 'first' }] },
      { role: 'model', parts: [{ text: 'answered' }] },
      {
        role: 'user',
        parts: [{ text: 'describe' }, { inline_data: { mime_type: 'image/png', data: 'UE5H' } }],
      },
    ],
    generationConfig: { maxOutputTokens: 99, thinkingConfig: { thinkingLevel: 'MEDIUM' } },
    store: false,
  })
  expect(claude!.url).toBe('https://api.anthropic.com/v1/messages')
  expect(claude!.init.headers).toMatchObject({
    authorization: 'Bearer sk-marker',
    'anthropic-version': '2026-10-21',
  })
  expect(claude!.body).toEqual({
    model: 'claude-sonnet-5-6',
    max_tokens: 99,
    stream: true,
    system: 'rules',
    messages: [
      { role: 'user', content: [{ type: 'text', text: 'first' }] },
      { role: 'assistant', content: [{ type: 'text', text: 'answered' }] },
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'UE5H' } },
          { type: 'text', text: 'describe' },
        ],
      },
    ],
    output_config: { effort: 'medium' },
  })
})

/** Where each provider's request holds the effort. */
const effortOf = ({ reasoning, output_config, generationConfig }: Record<string, unknown>) =>
  (reasoning as { effort?: string } | undefined)?.effort ??
  (output_config as { effort?: string } | undefined)?.effort ??
  (generationConfig as { thinkingConfig?: { thinkingLevel: string } } | undefined)?.thinkingConfig
    ?.thinkingLevel.toLowerCase()

test('gives an effort only to a model of one of our own lines', async () => {
  for (const id of providerIds) {
    const effort = async (options: Parameters<typeof asked>[2]) =>
      effortOf((await asked(id, streams[id].whole, options)).requests[0]!.body)
    expect(await effort({ depth: 'fast' }), id).toBe('low')
    expect(await effort({ depth: 'deep' }), id).toBe('high')
    expect(await effort({ depth: null }), id).toBeUndefined()
    // Another family and a custom model may refuse it.
    expect(await effort({ choice: '+old-%' }), id).toBeUndefined()
    expect(await effort({ choice: '=something-1' }), id).toBeUndefined()
  }
  // An older version of a line, added by hand, may refuse it; a later one is of the line.
  const custom = async (choice: string) =>
    effortOf((await asked('claude', streams.claude.whole, { choice })).requests[0]!.body)
  expect(await custom('=claude-sonnet-4-5')).toBeUndefined()
  expect(await custom('=claude-sonnet-7')).toBe('medium')
})

test('takes the exact model from its own lists, and keeps a custom id in its own segment', async () => {
  const model = async (choice: string) =>
    (await asked('openai', streams.openai.whole, { choice })).requests[0]!.body['model']
  expect(await model('sol')).toBe('gpt-6.2-sol')
  expect(await model('+old-%')).toBe('old-1')
  expect(await model('=ft:x')).toBe('ft:x')
  for (const choice of ['gone', '+constructor', 'constructor']) {
    const { answer, requests } = await asked('openai', '', { choice })
    expect(answer, choice).toEqual(failed('unavailable'))
    expect(requests).toEqual([])
  }
  const { requests } = await asked('gemini', streams.gemini.whole, { choice: '=../../x?key=1' })
  expect(new URL(requests[0]!.url).pathname).toBe(
    '/v1beta/models/..%2F..%2Fx%3Fkey%3D1:streamGenerateContent',
  )
})

test('reads each stream up to its closing event, and as cut where the limit ended it', async () => {
  for (const id of providerIds) {
    const whole = await asked(id, streams[id].whole)
    expect(whole.answer, id).toEqual({ state: 'done', text: 'ab', cut: false })
    expect(whole.written, id).toEqual(['a', 'ab'])
    expect((await asked(id, streams[id].cut)).answer, id).toEqual({
      state: 'done',
      text: 'a',
      cut: true,
    })
    // Its safety rules: a message of its own, and nothing of what was written.
    for (const body of streams[id].declined)
      expect((await asked(id, body)).answer, body).toEqual(failed('declined'))
    expect((await asked(id, streams[id].busy)).answer, id).toEqual(failed('overloaded'))
    // Without the closing event, or with a line that cannot be read, there is no answer.
    for (const body of ['', streams[id].whole.slice(0, 40), `data: words\n\n${streams[id].whole}`])
      expect((await asked(id, body)).answer, body).toEqual(failed('error'))
  }
  for (const body of [candidate([{ text: 'a' }]), candidate([{ text: 'a' }], 'OTHER'), claudeText('a')])
    expect((await asked(body.includes('candidates') ? 'gemini' : 'claude', body)).answer).toEqual(
      failed('error'),
    )
  const context = `${stopped('model_context_window_exceeded')}${data({ type: 'message_stop' })}`
  expect((await asked('claude', context)).answer).toMatchObject({ cut: true })
  expect((await asked('openai', incomplete('steered'))).answer).toEqual(failed('error'))
  const wrong = data({ type: 'error', code: 'ERR_SOMETHING', message: 'words' })
  expect((await asked('openai', wrong)).answer).toEqual(failed('error'))
  const slow = data({ type: 'error', code: 'rate_limit_exceeded' })
  expect((await asked('openai', slow)).answer).toEqual(failed('limit'))
})

test('limits a line and the answer', async () => {
  const long = `data: ${JSON.stringify({ type: 'x'.repeat(MAX_LINE) })}\n`
  expect((await asked('openai', long + streams.openai.whole)).answer).toEqual(failed('error'))
  const over = `${delta('x'.repeat(MAX_ANSWER))}${delta('y')}`
  expect((await asked('openai', over)).answer).toEqual({
    state: 'done',
    text: 'x'.repeat(MAX_ANSWER),
    cut: true,
  })
})

test('says why a provider refused, by the status or its code, and asks once', async () => {
  const reason = async (status: number, body: object = {}) => {
    const { answer, requests } = await asked('openai', () => new Response(JSON.stringify(body), { status }))
    expect(requests).toHaveLength(1)
    return answer.state === 'failed' && answer.reason
  }
  const statuses = { 401: 'refused', 402: 'limit', 403: 'refused', 404: 'unavailable', 413: 'too-large', 429: 'limit', 500: 'error', 502: 'overloaded', 503: 'overloaded', 529: 'overloaded' }
  for (const [status, why] of Object.entries(statuses)) expect(await reason(Number(status))).toBe(why)
  expect(await reason(400, { error: { code: 'context_length_exceeded' } })).toBe('too-large')
  expect(await reason(400, { error: { type: 'invalid_request_error', code: 'model_not_found' } })).toBe(
    'unavailable',
  )
  const gemini = { error: { code: 400, status: 'INVALID_ARGUMENT', details: [{ reason: 'API_KEY_INVALID' }] } }
  expect(await reason(400, gemini)).toBe('refused')
  expect(await reason(400, { error: { type: 'constructor' } })).toBe('error')
  expect(await reason(400)).toBe('error')
  expect((await asked('openai', () => new Response('words', { status: 400 }))).answer).toEqual(failed('error'))
})

test('asks nothing without a key or after a stop, and tells offline from a broken answer', async () => {
  const none = await asked('claude', '', { key: '' })
  expect(none).toMatchObject({ answer: failed('no-key'), requests: [] })
  const refuse = () => Promise.reject(new Error('refused'))
  expect((await asked('claude', refuse)).answer).toEqual(failed('offline'))
  const stop = new AbortController()
  stop.abort()
  const before = await asked('claude', '', { signal: stop.signal })
  expect(before).toMatchObject({ answer: { state: 'stopped' }, requests: [] })
  const during = new AbortController()
  const answer = await asked(
    'claude',
    () => {
      during.abort()
      return Promise.reject(new Error('aborted'))
    },
    { signal: during.signal },
  )
  expect(answer.answer).toEqual({ state: 'stopped' })
})

test('gives one answer at a time over all providers, and ends a stopped transfer', async () => {
  let ended: AbortSignal | undefined
  const hold = vi.fn(async (_provider: RemoteId, _model: string, _messages: Message[], options: { signal: AbortSignal }) => {
    ended = options.signal
    await new Promise((resolve) => options.signal.addEventListener('abort', resolve))
    return { state: 'stopped' as const }
  })
  const local = vi.fn(async () => ({ state: 'stopped' as const }))
  const models = assistant({ local, cloud: hold })
  const request = {
    provider: 'claude' as const,
    model: 'sonnet',
    image: new Uint8Array(),
    depth: 'fast' as const,
    tokens: 4096,
    context: '',
  }
  const running = models.analyze(request)
  await expect(models.test('a:1b')).rejects.toThrow('refused')
  await expect(models.answer({ model: 'a:1b', turns: [], depth: 'fast', tokens: 256 })).rejects.toThrow('refused')
  expect(local).not.toHaveBeenCalled()
  // Another kind's stop leaves it running.
  models.stopChat()
  expect(ended!.aborted).toBe(false)
  models.stopAnalysis()
  expect(await running).toEqual({ state: 'stopped' })
  // A provider's model thinks within the tokens of Settings, so Depth does not cut them.
  expect(hold.mock.calls[0]![3]).toMatchObject({ tokens: 4096, depth: 'fast' })
  await models.analyze({ ...request, provider: undefined, model: 'a:1b' })
  expect(local).toHaveBeenLastCalledWith('a:1b', expect.anything(), expect.objectContaining({ tokens: 512, think: false }))
  await models.test('a:1b')
  expect(local).toHaveBeenLastCalledWith('a:1b', expect.anything(), expect.objectContaining({ tokens: 200, think: false }))
})

test('takes from the page a provider and a model of it, and nothing else', () => {
  const image = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const analysis = { provider: 'claude', model: 'sonnet', image, depth: 'fast', tokens: 256, context: '' }
  const chat = { provider: 'openai', model: '+gpt-%', turns: [{ role: 'user', text: 'a' }], depth: 'fast', tokens: 256 }
  for (const model of ['sonnet', '+claude-fable-%', '=claude-x:1']) {
    expect(analysisRequest({ ...analysis, model }), model).toBe(true)
    expect(chatRequest({ ...chat, model }), model).toBe(true)
  }
  for (const more of [
    { provider: 'ollama' },
    { provider: 'https://example.test' },
    { provider: null },
    { model: '' },
    { model: '=' },
    { model: 'a b' },
    { model: 7 },
    { key: 'sk' },
    { url: 'https://example.test' },
    { headers: {} },
  ]) {
    expect(analysisRequest({ ...analysis, ...more }), JSON.stringify(more)).toBe(false)
    expect(chatRequest({ ...chat, ...more }), JSON.stringify(more)).toBe(false)
  }
})
