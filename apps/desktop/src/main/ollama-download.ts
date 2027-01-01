// The download of a model by Ollama: one at a time, with its state.
import type { LocalDownload } from '../shared/ipc'
import type { Ask } from './ollama-request'
import { field, lines } from './stream'

/** The layers of one model, at most. */
const MAX_LAYERS = 1000

/** `changed` is told the download's state: at once when it starts or ends, else a few times a second. */
export function downloads(ask: Ask, changed: (download: LocalDownload) => void) {
  let download: LocalDownload = null
  let running: AbortController | undefined
  let waiting: NodeJS.Timeout | undefined

  function tell(next: LocalDownload) {
    clearTimeout(waiting)
    waiting = undefined
    changed((download = next))
  }

  /** Returns only when Ollama says the model is there; else throws. */
  async function pull(model: string, signal: AbortSignal) {
    const response = await ask('/api/pull', signal, { model })
    if (!response.ok) throw new Error('refused')
    const layers = new Map<string, { done: number; total: number }>()
    let start: number | undefined
    // What a stopped download had left behind does not count for the speed.
    let before = 0
    for await (const line of lines(response.body!)) {
      if (!line.trim()) continue
      const event: unknown = JSON.parse(line)
      if (field(event, 'error')) throw new Error('failed')
      if (field(event, 'status') === 'success') return
      const digest = field(event, 'digest')
      const total = field(event, 'total')
      const completed = field(event, 'completed') ?? 0
      if (typeof digest !== 'string' || !Number.isSafeInteger(total)) continue
      if (!Number.isSafeInteger(completed)) continue
      const done = Math.max(0, Math.min(completed as number, total as number))
      start ??= Date.now()
      if (!layers.has(digest)) before += done
      layers.set(digest, { done, total: total as number })
      if (layers.size > MAX_LAYERS) throw new Error('too many')
      const sum = { done: 0, total: 0 }
      for (const layer of layers.values()) {
        sum.done += layer.done
        sum.total += layer.total
      }
      const seconds = (Date.now() - start) / 1000
      const speed = seconds ? Math.max(0, sum.done - before) / seconds : 0
      download = { model, state: 'running', ...sum, speed }
      // The latest is sent when the wait is over, so the last one is never lost.
      waiting ??= setTimeout(() => tell(download), 250)
    }
    throw new Error('ended early')
  }

  return {
    /** One at a time, for as long as it takes. */
    download(model: string): boolean {
      if (running) return false
      const mine = (running = new AbortController())
      tell({ model, state: 'running', done: 0, total: 0, speed: 0 })
      // After a cancel the state belongs to no one, or to the next download.
      const end = (next: LocalDownload) => {
        // Ends the transfer also where the answer was given up half way.
        mine.abort()
        if (running !== mine) return
        running = undefined
        tell(next)
      }
      void pull(model, mine.signal).then(
        () => end(null),
        () => end({ model, state: 'failed' }),
      )
      return true
    },

    /** Ollama keeps the part it has, so a later download goes on from there. */
    cancel(): void {
      running?.abort()
      running = undefined
      tell(null)
    },

    state: () => download,
  }
}
