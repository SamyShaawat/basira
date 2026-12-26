// The open local study. Paths stay here; the page gets ids.
import { randomUUID } from 'node:crypto'
import { FILE_TIMEOUT_MS } from '../core/limits'
import { publish } from '../core/study'
import type { IndexResult } from '../indexer/read'
import type { OpenResult } from '../shared/ipc'

/** The part of an Electron UtilityProcess that is used. */
export type Helper = {
  postMessage(message: unknown): void
  on(event: 'message', listener: (message: { files?: number; result?: IndexResult }) => void): void
  on(event: 'exit', listener: () => void): void
  kill(): boolean
}

export function studySession(fork: () => Helper) {
  let paths = new Map<string, string>()
  let cancel: (() => void) | undefined

  /** Runs one helper to its end: a result, a cancel, a crash or a hang. */
  function index(chosen: string[], progress: (files: number) => void) {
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
      helper.postMessage(chosen)
    })
  }

  return {
    path: (id: string) => paths.get(id),
    cancel: () => cancel?.(),
    close() {
      cancel?.()
      paths = new Map()
    },
    async open(chosen: string[], progress: (files: number) => void): Promise<OpenResult> {
      if (cancel) return { state: 'cancelled' }
      const result = await index(chosen, progress)
      if (result === 'cancelled') return { state: 'cancelled' }
      if (result === 'stopped') return { state: 'failed', reason: 'stopped' }
      if (result.unreadable) return { state: 'failed', reason: 'unreadable' }
      const { studies, paths: found } = publish(result.studies, randomUUID)
      // Only a successful open replaces the study.
      if (found.size) paths = found
      const { skipped, skippedTotal, truncated } = result
      return { state: 'done', studies, opened: found.size, skipped, skippedTotal, truncated }
    },
  }
}
