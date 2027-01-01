// Step 2 of the panel: what to analyze, what that sends, and the start.
import { type Scope, scopes } from '../core/analysis'
import type { RemoteId } from '../core/providers'
import type { Series } from '../shared/ipc'
import { BurnedIn, PatientSent, TWICE } from './Dialog'
import { PlanList } from './usePlanner'
import { destination } from './useAnalysis'

export type ScopeProps = {
  scope: Scope
  onScope: (scope: Scope) => void
  /** How many images the choice sends. */
  count: number
  /** Images of the choice that look empty are left out. */
  upTo: boolean
  /** A picture of the choice may have text drawn into it. */
  burned: boolean
  /** Study context was added. */
  noted: boolean
  onContext: () => void
  onStart: () => void
  /** The series the model can choose from. */
  studySeries: Series[]
}

type Props = ScopeProps & {
  /** The chosen cloud provider; none for Ollama. */
  to: { id: RemoteId; name: string } | undefined
  away: string | undefined
  patient: boolean
  measure: boolean
  running: boolean
  /** Why Start analysis waits: an answer or a summary is being written. */
  writing: string | undefined
}

export function ScopeSection(props: Props) {
  const { scope, onScope, count, upTo, burned, noted, onContext } = props
  const { to, away, patient, measure, running, writing } = props
  const held = !!writing
  const images = `${count} ${count === 1 ? 'image' : 'images'}`
  /** What Start analysis sends, and where. */
  const going =
    scope === 'ai'
      ? `The list of series is sent to ${destination(to?.id, away)} first. You approve the plan before any images are sent.`
      : `${upTo ? 'Up to ' : ''}${images} will be sent to ${to?.name ?? 'Ollama on this PC'}.`

  return (
    <section aria-labelledby="ai-what">
      <h2 id="ai-what">2. Choose what to analyze</h2>
      <select
        aria-labelledby="ai-what"
        value={scope}
        disabled={running}
        onChange={(event) => onScope(event.target.value as Scope)}
      >
        {Object.entries(scopes).map(([id, { name }]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
      <p className="hint-text">{scopes[scope].hint}</p>
      {scope === 'ai' && <PlanList series={props.studySeries} provider={to?.id} away={away} />}
      {patient && scope !== 'ai' && <PatientSent />}
      {burned && scope !== 'ai' && <BurnedIn />}
      <button type="button" className="context-link" onClick={onContext}>
        {noted ? 'Study context added · Edit' : 'Add study context (optional)'}
      </button>
      <button
        type="button"
        className="start-analysis"
        aria-disabled={running || !!writing}
        aria-describedby={held ? 'ai-sent' : undefined}
        onClick={() => running || writing || props.onStart()}
      >
        Start analysis
      </button>
      <p id="ai-sent" className="sent">
        {held
          ? `${writing} Start analysis and Test model work when it ends.`
          : `${going}${measure ? ` ${TWICE}` : ''}`}
      </p>
    </section>
  )
}
