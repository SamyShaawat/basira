// The viewer module, loaded when a first series needs it, and the words for what it cannot show.

let viewport: Promise<typeof import('./viewport')> | undefined

export const loadViewport = () => {
  if (!viewport) {
    // The drawing library asks for the cookies and for `sessionStorage` while its module loads.
    // The first answer to each comes from another process and can take many seconds. Basira uses
    // neither, and the library does without both (#417).
    Object.defineProperty(document, 'cookie', { configurable: true, get: () => '', set: () => {} })
    // An object and not `undefined`, which made each start about 60 ms slower.
    const none = { getItem: () => null, setItem: () => {} }
    Object.defineProperty(window, 'sessionStorage', { configurable: true, value: none })
    viewport = import('./viewport')
  }
  return viewport
}

/** Drops the images of the study. Does nothing before a first study was opened. */
export const dropImages = () =>
  void viewport?.then(
    (loaded) => loaded.clear(),
    () => {},
  )

/** Runs with the viewer module, once a first series has loaded it. */
export const withViewport = (act: (loaded: typeof import('./viewport')) => void) =>
  void viewport?.then(act)

export function message(error: unknown): string {
  const uid = /No decoder for transfer syntax ([\d.]+)/.exec(String(error))?.[1]
  return uid
    ? `This image uses a transfer syntax that is not supported: ${uid}`
    : 'This image cannot be shown.'
}
