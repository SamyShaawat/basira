// What happened in a page, for the results of a failed test: a picture that never came is
// explained here. All test data is synthetic.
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

/**
 * Records from now on, which is before the first study. Returns what writes the record into the
 * test's results.
 */
export async function record(app: ElectronApplication, page: Page) {
  const from = Date.now()
  const lines: string[] = []
  const note = (line: string) => lines.push(`${Date.now() - from} ms ${line}`)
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
  await page.evaluate(watchWorkers)

  return async (testInfo: TestInfo) => {
    const decodes = await page
      .evaluate(() => (window as unknown as Counted).decodes)
      .catch(() => 'the page is gone')
    const never = [...unfinished].map((request) => `never finished: ${request.url()}`)
    // A file: an attachment without one is not among the results that CI keeps.
    const path = testInfo.outputPath('page.log')
    await writeFile(path, [...lines, ...never, `decodes: ${JSON.stringify(decodes)}`].join('\n'))
    await testInfo.attach('page', { path, contentType: 'text/plain' })
  }
}
