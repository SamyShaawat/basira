// The keyboard of a tab list: the arrows, Home and End choose a tab and take the focus there.
import type { KeyboardEvent } from 'react'
import { arrowed } from './arrowed'

/** `idPrefix` followed by a tab's name is the id of its button. */
export const tabKeys =
  <T extends string>(tabs: readonly T[], tab: T, onTab: (tab: T) => void, idPrefix: string) =>
  (event: KeyboardEvent) => {
    const to = arrowed(event.key, tabs.indexOf(tab), tabs.length)
    if (to === undefined) return
    event.preventDefault()
    const next = tabs[to]!
    onTab(next)
    document.getElementById(`${idPrefix}${next}`)!.focus()
  }
