// How a modal dialog opens, takes the focus and gives way to the lock.
import { createContext, type RefObject, useContext, useEffect, useLayoutEffect, useRef } from 'react'

/** The app is locked: no dialog of the page behind the lock may open over it. */
export const Locked = createContext(false)

/** At the lock `onLock` ends an open dialog; one that comes during the lock opens after it. */
export function useModal(dialog: RefObject<HTMLDialogElement | null>, focus: string, onLock: () => void) {
  const locked = useContext(Locked)
  const opened = useRef(false)
  useLayoutEffect(() => {
    if (locked) return
    const element = dialog.current!
    element.showModal()
    opened.current = true
    element.querySelector<HTMLElement>(focus)?.focus()
    return () => element.close()
  }, [locked])
  useEffect(() => {
    if (!locked || !opened.current) return
    opened.current = false
    onLock()
  }, [locked])
}
