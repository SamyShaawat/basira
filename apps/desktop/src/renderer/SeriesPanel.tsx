import type { KeyboardEvent } from 'react'
import type { Study } from '../shared/ipc'

type Props = { studies: Study[]; selected: string; onSelect: (series: string) => void }

/** Up and Down move the selection through the series that can be seen. */
function onKeyDown(event: KeyboardEvent<HTMLElement>) {
  const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
  const rows = [...event.currentTarget.querySelectorAll<HTMLElement>('details[open] .row')]
  const next = step && rows[rows.indexOf(event.target as HTMLElement) + step]
  if (!step) return
  event.preventDefault()
  if (next) {
    next.focus()
    next.click()
  }
}

export function SeriesPanel({ studies, selected, onSelect }: Props) {
  return (
    <aside className="series" aria-label="Series">
      <h2>Series</h2>
      <p>Pick a series to view it.</p>
      <div className="tree" onKeyDown={onKeyDown}>
        {studies.map((study) => (
          <details key={study.id} open>
            <summary>
              <span>{study.description || 'Unnamed study'}</span>
              <span>{[study.patient, study.date].filter(Boolean).join(' · ')}</span>
            </summary>
            {study.series.map((series) => (
              <button
                key={series.id}
                type="button"
                className="row"
                aria-current={series.id === selected}
                onClick={() => onSelect(series.id)}
              >
                <span>{series.description || 'Unnamed series'}</span>
                <span>
                  {series.modality && `${series.modality} · `}
                  {series.instances.length} {series.instances.length === 1 ? 'image' : 'images'}
                </span>
              </button>
            ))}
          </details>
        ))}
      </div>
    </aside>
  )
}
