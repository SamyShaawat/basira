// The open local study. Paths and sample bytes stay here; the page gets ids.
import { randomUUID } from 'node:crypto'
import { FILE_TIMEOUT_MS } from '../core/limits'
import { publish } from '../core/study'
import type { IndexRequest, IndexResult } from '../indexer/read'
import type { OpenResult } from '../shared/ipc'
import { recentList } from './recent'

/** The part of an Electron UtilityProcess that is used. */
export type Helper = {
  postMessage(message: unknown): void
  on(event: 'message', listener: (message: { files?: number; result?: IndexResult }) => void): void
  on(event: 'exit', listener: () => void): void
  kill(): boolean
}

export function studySession(fork: () => Helper) {
  // A file's path, or the bytes of a sample, which is on no disk.
  let sources = new Map<string, string | Uint8Array>()
  let cancel: (() => void) | undefined
  const recent = recentList()

  /** Runs one helper to its end: a result, a cancel, a crash or a hang. */
  function index(request: IndexRequest, progress: (files: number) => void) {
    return new Promise<IndexResult | 'cancelled' | 'stopped'>((resolve) => {
      const helper = fork()
      let timer: ReturnType<typeof setTimeout>
      // Per run: a killed helper can still report after the next open has started.
      let done = false
      const end = (outcome: IndexResult | 'cancelled' | 'stopped') => {
        if (done) return
        done = true
        cancel = undefined
        clearTimeout(timer)
        helper.kill()
        resolve(outcome)
      }
      const watch = () => {
        clearTimeout(timer)
        timer = setTimeout(() => end('stopped'), FILE_TIMEOUT_MS)
      }
      cancel = () => end('cancelled')
      helper.on('message', ({ files, result }) => {
        if (done) return
        if (result) return end(result)
        watch()
        progress(files!)
      })
      helper.on('exit', () => end('stopped'))
      watch()
      helper.postMessage(request)
    })
  }

  return {
    source: (id: string) => sources.get(id),
    cancel: () => cancel?.(),
    recent,
    close() {
      cancel?.()
      sources = new Map()
    },
    async open(request: IndexRequest, progress: (files: number) => void): Promise<OpenResult> {
      if (cancel) return { state: 'cancelled' }
      const result = await index(request, progress)
      if (result === 'cancelled') return { state: 'cancelled' }
      if (result === 'stopped') return { state: 'failed', reason: 'stopped' }
      if (result.notDicomdir) return { state: 'failed', reason: 'not-dicomdir' }
      if (result.unreadable) return { state: 'failed', reason: 'unreadable' }
      const { studies, paths: found } = publish(result.studies, randomUUID)
      // Only a successful open replaces the study, and is listed as recent.
      if (found.size) {
        sources = new Map([...found].map(([id, path]) => [id, result.files?.get(path) ?? path]))
        if (result.source && request !== 'samples')
          recent.add(Array.isArray(request) ? request[0]! : request.dicomdir, result.source)
      }
      const { skipped, skippedTotal, truncated } = result
      return {
        state: 'done',
        studies,
        opened: found.size,
        skipped,
        skippedTotal,
        truncated,
        ...(request === 'samples' && { sample: true }),
      }
    },
  }
}
