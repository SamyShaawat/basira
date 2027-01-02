import { expect, test } from 'vitest'
import { rulesBroken } from './helpers'

const rules = ['local/boundaries', 'no-restricted-globals']

const broken = async (filePath: string, code: string) =>
  (await rulesBroken(filePath, code)).some((rule) => rules.includes(rule))

const modules = ['http', 'https', 'http2', 'net', 'tls', 'dgram', 'dns', 'undici']

test.each([
  ...modules.flatMap((name) => [`import '${name}'`, `import 'node:${name}'`]),
  "import 'dns/promises'",
  "export const load = () => import('node:net')",
  "export const net = require('net')",
  "export const get = () => fetch('x')",
  "export const get = () => globalThis.fetch('x')",
  "export const socket = () => new WebSocket('x')",
])('main may not write %s', async (code) => {
  expect(await broken('src/main/a.ts', code)).toBe(true)
})

test('only the listener of sign-in may open one, and only with node:http', async () => {
  const listener = 'src/main/callback.ts'
  expect(await broken(listener, "import 'node:http'")).toBe(false)
  for (const name of ['http', 'node:https', 'node:net'])
    expect(await broken(listener, `import '${name}'`)).toBe(true)
})

test.each([
  "import 'node:fs'",
  'export const get = (session: { fetch(url: string): void }) => session.fetch(String())',
])('main may write %s', async (code) => {
  expect(await broken('src/main/a.ts', code)).toBe(false)
})
