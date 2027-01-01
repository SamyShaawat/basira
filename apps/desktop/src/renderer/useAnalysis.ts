// The run of an analysis and what it wrote. It lives in the App, not in the panel: it goes on
// while the start page or another series is shown. It ends with its study.
import { useEffect, useRef, useState } from 'react'
import { type AnalysisRequest, type Depth, depths, sample, type Scope } from '../core/analysis'
import { catalogue } from '../core/local-models'
import type { Patient } from '../core/patient'
import { providers, type RemoteId } from '../core/providers'
import type { Settings } from '../core/settings'
import { MAX_KEY_IMAGES } from '../core/summary'
import type { CloudFailure, LocalCheck, ModelAnswer, Series, Study } from '../shared/ipc'
import { unanswered } from './localModelText'
import { unansweredBy, unansweredByOwn } from './providerModels'
import { loadViewport, message } from './viewportLoader'
import type { Voi } from './viewport'

/** One image of a run. `slide` is its number in its series. */
export type Target = {
  instance: string
  slide: number
  /** The series, named only where every series is analyzed. */
  series?: string
  voi?: Voi
}
export type Observation = Target & {
  text: string
  cut: boolean
  /** The text holds sizes that the model itself estimated. */
  estimated?: boolean
  /** The picture that was sent, kept for the export: of the first ones only. */
  image?: Uint8Array
}
/** All that a run works with, held from its start. */
export type Job = {
  images: Target[]
  /** A cloud provider; without one the model is on this PC. */
  provider?: RemoteId
  model: string
  depth: Depth
  tokens: number
  context: string
  patient?: Patient
  /** Ask for approximate sizes: each picture is sent twice. */
  measure: boolean
  /** The pause between two images, in milliseconds. */
  delay: number
  /** An image whose content score is below it is not sent. */
  threshold?: number
}

export type Run = {
  state: 'running' | 'done' | 'cancelled' | 'failed'
  total: number
  observations: Observation[]
  /** Characters of the answer that is being written, and when its image was started. */
  written: number
  since: number
  /** The pause before the next image is under way. */
  waiting?: boolean
  error?: string
  /** The model could not be used, and Local models may help with that. */
  unusable?: boolean
  /** The status bar tells of the run, until another series is shown. */
  told: boolean
  /** The observation whose text is shown. */
  picked?: number
}

/** The series of the study that holds the selected one, in the order of the panel. */
function chosenSeries(scope: Scope, study: Study, series: Series): Series[] {
  return scope === 'study' || scope === 'ai' ? study.series : [series]
}

/** The images of a choice, in the order they are sent. */
export function targets(
  scope: Scope,
  study: Study,
  series: Series,
  index: number,
  settings: Settings,
  /** The series of a plan, for "Let AI choose the series". */
  plan = chosenSeries(scope, study, series),
): Target[] {
  return plan.flatMap((one) => {
    const places =
      scope === 'image'
        ? [index]
        : scope === 'sample' || scope === 'ai'
          ? sample(one.instances.length, settings)
          : one.instances.map((_, i) => i)
    return places.map((i) => ({
      instance: one.instances[i]!,
      slide: i + 1,
      ...((scope === 'study' || scope === 'ai') && { series: one.description || 'Unnamed series' }),
    }))
  })
}

/** Whether a picture of the choice may have text drawn into it. */
export const burned = (scope: Scope, study: Study, series: Series) =>
  chosenSeries(scope, study, series).some((one) => one.burned)

const modelName = (model: string) => catalogue.find(({ id }) => id === model)?.name ?? model

const providerName = (provider?: RemoteId) => providers.find(({ id }) => id === provider)?.name

/** Where what is sent goes, as the panel and the questions say it. `away` is the host of a custom
 * model's server on the internet. */
export const destination = (provider?: RemoteId, away?: string) =>
  provider === 'custom'
    ? away
      ? `your custom endpoint at ${away}`
      : 'the endpoint saved with your custom model'
    : (providerName(provider) ?? 'Ollama on this PC')

export function why(answer: ModelAnswer, model: string, provider?: RemoteId): string {
  const cloud = provider === 'custom' ? 'Your custom endpoint' : providerName(provider)
  const name = cloud ?? modelName(model)
  if (answer.state === 'stopped') return 'It was stopped.'
  if (answer.state === 'failed')
    return cloud
      ? ((provider === 'custom' && unansweredByOwn[answer.reason as CloudFailure]) ||
          unansweredBy[answer.reason as CloudFailure](cloud))
      : unanswered(answer.reason as Exclude<LocalCheck, 'ok'>, name)
  // A provider's model can spend every token on its thinking.
  return cloud && answer.cut
    ? `${name} reached the token limit before it answered. Raise "Max tokens" in Settings.`
    : `${name} answered with no text.`
}

/** What is asked about one picture: what is off or unknown is left out. */
function requestOf(job: Job, image: Uint8Array, field?: AnalysisRequest['field']): AnalysisRequest {
  const { provider, model, depth, tokens, context, patient, measure } = job
  return {
    ...(provider && { provider }),
    model,
    image,
    depth,
    tokens,
    context,
    ...(patient && { patient }),
    ...(measure && { measure, ...(field && { field }) }),
  }
}

export function useAnalysis() {
  const [run, setRun] = useState<Run>()
  /** The run that is going on; what an older one still awaits is dropped. */
  const current = useRef<object>(undefined)

  useEffect(
    () =>
      window.basira.onLocalAnalyzeText((written) =>
        setRun((now) => now && { ...now, written }),
      ),
    [],
  )

  const change = (next: (run: Run) => Partial<Run>) =>
    setRun((now) => now && { ...now, ...next(now) })

  async function start(job: Job) {
    const { images, provider, model, depth, measure, delay, threshold } = job
    if (current.current) return
    const mine = (current.current = {})
    // Skipped images are taken off.
    let total = images.length
    let sent = 0
    setRun({ state: 'running', total, observations: [], written: 0, since: Date.now(), told: true })
    const end = (state: Run['state'], error?: string, unusable?: boolean) => {
      current.current = undefined
      change(({ observations }) => ({
        state,
        unusable,
        error:
          error && `${error} ${observations.length} of ${total} images were processed.`,
      }))
    }
    const stopped = 'The analysis stopped.'
    // There is one answer at a time: a test of the model makes way.
    await window.basira.localStopTest()
    const loaded = await loadViewport()
    for (const target of images) {
      if (current.current !== mine) return
      change(() => ({ written: 0, since: Date.now() }))
      let pictured: Awaited<ReturnType<typeof loaded.png>>
      try {
        pictured = await loaded.png(target.instance, depths[depth].side, target.voi, threshold)
      } catch (error) {
        if (current.current !== mine) return
        return end('failed', `${stopped} ${message(error)}`)
      }
      if (current.current !== mine) return
      if (!pictured) {
        total--
        change(() => ({ total }))
        continue
      }
      const { bytes: image, field } = pictured
      // Only between two images that are sent.
      if (sent++ && delay) {
        change(() => ({ waiting: true }))
        await new Promise((done) => setTimeout(done, delay))
        // Stopped meanwhile.
        if (current.current !== mine) return
        change(() => ({ waiting: false, since: Date.now() }))
      }
      const answer = await window.basira
        .localAnalyze(requestOf(job, image, field))
        .catch((): ModelAnswer => ({ state: 'failed', reason: 'error' }))
      if (current.current !== mine) return
      if (answer.state !== 'done' || !answer.text.trim()) {
        // Local models helps with a model on this PC only.
        const unusable = !provider && answer.state === 'failed' && answer.reason !== 'error'
        return end('failed', `${stopped} ${why(answer, model, provider)}`, unusable)
      }
      const { text, cut } = answer
      change(({ observations }) => {
        const kept = observations.length < MAX_KEY_IMAGES && { image }
        return { observations: [...observations, { ...target, text, cut, estimated: measure, ...kept }] }
      })
    }
    if (sent) return end('done')
    current.current = undefined
    change(() => ({
      state: 'failed',
      error:
        'Every image of the sample looks empty. Lower the content score threshold in Settings.',
    }))
  }

  /** Keeps what is finished and drops the answer that is being written. */
  function stop() {
    if (!current.current) return
    current.current = undefined
    change(() => ({ state: 'cancelled' }))
    void window.basira.localStopAnalyze()
  }

  return {
    run,
    start,
    stop,
    /** The study is gone: the run ends and nothing of it stays. */
    reset() {
      stop()
      setRun(undefined)
    },
    /** Another series is shown: the status bar is its own again. */
    seen: () => setRun((now) => now && { ...now, told: now.state === 'running' }),
    pick: (picked: number) => change(() => ({ picked })),
  }
}
