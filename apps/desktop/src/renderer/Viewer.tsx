// The centre column: the tool bar, the image and the playback bar.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { length, lengthText, type Point } from '../core/measure'
import type { Series } from '../shared/ipc'
import { Drawings, type Line } from './Drawings'
import { shortcut } from './shortcut'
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

const tools = ['Select', 'Pan', 'Measure', 'Angle', 'ROI', 'Contrast']
export type Tool = 'Select' | 'Pan' | 'Measure' | 'Contrast'
const toolKeys: Record<string, Tool> = { Escape: 'Select', P: 'Pan', M: 'Measure', C: 'Contrast' }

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

/** Cine playback, in images per second. */
const RATE = 10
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
  ' ': 'input:not([type=range]), textarea, select, button, summary, a, [contenteditable]',
  ArrowUp: 'input:not([type=range]), textarea, select, [contenteditable]',
  ArrowDown: 'input:not([type=range]), textarea, select, [contenteditable]',
  Home: 'input, textarea, select, [contenteditable]',
  End: 'input, textarea, select, [contenteditable]',
}

export function message(error: unknown): string {
  const uid = /No decoder for transfer syntax ([\d.]+)/.exec(String(error))?.[1]
  return uid
    ? `This image uses a transfer syntax that is not supported: ${uid}`
    : 'This image cannot be shown.'
}

/** The measurements of the open study, in image points, by instance. */
export type Measurements = Record<string, Line[]>

type Props = {
  series: Series
  tool: Tool
  onTool: (tool: Tool) => void
  measurements: Measurements
  onMeasurements: (change: (all: Measurements) => Measurements) => void
}

export function Viewer({ series, tool, onTool, measurements, onMeasurements }: Props) {
  const element = useRef<HTMLDivElement>(null)
  const area = useRef<HTMLDivElement>(null)
  const [state, setState] = useState(() => start(series))
  if (state.series !== series) setState(start(series))
  const { index, drawn, playing, chosen } = state
  const shown = drawn?.window !== undefined
  const voi = chosen ?? drawn?.window
  const images = series.instances.length
  const [view, setView] = useState<View>()
  // Drawings show only with their own image, which is the one on the screen.
  const onScreen =
    shown && view?.instance === series.instances[drawn.index] ? view : undefined
  /** The line that is being drawn. */
  const [draft, setDraft] = useState<Line & { instance: string }>()
  /** Read out once a line is finished, not at each step of its drag. */
  const [finished, setFinished] = useState('')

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
  }, [series, index])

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
      1000 / RATE,
    )
    return () => clearInterval(timer)
  }, [playing])

  // The listeners below are set once: what they ask of the latest render.
  const now = useRef({ shown, onTool, pick, fit })
  useLayoutEffect(() => {
    now.current = { shown, onTool, pick, fit }
  })

  useEffect(() => {
    // On the slider Up and Down move as everywhere; its other keys stay its own.
    // The series list keeps Up and Down, which pick the series.
    function onKeyDown(event: KeyboardEvent) {
      const { key, ctrlKey, altKey, metaKey, shiftKey } = event
      // By the physical key on layouts without Latin letters, as the menu shortcuts are.
      const tool = toolKeys[shortcut(event) ?? '']
      const isFit = shortcut(event) === 'F'
      const preset = series.modality === 'CT' ? presets[Number(key) - 1] : undefined
      const selector =
        tool || isFit || preset ? 'input:not([type=range]), textarea, [contenteditable]' : takes[key]
      if (!selector || event.defaultPrevented || ctrlKey || altKey || metaKey || shiftKey) return
      if (document.querySelector('dialog[open], [role="menu"]')) return
      if ((event.target as Element).closest(selector)) return
      event.preventDefault()
      const { shown, onTool, pick, fit } = now.current
      if (tool) onTool(tool)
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
    /** With Measure: the line, in image points. */
    line?: Line & { instance: string }
  }>(undefined)
  function drop() {
    drag.current = undefined
    setDraft(undefined)
  }
  // A line stays on the image it was started on: when another is asked for, it is dropped.
  useEffect(() => {
    const line = drag.current?.line
    if (line && line.instance !== series.instances[index]) drop()
  }, [series, index])
  /** The nearest point of the image: its pixels reach half a pixel around their centres. */
  const within = ({ x, y }: Point, { columns, rows }: View) => ({
    x: Math.min(columns - 0.5, Math.max(-0.5, x)),
    y: Math.min(rows - 0.5, Math.max(-0.5, y)),
  })
  const place = (event: React.PointerEvent): [number, number] => {
    const { left, top } = element.current!.getBoundingClientRect()
    return [event.clientX - left, event.clientY - top]
  }
  function onPointerDown(event: React.PointerEvent) {
    if (event.button !== 0 || tool === 'Select' || !shown) return
    const at = place(event)
    let line
    if (tool === 'Measure') {
      // An image that is on its way would take the line's place: no line is started.
      if (!onScreen || (!playing && drawn.index !== index)) return
      const a = onScreen.toImage(at)
      const inside = within(a, onScreen)
      if (inside.x !== a.x || inside.y !== a.y) return
      line = { instance: onScreen.instance, a, b: a }
      // Pauses, and stays on the image that was pressed.
      if (playing) move(() => drawn.index)
      setFinished('')
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { tool, from: at, at, start: voi!, step: drawn.window!.width / 500, line }
  }
  function onPointerMove(event: React.PointerEvent) {
    const held = drag.current
    if (!held) return
    const at = place(event)
    if (held.line) return measureTo(at, (event.buttons & 1) === 0)
    // Also sent when another button is pressed: without a move nothing changes.
    if (at[0] === held.at[0] && at[1] === held.at[1]) return
    if (held.tool === 'Pan') {
      const before = held.at
      withViewport((loaded) => loaded.pan(before, at))
    } else {
      const { start, step, from } = held
      // Whole units, unless a pixel is less than one.
      const by = (pixels: number) => (step < 1 ? pixels * step : Math.round(pixels * step))
      choose({
        name: 'Custom',
        width: Math.max(1, start.width + by(at[0] - from[0])),
        center: start.center + by(at[1] - from[1]),
      })
    }
    held.at = at
  }
  /** Moves the end of the line, and keeps the line when the button is let go. */
  function measureTo(at: [number, number], released: boolean) {
    const held = drag.current!
    const { instance, a } = held.line!
    if (instance !== onScreen?.instance) return
    // Where the pointer has not moved the point is the same, also after a zoom.
    const moved = at[0] !== held.from[0] || at[1] !== held.from[1]
    const b = moved ? within(onScreen.toImage(at), onScreen) : a
    held.line = { instance, a, b }
    if (!released) return setDraft(held.line)
    drop()
    if (a.x === b.x && a.y === b.y) return
    onMeasurements((all) => ({ ...all, [instance]: [...(all[instance] ?? []), { a, b }] }))
    setFinished(lineText({ a, b }, onScreen).line)
  }
  const lineText = ({ a, b }: Line, { calibration }: View) =>
    lengthText(length(a, b, calibration), calibration)
  const kept = (onScreen && measurements[onScreen.instance]) ?? []
  // Without a move there is no line yet.
  const drawing =
    draft && draft.instance === onScreen?.instance && (draft.a.x !== draft.b.x || draft.a.y !== draft.b.y)
      ? draft
      : undefined
  const lines = drawing ? [...kept, drawing] : kept
  function clear() {
    if (!onScreen || !kept.length) return
    onMeasurements((all) => {
      const rest = { ...all }
      delete rest[onScreen.instance]
      return rest
    })
    setFinished('')
  }
  // The mouse was used on the preset list: its choice gives the keys back to the image.
  const byMouse = useRef(false)

  // The number, the slider, the buttons and the window are those of the image on the screen.
  const at = drawn?.index ?? 0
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
            disabled={!Object.values(toolKeys).includes(name as Tool)}
            aria-disabled={!Object.values(toolKeys).includes(name as Tool)}
            // The focus stays where it is, so that the keys go on working.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onTool(name as Tool)}
          >
            {name}
          </button>
        ))}
        <span className="divider" />
        <select
          className="button preset"
          aria-label="Window preset"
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
          disabled={!shown}
          onMouseDown={(event) => event.preventDefault()}
          onClick={fit}
        >
          Fit
        </button>
        {/* aria-disabled: a button that has the focus keeps it. */}
        <button
          type="button"
          className="button"
          aria-disabled={!kept.length}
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
        onPointerMove={onPointerMove}
        // The release has a position of its own, which no move may have told.
        onPointerUp={onPointerMove}
        // Also when the left button is let go outside, or while another one is still held.
        onLostPointerCapture={drop}
      >
        {/* Cornerstone owns the inside. Hidden until it holds an image of this series. */}
        <div ref={element} className="canvas" style={{ visibility: shown ? 'visible' : 'hidden' }} />
        {onScreen && (
          <Drawings
            drawings={lines.map((line) => ({
              ends: [onScreen.toCanvas(line.a), onScreen.toCanvas(line.b)],
              label: lineText(line, onScreen).label,
            }))}
          />
        )}
        {!drawn && <p>Loading image...</p>}
        {drawn?.error !== undefined && <p role="alert">{drawn.error}</p>}
      </div>
      <div className="bar" role="group" aria-label="Playback">
        <button
          type="button"
          className="button play"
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
          aria-disabled={at === 0}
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
          value={at + 1}
          disabled={images < 2}
          onChange={(event) => {
            const value = Number(event.target.value)
            move(() => value - 1)
          }}
        />
        <button
          type="button"
          className="button"
          aria-disabled={at === images - 1}
          disabled={images < 2}
          onClick={() => move((i) => i + 1)}
        >
          Next
        </button>
        <span className="window">{text}</span>
        <span>
          Image {at + 1} of {images}
        </span>
      </div>
      {/* The last measurement of the image; its height is kept when there is none. */}
      <p className="readout">{onScreen && lines.length ? lineText(lines.at(-1)!, onScreen).line : ''}</p>
      <span className="announce" aria-live="polite">
        {finished}
      </span>
    </main>
  )
}
