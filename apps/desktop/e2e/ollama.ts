// The test side of ollama-server.ts. A Chromium host rule leads the fixed address to it and no
// other name resolves, so no real Ollama and no outside address is reached.
import { expect, launch, test as base } from './app'
import { type Fake, fakeOllama } from './ollama-server'

export { ADDRESS, type Fake, type Seen } from './ollama-server'
export const GB = 1e9

/** Replaces the switch of app.ts: the last one counts. */
export const hosts = (target: string, ...keep: number[]) =>
  `--host-resolver-rules=MAP 127.0.0.1:11434 ${target}, ` +
  // A test's own proxy and servers stay reachable.
  keep.map((port) => `MAP 127.0.0.1:${port} 127.0.0.1:${port}, `).join('') +
  'MAP * ~NOTFOUND'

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
