// "Let AI choose the series": the model's choice, and the question before an image is sent.
import { useRef, useState } from 'react'
import { described, listed, type PlanRequest, planned } from '../core/plan'
import type { RemoteId } from '../core/providers'
import type { ModelAnswer, Series } from '../shared/ipc'
import { BurnedIn, Dialog, PatientSent, SentTo, type To, Warning } from './Dialog'
import { destination, why } from './useAnalysis'

export const PLANNING = 'AI planning series selection...'
const NOTHING = 'so nothing was analyzed.'

export function usePlanner() {
  const [running, setRunning] = useState(false)
  /** The chosen series, while the question about them is open. */
  const [plan, setPlan] = useState<Series[]>()
  const [error, setError] = useState<string>()
  /** The answer that is awaited; what an older one still brings is dropped. */
  const current = useRef<object>(undefined)

  async function start(series: Series[], asks: Omit<PlanRequest, 'series'>) {
    if (current.current) return
    const mine = (current.current = {})
    setRunning(true)
    const list = listed(series)
    // There is one answer at a time: a test of the model makes way.
    await window.basira.localStopTest()
    if (current.current !== mine) return
    const answer = await window.basira
      .localPlan({ ...asks, series: list })
      .catch((): ModelAnswer => ({ state: 'failed', reason: 'error' }))
    if (current.current !== mine) return
    current.current = undefined
    setRunning(false)
    if (answer.state !== 'done' || !answer.text.trim())
      return setError(`${why(answer, asks.model, asks.provider)} Nothing was analyzed.`)
    const places = planned(answer.text, list.length)
    if (places === 'unlisted')
      return setError(`The model chose series that are not in this study, ${NOTHING}`)
    if (places === 'none') return setError(`The model named no series, ${NOTHING}`)
    setPlan(places.map((place) => series[place]!))
  }

  function stop() {
    if (!current.current) return
    current.current = undefined
    setRunning(false)
    void window.basira.localStopPlan()
  }

  const close = () => {
    setPlan(undefined)
    setError(undefined)
  }
  return {
    running,
    plan,
    error,
    start,
    stop,
    close,
    /** The study is gone. */
    reset() {
      stop()
      close()
    },
  }
}

export function PlanProgress({ onStop }: { onStop: () => void }) {
  return (
    <div className="progress" role="group" aria-label="Planning progress">
      <p>{PLANNING}</p>
      <button type="button" className="button stop" onClick={onStop}>
        Stop
      </button>
      {/* Without a value it is indeterminate: how long the answer will be is not known. */}
      <progress aria-label="Planning" />
    </div>
  )
}

/** The list that will be sent, under the choice in the panel. */
export function PlanList({ series, provider }: { series: Series[]; provider?: RemoteId }) {
  return (
    <div className="plan-list">
      {provider ? (
        <p className="burned">
          Only this list is sent to {destination(provider)} first. Descriptions are free text and can
          hold names, and they leave this PC.
        </p>
      ) : (
        <p className="hint-text">Only this list is sent. Descriptions are free text and can hold names.</p>
      )}
      {/* Focusable so that the keyboard can scroll it. */}
      <ul tabIndex={0} aria-label="List of series">
        {listed(series).map((one, index) => (
          <li key={index}>{described(one)}</li>
        ))}
      </ul>
    </div>
  )
}

/** Why there is no plan. */
export function PlanError({ text, onClose }: { text: string; onClose: () => void }) {
  return (
    <Dialog
      title="AI Planner"
      onClose={onClose}
      actions={
        <button type="button" className="button" onClick={onClose}>
          OK
        </button>
      }
    >
      <div className="dialog-body">
        <Warning />
        <p className="dialog-text">{text}</p>
      </div>
    </Dialog>
  )
}

type QuestionProps = To & {
  plan: Series[]
  /** The patient's details go along. */
  patient: boolean
  /** The images that go, as words: "6 images". */
  images: string
  onClose: () => void
  onStart: () => void
}

/** Asked before an image of the chosen series is sent. Cancel is first, so it has the focus. */
export function PlanQuestion({ plan, patient, images, onClose, onStart, ...to }: QuestionProps) {
  return (
    <Dialog
      title="AI Planner"
      onClose={onClose}
      actions={
        <>
          <button type="button" className="button" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="button" onClick={onStart}>
            Start analysis
          </button>
        </>
      }
    >
      <div className="context">
        <div className="dialog-text">
          <p>The model suggests these series:</p>
          <ul tabIndex={0} aria-label="Chosen series">
            {listed(plan).map((one, index) => (
              <li key={index}>{described(one)}</li>
            ))}
          </ul>
        </div>
        <SentTo what={`${images}, a quick sample of each,`} {...to} />
        {patient && <PatientSent />}
        {plan.some((one) => one.burned) && <BurnedIn />}
      </div>
    </Dialog>
  )
}
