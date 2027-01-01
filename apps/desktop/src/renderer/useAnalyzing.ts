// What is analyzed, asked and summarized: the choices of the panel, and every start of a request
// to a model. The runs themselves are in useAnalysis, useChat, useSummary and usePlanner.
import { useEffect, useRef, useState } from 'react'
import type { Scope } from '../core/analysis'
import { patientOf } from '../core/patient'
import type { Settings } from '../core/settings'
import type { Series, Study } from '../shared/ipc'
import type { Tab } from './AnalyzePanel'
import { targets, type useAnalysis } from './useAnalysis'
import type { useChat } from './useChat'
import type { useModelChoice } from './useModelChoice'
import type { usePlanner } from './usePlanner'
import type { useSummary } from './useSummary'
import type { Measurements } from './Viewer'
import type { Voi } from './viewport'

export type Work = {
  analysis: ReturnType<typeof useAnalysis>
  chat: ReturnType<typeof useChat>
  writer: ReturnType<typeof useSummary>
  planner: ReturnType<typeof usePlanner>
}

type Page = Work & {
  saved: Settings
  model: ReturnType<typeof useModelChoice>
  studies: Study[]
  study?: Study
  series?: Series
  selected: string
  setSelected: (id: string) => void
  onStart: boolean
  measurements: Measurements
}

/** "Use content-aware scoring" counts for the quick sample of representative slices only. */
export const skips = (chosen: Scope, saved: Settings) =>
  (chosen === 'sample' || chosen === 'ai') && saved.sample && saved.score

/** The patient's details, if the user ticked their box: of the study that holds the image. */
function patientFor(instance: string, studies: Study[], saved: Settings) {
  const of = studies.find((one) => one.series.some((x) => x.instances.includes(instance)))
  return saved.patient && of ? { patient: patientOf(of) } : {}
}

type Request = {
  context: string
  refuse: (why: string) => void
  setTab: (tab: Tab) => void
}

/** The start of a summary, and the question before it replaces changes. */
function useSummaryStart(page: Page, { context, refuse, setTab }: Request) {
  const { analysis, chat, writer, planner, saved, model, studies, series, onStart, measurements } =
    page
  const { run } = analysis
  /** Why the notes of an analysis cannot go to a model now. */
  const noSummary = !run?.observations.length
    ? 'Analyze at least one image first.'
    : run.state === 'running' || planner.running
      ? 'An analysis is running. Create summary works when it ends.'
      : chat.running
        ? 'An answer is being written in Chat. Create summary works when it ends.'
        : undefined
  const canSummarize = !!series && !onStart && !noSummary && !writer.running

  /** The question before changes to a summary are replaced is open. */
  const [replacing, setReplacing] = useState(false)

  function createSummary() {
    if (model.refusal) return refuse(model.refusal)
    setTab('Summary')
    const { summary: kept } = writer
    if (kept?.edited && !kept.exported) return setReplacing(true)
    writeSummary()
  }

  function writeSummary() {
    setReplacing(false)
    chat.seen()
    void writer.create({
      observations: run!.observations,
      series: studies.flatMap((one) => one.series),
      measurements,
      settings: saved,
      ...model.asks(),
      context,
      ...patientFor(run!.observations[0]!.instance, studies, saved),
    })
  }

  return { noSummary, canSummarize, replacing, setReplacing, createSummary, writeSummary }
}

export function useAnalyzing(page: Page) {
  const { analysis, chat, writer, planner, saved, model, studies, study, series } = page
  const { selected, setSelected, onStart } = page
  const { run } = analysis
  // What to analyze and the notes for it are not stored, and go with their study.
  const [scope, setScope] = useState<Scope>('sample')
  const [context, setContext] = useState('')
  const [showContext, setShowContext] = useState(false)
  const [tab, setTab] = useState<Tab>('Analyze')
  /** An image the viewer is to go to. */
  const [goto, setGoto] = useState<string>()
  /** The image on the screen and the window chosen for its series. */
  const screen = useRef<{ index: number; voi?: Voi }>({ index: 0 })
  // "Auto-analyze on open": the question about the study that was just opened is still to come.
  const [offer, setOffer] = useState(false)
  /** Why the analysis that was asked for did not start, while the dialog says so. */
  const [refused, setRefused] = useState<string>()
  const summarizing = useSummaryStart(page, { context, refuse: setRefused, setTab })

  useEffect(() => {
    analysis.seen()
    chat.seen()
    writer.seen()
  }, [selected])

  /** From the viewer, one run at a time. */
  const canAnalyze =
    !!series && !onStart && run?.state !== 'running' && !planner.running && !chat.running && !writer.running
  const count = series ? targets(scope, study!, series, 0, saved).length : 0
  // Without a key or a model there is no question, also not later: the panel says why.
  if (offer && model.refusal) setOffer(false)

  /** The images of the series that the model has chosen. */
  const plannedImages = planner.plan ? targets('ai', study!, series!, 0, saved, planner.plan) : []

  /** True if a run started: without a provider's key nothing is sent, and a dialog says so. */
  function analyze(chosen: Scope) {
    // The panel shows the list of series and where it goes.
    const listSeen = tab === 'Analyze' && scope === 'ai'
    setScope(chosen)
    if (!canAnalyze) return false
    if (model.refusal) {
      setRefused(model.refusal)
      return false
    }
    if (chosen === 'ai' && !planner.plan) {
      // A list does not leave for a provider before the user has seen it (ADR 0025).
      if (saved.provider !== 'ollama' && !listSeen) {
        setTab('Analyze')
        return false
      }
      chat.seen()
      writer.seen()
      analysis.seen()
      void planner.start(study!.series, model.asks())
      return false
    }
    startRun(chosen, series)
    return true
  }

  function startRun(chosen: Scope, shown: Series) {
    const { index, voi } = screen.current
    const onScreen = new Set(shown.instances)
    const images = targets(chosen, study!, shown, index, saved, planner.plan).map((target) =>
      voi && onScreen.has(target.instance) ? { ...target, voi } : target,
    )
    setTab('Observations')
    chat.seen()
    writer.seen()
    const threshold = skips(chosen, saved) ? saved.threshold : undefined
    const patient = patientFor(shown.instances[0]!, studies, saved)
    void analysis.start({ images, ...model.asks(), ...patient, context, measure: saved.measure, delay: saved.delay, threshold })
  }

  /** The typed question, and the image on the screen if its box is ticked. */
  function sendQuestion() {
    // The Chat tab sends only while nothing else runs.
    if (!series) return
    const { index, voi } = screen.current
    const image = chat.picture ? { instance: series.instances[index]!, voi } : undefined
    writer.seen()
    const patient = patientFor(series.instances[0]!, studies, saved)
    void chat.send({ question: chat.draft.trim(), ...model.asks(), ...patient, image })
  }

  /** The text of an observation, and its image in the viewer. */
  function pick(index: number) {
    const { instance } = run!.observations[index]!
    analysis.pick(index)
    // Another study may be on the screen by now.
    const all = studies.flatMap((one) => one.series)
    setSelected(all.find((one) => one.instances.includes(instance))!.id)
    setGoto(instance)
  }

  /** The observations, the run and the notes end with their study. */
  function reset() {
    analysis.reset()
    chat.reset()
    writer.reset()
    planner.reset()
    summarizing.setReplacing(false)
    setScope('sample')
    setContext('')
    setShowContext(false)
    setTab('Analyze')
    setGoto(undefined)
  }

  return {
    ...summarizing,
    scope,
    setScope,
    context,
    setContext,
    showContext,
    setShowContext,
    tab,
    setTab,
    goto,
    setGoto,
    screen,
    setOffer,
    /** The question about the study that was just opened can be asked, once nothing covers it. */
    offering: offer && canAnalyze && !model.refusal,
    refused,
    setRefused,
    canAnalyze,
    count,
    plannedImages,
    analyze,
    sendQuestion,
    pick,
    reset,
  }
}
