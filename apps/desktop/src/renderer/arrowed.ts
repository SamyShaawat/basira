/** The tab that an arrow key, Home or End leads to from the one at `at`; around at the ends. */
export function arrowed(key: string, at: number, count: number): number | undefined {
  const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: count - 1 }[key]
  return to === undefined ? undefined : (to + count) % count
}
