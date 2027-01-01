// One model of the catalogue: its state, its button and the progress of its download.
import type { catalogue } from '../core/local-models'
import type { LocalDownload } from '../shared/ipc'
import { failed, progress } from './localModelText'

type Props = {
  model: (typeof catalogue)[number]
  installed: boolean
  /** The download, if it is of this model. */
  here: Extract<LocalDownload, { state: 'running' }> | undefined
  /** No download can start now. */
  busy: boolean
  /** The last download of this model did not finish. */
  broke: boolean
  onUse: () => void
  onCancel: () => void
}

export function ModelCard({ model, installed, here, busy, broke, onUse, onCancel }: Props) {
  const action = here ? 'Cancel' : installed ? 'Use' : 'Download'
  const greyed = action === 'Download' && busy
  return (
    <li className="box">
      <strong id={`local-${model.id}`}>
        {model.name} · {model.size}
      </strong>
      <span>
        {installed && !here && 'Installed'}
        {/* One button, so that the focus stays while what it does changes. */}
        <button
          type="button"
          className="button"
          aria-describedby={`local-${model.id}`}
          aria-disabled={greyed}
          onClick={(event) => {
            // The second click of a double click must not cancel what the first began.
            if (greyed || event.detail > 1) return
            if (here) onCancel()
            else if (installed) onUse()
            else void window.basira.localDownload(model.id)
          }}
        >
          {action}
        </button>
      </span>
      <p className="muted">{model.advice}</p>
      {here && (
        <>
          <progress
            aria-label={`Downloading ${model.name}`}
            max={here.total || undefined}
            value={here.total ? here.done : undefined}
          />
          <p className="muted">{progress(here)}</p>
        </>
      )}
      {broke && <p className="muted">{failed}</p>}
    </li>
  )
}
