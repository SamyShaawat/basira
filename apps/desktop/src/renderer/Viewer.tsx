// The centre column: the tool bar, the image and the playback bar.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { change, type History, redo, undo } from '../core/history'
import {
  angle,
  angleNote,
  angleText,
  length,
  lengthNote,
  lengthText,
  type MeasureText,
  type Point,
  roiNote,
  roiText,
} from '../core/measure'
import type { Settings } from '../core/settings'
import type { Series } from '../shared/ipc'
import { type Drawing, Drawings, type Measurement } from './Drawings'
import { shortcut } from './shortcut'
import { tip } from './Tooltip'
import type { View, Voi } from './viewport'

let viewport: Promise<typeof import('./viewport')> | undefined

export const loadViewport = () => (viewport ??= import('./viewport'))

/** Drops the images of the study. Does nothing before a first study was opened. */
export const dropImages = () =>
  void viewport?.then(
    (loaded) => loaded.clear(),
    () => {},
  )

/** Runs with the viewer module, once a first series has loaded it. */
const withViewport = (act: (loaded: typeof import('./viewport')) => void) => void viewport?.then(act)

const tools = ['Select', 'Pan', 'Measure', 'Angle', 'ROI', 'Contrast'] as const
export type Tool = (typeof tools)[number]
const tips: Record<Tool, string> = {
  Select: 'Inspect positions and pixel values (Esc)',
  Pan: 'Drag to move the image. The middle mouse button also pans (P)',
  Measure: 'Click two points to measure a distance (M)',
  Angle: 'Click the corner first, then one point on each arm (A)',
  ROI: 'Drag an oval to see the mean value and area inside it (R)',
  Contrast: 'Drag sideways for contrast and up or down for brightness (C)',
}
const toolKeys: Record<string, Tool> = {
  Escape: 'Select',
  P: 'Pan',
  M: 'Measure',
  A: 'Angle',
  R: 'ROI',
  C: 'Contrast',
}
/** What a drag or a click with the tool draws. */
const kinds: Partial<Record<Tool, Measurement['kind']>> = {
  Measure: 'length',
  Angle: 'angle',
  ROI: 'roi',
}
/** How far a click may move, in CSS pixels, before it is a drag: a hand is not still. */
const CLICK = 3
const COLOUR = 'ROI needs a greyscale image.'
const HINT = 'Point at the image to see the position and value.'

/** The CT presets as name, width and level, in the order of their keys 1 to 5. */
const presets = [
  ['Soft tissue', 400, 40],
  ['Lung', 1500, -600],
  ['Bone', 2000, 300],
  ['Brain', 80, 40],
  ['Liver', 150, 90],
] as const
const AUTO = 'Auto from image'
type Chosen = Voi & { name: string }

/** What is on the screen: an image and its window, or why it cannot be shown. */
type Drawn = { index: number; window?: Voi; error?: string }

/** Wheel travel that moves one image; a mouse notch is 53 to 120, a trackpad sends less. */
const NOTCH = 40

const start = (series: Series) => ({
  series,
  /** The image asked for, which is drawn once it is read. */
  index: 0,
  drawn: undefined as Drawn | undefined,
  playing: false,
  /** A preset or a dragged window; without one each image has its file's own. */
  chosen: undefined as Chosen | undefined,
})
type State = ReturnType<typeof start>

/** Elements that take these keys for themselves. */
const takes: Record<string, string> = {
  // `.detail`, `.conversation`: the text of an observation and the chat scroll with them.
  ' ': 'input:not([type=range]), textarea, select, button, summary, a, [contenteditable], .detail, .conversation',
  ArrowUp: 'input:not([type=range]), textarea, select, [contenteditable], .detail, .conversation',
  ArrowDown: 'input:not([type=range]), textarea, select, [contenteditable], .detail, .conversation',
  Home: 'input, textarea, select, [contenteditable], .detail, .conversation',
  End: 'input, textarea, select, [contenteditable], .detail, .conversation',
}

export function message(error: unknown): string {
  const uid = /No decoder for transfer syntax ([\d.]+)/.exec(String(error))?.[1]
  return uid
    ? `This image uses a transfer syntax that is not supported: ${uid}`
    : 'This image cannot be shown.'
}

/** The measurements of the open study, in image points, with their undo history, by instance. */
export type Measurements = Record<string, History<Measurement[]>>
const none: History<Measurement[]> = { past: [], now: [], future: [] }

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
  const { series, settings, tool, onTool, measurements, onMeasurements } = props
  const { goto, onWent, onScreenImage } = props
  const element = useRef<HTMLDivElement>(null)
  const area = useRef<HTMLDivElement>(null)
  const [state, setState] = useState(() => start(series))
  if (state.series !== series) setState(start(series))
  const { index, drawn, playing, chosen } = state
  const shown = drawn?.window !== undefined
  const voi = chosen ?? drawn?.window
  const images = series.instances.length
  const [view, setView] = useState<View>()
  // Drawings show only with their own image, which is the one on the screen. That is the one
  // last drawn: `drawn` is a frame ahead of it, from the read of the next image to its draw.
  const onScreen = shown && view && series.instances.includes(view.instance) ? view : undefined
  // The number, the slider, the buttons and `onScreenImage` go by the picture on the screen too.
  const pictured = onScreen && series.instances.indexOf(onScreen.instance)
  const current = pictured ?? drawn?.index ?? 0
  /** The measurement that is being drawn: the ref for the events, the state for the picture. */
  const pending = useRef<Measurement & { instance: string }>(undefined)
  const [draft, setDraft] = useState(pending.current)
  const sketch = (next: typeof pending.current) => setDraft((pending.current = next))
  /** The animation frame in which the statistics of a dragged region are computed. */
  const frame = useRef(0)
  /** The colour image on which a region was asked for. */
  const [refused, setRefused] = useState('')
  /** Read out once a measurement is finished, not at each step of its drawing. */
  const [finished, setFinished] = useState('')
  /** Undos and redos so far: each one is read out, also when its word is the last one again. */
  const [steps, setSteps] = useState(0)
  /** The pointer's place in the image area, while it is there. */
  const [pointer, setPointer] = useState<[number, number]>()
  /** The image whose new measurement, or refusal, keeps the line until the pointer moves. */
  const [held, setHeld] = useState('')

  /** A move by hand, which stops the playback. */
  const move = (to: (from: number) => number) =>
    setState((s: State) => ({
      ...s,
      index: Math.min(s.series.instances.length - 1, Math.max(0, to(s.index))),
      playing: false,
    }))
  const toggle = () =>
    setState((s) => ({ ...s, playing: s.series.instances.length > 1 && !s.playing }))

  const choose = (chosen?: Chosen) => setState((s) => ({ ...s, chosen }))
  function pick(name: string) {
    if (name === AUTO) return withViewport((loaded) => choose({ name, ...loaded.autoWindow() }))
    const preset = presets.find((p) => p[0] === name)
    choose(preset && { name, width: preset[1], center: preset[2] })
  }
  function fit() {
    choose(undefined)
    withViewport((loaded) => loaded.fit())
  }

  useEffect(() => {
    const at = goto === undefined ? -1 : series.instances.indexOf(goto)
    if (at < 0) return
    move(() => at)
    onWent()
  }, [goto, series])

  useLayoutEffect(() => onScreenImage(pictured ?? drawn?.index ?? index, chosen))

  // Before the image is asked for: it is drawn with this window.
  useEffect(() => withViewport((loaded) => loaded.setWindow(chosen)), [chosen])

  useEffect(() => {
    let live = true
    const draw = (next: Drawn) =>
      live &&
      setState((s) => ({ ...s, drawn: next, playing: s.playing && next.error === undefined }))
    loadViewport()
      .then((loaded) => {
        // At once: the drawings must not stay behind the picture.
        loaded.watch((next) => flushSync(() => setView(next)))
        return live ? loaded.show(element.current!, series.instances, index) : undefined
      })
      .then(
        (shown) =>
          shown && draw({ index, window: shown }),
        (error: unknown) => draw({ index, error: message(error) }),
      )
    return () => {
      live = false
    }
  }, [series, index, settings.width, settings.center])

  useEffect(() => {
    if (!playing) return
    const timer = setInterval(
      () =>
        setState((s) => {
          if (document.querySelector('dialog[open]')) return { ...s, playing: false }
          // The image asked for is waited for, not passed over.
          if (s.drawn?.index !== s.index) return s
          return { ...s, index: (s.index + 1) % s.series.instances.length }
        }),
      1000 / settings.rate,
    )
    return () => clearInterval(timer)
  }, [playing, settings.rate])

  // The listeners below are set once: what they ask of the latest render.
  const now = useRef({ shown, onTool, pick, fit, step })
  useLayoutEffect(() => {
    now.current = { shown, onTool, pick, fit, step }
  })

  useEffect(() => {
    // On the slider Up and Down move as everywhere; its other keys stay its own.
    // The series list keeps Up and Down, which pick the series.
    function onKeyDown(event: KeyboardEvent) {
      const { key, ctrlKey, altKey, metaKey, shiftKey } = event
      // By the physical key on layouts without Latin letters, as the menu shortcuts are.
      const pressed = shortcut(event) ?? ''
      const tool = toolKeys[pressed]
      const isFit = pressed === 'F'
      const way =
        pressed === 'Ctrl+Z' ? undo : /^Ctrl\+(Y|Shift\+Z)$/.test(pressed) ? redo : undefined
      const preset = series.modality === 'CT' ? presets[Number(key) - 1] : undefined
      const selector =
        tool || isFit || preset || way
          ? 'input:not([type=range]), textarea, [contenteditable]'
          : takes[key]
      if (!selector || event.defaultPrevented || metaKey) return
      if (!way && (ctrlKey || altKey || shiftKey)) return
      if (document.querySelector('dialog[open], [role="menu"]')) return
      if ((event.target as Element).closest(selector)) return
      event.preventDefault()
      const { shown, onTool, pick, fit, step } = now.current
      if (way) step(way)
      else if (tool) onTool(tool)
      else if (isFit || preset) {
        if (!shown) return
        if (preset) pick(preset[0])
        else fit()
      } else if (key === ' ') {
        if (!event.repeat) toggle()
      } else if (key === 'Home') move(() => 0)
      else if (key === 'End') move(() => Infinity)
      else move((i) => i + (key === 'ArrowUp' ? -1 : 1))
    }

    // Small movements of a trackpad are added up until they make a notch.
    let travel = 0
    let zooming = false
    function onWheel(event: WheelEvent) {
      // Not the page: it neither scrolls nor zooms.
      event.preventDefault()
      if (!event.deltaY) return
      if (Math.sign(event.deltaY) !== Math.sign(travel) || event.ctrlKey !== zooming) travel = 0
      zooming = event.ctrlKey
      travel += event.deltaY
      if (Math.abs(travel) < NOTCH) return
      // Notches that the browser put into one event count one by one.
      const steps = Math.sign(travel) * Math.max(1, Math.round(Math.abs(travel) / 120))
      travel = 0
      if (!zooming) return move((i) => i + steps)
      if (!now.current.shown) return
      const { left, top } = element.current!.getBoundingClientRect()
      const at: [number, number] = [event.clientX - left, event.clientY - top]
      withViewport((loaded) => loaded.zoom(1.1 ** -steps, at))
    }

    const wheel = area.current!
    addEventListener('keydown', onKeyDown)
    wheel.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      removeEventListener('keydown', onKeyDown)
      wheel.removeEventListener('wheel', onWheel)
    }
  }, [series.modality])

  /** A drag of the left button: where it started and where it is. */
  const drag = useRef<{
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
  }>(undefined)
  /** A drag of the middle button, which pans with any tool: where the pointer was. */
  const middle = useRef<[number, number]>(undefined)
  function discard() {
    cancelAnimationFrame(frame.current)
    frame.current = 0
    sketch(undefined)
  }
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
  useEffect(() => () => cancelAnimationFrame(frame.current), [])
  /** The nearest point of the image: its pixels reach half a pixel around their centres. */
  const within = ({ x, y }: Point, { columns, rows }: View) => ({
    x: Math.min(columns - 0.5, Math.max(-0.5, x)),
    y: Math.min(rows - 0.5, Math.max(-0.5, y)),
  })
  const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y
  const place = (event: React.PointerEvent): [number, number] => {
    const { left, top } = element.current!.getBoundingClientRect()
    return [event.clientX - left, event.clientY - top]
  }
  // Not the browser's own use of the middle button: scrolling, and on Linux pasting.
  const noDefault = (event: React.MouseEvent) => void (event.button === 1 && event.preventDefault())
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
    if (kind) {
      // An image that is on its way would take the drawing's place: none is started.
      if (!onScreen || (!playing && onScreen.instance !== series.instances[index])) return
      const point = onScreen.toImage(at)
      // A length and an angle start on the image; the box of a region is moved onto it.
      if (kind !== 'roi' && !pending.current && !same(point, within(point, onScreen))) return
      // Pauses, and stays on the image that was pressed.
      if (playing) move(() => current)
      setFinished('')
      setRefused('')
      if (kind === 'roi' && onScreen.colour) {
        setHeld(onScreen.instance)
        return setRefused(onScreen.instance)
      }
      const a = within(point, onScreen)
      if (!click) sketch({ kind, instance: onScreen.instance, points: [a, a] })
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    const instance = kind && onScreen!.instance
    const step = drawn.window!.width / 500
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
    // Also sent when another button is pressed: without a move nothing changes.
    if (at[0] === dragged.at[0] && at[1] === dragged.at[1]) return
    if (dragged.tool === 'Pan') {
      const before = dragged.at
      withViewport((loaded) => loaded.pan(before, at))
    } else {
      const { start, step, from } = dragged
      // Whole units, unless a pixel is less than one.
      const by = (pixels: number) => (step < 1 ? pixels * step : Math.round(pixels * step))
      choose({
        name: 'Custom',
        width: Math.max(1, start.width + by(at[0] - from[0])),
        center: start.center + by(at[1] - from[1]),
      })
    }
    dragged.at = at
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
  /** Adds a finished measurement; one without a value, for lack of size, is not added. */
  function keep(instance: string, measurement: Measurement) {
    discard()
    const text = textOf(measurement, onScreen!)
    if (!text) return
    onMeasurements((all) => {
      const history = all[instance] ?? none
      return { ...all, [instance]: change(history, [...history.now, { ...measurement, note: text.note }]) }
    })
    setFinished(text.line)
    setHeld(instance)
  }
  /** The words of a measurement, on the image and in a summary. */
  function textOf(
    measurement: Measurement,
    { calibration }: View,
  ): (MeasureText & { note: string }) | undefined {
    const { points } = measurement
    const [a, b, c] = points as [Point, Point, Point?]
    if (measurement.kind === 'roi') {
      const { stats } = measurement
      return stats && { ...roiText(stats, calibration), note: roiNote(stats) }
    }
    if (measurement.kind === 'length') {
      if (same(a, b)) return undefined
      const value = length(a, b, calibration)
      return { ...lengthText(value, calibration), note: lengthNote(value, calibration) }
    }
    // No second arm while the pointer is still on the end of the first.
    const degrees = c && !same(b, c) ? angle(a, b, c, calibration) : undefined
    return degrees === undefined
      ? undefined
      : { ...angleText(degrees), note: angleNote(degrees) }
  }
  const kept = (onScreen && measurements[onScreen.instance]?.now) ?? []
  const drawing = draft && draft.instance === onScreen?.instance ? draft : undefined
  const all = drawing ? [...kept, drawing] : kept
  const drawings: Drawing[] = onScreen
    ? all.flatMap((measurement) => {
        const { kind, points } = measurement
        // Without a move there is nothing yet.
        const distinct = points.filter(
          (p, i) => !i || (!same(p, points[i - 1]!) && !same(p, points[0]!)),
        )
        if (distinct.length < 2) return []
        const label = textOf(measurement, onScreen)?.label
        return [{ kind, points: distinct.map(onScreen.toCanvas), label }]
      })
    : []
  /** The line under the playback bar. */
  function lineText(view: View): string {
    // Of the last one that has a value.
    const last = all.map((measurement) => textOf(measurement, view)?.line).findLast(Boolean)
    const fresh = held === view.instance ? (refused === view.instance ? COLOUR : last) : undefined
    const drawn = drawing && textOf(drawing, view)?.line
    return drawn ?? fresh ?? (pointer && view.read(pointer)) ?? last ?? HINT
  }
  const readout = onScreen ? lineText(onScreen) : HINT
  function clear() {
    if (!onScreen || !kept.length) return
    drop()
    const { instance } = onScreen
    onMeasurements((all) => ({ ...all, [instance]: change(all[instance]!, []) }))
    setFinished('')
    setRefused('')
  }
  /** Undo or redo on the image on the screen; a drawing that is not finished goes first. */
  function step(way: typeof undo) {
    if (!onScreen) return
    if (pending.current || drag.current?.instance) {
      if (way === undo) drop()
      return
    }
    const { instance } = onScreen
    const history = measurements[instance]
    const next = history && way(history)
    if (!next || next === history) return
    onMeasurements((all) => ({ ...all, [instance]: next }))
    // A measurement that is back by redo is shown as a new one; otherwise the line's usual rules.
    setHeld(way === redo && next.now.length > history.now.length ? instance : '')
    setRefused('')
    setFinished(way === undo ? 'Undone' : 'Redone')
    setSteps((n) => n + 1)
  }
  // The mouse was used on the preset list: its choice gives the keys back to the image.
  const byMouse = useRef(false)

  const text = shown && `W ${+voi!.width.toFixed(2)} · L ${+voi!.center.toFixed(2)}`
  return (
    <main className="viewer">
      <div className="bar" role="group" aria-label="Image tools">
        {tools.map((name) => (
          <button
            key={name}
            type="button"
            className="button"
            aria-pressed={name === tool}
            {...tip(tips[name])}
            // The focus stays where it is, so that the keys go on working.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onTool(name)}
          >
            {name}
          </button>
        ))}
        <span className="divider" />
        <select
          className="button preset"
          aria-label="Window preset"
          {...tip('Contrast preset')}
          disabled={!shown}
          value={chosen?.name ?? 'Image default'}
          onPointerDown={() => (byMouse.current = true)}
          onKeyDown={() => (byMouse.current = false)}
          onChange={(event) => {
            pick(event.target.value)
            if (byMouse.current) area.current!.focus()
          }}
        >
          <option>Image default</option>
          {series.modality === 'CT' && presets.map(([name]) => <option key={name}>{name}</option>)}
          <option>{AUTO}</option>
          {/* A state, not a choice. */}
          {chosen?.name === 'Custom' && (
            <option value="Custom" disabled hidden>
              Custom
            </option>
          )}
        </select>
        <button
          type="button"
          className="button fit"
          {...tip('Fit the image to the window and restore its contrast (F)')}
          disabled={!shown}
          onMouseDown={(event) => event.preventDefault()}
          onClick={fit}
        >
          Fit
        </button>
        {/* Active without a drawing too, as recorded. aria-disabled: it keeps the focus. */}
        <button
          type="button"
          className="button"
          aria-disabled={!shown}
          {...tip('Remove the drawings on this image')}
          onMouseDown={(event) => event.preventDefault()}
          onClick={clear}
        >
          Clear
        </button>
      </div>
      {/* Takes the focus after an open, so that the keys work at once. */}
      <div
        ref={area}
        className="image"
        data-tool={tool}
        tabIndex={-1}
        role="group"
        aria-label="Image area"
        onPointerDown={onPointerDown}
        onMouseDown={noDefault}
        onMouseUp={noDefault}
        onPointerMove={onPointerMove}
        // The release has a position of its own, which no move may have told.
        onPointerUp={onPointerMove}
        onPointerLeave={() => setPointer(undefined)}
        // Also when the left button is let go outside, or while another one is still held.
        onLostPointerCapture={release}
      >
        {/* Cornerstone owns the inside. Hidden until it holds an image of this series. */}
        <div ref={element} className="canvas" style={{ visibility: shown ? 'visible' : 'hidden' }} />
        {onScreen && <Drawings drawings={drawings} />}
        {!drawn && <p>Loading image...</p>}
        {drawn?.error !== undefined && <p role="alert">{drawn.error}</p>}
      </div>
      <div className="bar" role="group" aria-label="Playback">
        <button
          type="button"
          className="button play"
          {...tip(playing ? 'Pause the movie (Space)' : 'Play the images as a movie (Space)')}
          aria-disabled={images < 2}
          disabled={images < 2}
          onClick={toggle}
        >
          {playing ? 'Pause' : 'Play'}
        </button>
        {/* aria-disabled: at an end the button keeps the focus, and a press changes nothing. */}
        <button
          type="button"
          className="button"
          aria-disabled={current === 0}
          {...tip('Previous image (Up arrow or mouse wheel)')}
          disabled={images < 2}
          onClick={() => move((i) => i - 1)}
        >
          Previous
        </button>
        <input
          type="range"
          aria-label="Image"
          min={1}
          max={images}
          value={current + 1}
          disabled={images < 2}
          onChange={(event) => {
            const value = Number(event.target.value)
            move(() => value - 1)
          }}
        />
        <button
          type="button"
          className="button"
          aria-disabled={current === images - 1}
          {...tip('Next image (Down arrow or mouse wheel)')}
          disabled={images < 2}
          onClick={() => move((i) => i + 1)}
        >
          Next
        </button>
        <span className="window">{text}</span>
        <span>
          Image {current + 1} of {images}
        </span>
      </div>
      {/* The pointer's position and value, or a measurement. Not read out: it changes with each move. */}
      <p className="readout">{readout}</p>
      <span className="announce" aria-live="polite">
        {/* A new element for each undo and redo, so that it is read again. */}
        <span key={steps}>{refused && refused === onScreen?.instance ? COLOUR : finished}</span>
      </span>
    </main>
  )
}
