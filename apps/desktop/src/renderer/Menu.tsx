import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { tip } from './Tooltip'

/**
 * An entry without `run` or `sub` entries is shown but disabled; '-' is a separator. `id` tells
 * apart entries with one label.
 */
export type Entry =
  | '-'
  | { label: string; id?: string; keys?: string; run?: () => void; sub?: Entry[] }

/** The direct entries of a menu, not those of its submenu. */
const buttons = (menu: HTMLElement | null) => [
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

export type Open = { name: string; focus?: 'first' | 'last' } | null

type Props = {
  name: string
  entries: Entry[]
  open: Open
  setOpen: (open: Open) => void
  /** Present for a menu of the menu bar: moves to the neighbouring menu. */
  onSide?: (step: number) => void
  className: string
  tabIndex?: number
  /** The tooltip of the button. */
  hint?: string
  children: ReactNode
}

/** A button that opens a menu below it. */
export function Menu({ name, entries, open, setOpen, onSide, className, tabIndex, hint, children }: Props) {
  const trigger = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const isOpen = open?.name === name
  const focus = isOpen ? open.focus : undefined
  // The open submenu, if any: its entry, where that entry is, and whether it takes the focus.
  const [sub, setSub] = useState<{ label: string; top: number; focus: boolean } | null>(null)
  const submenu = useRef<HTMLDivElement>(null)
  // A menu opened again starts with its submenu closed.
  if (!isOpen && sub) setSub(null)

  useEffect(() => {
    if (focus) buttons(list.current).at(focus === 'first' ? 0 : -1)?.focus()
  }, [focus])

  useEffect(() => {
    if (sub?.focus) buttons(submenu.current)[0]?.focus()
  }, [sub])

  const openSub = (entry: Entry & object, button: HTMLElement, focus: boolean) =>
    setSub({ label: entry.label, top: button.offsetTop, focus })

  function closeSub() {
    buttons(list.current)
      .find((button) => button.getAttribute('aria-expanded') === 'true')
      ?.focus()
    setSub(null)
  }

  function close() {
    setOpen(null)
    trigger.current?.focus()
  }

  function onKeyDown(event: KeyboardEvent) {
    const inSub = !!submenu.current?.contains(document.activeElement)
    if (sub && (event.key === 'Escape' || (inSub && event.key === 'ArrowLeft'))) closeSub()
    else if (event.key === 'Escape' && isOpen) close()
    else if (event.key === 'Tab') return setOpen(null)
    // Nothing is further right, and the menu bar does not move from a submenu.
    else if (inSub) {
      if (event.key !== 'ArrowRight' && !walk(event.key, buttons(submenu.current))) return
    } else if (onSide && event.key === 'ArrowLeft') onSide(-1)
    else if (onSide && event.key === 'ArrowRight') onSide(1)
    else if (isOpen) {
      if (!walk(event.key, buttons(list.current))) return
      setSub(null)
    } else if (event.key === 'ArrowDown') setOpen({ name, focus: 'first' })
    else if (event.key === 'ArrowUp') setOpen({ name, focus: 'last' })
    else return
    event.preventDefault()
  }

  function item(entry: Entry, index: number, nested: boolean) {
    if (entry === '-') return <div key={index} role="separator" />
    const opens = !!entry.sub?.length
    const expanded = sub?.label === entry.label
    return (
      <button
        key={entry.id ?? entry.label}
        type="button"
        role="menuitem"
        tabIndex={-1}
        aria-disabled={!entry.run && !opens}
        aria-haspopup={entry.sub ? 'menu' : undefined}
        aria-expanded={entry.sub ? expanded : undefined}
        aria-keyshortcuts={entry.keys?.replace('Ctrl', 'Control')}
        // ponytail: no delay, so a slanted path to the submenu that crosses another entry closes it.
        onPointerEnter={(event) => {
          if (nested || expanded) return
          if (opens) openSub(entry, event.currentTarget, false)
          // The focused entry would go away with the submenu.
          else if (submenu.current?.contains(document.activeElement)) closeSub()
          else setSub(null)
        }}
        onKeyDown={(event) => {
          if (!opens || event.key !== 'ArrowRight') return
          event.preventDefault()
          event.stopPropagation()
          openSub(entry, event.currentTarget, true)
        }}
        onClick={(event) => {
          // Enter and Space have no detail: then the first entry takes the focus.
          if (opens) return openSub(entry, event.currentTarget, !event.detail)
          if (!entry.run) return
          close()
          entry.run()
        }}
      >
        <span>{entry.label}</span>
        <span className="keys" aria-hidden="true">
          {/* As recorded; the list of shortcuts says Enter, as recorded too. */}
          {entry.keys?.replace('Enter', 'Return') ?? (entry.sub ? '▸' : '')}
        </span>
      </button>
    )
  }
  const expanded = entries.find((e) => e !== '-' && e.label === sub?.label)

  return (
    <div className="menu-anchor" role="none" onKeyDown={onKeyDown}>
      <button
        ref={trigger}
        type="button"
        className={className}
        role={onSide ? 'menuitem' : undefined}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-keyshortcuts={onSide ? `Alt+${name[0]}` : undefined}
        tabIndex={tabIndex}
        {...tip(hint)}
        // A click made by Enter or Space has no detail: then the first entry takes the focus.
        onClick={(event) =>
          setOpen(isOpen ? null : { name, focus: event.detail ? undefined : 'first' })
        }
      >
        {children}
      </button>
      {isOpen && (
        <div
          ref={list}
          className={`menu menu-${name}`}
          role="menu"
          aria-label={name}
          // A click on a separator or the padding must not take the focus from the menu.
          onMouseDown={(event) => event.preventDefault()}
        >
          {entries.map((entry, index) => item(entry, index, false))}
          {sub && expanded && expanded !== '-' && expanded.sub && (
            <div
              ref={submenu}
              className="menu submenu"
              role="menu"
              aria-label={expanded.label}
              style={{ top: sub.top - 7 }}
            >
              {expanded.sub.map((entry, index) => item(entry, index, true))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
