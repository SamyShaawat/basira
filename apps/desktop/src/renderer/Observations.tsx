// The progress card above the tabs, and the Observations tab. What a model wrote is shown as
// plain text only.
import { useEffect, useState } from 'react'
import type { Observation, Run } from './useAnalysis'

export const NOTE = 'Informational note only (unverified):'
export const CUT = 'The answer was cut off.'
const ESTIMATED = "Sizes are the model's own estimates, not measurements. They can be wrong."

export function AnalysisProgress({ run, onStop }: { run: Run; onStop: () => void }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(timer)
  }, [])
  const done = run.observations.length
  const seconds = Math.max(0, Math.floor((now - run.since) / 1000))
  return (
    <div className="progress" role="group" aria-label="Analysis progress">
      <p>
        {done} of {run.total} images processed
      </p>
      <button type="button" className="button stop" onClick={onStop}>
        Stop
      </button>
      <p className="detail-line">
        {run.waiting
          ? 'Waiting before the next image...'
          : `${run.written ? `Writing (${run.written} characters)` : 'Waiting for the model...'} · ${seconds} s`}
      </p>
      <progress aria-label="Images processed" max={run.total} value={done} />
    </div>
  )
}

const title = ({ slide, series }: Observation) => `Slide ${slide}${series ? ` · ${series}` : ''}`

const preview = (text: string) => {
  const letters = Array.from(`${NOTE} ${text.trim()}`)
  return letters.length > 200 ? `${letters.slice(0, 200).join('')}...` : letters.join('')
}

type Props = {
  run: Run | undefined
  onPick: (index: number) => void
  onLocalModels: () => void
}

export function Observations({ run, onPick, onLocalModels }: Props) {
  const observations = run?.observations ?? []
  const picked = run?.picked === undefined ? undefined : observations[run.picked]
  return (
    <div className="observations">
      <div className="head">
        <h2>AI Observations</h2>
        <span>
          {observations.length} {observations.length === 1 ? 'observation' : 'observations'}
        </span>
      </div>
      {run?.error && (
        <p role="alert" className="note warn">
          {run.error}
        </p>
      )}
      {run?.unusable && (
        <div className="links">
          <button type="button" onClick={onLocalModels}>
            Local models...
          </button>
        </div>
      )}
      <ul aria-label="Observations">
        {observations.map((observation, index) => (
          <li key={index}>
            <button
              type="button"
              aria-current={index === run!.picked}
              onClick={() => onPick(index)}
            >
              <strong>{title(observation)}</strong>
              <span>{preview(observation.text)}</span>
              {observation.cut && <em>{CUT}</em>}
            </button>
          </li>
        ))}
      </ul>
      {/* Focusable so that the keyboard can scroll it. */}
      <div className="detail" role="region" aria-label="Observation details" tabIndex={0}>
        {picked ? (
          <>
            <p>{NOTE}</p>
            <p>{picked.text.trim()}</p>
            {picked.estimated && <p className="muted">{ESTIMATED}</p>}
            {picked.cut && <em>{CUT}</em>}
          </>
        ) : (
          <p className="placeholder">Click on an observation to see details...</p>
        )}
      </div>
    </div>
  )
}
