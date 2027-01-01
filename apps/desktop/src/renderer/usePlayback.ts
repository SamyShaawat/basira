// Which image of the series is asked for and drawn, with which window, and the movie.
import { type RefObject, useEffect, useLayoutEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import type { Settings } from '../core/settings'
import type { Series } from '../shared/ipc'
import { AUTO, type Chosen, presets } from './viewerTools'
import type { View, Voi } from './viewport'
import { loadViewport, message, withViewport } from './viewportLoader'

/** What is on the screen: an image and its window, or why it cannot be shown. */
type Drawn = { index: number; window?: Voi; error?: string }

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

type Asked = {
  series: Series
  settings: Settings
  /** An image to go to, once it is of the series shown; `onWent` then says it was done. */
  goto: string | undefined
  onWent: () => void
  /** Told which image is on the screen, and the window chosen for the series. */
  onScreenImage: (index: number, voi: Voi | undefined) => void
}

export type Playback = ReturnType<typeof usePlayback>

export function usePlayback(element: RefObject<HTMLDivElement | null>, asked: Asked) {
  const { series, settings, goto, onWent, onScreenImage } = asked
  const [state, setState] = useState(() => start(series))
  if (state.series !== series) setState(start(series))
  const { index, drawn, playing, chosen } = state
  const shown = drawn?.window !== undefined
  const voi = chosen ?? drawn?.window
  const [view, setView] = useState<View>()
  // Drawings show only with their own image, which is the one on the screen. That is the one
  // last drawn: `drawn` is a frame ahead of it, from the read of the next image to its draw.
  const onScreen = shown && view && series.instances.includes(view.instance) ? view : undefined
  // The number, the slider, the buttons and `onScreenImage` go by the picture on the screen too.
  const pictured = onScreen && series.instances.indexOf(onScreen.instance)
  const current = pictured ?? drawn?.index ?? 0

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

  return {
    index,
    drawn,
    playing,
    chosen,
    shown,
    voi,
    onScreen,
    current,
    move,
    toggle,
    choose,
    pick,
    fit,
  }
}
