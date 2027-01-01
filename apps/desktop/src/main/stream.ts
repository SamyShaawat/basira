// How what a model service streams is read: it is not trusted, so a line has a limit.

/** One line of a stream, at most. */
export const MAX_LINE = 1024 * 1024

export const field = (value: unknown, name: string) =>
  (value as Record<string, unknown> | null | undefined)?.[name]

export async function* lines(body: ReadableStream<Uint8Array>) {
  const decoder = new TextDecoder()
  let rest = ''
  for await (const chunk of body) {
    const found = (rest + decoder.decode(chunk, { stream: true })).split('\n')
    rest = found.pop()!
    if ([rest, ...found].some((line) => line.length > MAX_LINE)) throw new Error('line too long')
    yield* found
  }
  if (rest) yield rest
}
