import { useEffect, useRef, useState, type ReactNode } from 'react'
import { MenuItem } from './MenuItem'
import { buttons, onMenuKey } from './menuKeys'
import { tip } from './Tooltip'

/**
 * An entry without `run` or `sub` entries is shown but disabled; '-' is a separator. `id` tells
 * apart entries with one label.
 */
export type Entry =
  | '-'
  | { label: string; id?: string; keys?: string; run?: () => void; sub?: Entry[] }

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
  /** What the menu is called, if not its name. */
  label?: string
  /** Text above the entries, which is not one of them. */
  head?: ReactNode
  children: ReactNode
}

/** A button that opens a menu below it. */
export function Menu(props: Props) {
  const { name, entries, open, setOpen, onSide, className, tabIndex, hint, label, head, children } = props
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

  // ponytail: no delay, so a slanted path to the submenu that crosses another entry closes it.
  function onPointer(entry: Exclude<Entry, '-'>, button: HTMLElement) {
    if (sub?.label === entry.label) return
    if (entry.sub?.length) openSub(entry, button, false)
    // The focused entry would go away with the submenu.
    else if (submenu.current?.contains(document.activeElement)) closeSub()
    else setSub(null)
  }

  const item = (entry: Entry, index: number, nested: boolean) => (
    <MenuItem
      key={entry === '-' ? index : (entry.id ?? entry.label)}
      entry={entry}
      expanded={entry !== '-' && sub?.label === entry.label}
      // Over an entry of the submenu nothing changes.
      onPointer={nested ? () => {} : onPointer}
      onOpenSub={openSub}
      onRun={(run) => {
        close()
        run()
      }}
    />
  )
  const expanded = entries.find((e) => e !== '-' && e.label === sub?.label)

  return (
    <div
      className="menu-anchor"
      role="none"
      onKeyDown={(event) =>
        onMenuKey(event, {
          name,
          isOpen,
          hasSub: !!sub,
          list: list.current,
          submenu: submenu.current,
          setOpen,
          onSide,
          close,
          closeSub,
          dropSub: () => setSub(null),
        })
      }
    >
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
          aria-label={label ?? name}
          // A click on a separator or the padding must not take the focus from the menu.
          onMouseDown={(event) => event.preventDefault()}
        >
          {head}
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
