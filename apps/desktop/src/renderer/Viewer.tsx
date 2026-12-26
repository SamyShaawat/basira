// The centre column: the tool bar, the image and the playback bar.
import { useEffect, useRef, useState } from 'react'
import type { Series } from '../shared/ipc'

let viewport: Promise<typeof import('./viewport')> | undefined

/** Drops the images of the study. Does nothing before a first study was opened. */
export const dropImages = () =>
  void viewport?.then(
    (loaded) => loaded.clear(),
    () => {},
  )

const tools = ['Select', 'Pan', 'Measure', 'Angle', 'ROI', 'Contrast']

type Outcome = { window: string } | { error: string }

function message(error: unknown): string {
  const uid = /No decoder for transfer syntax ([\d.]+)/.exec(String(error))?.[1]
  return uid
    ? `This image uses a transfer syntax that is not supported: ${uid}`
    : 'This image cannot be shown.'
}

export function Viewer({ series }: { series: Series }) {
  const element = useRef<HTMLDivElement>(null)
  const [outcome, setOutcome] = useState<Outcome>()
  const images = series.instances.length

  useEffect(() => {
    let live = true
    viewport ??= import('./viewport')
    viewport
      .then((loaded) => (live ? loaded.show(element.current!, series.instances) : undefined))
      .then(
        (shown) => {
          if (!live || !shown) return
          setOutcome({ window: `W ${+shown.width.toFixed(2)} · L ${+shown.center.toFixed(2)}` })
        },
        (error: unknown) => live && setOutcome({ error: message(error) }),
      )
    return () => {
      live = false
      setOutcome(undefined)
    }
  }, [series])

  const shown = outcome && 'window' in outcome
  return (
    <main className="viewer">
      <div className="bar" role="group" aria-label="Image tools">
        {tools.map((tool) => (
          <button
            key={tool}
            type="button"
            className="button"
            aria-pressed={tool === 'Select'}
            disabled
          >
            {tool}
          </button>
        ))}
        <span className="divider" />
        <select className="button preset" aria-label="Window preset" disabled>
          <option>Image default</option>
        </select>
        <button type="button" className="button fit" disabled>
          Fit
        </button>
        <button type="button" className="button" disabled>
          Clear
        </button>
      </div>
      <div className="image">
        {/* Cornerstone owns the inside. Hidden until it holds the image of this series. */}
        <div ref={element} className="canvas" style={{ visibility: shown ? 'visible' : 'hidden' }} />
        {!outcome && <p>Loading image...</p>}
        {outcome && 'error' in outcome && <p role="alert">{outcome.error}</p>}
      </div>
      <div className="bar" role="group" aria-label="Playback">
        <button type="button" className="button" disabled>
          Play
        </button>
        <button type="button" className="button previous" aria-disabled="true" disabled>
          Previous
        </button>
        <input type="range" aria-label="Image" min={1} max={images} value={1} readOnly disabled />
        <button type="button" className="button" disabled>
          Next
        </button>
        <span className="window">{outcome && 'window' in outcome ? outcome.window : ''}</span>
        <span>Image 1 of {images}</span>
      </div>
    </main>
  )
}
