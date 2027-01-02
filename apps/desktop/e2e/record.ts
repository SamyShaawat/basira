// What happened in a page, for the results of a failed test: a picture that never came, or a
// start without menus, is explained here. All test data is synthetic.
import type { ElectronApplication, Page, Request, TestInfo } from '@playwright/test'
import { writeFile } from 'node:fs/promises'

type Counted = { decodes: { sent: number; answered: number } }

/** Counts what goes to the decoding workers and back, and reports a worker that fails. */
function watchWorkers() {
  const decodes = { sent: 0, answered: 0 }
  Object.assign(window, { decodes })
  window.Worker = class extends Worker {
    constructor(...args: ConstructorParameters<typeof Worker>) {
      super(...args)
      this.addEventListener('message', () => decodes.answered++)
      this.addEventListener('error', (event) =>
        console.error(`worker error: ${event.message || 'its script did not load'}`),
      )
    }
    override postMessage(...args: unknown[]) {
      // Comlink's call, not what it sends when a worker is let go.
      if ((args[0] as { type?: string }).type === 'APPLY') decodes.sent++
      super.postMessage(...(args as Parameters<Worker['postMessage']>))
    }
  }
}

/** Reports a WebGL context that the page waited long for. */
function watchContexts() {
  for (const { prototype } of [HTMLCanvasElement, OffscreenCanvas]) {
    const get = prototype.getContext as (...args: unknown[]) => unknown
    Object.assign(prototype, {
      getContext(this: unknown, ...args: unknown[]) {
        const from = performance.now()
        const made = get.apply(this, args)
        const took = Math.round(performance.now() - from)
        const kind = String(args[0])
        if (took > 100 && kind.startsWith('webgl')) console.warn(`slow getContext(${kind}): ${took} ms`)
        return made
      },
    })
  }
}

/** Lines with the time since now. */
function notes() {
  const from = Date.now()
  const lines: string[] = []
  const note = (line: string) => lines.push(`${Date.now() - from} ms ${line}`)
  return { lines, note }
}

async function write(testInfo: TestInfo, lines: string[]) {
  // A file: an attachment without one is not among the results that CI keeps.
  const path = testInfo.outputPath('page.log')
  await writeFile(path, lines.join('\n'))
  await testInfo.attach('page', { path, contentType: 'text/plain' })
}

const starts = new WeakMap<ElectronApplication, (testInfo: TestInfo) => Promise<void>>()

/** What a page that may be stuck still tells, or why not. */
const answer = (asked: Promise<unknown>) =>
  Promise.race([asked, new Promise((done) => setTimeout(done, 3_000, 'no answer'))]).then(
    (told) => JSON.stringify(told),
    (error: unknown) => String(error),
  )

/** Listens from the start of the application on, for `keepStart`. */
export function recordStart(app: ElectronApplication): void {
  const { lines, note } = notes()
  app.process().stderr?.on('data', (data) => note(`main: ${data}`))
  app.context().on('console', (message) => note(`${message.type()}: ${message.text()}`))
  app.context().on('weberror', (failed) => note(`error: ${failed.error().stack}`))
  app.context().on('request', (request) => note(`asked: ${request.url()}`))
  app.context().on('requestfinished', (request) => note(`finished: ${request.url()}`))
  app.context().on('requestfailed', (request) => note(`failed: ${request.url()}`))
  starts.set(app, async (testInfo) => {
    const page = app.windows()[0]
    const [shown, windows] = await Promise.all([
      answer(
        page?.evaluate(() => ({
          url: location.href,
          state: document.readyState,
          html: document.documentElement.outerHTML.slice(0, 1500),
        })) ?? Promise.resolve('no window'),
      ),
      answer(
        app.evaluate(({ BrowserWindow }) =>
          BrowserWindow.getAllWindows().map((window) => ({
            url: window.webContents.getURL(),
            loading: window.webContents.isLoading(),
            crashed: window.webContents.isCrashed(),
            visible: window.isVisible(),
          })),
        ),
      ),
    ])
    await write(testInfo, [...lines, `page: ${shown}`, `windows: ${windows}`])
  })
}

/** Writes what is known of a start that failed into the test's results. */
export const keepStart = (app: ElectronApplication, testInfo: TestInfo) =>
  starts.get(app)!(testInfo)

/**
 * Records from now on, which is before the first study. Returns what writes the record into the
 * test's results.
 */
export async function record(app: ElectronApplication, page: Page) {
  const { lines, note } = notes()
  const unfinished = new Set<Request>()
  const over = (request: Request, how: string) => {
    unfinished.delete(request)
    note(`${how}: ${request.url()}`)
  }
  page.on('console', (message) => note(`${message.type()}: ${message.text()}`))
  page.on('pageerror', (error) => note(`error: ${error.stack}`))
  page.on('worker', (worker) => note(`worker: ${worker.url()}`))
  page.on('request', (request) => {
    unfinished.add(request)
    note(`asked: ${request.url()}`)
  })
  page.on('requestfinished', (request) => over(request, 'finished'))
  page.on('requestfailed', (request) => over(request, `failed ${request.failure()?.errorText}`))
  app.process().stderr?.on('data', (data) => note(`main: ${data}`))
  // The GPU process is one: it hangs or ends without a word from the page.
  await app.evaluate(({ app }) => {
    app.on('child-process-gone', (_event, { type, reason, exitCode }) =>
      process.stderr.write(`child-process-gone: ${type}, ${reason}, exit ${exitCode}\n`),
    )
  })
  await page.evaluate(watchWorkers)
  await page.evaluate(watchContexts)

  return async (testInfo: TestInfo) => {
    const decodes = await page
      .evaluate(() => (window as unknown as Counted).decodes)
      .catch(() => 'the page is gone')
    const never = [...unfinished].map((request) => `never finished: ${request.url()}`)
    await write(testInfo, [...lines, ...never, `decodes: ${JSON.stringify(decodes)}`])
  }
}
