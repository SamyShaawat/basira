import { expect, test, vi } from 'vitest'
import { catalogue, cloudName, localName } from '../src/core/local-models'
import { MAX_LINE, ollama, readList } from '../src/main/ollama'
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
  ollama(async () => answer(), () => {})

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
  expect(await ollama(fetch, () => {}).check('a:cloud')).toBe('error')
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
    (state) => told.push(state),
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
      (state) => told.push(state),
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
