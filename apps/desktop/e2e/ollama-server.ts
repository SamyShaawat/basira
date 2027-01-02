// A fake Ollama on a loopback port. No Playwright: tools/video/stand-ins.ts runs it too.
import { once } from 'node:events'
import { createServer, type IncomingHttpHeaders, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'

export const ADDRESS = 'http://127.0.0.1:11434'

export type Seen = { method: string; url: string; headers: IncomingHttpHeaders; body: string }
type Model = { name: string; size?: unknown; remote_host?: unknown; remote_model?: unknown }

export async function fakeOllama(port = 0) {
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
  }).listen(port, '127.0.0.1')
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
