// Temporary, never merged: is the renderer starved of processor time, or is it waiting, when the
// first image's module takes long on GitHub's Windows machines?
import type { ElectronApplication, Page } from '@playwright/test'
import { execFileSync, spawn } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { cpus, tmpdir } from 'node:os'
import { join } from 'node:path'
import { launch, openFolder, test, write } from './app'
import { namedSeries, SIZE, windowText } from './drawing'

const DURATION = Number(process.env['DIAG_MS'] ?? 630_000)
const PRINT = Number(process.env['DIAG_PRINT_MS'] ?? 1_500)
const DETAIL = Number(process.env['DIAG_DETAIL_MS'] ?? 3_000)

// Writes and deletes thousands of small files until it is ended, as the neighbouring tests do.
const NEIGHBOUR = `
const fs = require('node:fs'), path = require('node:path')
for (;;) {
  const dir = fs.mkdtempSync(path.join(process.argv[1], 'n-'))
  for (let i = 0; i < 3000; i++) fs.writeFileSync(path.join(dir, String(i)), Buffer.alloc(4096, i))
  fs.rmSync(dir, { recursive: true, force: true })
}`

type Start = {
  name: string
  load: boolean
  profiled: boolean
  worker: number
  drawn: string
  renderer: string
  ratio: number
  machine: string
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

type Node = { id: number; callFrame: { functionName: string; url: string; lineNumber: number; columnNumber: number } }
type Profile = { nodes: Node[]; samples: number[]; timeDeltas: number[] }

function describe({ nodes, samples, timeDeltas }: Profile) {
  const frames = new Map(nodes.map((n) => [n.id, n.callFrame]))
  const self = new Map<string, number>()
  samples.forEach((id, i) => {
    const f = frames.get(id)!
    const key = `${f.functionName || '(anon)'} ${f.url.split('/').at(-1)}:${f.lineNumber + 1}:${f.columnNumber}`
    self.set(key, (self.get(key) ?? 0) + timeDeltas[i]! / 1000)
  })
  const top = [...self].sort((a, b) => b[1] - a[1]).slice(0, 12)
  return [
    `  biggest gap between samples ${Math.round(Math.max(...timeDeltas.slice(1)) / 1000)} ms, ${samples.length} samples`,
    ...top.map(([key, ms]) => `  ${Math.round(ms)} ms ${key}`),
  ].join('\n')
}

async function one(root: string, name: string, load: boolean, profiled: boolean): Promise<Start> {
  const dir = await mkdtemp(join(root, 's-'))
  await write(join(dir, 'data'), { s: namedSeries(1, 'S', { rows: SIZE, columns: SIZE, values: Array(SIZE * SIZE).fill(900) }) })
  const app = await launch(join(dir, 'user'))
  try {
    const page: Page = await app.firstWindow()
    const cdp = profiled ? await page.context().newCDPSession(page) : undefined
    await cdp?.send('Profiler.enable')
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
      .then(async () => {
        const end = await snapshot()
        const profile = cdp ? ((await cdp.send('Profiler.stop')) as { profile: Profile }).profile : undefined
        return { end, profile }
      })
    await cdp?.send('Profiler.start')
    await openFolder(app, page, join(dir, 'data'))
    const { end, profile } = await requested
    const from = await begin!
    const drawn = await windowText(page)
      .filter({ hasText: /^W / })
      .waitFor({ timeout: 60_000 })
      .then(() => `${Date.now() - from.wall}`, () => 'NOT DRAWN')
    const worker = end.wall - from.wall
    // Between the two readings in main, which come a little after the two requests.
    const between = end.at - from.at
    const used = (key: 'renderer' | 'main' | 'gpu') => Math.round((end[key] - from[key]) * 1000)
    const all = end.machine.all - from.machine.all
    const start: Start = {
      name,
      load,
      profiled,
      worker,
      drawn,
      renderer: `renderer=${used('renderer')} main=${used('main')} gpu=${used('gpu')} over=${between}`,
      ratio: used('renderer') / between,
      machine: all ? `${Math.round((100 * (end.machine.busy - from.machine.busy)) / all)}%` : '-',
    }
    if (worker > PRINT || drawn === 'NOT DRAWN') console.log(`DIAG ${line(start)}`)
    if (worker > DETAIL && profile) console.log(describe(profile))
    return start
  } finally {
    await app.close()
    await rm(dir, { recursive: true, force: true, maxRetries: 5 }).catch(() => {})
  }
}

const line = (s: Start) =>
  `${s.name}${s.load ? ' LOAD' : ''}${s.profiled ? ' profiled' : ''}: module->worker=${s.worker} ms,` +
  ` module->drawn=${s.drawn}, cpu ms ${s.renderer} (renderer cpu/wall ${s.ratio.toFixed(2)}), machine busy ${s.machine}`

function spread(label: string, starts: Start[]) {
  const times = starts.map((s) => s.worker).sort((a, b) => a - b)
  const at = (share: number) => times[Math.min(times.length - 1, Math.floor(share * times.length))]
  console.log(
    `SUMMARY ${label}: count=${times.length} median=${at(0.5)} p90=${at(0.9)} max=${times.at(-1)}` +
      ` over ${PRINT} ms: ${times.filter((t) => t > PRINT).length}`,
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
  // Two starts at a time, as CI has two workers. Every third round has the neighbour beside both.
  for (let round = 0; Date.now() < until; round++) {
    const load = round % 3 === 2
    const neighbour = load ? spawn(process.execPath, ['-e', NEIGHBOUR, root], { stdio: 'ignore' }) : undefined
    const results = await Promise.allSettled(
      [0, 1].map((side) => one(root, `round ${round}.${side}`, load, round % 2 === 0)),
    )
    if (neighbour) {
      const ended = new Promise((over) => neighbour.once('exit', over))
      neighbour.kill()
      await ended
    }
    for (const result of results)
      if (result.status === 'fulfilled') done.push(result.value)
      else if (++failed <= 5) console.log(`FAILED round ${round}: ${String(result.reason).slice(0, 300)}`)
    if (round % 20 === 19) console.log(`progress: ${done.length} starts`)
  }
  running('at the end')
  for (const load of [false, true])
    for (const profiled of [false, true])
      spread(
        `${load ? 'with' : 'without'} neighbour, ${profiled ? 'profiled' : 'not profiled'}`,
        done.filter((s) => s.load === load && s.profiled === profiled),
      )
  spread('all', done)
  console.log(`SUMMARY failed starts: ${failed}`)
  console.log('SUMMARY the slowest 20:')
  for (const start of [...done].sort((a, b) => b.worker - a.worker).slice(0, 20)) console.log(`SLOW ${line(start)}`)
  await rm(root, { recursive: true, force: true, maxRetries: 5 }).catch(() => {})
})
