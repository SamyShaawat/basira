// The summary of the open study. It lives in the App, like the analysis: it goes on while another
// tab, the start page or another series is shown. It is in memory only and ends with its study.
import { useRef, useState } from 'react'
import type { Patient } from '../core/patient'
import type { ProviderId } from '../core/providers'
import { observationsText, summaryText, type KeyImage } from '../core/report'
import type { Settings } from '../core/settings'
import {
  MAX_MEASUREMENT_LINES,
  shorten,
  slideNames,
  type SummaryRequest,
} from '../core/summary'
import type { ModelAnswer, Series } from '../shared/ipc'
import { NOTE } from './Observations'
import { type Observation, why } from './useAnalysis'
import type { Measurements } from './Viewer'

export type Summary = {
  /** As the user has edited it. */
  text: string
  /** The observations it was made of, as the window shows them. */
  observations: string
  images: KeyImage[]
  /** A picture may have text drawn into it. */
  burned: boolean
  /** The observations were too long to be sent whole. */
  shortened: boolean
  /** Exported since it last changed. */
  exported: boolean
  /** The user has changed the text. */
  edited: boolean
}

export type Sources = {
  observations: Observation[]
  /** The series of all open studies, in the order of the panel. */
  series: Series[]
  measurements: Measurements
  settings: Settings
  /** A cloud provider; without one the model is on this PC. */
  provider?: ProviderId
  model: string
  context: string
  patient?: Patient
}

/** What is sent to the model, and what the summary keeps on this PC. */
function prepare(sources: Sources) {
  const { observations, series, measurements, settings, provider, model, context, patient } = sources
  const measured = settings.withMeasurements
    ? Object.entries(measurements).flatMap(([instance, history]) =>
        history.now.map(({ note }) => ({ instance, note: note! })),
      )
    : []
  const name = slideNames(series, [...observations, ...measured].map(({ instance }) => instance))
  const lines = measured
    .map(({ instance, note }) => ({ ...name(instance), note }))
    .sort((a, b) => a.order - b.order)
  const { texts, shortened } = shorten(observations.map(({ text }) => text.trim()))
  const { depth, tokens, language } = settings
  const request: SummaryRequest = {
    ...(provider && { provider }),
    model,
    observations: observations.map(({ instance }, i) => ({
      label: name(instance).label,
      text: texts[i]!,
    })),
    measurements: lines
      .slice(0, MAX_MEASUREMENT_LINES)
      .map(({ label, note }) => `${label}: ${note}`),
    language,
    depth,
    tokens,
    context,
    ...(patient && { patient }),
  }
  const pictured = settings.withImages ? observations.filter(({ image }) => image) : []
  return {
    request,
    lines: lines.map(({ described, note }) => `${described}: ${note}`),
    kept: {
      observations: observationsText(
        NOTE,
        observations.map(({ instance, text }) => ({ label: name(instance).label, text })),
      ),
      images: pictured.map(({ instance, image }) => ({ label: name(instance).label, png: image! })),
      burned: series.some(
        (one) => one.burned && pictured.some(({ instance }) => one.instances.includes(instance)),
      ),
      shortened,
    },
  }
}

export function useSummary() {
  const [summary, setSummary] = useState<Summary>()
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string>()
  /** The window is open. */
  const [shown, setShown] = useState(false)
  /** The status bar tells that it has ended, until another series is shown. */
  const [told, setTold] = useState(false)
  /** The answer that is awaited; what an older one still brings is dropped. */
  const current = useRef<object>(undefined)

  function end() {
    current.current = undefined
    setRunning(false)
    setTold(true)
  }

  async function create(sources: Sources) {
    if (current.current) return
    const mine = (current.current = {})
    const { request, lines, kept } = prepare(sources)
    setRunning(true)
    setError(undefined)
    setTold(false)
    // There is one answer at a time: a test of the model makes way.
    await window.basira.localStopTest()
    if (current.current !== mine) return
    const answer = await window.basira
      .localSummary(request)
      .catch((): ModelAnswer => ({ state: 'failed', reason: 'error' }))
    if (current.current !== mine) return
    end()
    if (answer.state !== 'done' || !answer.text.trim())
      return setError(`The summary was not created. ${why(answer, request.model, request.provider)}`)
    const text = summaryText(NOTE, answer.text, lines)
    setSummary({ ...kept, text, exported: false, edited: false })
    setShown(true)
  }

  /** Leaves no summary of this run; an earlier one stays. */
  function stop() {
    if (!current.current) return
    end()
    void window.basira.localStopSummary()
  }

  return {
    summary,
    running,
    error,
    told,
    shown,
    open: () => setShown(true),
    close: () => setShown(false),
    create,
    stop,
    edit: (text: string) => setSummary((now) => now && { ...now, text, exported: false, edited: true }),
    /** `text` was saved to a file; an edit made meanwhile is still unsaved. */
    saved: (text: string) =>
      setSummary((now) => now && { ...now, exported: now.text === text }),
    /** The study is gone: nothing of the summary stays. */
    reset() {
      stop()
      setSummary(undefined)
      setError(undefined)
      setShown(false)
      setTold(false)
    },
    /** Another series is shown, or other work starts: the status bar is free again. */
    seen: () => setTold(false),
  }
}
