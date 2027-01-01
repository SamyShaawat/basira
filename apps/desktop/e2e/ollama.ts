// A fake Ollama on a free loopback port. A Chromium host rule leads the fixed address to it and no
// other name resolves, so no real Ollama and no outside address is reached.
import { once } from 'node:events'
import { createServer, type IncomingHttpHeaders, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, launch, test as base } from './app'

export const ADDRESS = 'http://127.0.0.1:11434'
export const GB = 1e9

/** Replaces the switch of app.ts: the last one counts. */
export const hosts = (target: string, ...keep: number[]) =>
  `--host-resolver-rules=MAP 127.0.0.1:11434 ${target}, ` +
  // A test's own proxy and servers stay reachable.
  keep.map((port) => `MAP 127.0.0.1:${port} 127.0.0.1:${port}, `).join('') +
  'MAP * ~NOTFOUND'

export type Seen = { method: string; url: string; headers: IncomingHttpHeaders; body: string }
type Model = { name: string; size?: unknown; remote_host?: unknown; remote_model?: unknown }

async function fakeOllama() {
  const fake = {
    port: 0,
    seen: [] as Seen[],
    connections: 0,
    /** Requests are dropped without an answer, as if nothing ran. */
    off: false,
    /** The answer to /api/tags: models, or a status and a text. */
    tags: [] as Model[] | [number, string],
    /** What /api/show says of a model: a body, or a status. Others read images. */
    show: {} as Record<string, object | number>,
    /** While set, answers of /api/tags and /api/show wait here. */
    held: undefined as (() => void)[] | undefined,
    release() {
      for (const answer of fake.held!) answer()
      fake.held = undefined
    },
    redirect: false,
    /** The answers of /api/pull, which the test writes; how many were cut off. */
    pulls: [] as ServerResponse[],
    cut: 0,
    pullStatus: 200,
    /** The answers of /api/chat, which the test writes; how many were cut off. */
    chats: [] as ServerResponse[],
    chatsCut: 0,
    chatStatus: 200,
    /** Writes to the newest answer: a line, or a piece of the stream as it is. */
    say: (piece: object | string | Buffer) =>
      void fake.chats
        .at(-1)!
        .write(typeof piece === 'string' || Buffer.isBuffer(piece) ? piece : `${JSON.stringify(piece)}\n`),
    /** Writes to the newest download, one string a piece of the stream. */
    write: (text: string) => void fake.pulls.at(-1)!.write(text),
    line: (event: object) => fake.write(`${JSON.stringify(event)}\n`),
    end: () => void fake.pulls.at(-1)!.end(),
  }
  const server = createServer((request, response) => {
    let body = ''
    request.on('data', (chunk) => (body += String(chunk)))
    request.on('end', () => {
      const { method, url, headers } = request
      fake.seen.push({ method: method!, url: url!, headers, body })
      if (fake.off) return void request.socket.destroy()
      // A page of another origin, for the test of callers.
      if (url === '/') return void response.end('<title>x</title>')
      if (fake.redirect)
        return void response.writeHead(307, { location: `${ADDRESS}/elsewhere` }).end()
      if (url === '/api/pull') {
        response.writeHead(fake.pullStatus, { 'content-type': 'application/x-ndjson' })
        response.flushHeaders()
        response.on('close', () => response.writableFinished || fake.cut++)
        return void fake.pulls.push(response)
      }
      if (url === '/api/chat') {
        response.writeHead(fake.chatStatus, { 'content-type': 'application/x-ndjson' })
        response.flushHeaders()
        response.on('close', () => response.writableFinished || fake.chatsCut++)
        return void fake.chats.push(response)
      }
      const answer = () => {
        const [status, text] = ((): [number, string] => {
          if (url === '/api/tags') {
            const { tags } = fake
            return typeof tags[0] === 'number'
              ? (tags as [number, string])
              : [200, JSON.stringify({ models: tags })]
          }
          const { model } = JSON.parse(body) as { model: string }
          const shown = fake.show[model] ?? { capabilities: ['completion', 'vision'] }
          return typeof shown === 'number'
            ? [shown, '{"error":"words of Ollama"}']
            : [200, JSON.stringify(shown)]
        })()
        response
          .writeHead(status, { 'content-type': 'application/json', 'set-cookie': 'a=b' })
          .end(text)
      }
      if (fake.held) fake.held.push(answer)
      else answer()
    })
  }).listen(0, '127.0.0.1')
  server.on('connection', () => fake.connections++)
  await once(server, 'listening')
  fake.port = (server.address() as AddressInfo).port
  return Object.assign(fake, {
    close: () => {
      server.closeAllConnections()
      server.close()
    },
  })
}
export type Fake = Awaited<ReturnType<typeof fakeOllama>>

export const test = base.extend<{ fake: Fake }>({
  // Playwright requires a destructuring pattern, even an empty one.
  // eslint-disable-next-line no-empty-pattern
  fake: async ({}, use) => {
    const fake = await fakeOllama()
    await use(fake)
    fake.close()
  },
  app: async ({ userData, env, fake }, use) => {
    const app = await launch(userData, env, [hosts(`127.0.0.1:${fake.port}`)])
    await use(app)
    await app.close()
  },
})

/** A line of a chat's answer, and the line that ends it. */
export const said = (content: string) => ({ message: { role: 'assistant', content }, done: false })
export const end = (reason = 'stop') => ({ message: { content: '' }, done: true, done_reason: reason })

/** Waits for the chat with this number, the first being 1. */
export const chat = async (fake: Fake, number: number) => {
  await expect.poll(() => fake.chats.length, { timeout: 20_000 }).toBe(number)
}
/** Answers the newest chat and ends it. */
export function finish(fake: Fake, ...lines: (object | string)[]) {
  for (const line of lines) fake.say(line)
  fake.chats.at(-1)!.end()
}

export type Body = {
  model: string
  messages: { role: string; content: string; images?: string[] }[]
  stream: boolean
  options: { num_predict: number; num_ctx?: number }
  think?: boolean
}
/** What was sent to /api/chat. */
export const bodies = (fake: Fake) =>
  requests(fake, '/api/chat').map(({ body }) => JSON.parse(body) as Body)

export const installed = (name: string, size = 2.7 * GB) => ({ name, size })
export const requests = (fake: Fake, url: string) => fake.seen.filter((seen) => seen.url === url)
export { expect }
