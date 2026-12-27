/** A value with what it was before and what was undone, newest last in `past`, first in `future`. */
export type History<T> = { past: T[]; now: T; future: T[] }

/** A new change: what could be redone is gone. */
export const change = <T>({ past, now }: History<T>, next: T): History<T> => ({
  past: [...past, now],
  now: next,
  future: [],
})

/** With nothing to undo, or to redo, the history itself. */
export function undo<T>(history: History<T>): History<T> {
  const { past, now, future } = history
  if (!past.length) return history
  return { past: past.slice(0, -1), now: past.at(-1)!, future: [now, ...future] }
}

export function redo<T>(history: History<T>): History<T> {
  const { past, now, future } = history
  if (!future.length) return history
  return { past: [...past, now], now: future[0]!, future: future.slice(1) }
}
