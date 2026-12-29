// The run of an analysis and what it wrote. It lives in the App, not in the panel: it goes on
// while the start page or another series is shown. It ends with its study.
import { useEffect, useRef, useState } from 'react'
import { type Depth, depths, sample, type Scope } from '../core/analysis'
import { catalogue } from '../core/local-models'
import { providers, type ProviderId } from '../core/providers'
import type { Settings } from '../core/settings'
import type { CloudFailure, LocalCheck, ModelAnswer, Series, Study } from '../shared/ipc'
import { unanswered } from './LocalModels'
import { unansweredBy } from './Providers'
import { loadViewport, message } from './Viewer'
import type { Voi } from './viewport'

/** One image of a run. `slide` is its number in its series. */
export type Target = {
  instance: string
  slide: number
  /** The series, named only where every series is analyzed. */
  series?: string
  voi?: Voi
}
export type Observation = Target & { text: string; cut: boolean }
/** All that a run works with, held from its start. */
export type Job = {
  images: Target[]
  /** A cloud provider; without one the model is on this PC. */
  provider?: ProviderId
  model: string
  depth: Depth
  tokens: number
  context: string
}

export type Run = {
  state: 'running' | 'done' | 'cancelled' | 'failed'
  total: number
  observations: Observation[]
  /** Characters of the answer that is being written, and when its image was started. */
  written: number
  since: number
  error?: string
  /** The status bar tells of the run, until another series is shown. */
  told: boolean
  /** The observation whose text is shown. */
  picked?: number
}

/** The series of the study that holds the selected one, in the order of the panel. */
function chosenSeries(scope: Scope, study: Study, series: Series): Series[] {
  return scope === 'study' ? study.series : [series]
}

/** The images of a choice, in the order they are sent. */
export function targets(
  scope: Scope,
  study: Study,
  series: Series,
  index: number,
  settings: Settings,
): Target[] {
  return chosenSeries(scope, study, series).flatMap((one) => {
    const places =
      scope === 'image'
        ? [index]
        : scope === 'sample'
          ? sample(one.instances.length, settings)
          : one.instances.map((_, i) => i)
    return places.map((i) => ({
      instance: one.instances[i]!,
      slide: i + 1,
      ...(scope === 'study' && { series: one.description || 'Unnamed series' }),
    }))
  })
}

/** Whether a picture of the choice may have text drawn into it. */
export const burned = (scope: Scope, study: Study, series: Series) =>
  chosenSeries(scope, study, series).some((one) => one.burned)

const modelName = (model: string) => catalogue.find(({ id }) => id === model)?.name ?? model

export function why(answer: ModelAnswer, model: string, provider?: ProviderId): string {
  const cloud = providers.find(({ id }) => id === provider)?.name
  const name = cloud ?? modelName(model)
  if (answer.state === 'stopped') return 'It was stopped.'
  if (answer.state === 'failed')
    return cloud
      ? unansweredBy[answer.reason as CloudFailure](cloud)
      : unanswered(answer.reason as Exclude<LocalCheck, 'ok'>, name)
  // A provider's model can spend every token on its thinking.
  return cloud && answer.cut
    ? `${name} reached the token limit before it answered. Raise "Max tokens" in Settings.`
    : `${name} answered with no text.`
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

  async function start({ images, provider, model, depth, tokens, context }: Job) {
    if (current.current) return
    const mine = (current.current = {})
    const total = images.length
    setRun({ state: 'running', total, observations: [], written: 0, since: Date.now(), told: true })
    const end = (state: Run['state'], error?: string) => {
      current.current = undefined
      change(({ observations }) => ({
        state,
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
      let image: Uint8Array
      try {
        image = await loaded.png(target.instance, depths[depth].side, target.voi)
      } catch (error) {
        if (current.current !== mine) return
        return end('failed', `${stopped} ${message(error)}`)
      }
      if (current.current !== mine) return
      const answer = await window.basira
        .localAnalyze({ ...(provider && { provider }), model, image, depth, tokens, context })
        .catch((): ModelAnswer => ({ state: 'failed', reason: 'error' }))
      if (current.current !== mine) return
      if (answer.state !== 'done' || !answer.text.trim())
        return end('failed', `${stopped} ${why(answer, model, provider)}`)
      const { text, cut } = answer
      change(({ observations }) => ({ observations: [...observations, { ...target, text, cut }] }))
    }
    end('done')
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
