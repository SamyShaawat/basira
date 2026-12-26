// The centre column: the tool bar, the image and the playback bar.
import { useEffect, useRef, useState } from 'react'
import type { Series } from '../shared/ipc'

let viewport: Promise<typeof import('./viewport')> | undefined

export const loadViewport = () => (viewport ??= import('./viewport'))

/** Drops the images of the study. Does nothing before a first study was opened. */
export const dropImages = () =>
  void viewport?.then(
    (loaded) => loaded.clear(),
    () => {},
  )

const tools = ['Select', 'Pan', 'Measure', 'Angle', 'ROI', 'Contrast']

/** What is on the screen: an image and its window, or why it cannot be shown. */
type Drawn = { index: number; window?: string; error?: string }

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

export function Viewer({ series }: { series: Series }) {
  const element = useRef<HTMLDivElement>(null)
  const area = useRef<HTMLDivElement>(null)
  const [state, setState] = useState(() => start(series))
  if (state.series !== series) setState(start(series))
  const { index, drawn, playing } = state
  const images = series.instances.length

  /** A move by hand, which stops the playback. */
  const move = (to: (from: number) => number) =>
    setState((s: State) => ({
      ...s,
      index: Math.min(s.series.instances.length - 1, Math.max(0, to(s.index))),
      playing: false,
    }))
  const toggle = () =>
    setState((s) => ({ ...s, playing: s.series.instances.length > 1 && !s.playing }))

  useEffect(() => {
    let live = true
    const draw = (next: Drawn) =>
      live &&
      setState((s) => ({ ...s, drawn: next, playing: s.playing && next.error === undefined }))
    loadViewport()
      .then((loaded) =>
        live ? loaded.show(element.current!, series.instances, index) : undefined,
      )
      .then(
        (shown) =>
          shown &&
          draw({ index, window: `W ${+shown.width.toFixed(2)} · L ${+shown.center.toFixed(2)}` }),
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

  useEffect(() => {
    // On the slider Up and Down move as everywhere; its other keys stay its own.
    // The series list keeps Up and Down, which pick the series.
    function onKeyDown(event: KeyboardEvent) {
      const { key, ctrlKey, altKey, metaKey, shiftKey } = event
      const selector = takes[key]
      if (!selector || event.defaultPrevented || ctrlKey || altKey || metaKey || shiftKey) return
      if (document.querySelector('dialog[open], [role="menu"]')) return
      if ((event.target as Element).closest(selector)) return
      event.preventDefault()
      if (key === ' ') {
        if (!event.repeat) toggle()
      } else if (key === 'Home') move(() => 0)
      else if (key === 'End') move(() => Infinity)
      else move((i) => i + (key === 'ArrowUp' ? -1 : 1))
    }

    // Small movements of a trackpad are added up until they make a notch.
    let travel = 0
    function onWheel(event: WheelEvent) {
      // Not the page: it neither scrolls nor zooms. Ctrl+wheel is the zoom, which comes later.
      event.preventDefault()
      if (event.ctrlKey || !event.deltaY) return
      if (Math.sign(event.deltaY) !== Math.sign(travel)) travel = 0
      travel += event.deltaY
      if (Math.abs(travel) < NOTCH) return
      // Notches that the browser put into one event count one by one.
      const steps = Math.sign(travel) * Math.max(1, Math.round(Math.abs(travel) / 120))
      travel = 0
      move((i) => i + steps)
    }

    const wheel = area.current!
    addEventListener('keydown', onKeyDown)
    wheel.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      removeEventListener('keydown', onKeyDown)
      wheel.removeEventListener('wheel', onWheel)
    }
  }, [])

  // The number, the slider, the buttons and the window are those of the image on the screen.
  const at = drawn?.index ?? 0
  const shown = drawn?.window !== undefined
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
      {/* Takes the focus after an open, so that the keys work at once. */}
      <div ref={area} className="image" tabIndex={-1} role="group" aria-label="Image area">
        {/* Cornerstone owns the inside. Hidden until it holds an image of this series. */}
        <div ref={element} className="canvas" style={{ visibility: shown ? 'visible' : 'hidden' }} />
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
        <span className="window">{drawn?.window}</span>
        <span>
          Image {at + 1} of {images}
        </span>
      </div>
    </main>
  )
}
