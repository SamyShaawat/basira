// The bar between a side panel and the viewer: dragged, or moved by keys, it sets the panel's width.
import { useLayoutEffect, useRef, useState } from 'react'

/** The limits of each panel. `way` is 1 where a move to the right makes the panel wider. */
const sides = {
  series: { panel: 'series-list', label: 'Width of the series list', min: 160, max: 480, way: 1 },
  analyze: { panel: 'ai-side', label: 'Width of the AI panel', min: 220, max: 640, way: -1 },
}
const STEP = 16
/** What the viewer keeps of the window; style.css says the same. */
const VIEWER = 320

export type Widths = Partial<Record<keyof typeof sides, number>>

type Props = {
  side: keyof typeof sides
  /** The chosen width; without one the style sheet's. A small window shows less. */
  width: number | undefined
  onWidth: (width: number | undefined) => void
}

export function Divider({ side, width, onWidth }: Props) {
  const { panel, label, min, max, way } = sides[side]
  const separator = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState({ now: min, most: max })
  const drag = useRef<{ x: number; from: number; most: number; moved?: boolean }>(undefined)

  /** The width on the screen, and how wide the panel can get without moving the other one. */
  function measure() {
    const now = document.getElementById(panel)!.getBoundingClientRect().width
    const viewer = separator.current!.parentElement!.querySelector('.viewer')!
    const room = now + viewer.getBoundingClientRect().width - VIEWER
    return { now: Math.round(now), most: Math.round(Math.min(max, Math.max(now, room))) }
  }
  const within = (to: number, most: number) => Math.round(Math.max(min, Math.min(most, to)))

  useLayoutEffect(() => {
    document.getElementById(panel)!.style.setProperty('--chosen', width ? `${width}px` : null)
  }, [width])
  // Told at the start, and after each change of the panel or of the room beside it.
  useLayoutEffect(() => {
    const observer = new ResizeObserver(() => setShown(measure()))
    observer.observe(document.getElementById(panel)!)
    observer.observe(separator.current!.parentElement!.querySelector('.viewer')!)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={separator}
      className="resizer"
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-controls={panel}
      aria-valuenow={shown.now}
      aria-valuemin={min}
      aria-valuemax={shown.most}
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return
        const { now, most } = measure()
        const to = {
          ArrowLeft: now - way * STEP,
          ArrowRight: now + way * STEP,
          Home: min,
          End: most,
        }[event.key]
        if (to === undefined) return
        // Also tells the viewer that Home and End are not for the images.
        event.preventDefault()
        if (within(to, most) !== now) onWidth(within(to, most))
      }}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        const { now, most } = measure()
        drag.current = { x: event.clientX, from: now, most }
      }}
      onPointerMove={(event) => {
        const dragged = drag.current
        if (!dragged) return
        // The left button was let go while another one holds the capture.
        if (!(event.buttons & 1)) return void (drag.current = undefined)
        const to = within(dragged.from + way * (event.clientX - dragged.x), dragged.most)
        // Until the width has changed once, the chosen one stays.
        if (!dragged.moved && to === dragged.from) return
        dragged.moved = true
        onWidth(to)
      }}
      // Also after the button is let go, and when the pointer is cancelled.
      onLostPointerCapture={() => (drag.current = undefined)}
      onDoubleClick={() => onWidth(undefined)}
    />
  )
}
