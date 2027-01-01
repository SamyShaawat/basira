// The centre column: the tool bar, the image and the playback bar.
import { useRef } from 'react'
import type { Settings } from '../core/settings'
import type { Series } from '../shared/ipc'
import { Drawings } from './Drawings'
import { PlaybackBar } from './PlaybackBar'
import { useDrawing } from './useDrawing'
import type { Measurements } from './useMeasurementEdits'
import { usePlayback } from './usePlayback'
import { useViewerKeys } from './useViewerKeys'
import { ViewerBar } from './ViewerBar'
import type { Tool } from './viewerTools'
import type { Voi } from './viewport'

export type { Measurements, Tool }

type Props = {
  series: Series
  settings: Settings
  tool: Tool
  onTool: (tool: Tool) => void
  measurements: Measurements
  onMeasurements: (change: (all: Measurements) => Measurements) => void
  /** An image to go to, once it is of the series shown; `onWent` then says it was done. */
  goto: string | undefined
  onWent: () => void
  /** Told which image is on the screen, and the window chosen for the series. */
  onScreenImage: (index: number, voi: Voi | undefined) => void
}

export function Viewer(props: Props) {
  const { series, tool, onTool, measurements, onMeasurements } = props
  const element = useRef<HTMLDivElement>(null)
  const area = useRef<HTMLDivElement>(null)
  const playback = usePlayback(element, props)
  const { drawn, shown, voi, onScreen } = playback
  const { mouse, drawings, readout, said, steps, clear, step } = useDrawing({
    element,
    series,
    tool,
    playback,
    measurements,
    onMeasurements,
  })
  useViewerKeys({ ...playback, area, element, modality: series.modality, onTool, step })

  const text = shown && `W ${+voi!.width.toFixed(2)} · L ${+voi!.center.toFixed(2)}`
  return (
    <main className="viewer">
      <ViewerBar
        {...playback}
        tool={tool}
        onTool={onTool}
        modality={series.modality}
        onClear={clear}
        area={area}
      />
      {/* Takes the focus after an open, so that the keys work at once. */}
      <div
        ref={area}
        className="image"
        data-tool={tool}
        tabIndex={-1}
        role="group"
        aria-label="Image area"
        {...mouse}
      >
        {/* Cornerstone owns the inside. Hidden until it holds an image of this series. */}
        <div ref={element} className="canvas" style={{ visibility: shown ? 'visible' : 'hidden' }} />
        {onScreen && <Drawings drawings={drawings} />}
        {!drawn && <p>Loading image...</p>}
        {drawn?.error !== undefined && <p role="alert">{drawn.error}</p>}
      </div>
      <PlaybackBar {...playback} images={series.instances.length} windowText={text} />
      {/* The pointer's position and value, or a measurement. Not read out: it changes with each move. */}
      <p className="readout">{readout}</p>
      <span className="announce" aria-live="polite">
        {/* A new element for each undo and redo, so that it is read again. */}
        <span key={steps}>{said}</span>
      </span>
    </main>
  )
}
