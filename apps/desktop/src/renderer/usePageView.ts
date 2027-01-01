// What the print preview has in view: the size of the view, how far it is scrolled, and the current
// page.
import { useLayoutEffect, useState, type KeyboardEvent, type RefObject } from 'react'
import { cellOf, columnsOf, firstOf, GAP, type Mode, rowsOf } from '../core/preview'

type Box = RefObject<HTMLDivElement | null>

export function useViewSize(box: Box) {
  const [view, setView] = useState({ width: 0, height: 0 })

  // Without the bars, which would come and go with the pages' size.
  useLayoutEffect(() => {
    const element = box.current!
    const read = () => setView({ width: element.clientWidth, height: element.clientHeight })
    read()
    const observer = new ResizeObserver(read)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return view
}

/** `step` is the height of a page and the gap after it. */
export function usePaging(box: Box, mode: Mode, count: number, step: number) {
  const [at, setAt] = useState(0)
  const [top, setTop] = useState(0)
  const columns = columnsOf(mode, count)
  const rows = rowsOf(mode, count)
  const page = Math.min(at, count - 1)
  const { row } = cellOf(page, mode, count)

  // The page stays when its size or place changes.
  useLayoutEffect(() => {
    box.current!.scrollTop = row * step
  }, [step, columns])

  function onScroll() {
    const { scrollTop, clientHeight } = box.current!
    setTop(scrollTop)
    // The page stays the current one while it is seen whole, or is in the middle.
    const [from, to] = [row * step + GAP, (row + 1) * step]
    const middle = scrollTop + clientHeight / 2
    if (from >= scrollTop - 1 && to <= scrollTop + clientHeight + 1) return
    if (from <= middle && middle <= to) return
    const now = Math.min(rows - 1, Math.max(0, Math.floor((middle - GAP / 2) / step)))
    setAt(firstOf(now, mode, count))
  }

  function go(to: number) {
    const next = Math.min(count - 1, Math.max(0, to))
    setAt(next)
    box.current!.scrollTop = cellOf(next, mode, count).row * step
  }

  // Home and End by hand: Chromium loses them in the last frames of a smooth scroll, as of PageDown.
  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Home' && event.key !== 'End') return
    event.preventDefault()
    box.current!.scrollTop = event.key === 'Home' ? 0 : box.current!.scrollHeight
  }

  return { page, top, onScroll, onKeyDown, go }
}
