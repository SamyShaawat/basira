import { ESLint } from 'eslint'
import { join } from 'node:path'
import { expect, test } from 'vitest'

const eslint = new ESLint({ cwd: join(import.meta.dirname, '..') })
const rules = ['local/boundaries', 'no-restricted-globals']

async function broken(filePath: string, code: string): Promise<boolean> {
  const [result] = await eslint.lintText(code, { filePath })
  expect(result!.fatalErrorCount).toBe(0)
  return result!.messages.some((message) => rules.includes(message.ruleId!))
}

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

test.each([
  "import 'node:fs'",
  'export const get = (session: { fetch(url: string): void }) => session.fetch(String())',
])('main may write %s', async (code) => {
  expect(await broken('src/main/a.ts', code)).toBe(false)
})
