import { expect, test, vi } from 'vitest'
import { catalogue, cloudName, localName } from '../src/core/local-models'
import { MAX_ANSWER } from '../src/main/assistant'
import { ollama, readList } from '../src/main/ollama'
import { MAX_LINE } from '../src/main/stream'
import type { LocalDownload } from '../src/shared/ipc'

test('offers twelve models of this PC', () => {
  expect(catalogue).toHaveLength(12)
  expect(new Set(catalogue.map(({ id }) => id)).size).toBe(12)
  expect(catalogue.every(({ id }) => localName(id))).toBe(true)
})

test('knows the names of cloud models, and takes no name it does not know', () => {
  for (const name of ['a:cloud', 'a:120b-cloud', 'A:CLOUD', 'org/a-Cloud']) {
    expect(cloudName(name), name).toBe(true)
    expect(localName(name), name).toBe(false)
  }
  for (const name of ['cloud:1b', 'a-cloud:1b', 'mycloud', 'hf.co/o/m:Q4'])
    expect(localName(name), name).toBe(true)
  for (const name of ['', 'a b', 'a'.repeat(129), 7, null]) expect(localName(name)).toBe(false)
})

test('reads the list, leaving out what runs elsewhere and what cannot be used', () => {
  const entry = { name: 'a:1b', size: 5 }
  expect(
    readList({
      models: [
        entry,
        { ...entry, name: 'b', remote_host: 'h' },
        { ...entry, name: 'c', remote_model: 'm' },
        { ...entry, name: 'd', remote_host: 7 },
        { ...entry, name: 'e-cloud' },
        { ...entry, name: 'f', remote_host: '', remote_model: '' },
        { ...entry, name: 'g h' },
        { ...entry, size: -1 },
        { name: 'i', size: '5' },
        { name: 'j', size: 1.5 },
        null,
        7,
      ],
    }),
  ).toEqual({ state: 'running', models: [entry, { name: 'f', size: 5 }], cloud: 4 })
  for (const body of [null, 'x', {}, { models: {} }]) expect(readList(body)).toEqual({ state: 'error' })
})

const reply = (body: unknown, status = 200) =>
  new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })
const service = (answer: () => Response | Promise<Response>) =>
  ollama(async () => answer())

test('says why there is no list', async () => {
  const offline = () => Promise.reject(new Error('refused'))
  expect(await service(offline).list()).toEqual({ state: 'offline' })
  expect(await service(() => reply({ models: [] }, 500)).list()).toEqual({ state: 'error' })
  expect(await service(() => reply('words')).list()).toEqual({ state: 'error' })
  expect(await service(() => reply({ models: [] })).list()).toEqual({
    state: 'running',
    models: [],
    cloud: 0,
  })
})

test('takes only a model that runs here and reads images', async () => {
  const check = (body: unknown, status?: number) => service(() => reply(body, status)).check('a:1b')
  expect(await check({ capabilities: ['completion', 'vision'] })).toBe('ok')
  expect(await check({ capabilities: ['vision'], remote_host: 'h' })).toBe('cloud')
  expect(await check({ capabilities: ['vision'], remote_model: 'm' })).toBe('cloud')
  for (const body of [{}, null, { capabilities: 'vision' }, { capabilities: ['completion'] }])
    expect(await check(body)).toBe('no-images')
  expect(await check({}, 404)).toBe('missing')
  expect(await check({}, 500)).toBe('error')
  expect(await check('words')).toBe('error')
  expect(await service(() => Promise.reject(new Error())).check('a:1b')).toBe('offline')
  // A cloud name is not even asked about.
  const fetch = vi.fn()
  expect(await ollama(fetch).check('a:cloud')).toBe('error')
  expect(fetch).not.toHaveBeenCalled()
})

/** Downloads from a stream of these pieces and returns every state that was told. */
async function downloaded(...pieces: string[]) {
  const told: LocalDownload[] = []
  const body = new ReadableStream<Uint8Array>({
    start(stream) {
      for (const piece of pieces) stream.enqueue(new TextEncoder().encode(piece))
      stream.close()
    },
  })
  const local = ollama(
    async () => new Response(body),
    { changed: (state) => told.push(state) },
  )
  expect(local.download('a:1b')).toBe(true)
  await vi.waitFor(() => expect(told.at(-1)?.state).not.toBe('running'))
  return told
}

test('takes a download for done only at the line that says so', async () => {
  const done = async (...pieces: string[]) => (await downloaded(...pieces)).at(-1)
  const failed = { model: 'a:1b', state: 'failed' }
  expect(await done('{"status":"success"}\n')).toBeNull()
  // In pieces, without the last newline, and after an empty line.
  expect(await done('{"status":"pulling manifest"}\n\n{"sta', 'tus":"success"}')).toBeNull()
  expect(await done('{"status":"verifying"}\n')).toEqual(failed)
  expect(await done('')).toEqual(failed)
  expect(await done('{"error":"words"}\n{"status":"success"}\n')).toEqual(failed)
  expect(await done('words\n{"status":"success"}\n')).toEqual(failed)
  const long = JSON.stringify({ status: 'x'.repeat(MAX_LINE) })
  expect(await done(`${long}\n{"status":"success"}\n`)).toEqual(failed)
  expect(await done(long, '\n{"status":"success"}\n')).toEqual(failed)
  const layers = Array.from({ length: 1001 }, (_, at) =>
    JSON.stringify({ digest: `d${at}`, total: 1 }),
  )
  expect(await done(`${layers.join('\n')}\n{"status":"success"}\n`)).toEqual(failed)
})

test('adds up the parts of a download, and never more than a part holds', async () => {
  vi.useFakeTimers()
  try {
    const told: LocalDownload[] = []
    let stream!: ReadableStreamDefaultController<Uint8Array>
    const body = new ReadableStream<Uint8Array>({ start: (made) => void (stream = made) })
    const local = ollama(
      async () => new Response(body),
      { changed: (state) => told.push(state) },
    )
    const line = (event: object) =>
      stream.enqueue(new TextEncoder().encode(`${JSON.stringify(event)}\n`))
    local.download('a:1b')
    expect(local.download('b:1b')).toBe(false)
    // There already, from a download that was stopped: not part of the speed.
    line({ digest: 'a', total: 100, completed: 60 })
    await vi.advanceTimersByTimeAsync(2000)
    line({ digest: 'b', total: 50 })
    line({ digest: 'a', total: 100, completed: 900 })
    line({ digest: 'c', total: 'x', completed: 1 })
    line({ digest: 'c', total: 10, completed: 'x' })
    await vi.advanceTimersByTimeAsync(250)
    expect(local.state()).toMatchObject({ done: 100, total: 150, speed: 20 })
    // Two lines at once were told once.
    expect(told).toHaveLength(3)
    local.cancel()
    expect(local.state()).toBeNull()
  } finally {
    vi.useRealTimers()
  }
})

/** A chat with a fake that answers /api/show with these capabilities and /api/chat with `body`. */
async function chatted(
  body: BodyInit,
  { can = ['vision'], think = false, thinking = undefined as object | undefined } = {},
) {
  const sent: unknown[] = []
  const written: string[] = []
  const local = ollama(
    async (url, init) => {
      sent.push(JSON.parse(init.body as string))
      return url.endsWith('/api/show')
        ? reply({ capabilities: can, thinking })
        : new Response(body)
    },
  )
  const answer = await local.chat('a:1b', [{ role: 'user', content: 'hi' }], {
    think,
    tokens: 5,
    signal: new AbortController().signal,
    onText: (text) => written.push(text),
  })
  return { answer, sent, written }
}

const piece = (content: string) => `${JSON.stringify({ message: { content }, done: false })}\n`
const last = '{"message":{"content":""},"done":true,"done_reason":"stop"}'

test('reads an answer up to the line that says it is done', async () => {
  const thinking = '{"message":{"thinking":"hm","content":""},"done":false}\n'
  const { answer, written } = await chatted(`${thinking}${piece('a')}\n${piece('b')}${last}`)
  expect(answer).toEqual({ state: 'done', text: 'ab', cut: false })
  expect(written).toEqual(['a', 'ab'])
  const short = `${piece('a')}{"done":true,"done_reason":"length"}\n`
  expect((await chatted(short)).answer).toEqual({ state: 'done', text: 'a', cut: true })

  const failed = { state: 'failed', reason: 'error' }
  for (const body of ['', piece('a'), `{"error":"words"}\n${last}`, `words\n${last}`, `{"done":"true"}`])
    expect((await chatted(body)).answer, body).toEqual(failed)
  expect((await chatted('x'.repeat(MAX_LINE + 1))).answer).toEqual(failed)

  const full = await chatted(`${piece('x'.repeat(MAX_ANSWER))}${last}`)
  expect(full.answer).toMatchObject({ state: 'done', cut: false })
  const over = await chatted(`${piece('x'.repeat(MAX_ANSWER))}${piece('y')}`)
  expect(over.answer).toEqual({ state: 'done', text: 'x'.repeat(MAX_ANSWER), cut: true })
})

test('says `think` only to a model that can think', async () => {
  const body = { model: 'a:1b', messages: [{ role: 'user', content: 'hi' }], stream: true }
  const options = { num_predict: 5 }
  expect((await chatted(last)).sent[1]).toEqual({ ...body, options })
  expect((await chatted(last, { think: true })).sent[1]).toEqual({ ...body, options })
  const can = ['vision', 'thinking']
  expect((await chatted(last, { can })).sent[1]).toEqual({ ...body, think: false, options })
  expect((await chatted(last, { can, think: true })).sent[1]).toEqual({
    ...body,
    think: true,
    options,
  })
  // A model that lists its values gets only one of them.
  const levels = { values: ['low', 'medium', 'high'], default: 'medium' }
  expect((await chatted(last, { can, thinking: levels })).sent[1]).toEqual({ ...body, options })
  const flags = { values: [true, false], default: true }
  expect((await chatted(last, { can, thinking: flags })).sent[1]).toEqual({
    ...body,
    think: false,
    options,
  })
})

test('says that a stopped answer was stopped, and asks no more', async () => {
  const stop = new AbortController()
  const fetch = vi.fn(async () => {
    stop.abort()
    throw new Error('aborted')
  })
  const answer = await ollama(fetch).chat('a:1b', [], {
    tokens: 5,
    signal: stop.signal,
    onText: () => {},
  })
  expect(answer).toEqual({ state: 'stopped' })
  expect(fetch).toHaveBeenCalledOnce()
})
