import { join, resolve } from 'node:path'
import { expect, test } from 'vitest'
import { appPath } from '../src/main/app-path'
import { readConfig } from '../src/main/config'
import { handle } from '../src/main/ipc'
import { serverStatus } from '../src/main/server-status'

test('reads both addresses, both optional', () => {
  expect(readConfig({})).toEqual({ orchestrator: undefined, identityProvider: undefined })
  for (const url of [
    'https://ai.example.test/api',
    'http://127.0.0.1:8000',
    'http://localhost:8000',
    'http://[::1]:8000',
  ]) {
    expect(readConfig({ BASEERAH_ORCHESTRATOR_URL: url }).orchestrator?.href).toContain(url)
    expect(readConfig({ BASEERAH_IDENTITY_PROVIDER_URL: url }).identityProvider).toBeDefined()
  }
})

test.each([
  'http://ai.example.test',
  'http://127.0.0.1.example.test',
  'http://10.0.0.1',
  'ftp://127.0.0.1',
  'https://user:secret@ai.example.test',
  'https://user@ai.example.test',
  'secret',
])('refuses %s without repeating it', (value) => {
  for (const name of ['BASEERAH_ORCHESTRATOR_URL', 'BASEERAH_IDENTITY_PROVIDER_URL']) {
    expect(() => readConfig({ [name]: value })).toThrow(name)
    expect(() => readConfig({ [name]: value })).not.toThrow(value)
  }
})

const root = resolve('renderer')

test('maps the app URL to a file in the renderer folder', () => {
  expect(appPath('app://baseerah/', root)).toBe(join(root, 'index.html'))
  expect(appPath('app://baseerah/assets/a%20b.js?x#y', root)).toBe(join(root, 'assets', 'a b.js'))
})

test.each([
  'app://other/',
  'app://baseerah:1/',
  'app://user@baseerah/',
  'file://baseerah/index.html',
  'app://baseerah/../secret',
  'app://baseerah/assets/..',
  'app://baseerah/%2e%2e/secret',
  'app://baseerah/.%2E/secret',
  'app://baseerah/..%2fsecret',
  'app://baseerah/..%5Csecret',
  'app://baseerah/..\\secret',
  'app://baseerah/a%00',
  'app://baseerah/a\0',
  'app://baseerah/%zz',
])('refuses %j', (url) => {
  expect(appPath(url, root)).toBeNull()
})

type Frame = { origin: string; parent: object | null } | null

function call(frame: Frame, ...args: unknown[]): unknown {
  let listener: (event: never, ...args: unknown[]) => unknown
  handle(
    { handle: (_channel, registered) => void (listener = registered) },
    'c',
    'app://baseerah',
    (values) => values.length === 0,
    () => 'done',
  )
  return listener!({ senderFrame: frame } as never, ...args)
}

test('answers the main frame of the app page', () => {
  expect(call({ origin: 'app://baseerah', parent: null })).toBe('done')
})

test.each<[string, Frame, unknown[]]>([
  ['no frame', null, []],
  ['another origin', { origin: 'http://127.0.0.1:1', parent: null }, []],
  ['a subframe', { origin: 'app://baseerah', parent: {} }, []],
  ['a payload', { origin: 'app://baseerah', parent: null }, ['secret']],
])('refuses %s', (_name, frame, args) => {
  expect(() => call(frame, ...args)).toThrow(/^refused$/)
})

const respond = (body: string, status = 200) =>
  serverStatus(new URL('https://ai.example.test/api/'), async (url, init) => {
    expect(url).toBe('https://ai.example.test/api/health')
    expect(init.redirect).toBe('error')
    return new Response(body, { status })
  })

test('reports the server version, or that it cannot', async () => {
  expect(await respond('{"status":"ok","version":"1.2.3"}')).toEqual({
    state: 'ok',
    version: '1.2.3',
  })
  for (const body of [
    'no',
    'null',
    '{"status":"down","version":"1"}',
    '{"status":"ok","version":1}',
    `{"status":"ok","version":"${'1'.repeat(65)}"}`,
  ])
    expect(await respond(body)).toEqual({ state: 'unreachable' })
  expect(await respond('{"status":"ok","version":"1"}', 500)).toEqual({ state: 'unreachable' })
  expect(await serverStatus(undefined, () => Promise.reject())).toEqual({
    state: 'not-configured',
  })
})
