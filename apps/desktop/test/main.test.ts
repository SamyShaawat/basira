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
    expect(readConfig({ BASIRA_ORCHESTRATOR_URL: url }).orchestrator?.href).toContain(url)
    expect(readConfig({ BASIRA_IDENTITY_PROVIDER_URL: url }).identityProvider).toBeDefined()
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
  for (const name of ['BASIRA_ORCHESTRATOR_URL', 'BASIRA_IDENTITY_PROVIDER_URL']) {
    expect(() => readConfig({ [name]: value })).toThrow(name)
    expect(() => readConfig({ [name]: value })).not.toThrow(value)
  }
})

const root = resolve('renderer')

test('maps the app URL to a file in the renderer folder', () => {
  expect(appPath('app://basira/', root)).toBe(join(root, 'index.html'))
  expect(appPath('app://basira/assets/a%20b.js?x#y', root)).toBe(join(root, 'assets', 'a b.js'))
})

test.each([
  'app://other/',
  'app://basira:1/',
  'app://user@basira/',
  'file://basira/index.html',
  'app://basira/../secret',
  'app://basira/assets/..',
  'app://basira/%2e%2e/secret',
  'app://basira/.%2E/secret',
  'app://basira/..%2fsecret',
  'app://basira/..%5Csecret',
  'app://basira/..\\secret',
  'app://basira/a%00',
  'app://basira/a\0',
  'app://basira/%zz',
])('refuses %j', (url) => {
  expect(appPath(url, root)).toBeNull()
})

type Frame = { origin: string; parent: object | null } | null

function call(frame: Frame, ...args: unknown[]): unknown {
  let listener: (event: never, ...args: unknown[]) => unknown
  handle(
    { handle: (_channel, registered) => void (listener = registered) },
    'c',
    'app://basira',
    (values) => values.length === 0,
    () => 'done',
  )
  return listener!({ senderFrame: frame } as never, ...args)
}

test('answers the main frame of the app page', () => {
  expect(call({ origin: 'app://basira', parent: null })).toBe('done')
})

test.each<[string, Frame, unknown[]]>([
  ['no frame', null, []],
  ['another origin', { origin: 'http://127.0.0.1:1', parent: null }, []],
  ['a subframe', { origin: 'app://basira', parent: {} }, []],
  ['a payload', { origin: 'app://basira', parent: null }, ['secret']],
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
  expect(await serverStatus(undefined, () => Promise.reject(new Error()))).toEqual({
    state: 'not-configured',
  })
})
