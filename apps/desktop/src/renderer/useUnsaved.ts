// The question before work is lost: before another study is opened, the study is closed, or the
// application is left.
import { useEffect, useRef, useState } from 'react'
import type { useAnalysis } from './useAnalysis'
import type { useChat } from './useChat'
import type { useSummary } from './useSummary'
import type { Measurements } from './Viewer'

// The dev server reloads the page after some changes: that is not a close, and nothing is asked.
let reloading = false
import.meta.hot?.on('vite:beforeFullReload', () => void (reloading = true))

type Work = {
  measurements: Measurements
  run: ReturnType<typeof useAnalysis>['run']
  chat: ReturnType<typeof useChat>
  writer: ReturnType<typeof useSummary>
}

export function useUnsaved({ measurements, run, chat, writer }: Work) {
  /** Finished measurements of all images of the open study, and the observations: what closing
   * it would lose, and a run that is still writing. */
  const measured = Object.values(measurements).reduce((sum, history) => sum + history.now.length, 0)
  const observed = run?.observations.length ?? 0
  const running = run?.state === 'running'
  const questions = chat.exchanges.length
  const summary = !!writer.summary && !writer.summary.exported
  const unsaved = measured > 0 || observed > 0 || running || questions > 0 || summary
  /** What waits for the answer to the question about them. */
  const [asked, setAsked] = useState<() => void>()
  // A read that was running has replaced the study: nothing is left to ask about.
  if (asked && !unsaved) setAsked(undefined)
  /** One question at a time: while it is open, another action is dropped. */
  const ask = (action: () => void) => setAsked((open) => open ?? action)
  const guard = (action: () => void) => (unsaved ? ask(action) : action())

  // Closing the window, Exit and quitting all unload the page; Electron then keeps the window.
  const leaving = useRef(false)
  useEffect(() => {
    if (!unsaved) return
    function stay(event: BeforeUnloadEvent) {
      if (leaving.current || reloading) return
      event.preventDefault()
      ask(() => {
        leaving.current = true
        void window.basira.exit()
      })
    }
    addEventListener('beforeunload', stay)
    return () => removeEventListener('beforeunload', stay)
  }, [unsaved])

  return {
    guard,
    /** What the question says, while it is open. */
    question: asked && {
      measurements: measured,
      observations: observed,
      running,
      questions,
      summary,
      onCancel: () => setAsked(undefined),
      onDiscard: () => {
        setAsked(undefined)
        asked()
      },
    },
  }
}
