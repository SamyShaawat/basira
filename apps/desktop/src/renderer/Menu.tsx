import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'

/** An entry without `run` is shown but disabled; '-' is a separator. */
export type Entry = '-' | { label: string; keys?: string; run?: () => void; submenu?: boolean }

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
  children: ReactNode
}

/** A button that opens a menu below it. */
export function Menu({ name, entries, open, setOpen, onSide, className, tabIndex, children }: Props) {
  const trigger = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const isOpen = open?.name === name
  const focus = isOpen ? open.focus : undefined
  const items = () => [...(list.current?.querySelectorAll('button') ?? [])]

  useEffect(() => {
    if (focus) items().at(focus === 'first' ? 0 : -1)?.focus()
  }, [focus])

  function close() {
    setOpen(null)
    trigger.current?.focus()
  }

  function onKeyDown(event: KeyboardEvent) {
    const all = items()
    const at = all.indexOf(document.activeElement as HTMLButtonElement)
    const move = (to: number) => all[(to + all.length) % all.length]?.focus()
    if (event.key === 'Escape' && isOpen) close()
    else if (event.key === 'Tab') return setOpen(null)
    else if (onSide && event.key === 'ArrowLeft') onSide(-1)
    else if (onSide && event.key === 'ArrowRight') onSide(1)
    else if (event.key === 'ArrowDown') {
      if (at < 0 && isOpen) move(0)
      else if (at < 0) setOpen({ name, focus: 'first' })
      else move(at + 1)
    } else if (event.key === 'ArrowUp') {
      if (at < 0 && isOpen) move(-1)
      else if (at < 0) setOpen({ name, focus: 'last' })
      else move(at - 1)
    } else if (isOpen && event.key === 'Home') move(0)
    else if (isOpen && event.key === 'End') move(-1)
    else return
    event.preventDefault()
  }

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
          {entries.map((entry, index) =>
            entry === '-' ? (
              <div key={index} role="separator" />
            ) : (
              <button
                key={entry.label}
                type="button"
                role="menuitem"
                tabIndex={-1}
                aria-disabled={!entry.run}
                aria-haspopup={entry.submenu ? 'menu' : undefined}
                aria-keyshortcuts={entry.keys?.replace('Ctrl', 'Control')}
                onClick={() => {
                  if (!entry.run) return
                  close()
                  entry.run()
                }}
              >
                <span>{entry.label}</span>
                <span className="keys" aria-hidden="true">
                  {entry.keys ?? (entry.submenu ? '▸' : '')}
                </span>
              </button>
            ),
          )}
        </div>
      )}
    </div>
  )
}
