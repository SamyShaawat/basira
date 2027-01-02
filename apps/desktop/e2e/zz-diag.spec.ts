// Temporary, never merged: which storage or cookie call does the first image's module wait for on
// GitHub's Windows machines, and does the candidate fix take the wait away?
import type { ElectronApplication, Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { cpus, tmpdir } from 'node:os'
import { join } from 'node:path'
import { launch, openFolder, test, write } from './app'
import { namedSeries, SIZE, windowText } from './drawing'

const DURATION = Number(process.env['DIAG_MS'] ?? 600_000)
const PRINT = Number(process.env['DIAG_PRINT_MS'] ?? 300)
const SLOW_START = 1_500
type Call = { name: string; ms: number; at: number; caller: string }

type Start = {
  name: string
  fix: boolean
  worker: number
  drawn: string
  renderer: string
  machine: string
  calls: string
  worst: number
}

/** Processor time of the whole machine, in ms, busy and all. */
const machine = () => {
  let [busy, all] = [0, 0]
  for (const { times } of cpus()) {
    const total = times.user + times.nice + times.sys + times.irq + times.idle
    all += total
    busy += total - times.idle
  }
  return { busy, all }
}

/** Processor seconds of each process of the application, and when they were read. */
const usage = (app: ElectronApplication) =>
  app.evaluate(({ app, BrowserWindow }) => {
    const pid = BrowserWindow.getAllWindows()[0]!.webContents.getOSProcessId()
    const metrics = app.getAppMetrics()
    const of = (found?: (typeof metrics)[number]) => found?.cpu.cumulativeCPUUsage ?? NaN
    return {
      at: Date.now(),
      renderer: of(metrics.find((m) => m.pid === pid)),
      main: of(metrics.find((m) => m.type === 'Browser')),
      gpu: of(metrics.find((m) => m.type === 'GPU')),
    }
  })

/** The wrappers must answer as the browser does: loglevel reads both ways. */
const unchanged = (page: Page) =>
  page.evaluate(() => {
    const missing = window.localStorage['diag-probe']
    window.localStorage.setItem('diag-probe', 'x')
    const found = [window.localStorage['diag-probe'], window.localStorage.getItem('diag-probe')]
    window.localStorage.removeItem('diag-probe')
    return JSON.stringify([missing === undefined, ...found, typeof document.cookie])
  })

async function one(root: string, name: string, fix: boolean, check: boolean): Promise<Start> {
  const dir = await mkdtemp(join(root, 's-'))
  await write(join(dir, 'data'), { s: namedSeries(1, 'S', { rows: SIZE, columns: SIZE, values: Array(SIZE * SIZE).fill(900) }) })
  const app = await launch(join(dir, 'user'))
  try {
    const page: Page = await app.firstWindow()
    await page.evaluate((fix) => Object.assign(window, { diagFix: fix }), fix)
    let begin: Promise<Awaited<ReturnType<typeof usage>> & { machine: ReturnType<typeof machine>; wall: number }> | undefined
    const snapshot = async () => {
      const [wall, load] = [Date.now(), machine()]
      return { ...(await usage(app)), wall, machine: load }
    }
    page.on('requestfinished', (r) => {
      if (/\/viewport-.*\.js$/.test(r.url())) begin ||= snapshot()
    })
    const requested = page
      .waitForRequest((r) => r.url().includes('decodeImageFrameWorker'), { timeout: 60_000 })
      .then(snapshot)
    await openFolder(app, page, join(dir, 'data'))
    const end = await requested
    const from = await begin!
    const drawn = await windowText(page)
      .filter({ hasText: /^W / })
      .waitFor({ timeout: 60_000 })
      .then(() => `${Date.now() - from.wall}`, () => 'NOT DRAWN')
    const calls = await page.evaluate(() => (window as unknown as { diagCalls: Call[] }).diagCalls)
    if (check) console.log(`wrappers answer [missing, bracket, getItem, cookie]: ${await unchanged(page)}; ${calls.length} calls: ${[...new Set(calls.map((c) => c.name))].join(' | ')}`)
    const blocking = calls
      .filter((c) => c.ms > 50)
      .map((c) => `${c.name} ${Math.round(c.ms)}ms ${c.at < from.wall ? 'BEFORE' : 'after'}-import ${c.caller}`)
    const total = (kind: string) => {
      const found = calls.filter((c) => c.name.startsWith(kind))
      return `${kind} ${found.length}x ${Math.round(found.reduce((sum, c) => sum + c.ms, 0))}ms`
    }
    const worker = end.wall - from.wall
    const used = (key: 'renderer' | 'main' | 'gpu') => Math.round((end[key] - from[key]) * 1000)
    const all = end.machine.all - from.machine.all
    const start: Start = {
      name,
      fix,
      worker,
      drawn,
      renderer: `renderer=${used('renderer')} main=${used('main')} gpu=${used('gpu')}`,
      machine: all ? `${Math.round((100 * (end.machine.busy - from.machine.busy)) / all)}%` : '-',
      calls: `${['localStorage', 'sessionStorage', 'document.cookie'].map(total).join(', ')}; over 50 ms: ${blocking.join('; ')}`,
      worst: Math.max(0, ...calls.map((c) => c.ms)),
    }
    if (start.worst > PRINT || worker > SLOW_START || drawn === 'NOT DRAWN') console.log(`DIAG ${line(start)}`)
    return start
  } finally {
    await app.close()
    await rm(dir, { recursive: true, force: true, maxRetries: 5 }).catch(() => {})
  }
}

const line = (s: Start) =>
  `${s.name}${s.fix ? ' FIX' : ''}: module->worker=${s.worker} ms, module->drawn=${s.drawn},` +
  ` cpu ms ${s.renderer}, machine busy ${s.machine}, calls [${s.calls}]`

function spread(label: string, starts: Start[]) {
  const times = starts.map((s) => s.worker).sort((a, b) => a - b)
  const at = (share: number) => times[Math.min(times.length - 1, Math.floor(share * times.length))]
  console.log(
    `SUMMARY ${label}: count=${times.length} median=${at(0.5)} p90=${at(0.9)} max=${times.at(-1)}` +
      ` over ${SLOW_START} ms: ${times.filter((t) => t > SLOW_START).length}`,
  )
}

/** The names only of what has used the most processor time on the machine. */
function running(when: string) {
  if (process.platform !== 'win32') return
  const names = execFileSync('pwsh', [
    '-NoProfile',
    '-Command',
    '(Get-Process | Sort-Object CPU -Descending | Select-Object -First 10).ProcessName -join ", "',
  ])
  console.log(`PROCESSES ${when}: ${String(names).trim()}`)
}

test('first starts', async () => {
  test.setTimeout(DURATION + 180_000)
  const root = await mkdtemp(join(tmpdir(), 'diag-'))
  const done: Start[] = []
  let failed = 0
  console.log(`cores: ${cpus().length}, ${cpus()[0]!.model}`)
  running('at the beginning')
  const until = Date.now() + DURATION
  // Two starts at a time, as CI has two workers. Every second round the candidate fix is on.
  for (let round = 0; Date.now() < until; round++) {
    const results = await Promise.allSettled(
      [0, 1].map((side) => one(root, `round ${round}.${side}`, round % 2 === 1, round < 2 && side === 0)),
    )
    for (const result of results)
      if (result.status === 'fulfilled') done.push(result.value)
      else if (++failed <= 8) console.log(`FAILED round ${round}${round % 2 ? ' FIX' : ''}: ${String(result.reason).slice(0, 600)}`)
    if (round % 20 === 19) console.log(`progress: ${done.length} starts`)
  }
  running('at the end')
  for (const fix of [false, true]) spread(fix ? 'with the fix' : 'as today', done.filter((s) => s.fix === fix))
  console.log(`SUMMARY failed starts: ${failed}`)
  console.log('SUMMARY the slowest 20:')
  for (const start of [...done].sort((a, b) => b.worker - a.worker).slice(0, 20)) console.log(`SLOW ${line(start)}`)
  await rm(root, { recursive: true, force: true, maxRetries: 5 }).catch(() => {})
})
