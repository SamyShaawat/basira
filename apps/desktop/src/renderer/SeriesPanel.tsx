import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { Series, Study } from '../shared/ipc'
import { tip } from './Tooltip'
import { loadViewport, message } from './viewportLoader'

type Props = {
  studies: Study[]
  selected: string
  onSelect: (series: string) => void
  /** The default window: the thumbnails are made again when it changes. */
  window: string
}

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

const waiting = new Map<Element, () => void>()
let observer: IntersectionObserver | undefined

/**
 * Calls once, when the element first comes into view. One observer for all the rows: what
 * comes into view together is then told in the order it was added, the order of the list.
 */
function whenSeen(element: Element, call: () => void) {
  observer ??= new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries)
      if (isIntersecting) {
        waiting.get(target)?.()
        forget(target)
      }
  })
  waiting.set(element, call)
  observer.observe(element)
  return () => forget(element)
}

function forget(element: Element) {
  observer?.unobserve(element)
  waiting.delete(element)
}

/** A row of the list. Its thumbnail is made once the row comes into view. */
function Row({
  series,
  window,
  current,
  onSelect,
}: {
  series: Series
  window: string
  current: boolean
  onSelect: () => void
}) {
  const row = useRef<HTMLButtonElement>(null)
  const [thumb, setThumb] = useState<{ source?: string; error?: string }>({})
  useEffect(() => {
    let live = true
    const stop = whenSeen(row.current!, () => {
      loadViewport()
        .then((loaded) => loaded.thumbnail(series.instances))
        .then(
          (source) => live && setThumb({ source }),
          (error: unknown) => live && setThumb({ error: message(error) }),
        )
    })
    return () => {
      live = false
      stop()
    }
  }, [series, window])

  return (
    <button
      ref={row}
      type="button"
      className="row"
      aria-current={current}
      {...tip(thumb.error)}
      onClick={onSelect}
    >
      {thumb.source ? (
        <img className="thumb" src={thumb.source} alt="" />
      ) : (
        <span className={thumb.error ? 'thumb broken' : 'thumb'} aria-hidden="true" />
      )}
      <span>
        <span>{series.description || 'Unnamed series'}</span>
        <span>
          {series.modality && `${series.modality} · `}
          {series.instances.length} {series.instances.length === 1 ? 'image' : 'images'}
        </span>
      </span>
    </button>
  )
}

export function SeriesPanel({ studies, selected, onSelect, window }: Props) {
  return (
    <aside id="series-list" className="series" aria-label="Series">
      <h2>Series</h2>
      <p>Click a series to show it in the viewer.</p>
      <div className="tree" onKeyDown={onKeyDown}>
        {studies.map((study) => (
          <details key={study.id} open>
            <summary>
              <span>{study.description || 'Unnamed study'}</span>
              <span>{[study.patient, study.date].filter(Boolean).join(' · ')}</span>
            </summary>
            {study.series.map((series) => (
              <Row
                key={series.id}
                series={series}
                window={window}
                current={series.id === selected}
                onSelect={() => onSelect(series.id)}
              />
            ))}
          </details>
        ))}
      </div>
    </aside>
  )
}
