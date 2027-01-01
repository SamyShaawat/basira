// The mouse on the image: the drags of its buttons, the measurements they draw, and what is
// shown and said about them.
import { type RefObject, useEffect, useRef, useState } from 'react'
import { undo } from '../core/history'
import type { Series } from '../shared/ipc'
import { COLOUR, drawingsOf, HINT, lineText } from './measurementText'
import { panOrContrast } from './panContrast'
import { type Measurements, useMeasurementEdits } from './useMeasurementEdits'
import type { Playback } from './usePlayback'
import { type Drag, useSketch } from './useSketch'
import { kinds, type Tool } from './viewerTools'
import { withViewport } from './viewportLoader'

/** How far a click may move, in CSS pixels, before it is a drag: a hand is not still. */
const CLICK = 3

type Drawn = {
  /** The element the image is drawn in. */
  element: RefObject<HTMLDivElement | null>
  series: Series
  tool: Tool
  playback: Playback
  measurements: Measurements
  onMeasurements: (change: (all: Measurements) => Measurements) => void
}

export function useDrawing(given: Drawn) {
  const { element, series, tool, playback, measurements, onMeasurements } = given
  const { index, drawn, shown, voi, onScreen, choose } = playback
  const edits = useMeasurementEdits(measurements, onMeasurements)
  const { setHeld, setRefused } = edits
  /** The pointer's place in the image area, while it is there. */
  const [pointer, setPointer] = useState<[number, number]>()
  const drag = useRef<Drag>(undefined)
  /** A drag of the middle button, which pans with any tool: where the pointer was. */
  const middle = useRef<[number, number]>(undefined)
  const { pending, draft, discard, begin, point, stretch } = useSketch({
    series,
    tool,
    playback,
    drag,
    edits,
  })

  // Pointer capture ends with each click: a half-finished angle or line waits for the next one.
  function release() {
    middle.current = undefined
    if (drag.current?.instance && !drag.current.click) discard()
    drag.current = undefined
  }
  function drop() {
    drag.current = undefined
    discard()
  }
  // A drawing stays on the image it was started on: when another is asked for, it is dropped.
  useEffect(() => {
    const instance = drag.current?.instance ?? pending.current?.instance
    if (instance && instance !== series.instances[index]) drop()
  }, [series, index])
  useEffect(() => {
    // What waits for clicks goes with its tool.
    const dragged = drag.current
    const waits = dragged ? dragged.click && kinds[dragged.tool] : pending.current?.kind
    if (waits && waits !== kinds[tool]) drop()
    setRefused('')
  }, [tool])

  const place = (event: React.PointerEvent): [number, number] => {
    const { left, top } = element.current!.getBoundingClientRect()
    return [event.clientX - left, event.clientY - top]
  }
  function onPointerDown(event: React.PointerEvent) {
    // Only for a first button: one pressed while another is held comes as a move.
    if (event.button === 1 && shown) {
      event.currentTarget.setPointerCapture(event.pointerId)
      middle.current = place(event)
      return
    }
    if (event.button !== 0 || tool === 'Select' || !shown) return
    const at = place(event)
    const kind = kinds[tool]
    const click = kind === 'angle' || !!(kind && pending.current)
    const instance = kind && begin(kind, at, click)
    if (kind && !instance) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const step = drawn!.window!.width / 500
    drag.current = { tool, from: at, at, start: voi!, step, instance, click }
  }
  function onPointerMove(event: React.PointerEvent) {
    const dragged = drag.current
    const at = place(event)
    setPointer(at)
    // A release is not a move, nor is the drag after a refused press.
    if (event.type === 'pointermove' && (dragged || !(event.buttons & 1))) setHeld('')
    const panned = middle.current
    if (panned) {
      // The release has moved too; the left button meanwhile starts and ends nothing.
      middle.current = event.buttons & 4 ? at : undefined
      if (at[0] !== panned[0] || at[1] !== panned[1]) withViewport((loaded) => loaded.pan(panned, at))
      return
    }
    // Between the clicks the next point of an angle or a line follows the pointer.
    if (!dragged) return pending.current ? point(at) : undefined
    const released = (event.buttons & 1) === 0
    if (dragged.instance) {
      if (dragged.instance !== onScreen?.instance) return
      if (Math.hypot(at[0] - dragged.from[0], at[1] - dragged.from[1]) > CLICK) dragged.moved = true
      return dragged.click ? point(at, released) : stretch(at, released)
    }
    panOrContrast(dragged, at, choose)
  }
  // Not the browser's own use of the middle button: scrolling, and on Linux pasting.
  const noDefault = (event: React.MouseEvent) => void (event.button === 1 && event.preventDefault())

  const kept = (onScreen && measurements[onScreen.instance]?.now) ?? []
  const drawing = draft && draft.instance === onScreen?.instance ? draft : undefined
  const all = drawing ? [...kept, drawing] : kept
  const { held, refused, finished, steps } = edits
  function clear() {
    if (!onScreen || !kept.length) return
    drop()
    edits.clear(onScreen.instance)
  }
  /** Undo or redo on the image on the screen; a drawing that is not finished goes first. */
  function step(way: typeof undo) {
    if (!onScreen) return
    if (pending.current || drag.current?.instance) {
      if (way === undo) drop()
      return
    }
    edits.step(way, onScreen.instance)
  }

  return {
    /** What the image area listens to. */
    mouse: {
      onPointerDown,
      onMouseDown: noDefault,
      onMouseUp: noDefault,
      onPointerMove,
      // The release has a position of its own, which no move may have told.
      onPointerUp: onPointerMove,
      onPointerLeave: () => setPointer(undefined),
      // Also when the left button is let go outside, or while another one is still held.
      onLostPointerCapture: release,
    },
    drawings: onScreen ? drawingsOf(all, onScreen) : [],
    readout: onScreen ? lineText(onScreen, all, { drawing, held, refused, pointer }) : HINT,
    said: refused && refused === onScreen?.instance ? COLOUR : finished,
    steps,
    clear,
    step,
  }
}
