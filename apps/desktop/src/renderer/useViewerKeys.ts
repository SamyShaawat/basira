// The keys of the viewer, on the window, and the wheel over the image area.
import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react'
import { redo, undo } from '../core/history'
import { shortcut } from './shortcut'
import type { Playback } from './usePlayback'
import { presets, type Tool, toolKeys } from './viewerTools'
import { withViewport } from './viewportLoader'

/** Wheel travel that moves one image; a mouse notch is 53 to 120, a trackpad sends less. */
const NOTCH = 40

/** Elements that take these keys for themselves. */
const takes: Record<string, string> = {
  // `.detail`, `.conversation`: the text of an observation and the chat scroll with them.
  ' ': 'input:not([type=range]), textarea, select, button, summary, a, [contenteditable], .detail, .conversation',
  ArrowUp: 'input:not([type=range]), textarea, select, [contenteditable], .detail, .conversation',
  ArrowDown: 'input:not([type=range]), textarea, select, [contenteditable], .detail, .conversation',
  Home: 'input, textarea, select, [contenteditable], .detail, .conversation',
  End: 'input, textarea, select, [contenteditable], .detail, .conversation',
}

/** What a key asks for, and the elements that keep it for themselves. */
function asked(event: KeyboardEvent, modality: string) {
  const { key } = event
  // By the physical key on layouts without Latin letters, as the menu shortcuts are.
  const pressed = shortcut(event) ?? ''
  const tool = toolKeys[pressed]
  const isFit = pressed === 'F'
  const way = pressed === 'Ctrl+Z' ? undo : /^Ctrl\+(Y|Shift\+Z)$/.test(pressed) ? redo : undefined
  const preset = modality === 'CT' ? presets[Number(key) - 1] : undefined
  const selector =
    tool || isFit || preset || way
      ? 'input:not([type=range]), textarea, [contenteditable]'
      : takes[key]
  return { key, tool, isFit, way, preset, selector }
}

/** Whether a key is not the viewer's to act on. */
function leftAlone(event: KeyboardEvent, { selector, way }: ReturnType<typeof asked>) {
  const { ctrlKey, altKey, metaKey, shiftKey } = event
  if (!selector || event.defaultPrevented || metaKey) return true
  if (!way && (ctrlKey || altKey || shiftKey)) return true
  if (document.querySelector('dialog[open], [role="menu"]')) return true
  return !!(event.target as Element).closest(selector)
}

/** A wheel listener that tells the notches turned. */
function notched(turn: (steps: number, event: WheelEvent) => void) {
  // Small movements of a trackpad are added up until they make a notch.
  let travel = 0
  let zooming = false
  return (event: WheelEvent) => {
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
    turn(steps, event)
  }
}

type Keys = Pick<Playback, 'shown' | 'move' | 'toggle' | 'pick' | 'fit'> & {
  /** The image area, which takes the wheel. */
  area: RefObject<HTMLDivElement | null>
  /** The element the image is drawn in. */
  element: RefObject<HTMLDivElement | null>
  modality: string
  onTool: (tool: Tool) => void
  step: (way: typeof undo) => void
}

export function useViewerKeys(keys: Keys) {
  const { area, element, modality, shown, move, toggle, onTool, pick, fit, step } = keys
  // The listeners below are set once: what they ask of the latest render.
  const now = useRef({ shown, onTool, pick, fit, step })
  useLayoutEffect(() => {
    now.current = { shown, onTool, pick, fit, step }
  })

  useEffect(() => {
    // On the slider Up and Down move as everywhere; its other keys stay its own.
    // The series list keeps Up and Down, which pick the series.
    function onKeyDown(event: KeyboardEvent) {
      const wanted = asked(event, modality)
      if (leftAlone(event, wanted)) return
      event.preventDefault()
      const { key, tool, isFit, way, preset } = wanted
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

    const onWheel = notched((steps, event) => {
      if (!event.ctrlKey) return move((i) => i + steps)
      if (!now.current.shown) return
      const { left, top } = element.current!.getBoundingClientRect()
      const at: [number, number] = [event.clientX - left, event.clientY - top]
      withViewport((loaded) => loaded.zoom(1.1 ** -steps, at))
    })

    const wheel = area.current!
    addEventListener('keydown', onKeyDown)
    wheel.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      removeEventListener('keydown', onKeyDown)
      wheel.removeEventListener('wheel', onWheel)
    }
  }, [modality])
}
