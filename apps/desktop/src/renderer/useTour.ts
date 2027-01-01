// The tour's start and end: what it needs on the screen, and what is put back after it.
import { useEffect, useRef, useState } from 'react'
import type { Tab } from './AnalyzePanel'
import { TOUR_ENDED } from './Tour'
import type { Load } from './useStudies'

const panelControls = () => [
  ...document.querySelectorAll<HTMLElement>('#ai-panel :is(button, input, select, [tabindex])'),
]

type Page = {
  /** A study is on the screen or behind the start page. */
  open: boolean
  onStart: boolean
  setOnStart: (onStart: boolean) => void
  tab: Tab
  setTab: (tab: Tab) => void
  /** A study is being read. */
  busy: { readonly current: boolean }
  load: Load
  /** Finished or skipped: either way it was seen. */
  onSeen: () => void
  status: string
}

export function useTour({ open, onStart, setOnStart, tab, setTab, busy, load, onSeen, status }: Page) {
  const [touring, setTouring] = useState(false)
  /** What the tour puts back at its end. */
  const beforeTour = useRef<{
    focus: HTMLElement | null
    /** Its place in the Analyze panel, or -1. */
    inPanel: number
    onStart: boolean
    tab: Tab
  }>(undefined)
  const [afterTour, setAfterTour] = useState(false)
  /** The status under the tour that has just ended: its message stays until the next one. */
  const [toured, setToured] = useState<string>()

  /** Over the open study, else over the samples, which are opened first. Not during an open. */
  function start() {
    if (busy.current) return
    const focus = document.activeElement as HTMLElement | null
    const inPanel = panelControls().indexOf(focus!)
    beforeTour.current = { focus, inPanel, onStart: open && onStart, tab: open ? tab : 'Analyze' }
    if (!open) return load(() => window.basira.openSamples(), 'samples', () => setTouring(true))
    setOnStart(false)
    setTouring(true)
  }

  function end() {
    const { onStart, tab } = beforeTour.current!
    setTouring(false)
    onSeen()
    setTab(tab)
    if (onStart) setOnStart(true)
    setToured(status)
    setAfterTour(true)
  }

  // Once the dialog has gone. A button of the start page, and what another tab of the panel
  // held, are new ones after the tour.
  useEffect(() => {
    if (!afterTour) return
    setAfterTour(false)
    const { focus, inPanel } = beforeTour.current!
    const to = focus?.isConnected
      ? focus
      : (panelControls()[inPanel] ?? document.querySelector<HTMLElement>('.start .primary, .image'))
    to?.focus()
  }, [afterTour])

  // Gone for good with the next status.
  if (toured !== undefined && toured !== status) setToured(undefined)

  return { touring, start, end, status: toured === status ? TOUR_ENDED : status }
}
