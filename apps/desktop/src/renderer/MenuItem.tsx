// One entry of an open menu or submenu, or a separator.
import type { Entry } from './Menu'

type Props = {
  entry: Entry
  /** The entry's submenu is open. */
  expanded: boolean
  /** The pointer came over the entry. */
  onPointer: (entry: Exclude<Entry, '-'>, button: HTMLElement) => void
  onOpenSub: (entry: Exclude<Entry, '-'>, button: HTMLElement, focus: boolean) => void
  /** An entry that runs something was chosen. */
  onRun: (run: () => void) => void
}

export function MenuItem({ entry, expanded, onPointer, onOpenSub, onRun }: Props) {
  if (entry === '-') return <div role="separator" />
  const opens = !!entry.sub?.length
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      aria-disabled={!entry.run && !opens}
      aria-haspopup={entry.sub ? 'menu' : undefined}
      aria-expanded={entry.sub ? expanded : undefined}
      aria-keyshortcuts={entry.keys?.replace('Ctrl', 'Control')}
      onPointerEnter={(event) => onPointer(entry, event.currentTarget)}
      onKeyDown={(event) => {
        if (!opens || event.key !== 'ArrowRight') return
        event.preventDefault()
        event.stopPropagation()
        onOpenSub(entry, event.currentTarget, true)
      }}
      onClick={(event) => {
        // Enter and Space have no detail: then the first entry takes the focus.
        if (opens) return onOpenSub(entry, event.currentTarget, !event.detail)
        if (entry.run) onRun(entry.run)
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
