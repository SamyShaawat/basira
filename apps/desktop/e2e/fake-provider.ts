// The fake cloud providers: their host names lead to an HTTPS server on loopback, whose
// certificate only the test accepts. No provider is contacted, and no keyring is touched.
import type { ElectronApplication } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import type { IncomingHttpHeaders, IncomingMessage, ServerResponse } from 'node:http'
import { createServer } from 'node:https'
import type { AddressInfo } from 'node:net'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { launch, test as base } from './app'

// Plainly fake: nothing a secret scanner could take for a key.
export const KEY = 'not-a-real-key'

export const endpoints = [
  ['openai', 'OpenAI', 'api.openai.com', '/v1/models'],
  ['gemini', 'Gemini', 'generativelanguage.googleapis.com', '/v1beta/models'],
  ['claude', 'Claude', 'api.anthropic.com', '/v1/models'],
  ['openrouter', 'OpenRouter', 'openrouter.ai', '/api/v1/key'],
] as const

export type Seen = { method: string; url: string; headers: IncomingHttpHeaders; body: string }
export type Answer = (url: URL, response: ServerResponse) => void

async function fakeProvider(folder: string) {
  const [key, cert] = [join(folder, 'key.pem'), join(folder, 'cert.pem')]
  // Made for this run and deleted with its folder.
  execFileSync(
    'openssl',
    ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=fake'].concat(
      ['-keyout', key, '-out', cert],
    ),
    { stdio: 'ignore' },
  )
  const fake = {
    /** Requests of the key test. */
    seen: [] as Seen[],
    /** Requests for a model list, kept apart, and what answers them. */
    listed: [] as Seen[],
    lists: {} as Partial<Record<string, Answer>>,
    port: 0,
    connections: 0,
    /** Answers every request with a body, the chat's among them, when set. */
    post: undefined as ((request: Seen, response: ServerResponse, raw: IncomingMessage) => void) | undefined,
    status: 200,
    headers: {} as Record<string, string>,
    /** While set, requests wait here. */
    held: undefined as ServerResponse[] | undefined,
    release() {
      for (const response of fake.held!) response.writeHead(fake.status).end()
      fake.held = undefined
    },
  }
  const server = createServer(
    { key: await readFile(key), cert: await readFile(cert) },
    (request, response) => {
      let body = ''
      request.on('data', (chunk) => (body += String(chunk)))
      request.on('end', () => {
        const { method, url, headers } = request
        const seen = { method: method!, url: url!, headers, body }
        const list = /\/models\?|^\/api\/v1\/models$/.test(url!)
        ;(list ? fake.listed : fake.seen).push(seen)
        const answer = list && fake.lists[headers.host!]
        if (answer) return answer(new URL(url!, `https://${headers.host}`), response)
        if (method === 'POST' && fake.post) return fake.post(seen, response, request)
        if (!list && fake.held) return void fake.held.push(response)
        response
          .writeHead(fake.status, {
            // Neither may make a difference to the next test.
            'set-cookie': 'a=b; Secure; SameSite=None',
            'cache-control': 'max-age=60',
            ...fake.headers,
          })
          .end('words of the provider')
      })
    },
  ).listen(0, '127.0.0.1')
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
export type Fake = Awaited<ReturnType<typeof fakeProvider>>

/** One event of a provider's streamed answer. */
export const sse = (event: object) => `data: ${JSON.stringify(event)}\n\n`

/** A name on the internet for a server of the Custom provider, answered by the same fake. */
export const OWN_HOST = 'llm.example.test'

/** Replaces the switch of app.ts: the last one counts. */
export const hosts = (port: number) =>
  '--host-resolver-rules=' +
  [...endpoints.map(([, , host]) => host), OWN_HOST]
    .map((host) => `MAP ${host} 127.0.0.1:${port}`)
    .join(', ') +
  ', MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'

/** Accepts the fake's certificate on the sessions that reach a name. */
export async function trust(app: ElectronApplication) {
  // Sessions exist only from 'ready', which the first window is after.
  await app.firstWindow()
  await app.evaluate(({ session }) => {
    for (const partition of ['providers', 'custom-public'])
      session.fromPartition(partition).setCertificateVerifyProc((_request, done) => done(0))
  })
}

/**
 * Replaces the system's encryption, so that no keyring is touched. 'sealed' is text reversed;
 * every call is noted.
 */
export const seal = (
  app: ElectronApplication,
  how: { backend?: string; available?: boolean; broken?: boolean } = {},
) =>
  app.evaluate(
    ({ safeStorage }, { backend = 'gnome_libsecret', available = true, broken = false }) => {
      const calls: string[] = []
      Object.assign(globalThis, { calls })
      const flip = (text: string) => [...text].reverse().join('')
      Object.assign(safeStorage, {
        getSelectedStorageBackend: () => backend,
        isAsyncEncryptionAvailable: async () => (calls.push('available'), available),
        encryptStringAsync: async (text: string) => {
          calls.push('encrypt')
          if (broken) throw new Error(text)
          return Buffer.from(`sealed ${flip(text)}`)
        },
        decryptStringAsync: async (sealed: Buffer) => {
          calls.push('decrypt')
          const text = String(sealed)
          if (!text.startsWith('sealed ')) throw new Error('not ours')
          return { result: flip(text.slice(7)), shouldReEncrypt: false }
        },
      })
    },
    how,
  )
export const calls = (app: ElectronApplication) =>
  app.evaluate(() => (globalThis as unknown as { calls: string[] }).calls)

export const test = base.extend<{ fake: Fake }>({
  fake: async ({ data }, use) => {
    const fake = await fakeProvider(data)
    await use(fake)
    fake.close()
  },
  app: async ({ userData, env, fake }, use) => {
    const app = await launch(userData, env, [hosts(fake.port)])
    await trust(app)
    await seal(app)
    await use(app)
    await app.close()
  },
})
