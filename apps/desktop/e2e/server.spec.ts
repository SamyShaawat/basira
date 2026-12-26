import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import type { RequestListener } from 'node:http'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { appDir, appEnv, expect, launch, offline, test as base } from './app'
import { serve } from './servers'

const health: RequestListener = (_request, response) =>
  response.end(JSON.stringify({ status: 'ok', version: '1.2.3' }))

// Both configured servers are fakes on loopback. A test changes how the orchestrator answers.
const test = base.extend<{
  orchestrator: Awaited<ReturnType<typeof serve>> & { answer: RequestListener }
  identityProvider: Awaited<ReturnType<typeof serve>>
}>({
  // eslint-disable-next-line no-empty-pattern
  orchestrator: async ({}, use) => {
    const fake = { answer: health }
    const server = await serve((request, response) => {
      if (request.url !== '/health') return void response.writeHead(404).end()
      fake.answer(request, response)
    })
    await use(Object.assign(fake, server))
    server.close()
  },
  // eslint-disable-next-line no-empty-pattern
  identityProvider: async ({}, use) => {
    const server = await serve(health)
    await use(server)
    server.close()
  },
  env: async ({ orchestrator, identityProvider }, use) =>
    use({
      BASEERAH_ORCHESTRATOR_URL: orchestrator.url,
      BASEERAH_IDENTITY_PROVIDER_URL: identityProvider.url,
    }),
})

test('reports the orchestrator, following no redirect', async ({
  page,
  orchestrator,
  identityProvider,
}) => {
  const status = () => page.evaluate(() => window.baseerah.serverStatus())
  await expect(page).toHaveTitle('Baseerah')
  expect(await status()).toEqual({ state: 'ok', version: '1.2.3' })
  expect(orchestrator.seen.requests).toBe(1)

  const unreachable = { state: 'unreachable' }
  orchestrator.answer = (_request, response) =>
    response.writeHead(500).end('{"status":"ok","version":"1"}')
  expect(await status()).toEqual(unreachable)
  orchestrator.answer = (_request, response) => response.end('{"status":"ok"}')
  expect(await status()).toEqual(unreachable)

  // The target is an allowed origin, so only the redirect rule keeps it untouched.
  orchestrator.answer = (_request, response) =>
    response.writeHead(302, { location: `${identityProvider.url}health` }).end()
  expect(await status()).toEqual(unreachable)
  expect(identityProvider.seen.requests).toBe(0)

  orchestrator.close()
  expect(await status()).toEqual(unreachable)
})

test.describe('without a configured server', () => {
  // eslint-disable-next-line no-empty-pattern
  test.use({ env: async ({}, use) => use({}) })

  test('says so', async ({ page }) => {
    await expect(page).toHaveTitle('Baseerah')
    expect(await page.evaluate(() => window.baseerah.serverStatus())).toEqual({
      state: 'not-configured',
    })
  })
})

test("main's session reaches the configured origins only", async ({
  app,
  page,
  identityProvider,
}) => {
  await expect(page).toHaveTitle('Baseerah')
  const other = await serve(health)
  try {
    const results = await app.evaluate(
      async ({ session }, urls) =>
        Promise.all(
          urls.map((url) =>
            session
              .fromPartition('server')
              .fetch(url)
              .then(
                (response) => String(response.status),
                (error: Error) => error.message,
              ),
          ),
        ),
      [identityProvider.url, other.url],
    )
    expect(results).toEqual(['200', 'net::ERR_BLOCKED_BY_CLIENT'])
    expect(other.seen).toEqual({ requests: 0, connections: 0 })
  } finally {
    other.close()
  }
})

test('SP-02: refuses another origin, a payload and an unknown channel', async ({
  app,
  page,
  orchestrator,
}) => {
  await expect(page).toHaveTitle('Baseerah')
  const elsewhere = await serve((_request, response) => response.end('<title>x</title>'))
  try {
    const results = await app.evaluate(
      async ({ BrowserWindow }, { preload, url }) => {
        const attempt = async (window: Electron.BrowserWindow, script: string) =>
          window.webContents.executeJavaScript(
            `${script}.then((value) => value.state, (error) => error.message)`,
          )
        // Another origin with the same preload, outside the locked session.
        const other = new BrowserWindow({
          show: false,
          webPreferences: { preload, partition: 'other' },
        })
        await other.loadURL(url)
        // Our origin, but able to send anything.
        const raw = new BrowserWindow({
          show: false,
          webPreferences: { nodeIntegration: true, contextIsolation: false, sandbox: false },
        })
        await raw.loadURL('app://baseerah/')
        const invoke = (...args: string[]) =>
          attempt(raw, `require('electron').ipcRenderer.invoke(${args.map((a) => `'${a}'`)})`)
        const results = [
          await attempt(other, 'window.baseerah.serverStatus()'),
          await invoke('server:status', 'payload'),
          await invoke('server:other'),
          await invoke('server:status'),
        ]
        other.destroy()
        raw.destroy()
        return results
      },
      { preload: join(appDir, 'out', 'preload', 'index.cjs'), url: elsewhere.url },
    )
    const refused = expect.stringMatching(/: Error: refused$/)
    expect(results).toEqual([
      refused,
      refused,
      expect.stringContaining('No handler registered'),
      'ok',
    ])
    expect(orchestrator.seen.requests).toBe(1)
  } finally {
    elsewhere.close()
  }
})

test('ignores an automatic proxy script at startup', async ({ userData, env }) => {
  const pac = await serve()
  try {
    const app = await launch(userData, env, [`--proxy-pac-url=${pac.url}proxy.pac`])
    try {
      const page = await app.firstWindow()
      await expect(page).toHaveTitle('Baseerah')
      expect(await page.evaluate(() => window.baseerah.serverStatus())).toMatchObject({ state: 'ok' })
    } finally {
      await app.close()
    }
    expect(pac.seen.connections).toBe(0)
  } finally {
    pac.close()
  }
})

test('a fixed proxy receives HTTPS only, with no direct retry', async ({ userData, env, identityProvider }) => {
  const proxy = await serve()
  const file = join(userData, 'proxy-log.json')
  try {
    const app = await launch(userData, {
      ...env,
      BASEERAH_ORCHESTRATOR_URL: 'https://server.invalid',
      HTTPS_PROXY: proxy.url,
    }, [`--log-net-log=${file}`])
    try {
      const page = await app.firstWindow()
      await expect(page).toHaveTitle('Baseerah')
      expect(await page.evaluate(() => window.baseerah.serverStatus())).toEqual({ state: 'unreachable' })
      expect(await app.evaluate(({ session }, url) =>
        session.fromPartition('server').resolveProxy(url), identityProvider.url)).toBe('DIRECT')
    } finally {
      await app.close()
    }
    expect(proxy.tunnels).toEqual(['server.invalid:443'])
    const log = JSON.parse(await readFile(file, 'utf8')) as NetLog
    const resolver = log.constants.logEventTypes['HOST_RESOLVER_MANAGER_REQUEST']
    expect(log.events.filter(({ type, params }) =>
      type === resolver && String(params?.['host']).includes('~NOTFOUND'))).toEqual([])
  } finally {
    proxy.close()
  }
})

test.describe('an invalid address', () => {
  for (const name of ['BASEERAH_ORCHESTRATOR_URL', 'BASEERAH_IDENTITY_PROVIDER_URL', 'HTTPS_PROXY']) {
    test(`in ${name} stops the app before any window`, async ({ userData }) => {
      const electron = createRequire(import.meta.url)('electron') as unknown as string
      const result = await new Promise<{ code: unknown; stderr: string }>((resolve) => {
        execFile(
          electron,
          [appDir, `--user-data-dir=${userData}`, offline],
          {
            env: appEnv({ [name]: 'http://user:secret@127.0.0.1:1' }),
            timeout: 15_000,
            killSignal: 'SIGKILL',
          },
          (error, _stdout, stderr) => resolve({ code: error?.code ?? 0, stderr }),
        )
      })
      expect(result.code).toBe(1)
      expect(result.stderr).toContain(name)
      expect(result.stderr).not.toContain('secret')
    })
  }
})

type NetLog = {
  constants: { logEventTypes: Record<string, number> }
  events: { type: number; params?: Record<string, unknown> }[]
}

test('a whole launch connects to the orchestrator only', async ({
  userData,
  env,
  orchestrator,
}) => {
  const file = join(userData, 'net-log.json')
  const app = await launch(userData, env, [`--log-net-log=${file}`])
  try {
    const page = await app.firstWindow()
    await expect(page).toHaveTitle('Baseerah')
    expect(await page.evaluate(() => window.baseerah.serverStatus())).toMatchObject({
      state: 'ok',
    })
  } finally {
    await app.close()
  }

  const log = JSON.parse(await readFile(file, 'utf8')) as NetLog
  const names = new Map(Object.entries(log.constants.logEventTypes).map(([k, v]) => [v, k]))
  // Where a socket or a name lookup was aimed.
  const targets = log.events.flatMap(({ type, params }) => {
    const name = names.get(type)!
    const target = params?.['address'] ?? params?.['host']
    return /CONNECT|HOST_RESOLVER|DNS/.test(name) && target ? [`${name} ${String(target)}`] : []
  })
  // Chromium's IPv6 route check: it connects a UDP socket to this address and sends nothing.
  const probe = /^(UDP|SOCKET)_CONNECT \[2001:4860:4860::8888\]:443$/
  const address = `127.0.0.1:${orchestrator.port}`
  const expected = (target: string) =>
    target.endsWith(` ${address}`) || target.endsWith(` http://${address}`)
  expect(targets.filter(expected)).not.toEqual([])
  expect(targets.filter((target) => !expected(target) && !probe.test(target))).toEqual([])
})
