// The Summary tab and the card above the tabs while a summary is written.
import { PatientSent } from './Dialog'

type ProgressProps = { onStop: () => void }

export function SummaryProgress({ onStop }: ProgressProps) {
  return (
    <div className="progress" role="group" aria-label="Summary progress">
      <p>Generating summary...</p>
      <button type="button" className="button stop" onClick={onStop}>
        Stop
      </button>
      {/* Without a value it is indeterminate: how long the answer will be is not known. */}
      <progress aria-label="Generating summary" />
    </div>
  )
}

export type SummaryTabProps = {
  /** Why no summary can be created. */
  hint?: string
  running: boolean
  /** A summary exists. */
  exists: boolean
  error?: string
  onCreate: () => void
  onOpen: () => void
  /** The patient's details go along. */
  patient: boolean
}

export function SummaryTab({ hint, running, exists, error, onCreate, onOpen, patient }: SummaryTabProps) {
  const off = running || !!hint
  return (
    <div className="summary-tab">
      <h2>Create an educational summary</h2>
      <p>
        The AI combines the observations and your measurements into one summary. You can edit it,
        then export it as PDF, Word, HTML or text.
      </p>
      {patient && <PatientSent />}
      <button
        type="button"
        className="create-summary"
        aria-disabled={off}
        aria-describedby={!running && hint ? 'summary-hint' : undefined}
        onClick={() => off || onCreate()}
      >
        Create summary
      </button>
      {!running && hint && (
        <p id="summary-hint" className="sent">
          {hint}
        </p>
      )}
      {error && (
        <p role="alert" className="note warn">
          {error}
        </p>
      )}
      {exists && (
        <button type="button" className="context-link" onClick={onOpen}>
          Open the summary
        </button>
      )}
    </div>
  )
}
