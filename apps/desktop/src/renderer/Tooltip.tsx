// The tooltips: one drawn box for every element with `data-tip`, the same on Windows and Linux.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

/** What an element with a tooltip carries: the text to draw, and to read out. */
export const tip = (text: string | undefined) => ({ 'data-tip': text, 'aria-description': text })

/** How long the pointer rests on an element before its tooltip comes. */
const DELAY = 500
/** Between the tooltip and the edges of the window. */
const EDGE = 8
const MODIFIERS = new Set(['Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock'])

const tipped = (target: EventTarget | null) => (target as Element).closest<HTMLElement>('[data-tip]')

/** A modal dialog makes the rest of the window inert, the guided tour's as every other one. */
function reachable(element: Element) {
  const modal = [...document.querySelectorAll('dialog[open]')].at(-1)
  return !modal || modal.contains(element)
}

type Shown = { anchor: HTMLElement; text: string }

export function Tooltip() {
  const [shown, setShown] = useState<Shown | null>(null)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    /** The element whose tooltip is shown or awaited. */
    let anchor: HTMLElement | null = null
    let timer = 0
    // The element can go away, lose its text or change it, and a dialog can open over it.
    const watcher = new MutationObserver(() => {
      if (!timer) show()
    })

    function hide() {
      clearTimeout(timer)
      timer = 0
      anchor = null
      watcher.disconnect()
      setShown(null)
    }
    function show() {
      timer = 0
      const text = anchor?.dataset['tip']
      if (!anchor?.isConnected || !text || !reachable(anchor)) return hide()
      setShown({ anchor, text })
    }
    function follow(element: HTMLElement, delay: number) {
      hide()
      anchor = element
      watcher.observe(document.body, {
        subtree: true,
        childList: true,
        attributeFilter: ['data-tip', 'open'],
      })
      if (delay) timer = window.setTimeout(show, delay)
      else show()
    }

    const within = (element: Node | null) =>
      !!element && (!!anchor?.contains(element) || !!box.current?.contains(element))

    const listeners: { [K in keyof DocumentEventMap]?: (event: DocumentEventMap[K]) => void } = {
      pointerover(event) {
        const to = tipped(event.target)
        // Not during a drag, and not again while the pointer only moves inside the element.
        if (to && to !== anchor && !to.contains(event.relatedTarget as Node) && !event.buttons)
          follow(to, DELAY)
      },
      pointerout(event) {
        if (within(event.target as Node) && !within(event.relatedTarget as Node | null)) hide()
      },
      // The delay counts from when the pointer rests.
      pointermove() {
        if (!timer) return
        clearTimeout(timer)
        timer = window.setTimeout(show, DELAY)
      },
      focusin(event) {
        const to = event.target as HTMLElement
        // Not after a click: the mouse has the hover for that.
        if (to.dataset['tip'] && to.matches(':focus-visible')) follow(to, 0)
      },
      focusout(event) {
        if (event.target === anchor) hide()
      },
      // The event is not stopped: Esc still does what it does without a tooltip.
      keydown(event) {
        if (!MODIFIERS.has(event.key)) hide()
      },
      pointerdown: hide,
      wheel: hide,
      // Only a scroll that moves the element.
      scroll(event) {
        if (anchor && (event.target as Node).contains(anchor)) hide()
      },
    }
    const each = Object.entries(listeners) as [string, EventListener][]
    for (const [type, listener] of each) document.addEventListener(type, listener, true)
    addEventListener('blur', hide)
    addEventListener('resize', hide)
    return () => {
      for (const [type, listener] of each) document.removeEventListener(type, listener, true)
      removeEventListener('blur', hide)
      removeEventListener('resize', hide)
      hide()
    }
  }, [])

  // Under the element, above it where there is no room, and inside the window. No gap: the
  // pointer can go from the element onto the tooltip.
  useLayoutEffect(() => {
    const element = box.current
    if (!element || !shown) return
    // The top layer: over an open dialog too.
    if (!element.matches(':popover-open')) element.showPopover()
    const at = shown.anchor.getBoundingClientRect()
    const { offsetWidth: width, offsetHeight: height } = element
    const left = Math.min(at.left + (at.width - width) / 2, innerWidth - width - EDGE)
    element.style.left = `${Math.max(EDGE, left)}px`
    element.style.top = `${at.bottom + height <= innerHeight - EDGE ? at.bottom : at.top - height}px`
  }, [shown])

  if (!shown) return null
  // Inside the element's dialog, as the rest of the window is inert while that is open.
  return createPortal(
    <div ref={box} className="tooltip" role="tooltip" aria-hidden popover="manual">
      {shown.text}
    </div>,
    shown.anchor.closest('dialog') ?? document.body,
  )
}
