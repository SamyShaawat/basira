import type { ElectronApplication, Page } from '@playwright/test'
import { NOTICE, expect, test } from './app'
import { listenUdp, serve } from './servers'

const csp =
  "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; " +
  "connect-src 'self' dicom:; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; " +
  "base-uri 'none'; form-action 'none'; frame-ancestors 'none'"

test('serves the page from app: with the policy, and breaks none of it', async ({ page }) => {
  await expect(page).toHaveTitle('Basira')
  expect(page.url()).toBe('app://basira/')

  const problems: string[] = []
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) problems.push(message.text())
  })
  await page.addInitScript(() => {
    const violations: string[] = []
    Object.assign(window, { violations })
    addEventListener('securitypolicyviolation', (event) => violations.push(event.blockedURI))
  })
  await page.reload()
  await expect(page.getByText(NOTICE, { exact: true })).toBeVisible()
  expect(
    await page.evaluate(() => (window as unknown as { violations: string[] }).violations),
  ).toEqual([])
  expect(problems).toEqual([])

  const headers = await page.evaluate(async () => {
    const response = await fetch(location.href)
    return [...response.headers]
  })
  expect(Object.fromEntries(headers)).toMatchObject({
    'content-security-policy': csp,
    'x-content-type-options': 'nosniff',
  })
})

/** Every way the page could ask another server for something. */
function reachOut(target: string): Promise<void> {
  const ws = target.replace('http', 'ws')
  const settled = (element: HTMLElement) =>
    new Promise<void>((resolve) => {
      element.onload = element.onerror = () => resolve()
      document.head.append(element)
      setTimeout(resolve, 1000)
    })
  const create = (tag: string, properties: object) =>
    Object.assign(document.createElement(tag), properties)

  return Promise.all([
    fetch(`${target}fetch`).catch(() => {}),
    new Promise<void>((resolve) => {
      const request = new XMLHttpRequest()
      request.onloadend = () => resolve()
      request.open('GET', `${target}xhr`)
      request.send()
    }),
    new Promise<void>((resolve) => {
      try {
        const socket = new WebSocket(`${ws}socket`)
        socket.onclose = () => resolve()
        // A refused socket does not always report it.
        setTimeout(resolve, 1000)
      } catch {
        resolve()
      }
    }),
    Promise.resolve(navigator.sendBeacon(`${target}beacon`, 'x')),
    settled(create('img', { src: `${target}image` })),
    settled(create('script', { src: `${target}script` })),
    settled(create('link', { rel: 'stylesheet', href: `${target}style` })),
    settled(create('link', { rel: 'prefetch', href: `${target}prefetch` })),
    settled(create('iframe', { src: `${target}frame` })),
    new Promise<void>((resolve) => {
      const form = create('form', { method: 'post', action: `${target}form` }) as HTMLFormElement
      document.body.append(form)
      form.submit()
      setTimeout(resolve, 1000)
    }),
  ]).then(() => {})
}

test('SP-01: the page has no Node and reaches no server', async ({ page }) => {
  await expect(page).toHaveTitle('Basira')
  expect(
    await page.evaluate(() =>
      ['require', 'process', 'module', 'Buffer', 'ipcRenderer'].filter((name) => name in window),
    ),
  ).toEqual([])
  expect(await page.evaluate(() => Object.keys(window.basira))).toEqual([
    'serverStatus',
    'exit',
    'openFolder',
    'openDropped',
    'openDicomdir',
    'openSamples',
    'cancelOpen',
    'closeStudy',
    'recent',
    'openRecent',
    'clearRecent',
    'onProgress',
    'providerKeys',
    'saveKey',
    'removeKey',
    'testKey',
    'providerModels',
    'localList',
    'localCheck',
    'localDownload',
    'localCancel',
    'localState',
    'onLocalProgress',
    'localGet',
    'localTest',
    'localStopTest',
    'onLocalTestText',
    'localAnalyze',
    'localStopAnalyze',
    'onLocalAnalyzeText',
    'localChat',
    'localStopChat',
    'onLocalChatText',
    'localSummary',
    'localStopSummary',
    'localPlan',
    'localStopPlan',
    'signInState',
    'onSignInState',
    'signIn',
    'cancelSignIn',
    'reopenSignIn',
    'signOut',
    'workSignedOut',
    'exportSummary',
    'printSummary',
    'openCompanyPage',
  ])

  const server = await serve()
  try {
    await page.evaluate(reachOut, server.url)
    expect(server.seen).toEqual({ requests: 0, connections: 0 })
    expect(page.url()).toBe('app://basira/')
  } finally {
    server.close()
  }
})

test('the content security policy alone refuses other origins', async ({ page }) => {
  await expect(page).toHaveTitle('Basira')
  const server = await serve()
  try {
    // A violation event means the policy refused it, whatever the filter would do.
    const refused = await page.evaluate(async (target) => {
      const directives: string[] = []
      addEventListener('securitypolicyviolation', (event) =>
        directives.push(event.effectiveDirective),
      )
      await fetch(target).catch(() => {})
      document.body.append(Object.assign(document.createElement('img'), { src: target }))
      const script = document.createElement('script')
      script.textContent = 'window.inline = true'
      document.body.append(script)
      // A later task: DevTools may evaluate strings while its own call runs.
      const evaluated = await new Promise<boolean>((resolve) =>
        setTimeout(() => {
          try {
            eval('1')
            resolve(true)
          } catch {
            resolve(false)
          }
        }),
      )
      await new Promise((resolve) => setTimeout(resolve, 500))
      return { directives: directives.sort(), evaluated, inline: 'inline' in window }
    }, server.url)
    expect(refused).toEqual({
      directives: ['connect-src', 'img-src', 'script-src', 'script-src-elem'],
      evaluated: false,
      inline: false,
    })
  } finally {
    server.close()
  }
})

test('the session filter alone refuses other servers', async ({ app, page }) => {
  await expect(page).toHaveTitle('Basira')
  const server = await serve()
  try {
    // A request of main itself, and a page without any policy, both on the window's session.
    const results = await app.evaluate(async ({ BrowserWindow, session }, target) => {
      const main = await session.defaultSession.fetch(target).then(
        () => 'reached',
        (error: Error) => error.message,
      )
      const window = new BrowserWindow({ show: false })
      await window.loadURL('about:blank')
      const blank = await window.webContents.executeJavaScript(`Promise.all([
        fetch('${target}', { mode: 'no-cors' }).then(() => 'reached', () => 'refused'),
        new Promise((resolve) => {
          const socket = new WebSocket('${target.replace('http', 'ws')}')
          socket.onclose = () => resolve('closed')
        }),
      ])`)
      window.destroy()
      return { main, blank }
    }, server.url)
    expect(results).toEqual({ main: 'net::ERR_BLOCKED_BY_CLIENT', blank: ['refused', 'closed'] })
    expect(server.seen).toEqual({ requests: 0, connections: 0 })
  } finally {
    server.close()
  }
})

/** Gathers ICE candidates, which contacts the STUN and TURN servers. */
function gather(host: string, udp: number, tcp: number): string {
  return `(async () => {
    try {
      const peer = new RTCPeerConnection({ iceServers: [
        { urls: 'stun:${host}:${udp}' },
        { urls: 'turn:127.0.0.1:${tcp}?transport=tcp', username: 'u', credential: 'p' },
      ] })
      peer.createDataChannel('x')
      await peer.setLocalDescription()
      await new Promise((resolve) => setTimeout(resolve, 3000))
      peer.close()
    } catch {}
  })()`
}

async function probe(run: (script: string) => Promise<unknown>) {
  const udp = await listenUdp()
  const tcp = await serve()
  try {
    await run(gather(udp.host, udp.port, tcp.port))
    return { datagrams: udp.seen.datagrams > 0, connections: tcp.seen.connections > 0 }
  } finally {
    udp.close()
    tcp.close()
  }
}

test('WebRTC sends nothing', async ({ app, page }: { app: ElectronApplication; page: Page }) => {
  await expect(page).toHaveTitle('Basira')
  expect(await probe((script) => page.evaluate(script))).toEqual({
    datagrams: false,
    connections: false,
  })

  // The probe itself works: a window without the app's restrictions reaches both. WebRTC needs a
  // network interface other than loopback, so this half fails on a machine that is offline.
  const control = await probe((script) =>
    app.evaluate(async ({ BrowserWindow }, script) => {
      const window = new BrowserWindow({ show: false, webPreferences: { partition: 'control' } })
      window.webContents.setWebRTCIPHandlingPolicy('default')
      await window.loadURL('about:blank')
      await window.webContents.executeJavaScript(script)
      window.destroy()
    }, script),
  )
  expect(control).toEqual({ datagrams: true, connections: true })
})

test('refuses bad app: and dicom: requests', async ({ app, page }) => {
  await expect(page).toHaveTitle('Basira')
  const requests: [string, string, number][] = [
    ['GET', 'app://basira/', 200],
    ['GET', 'app://basira/index.html', 200],
    ['GET', 'app://basira/missing.js', 404],
    ['GET', 'app://other/index.html', 400],
    ['GET', 'app://basira/..%2f..%2fpackage.json', 400],
    ['GET', 'app://basira/..%5c..%5cpackage.json', 400],
    ['GET', 'app://basira/index.html%00', 400],
    ['POST', 'app://basira/', 400],
    ['GET', 'dicom://instance/00000000-0000-4000-8000-000000000000', 404],
    ['POST', 'dicom://instance/00000000-0000-4000-8000-000000000000', 400],
    ['GET', 'dicom://instance/1', 400],
    ['GET', 'dicom://instance/..%2f..%2fetc%2fpasswd', 400],
    ['GET', 'dicom://file/etc/passwd', 400],
  ]
  const statuses = await app.evaluate(
    async ({ session }, requests) =>
      Promise.all(
        requests.map(async ([method, url]) => {
          const response = await session.defaultSession.fetch(url, { method })
          return [method, url, response.status]
        }),
      ),
    requests,
  )
  expect(statuses).toEqual(requests)

  // The page may read what dicom: answers.
  expect(
    await page.evaluate(
      async () => (await fetch('dicom://instance/00000000-0000-4000-8000-000000000000')).status,
    ),
  ).toBe(404)
})

test('lets the page use data: and blob: images and blob: workers', async ({ page }) => {
  await expect(page).toHaveTitle('Basira')
  const results = await page.evaluate(async () => {
    const canvas = document.createElement('canvas')
    const blob = await new Promise<Blob>((resolve) => canvas.toBlob((made) => resolve(made!)))
    const image = (src: string) =>
      new Promise<boolean>((resolve) => {
        const element = new Image()
        element.onload = () => resolve(true)
        element.onerror = () => resolve(false)
        element.src = src
      })
    const worker = new Worker(URL.createObjectURL(new Blob(["postMessage('ran')"])))
    return [
      await image(canvas.toDataURL()),
      await image(URL.createObjectURL(blob)),
      await new Promise((resolve) => (worker.onmessage = (event) => resolve(event.data))),
    ]
  })
  expect(results).toEqual([true, true, 'ran'])
})
