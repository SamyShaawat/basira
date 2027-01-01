// The open study and the work on it: what is measured, analyzed, asked and summarized, and the
// question before that is lost.
import { useState } from 'react'
import type { Settings } from '../core/settings'
import { useAnalysis } from './useAnalysis'
import { useAnalyzing } from './useAnalyzing'
import { useChat } from './useChat'
import { useModelChoice } from './useModelChoice'
import { usePlanner } from './usePlanner'
import { useStudies } from './useStudies'
import { useSummary } from './useSummary'
import { useUnsaved } from './useUnsaved'
import type { Measurements, Tool } from './Viewer'

export function useStudyWork(saved: Settings, showSettings: boolean) {
  // Kept while a study is open, also on the start page.
  const [tool, setTool] = useState<Tool>('Select')
  // In memory only, and gone with their study.
  const [measurements, setMeasurements] = useState<Measurements>({})
  const analysis = useAnalysis()
  const chat = useChat()
  const writer = useSummary()
  const planner = usePlanner()
  const work = { analysis, chat, writer, planner }
  const model = useModelChoice(saved, showSettings)
  const unsaved = useUnsaved({ measurements, run: analysis.run, chat, writer })
  const page = useStudies({
    guard: unsaved.guard,
    onOpened(forTour) {
      setMeasurements({})
      analyzing.reset()
      // The study that the tour opens for itself brings no question, and ends one that is still
      // to come: the user asked for a tour.
      analyzing.setOffer(!forTour && saved.auto)
    },
    onClosed() {
      setTool('Select')
      setMeasurements({})
      analyzing.reset()
    },
  })
  const analyzing = useAnalyzing({
    ...work,
    saved,
    model,
    studies: page.studies,
    study: page.study,
    series: page.series,
    selected: page.selected,
    setSelected: page.setSelected,
    onStart: page.onStart,
    measurements,
  })
  return { work, model, unsaved, page, analyzing, tool, setTool, measurements, setMeasurements }
}
