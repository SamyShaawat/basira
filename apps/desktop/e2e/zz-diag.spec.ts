// Temporary, never merged: where does the first image's time go on GitHub's Windows machines?
import { expect, launch, openFolder, test, write } from './app'
import { namedSeries, SIZE, windowText } from './drawing'

const MODES = [
  { mode: 'gpu', starts: 40, flags: [] as string[] },
  { mode: 'no-gpu', starts: 20, flags: ['--disable-gpu', '--disable-software-rasterizer'] },
]
const SLOW = 200

/** In the page, before the first study: what may block, and how long it took. */
function spy(slow: number) {
  const calls: string[] = []
  const long: number[] = []
  let drawn = 0
  Object.assign(window, { diag: () => ({ calls, long, drawn, origin: performance.timeOrigin }) })
  const time = (proto: object, name: string, label: (args: unknown[]) => string | undefined) => {
    const real = (proto as Record<string, (...args: unknown[]) => unknown>)[name]!
    Object.assign(proto, {
      [name](this: unknown, ...args: unknown[]) {
        const from = performance.now()
        const made = real.apply(this, args)
        const took = Math.round(performance.now() - from)
        const what = label(args)
        if (what && (took > slow || what.startsWith('getContext(webgl'))) calls.push(`${what}=${took}ms@${Math.round(from)}`)
        return made
      },
    })
  }
  for (const proto of [HTMLCanvasElement.prototype, OffscreenCanvas.prototype])
    time(proto, 'getContext', (args) => `getContext(${String(args[0])})`)
  for (const proto of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype])
    for (const name of [
      'getParameter', 'getExtension', 'getSupportedExtensions', 'getShaderPrecisionFormat', 'compileShader',
      'getShaderParameter', 'linkProgram', 'getProgramParameter', 'useProgram', 'readPixels', 'texImage2D',
      'texImage3D', 'texStorage2D', 'texStorage3D', 'checkFramebufferStatus', 'getError', 'drawArrays',
      'drawElements', 'flush', 'finish',
    ])
      if (name in proto) time(proto, name, () => name)
  new PerformanceObserver((list) => long.push(...list.getEntries().map((e) => Math.round(e.duration)))).observe({
    entryTypes: ['longtask'],
  })
  document.addEventListener('CORNERSTONE_IMAGE_RENDERED', () => (drawn ||= performance.now()), true)
}

type Diag = { calls: string[]; long: number[]; drawn: number; origin: number }

test.describe.configure({ mode: 'parallel' })

for (const { mode, starts, flags } of MODES)
  for (let i = 0; i < starts; i++)
    test(`${mode} start ${i}`, async ({ userData, data }) => {
      test.setTimeout(120_000)
      await write(data, { s: namedSeries(1, 'S', { rows: SIZE, columns: SIZE, values: Array(SIZE * SIZE).fill(900) }) })
      const launched = Date.now()
      const app = await launch(userData, {}, flags)
      const stderr: string[] = []
      app.process().stderr?.on('data', (text) => {
        if (/gpu|watchdog|child-process/i.test(String(text)) && !/GPU stall due to ReadPixels/.test(String(text)))
          stderr.push(String(text).trim().slice(0, 200))
      })
      try {
        const page = await app.firstWindow()
        const started = Date.now() - launched
        await app.evaluate(({ app }) => {
          const gone: string[] = []
          Object.assign(globalThis, { gone })
          app.on('child-process-gone', (_event, { type, reason, exitCode }) =>
            gone.push(`${type}/${reason}/${exitCode}@${Math.round(process.uptime() * 1000)}ms`),
          )
        })
        await page.evaluate(spy, SLOW)
        const at: Record<string, number> = {}
        page.on('requestfinished', (r) => {
          if (/\/viewport-.*\.js$/.test(r.url())) at['module'] ||= Date.now()
        })
        page.on('request', (r) => {
          if (r.url().startsWith('dicom:')) at['dicom'] ||= Date.now()
          if (r.url().includes('decodeImageFrameWorker')) at['worker'] ||= Date.now()
        })
        const opened = Date.now()
        await openFolder(app, page, data)
        const text = await expect(windowText(page))
          .toHaveText(/^W /, { timeout: 60_000 })
          .then(() => 'ok', () => 'NOT DRAWN')
        const diag = await page.evaluate(() => (window as unknown as { diag: () => Diag }).diag())
        const since = (time?: number) => (time && at['module'] ? Math.round(time - at['module']) : '-')
        const gone = await app.evaluate(() => (globalThis as unknown as { gone: string[] }).gone)
        console.log(
          `DIAG ${mode} ${i}: ${text} launch=${started} open->module=${at['module'] ? at['module'] - opened : '-'}` +
            ` module->worker=${since(at['worker'])} module->dicom=${since(at['dicom'])}` +
            ` module->drawn=${since(diag.drawn ? diag.origin + diag.drawn : undefined)}` +
            ` longest=${Math.max(0, ...diag.long)} calls=[${diag.calls.join(' ')}] gone=[${gone.join(' ')}]` +
            ` stderr=${JSON.stringify(stderr.slice(0, 4))}`,
        )
        if (i === 0)
          console.log(
            `DIAG ${mode} GPU ${await app.evaluate(async ({ app }) =>
              JSON.stringify({ features: app.getGPUFeatureStatus(), info: await app.getGPUInfo('basic').catch(String) }),
            )}`,
          )
      } finally {
        await app.close()
      }
    })
