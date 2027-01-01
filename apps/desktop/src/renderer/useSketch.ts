// The measurement that is being drawn: its start, its next points and its end.
import { type RefObject, useEffect, useRef, useState } from 'react'
import type { Series } from '../shared/ipc'
import type { Measurement } from './Drawings'
import { same, within } from './measurementText'
import type { Edits } from './useMeasurementEdits'
import type { Playback } from './usePlayback'
import type { Tool } from './viewerTools'
import type { Voi } from './viewport'

/** A drag of the left button: where it started and where it is. */
export type Drag = {
  tool: Tool
  from: [number, number]
  at: [number, number]
  start: Voi
  /** Window units for each pixel: our assumption. */
  step: number
  /** With a measuring tool: the image that was pressed. */
  instance?: string
  /** Its release sets a point by itself: each of an angle's, the second of a length. */
  click: boolean
  /** The pointer has gone further from the press than a click does. */
  moved?: boolean
}

type Sketching = {
  series: Series
  tool: Tool
  playback: Playback
  drag: RefObject<Drag | undefined>
  edits: Edits
}

export function useSketch({ series, tool, playback, drag, edits }: Sketching) {
  const { index, playing, onScreen, current, move } = playback
  /** The measurement that is being drawn: the ref for the events, the state for the picture. */
  const pending = useRef<Measurement & { instance: string }>(undefined)
  const [draft, setDraft] = useState(pending.current)
  const sketch = (next: typeof pending.current) => setDraft((pending.current = next))
  /** The animation frame in which the statistics of a dragged region are computed. */
  const frame = useRef(0)
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  function discard() {
    cancelAnimationFrame(frame.current)
    frame.current = 0
    sketch(undefined)
  }
  /** A press with a measuring tool; the image it is drawn on, or nothing if none is started. */
  function begin(kind: Measurement['kind'], at: [number, number], click: boolean) {
    // An image that is on its way would take the drawing's place: none is started.
    if (!onScreen || (!playing && onScreen.instance !== series.instances[index])) return
    const point = onScreen.toImage(at)
    // A length and an angle start on the image; the box of a region is moved onto it.
    if (kind !== 'roi' && !pending.current && !same(point, within(point, onScreen))) return
    // Pauses, and stays on the image that was pressed.
    if (playing) move(() => current)
    edits.setFinished('')
    edits.setRefused('')
    if (kind === 'roi' && onScreen.colour) {
      edits.setHeld(onScreen.instance)
      edits.setRefused(onScreen.instance)
      return
    }
    const a = within(point, onScreen)
    if (!click) sketch({ kind, instance: onScreen.instance, points: [a, a] })
    return onScreen.instance
  }
  /** Moves the next point of an angle or a line, and sets it when it was clicked. */
  function point(at: [number, number], clicked = false) {
    const waiting = pending.current
    if (!onScreen || (waiting ? waiting.instance !== onScreen.instance : !clicked)) return
    const next = within(onScreen.toImage(at), onScreen)
    const points = waiting?.points.slice(0, -1) ?? []
    const { instance } = onScreen
    const kind = waiting?.kind === 'length' ? 'length' : 'angle'
    if (!clicked) return sketch({ kind, instance, points: [...points, next] })
    drag.current = undefined
    // A line or an arm needs a length: a click on its start, or on the last point, sets nothing.
    if (points.length && (same(points[0]!, next) || same(points.at(-1)!, next))) return
    points.push(next)
    if (points.length < (kind === 'angle' ? 3 : 2))
      return sketch({ kind, instance, points: [...points, next] })
    keep(instance, { kind, points })
  }
  /** Moves the end of a length or region, and keeps it when the button is let go. */
  function stretch(at: [number, number], released: boolean) {
    const held = drag.current!
    const { kind, instance, points } = pending.current!
    const a = points[0]!
    // Where the pointer has not moved the point is the same, also after a zoom. A length whose
    // press is still a click has no end yet.
    const moved =
      (kind !== 'length' || held.moved) && (at[0] !== held.from[0] || at[1] !== held.from[1])
    const b = moved ? within(onScreen!.toImage(at), onScreen!) : within(a, onScreen!)
    if (released) {
      // A click has set the first point of a line, which waits for the second.
      const first = !held.moved && kind === 'length' && tool === 'Measure'
      drag.current = undefined
      if (first) return
      return keep(
        instance,
        kind === 'roi' ? { kind, points: [a, b], stats: onScreen!.roi(a, b) } : { kind, points: [a, b] },
      )
    }
    sketch({ ...pending.current!, points: [a, b] })
    // Statistics of a large region take longer than a frame: once a frame at most.
    if (kind === 'roi' && !frame.current) {
      const { roi } = onScreen!
      frame.current = requestAnimationFrame(() => {
        frame.current = 0
        const now = pending.current
        if (now?.kind === 'roi') sketch({ ...now, stats: roi(now.points[0]!, now.points[1]!) })
      })
    }
  }
  /** Ends the drawing and adds what it measured. */
  function keep(instance: string, measurement: Measurement) {
    discard()
    edits.add(instance, measurement, onScreen!)
  }

  return { pending, draft, discard, begin, point, stretch }
}
