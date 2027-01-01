// The keyboard of a menu: its arrows, its submenu and the way out of it.
import type { KeyboardEvent } from 'react'
import type { Open } from './Menu'

/** The direct entries of a menu, not those of its submenu. */
export const buttons = (menu: HTMLElement | null) => [
  ...(menu?.querySelectorAll<HTMLButtonElement>(':scope > button') ?? []),
]

/** Arrows, Home and End within one menu; false for any other key. */
function walk(key: string, all: HTMLButtonElement[]) {
  const at = all.indexOf(document.activeElement as HTMLButtonElement)
  const to = { ArrowDown: at + 1, ArrowUp: at < 0 ? -1 : at - 1, Home: 0, End: -1 }[key]
  if (to === undefined) return false
  all[(to + all.length) % all.length]?.focus()
  return true
}

type State = {
  name: string
  isOpen: boolean
  hasSub: boolean
  list: HTMLElement | null
  submenu: HTMLElement | null
  setOpen: (open: Open) => void
  /** Present for a menu of the menu bar. */
  onSide?: (step: number) => void
  close: () => void
  closeSub: () => void
  dropSub: () => void
}

export function onMenuKey(event: KeyboardEvent, state: State) {
  const { name, isOpen, hasSub, list, submenu, setOpen, onSide, close, closeSub, dropSub } = state
  const inSub = !!submenu?.contains(document.activeElement)
  if (hasSub && (event.key === 'Escape' || (inSub && event.key === 'ArrowLeft'))) closeSub()
  else if (event.key === 'Escape' && isOpen) close()
  else if (event.key === 'Tab') return setOpen(null)
  // Nothing is further right, and the menu bar does not move from a submenu.
  else if (inSub) {
    if (event.key !== 'ArrowRight' && !walk(event.key, buttons(submenu))) return
  } else if (onSide && event.key === 'ArrowLeft') onSide(-1)
  else if (onSide && event.key === 'ArrowRight') onSide(1)
  else if (isOpen) {
    if (!walk(event.key, buttons(list))) return
    dropSub()
  } else if (event.key === 'ArrowDown') setOpen({ name, focus: 'first' })
  else if (event.key === 'ArrowUp') setOpen({ name, focus: 'last' })
  else return
  event.preventDefault()
}
