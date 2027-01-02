// The open studies: how they are read, shown and closed, and the recent list.
import { useEffect, useRef, useState } from 'react'
import type { OpenResult, RecentEntry, Study } from '../shared/ipc'
import type { Notice } from './Dialog'
import { dropImages } from './viewportLoader'

/** Opens a study. `then` runs once a study is open, for the tour. */
export type Load = (
  call: () => Promise<OpenResult>,
  waiting?: 'samples' | null,
  then?: () => void,
) => void

type Page = {
  /** Asks first, if work would be lost. */
  guard: (action: () => void) => void
  /** Another study replaces what the page held; `forTour`: the tour opened it for itself. */
  onOpened: (forTour: boolean) => void
  onClosed: () => void
}

export function useStudies({ guard, onOpened, onClosed }: Page) {
  const [studies, setStudies] = useState<Study[]>([])
  const [selected, setSelected] = useState('')
  const [onStart, setOnStart] = useState(false)
  // Files read so far, while files are being read; the sample studies report no count.
  const [reading, setReading] = useState<number | 'samples' | null>(null)
  // The open study is the bundled samples.
  const [sample, setSample] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [recents, setRecents] = useState<RecentEntry[]>([])
  const busy = useRef(false)
  // A study was just opened: the image area takes the focus, once no dialog is in the way.
  // State, not a ref: a late effect of the progress dialog's render must not see it.
  const [toImage, setToImage] = useState(false)

  const study = studies.find((s) => s.series.some((x) => x.id === selected))
  const series = study?.series.find((x) => x.id === selected)

  useEffect(
    () => window.basira.onProgress((files) => busy.current && setReading(files)),
    [],
  )

  // The list is main's: asked for on load and after each open.
  const listRecent = () => void window.basira.recent().then(setRecents)
  useEffect(listRecent, [])
  // Main removes the list at sign-out and at the lock.
  useEffect(() => window.basira.onSignInState(listRecent), [])

  /** Every way of opening a study comes through here. */
  const load: Load = (call, waiting = null, then) => {
    // Asked before the file dialog or the reading; while one runs, another is not taken.
    if (!busy.current) guard(() => void read(call, waiting, then))
  }

  async function read(
    call: () => Promise<OpenResult>,
    waiting: 'samples' | null,
    then?: () => void,
  ) {
    busy.current = true
    setNotice(null)
    setReading(waiting)
    let result: OpenResult
    try {
      result = await call()
    } catch {
      result = { state: 'failed', reason: 'stopped' }
    }
    busy.current = false
    setReading(null)
    listRecent()
    if (result.state === 'cancelled') return
    if (result.state === 'failed') return setNotice(result)
    if (result.opened) {
      show(result.studies, !!result.sample, !!then)
      then?.()
    }
    if (!result.opened || result.skippedTotal || result.truncated) setNotice(result)
  }

  function show(opened: Study[], samples: boolean, forTour: boolean) {
    dropImages()
    onOpened(forTour)
    setStudies(opened)
    setSample(samples)
    // The samples open on the series with the most images, files on the first one.
    const [first, ...rest] = opened[0]!.series
    const longest = rest.reduce((a, b) => (b.instances.length > a.instances.length ? b : a), first!)
    setSelected(samples ? longest.id : first!.id)
    setOnStart(false)
    setToImage(true)
  }

  function discardStudy() {
    void window.basira.closeStudy()
    dropImages()
    setStudies([])
    setSelected('')
    setOnStart(false)
    onClosed()
  }

  function clearRecent() {
    void window.basira.clearRecent()
    setRecents([])
  }

  return {
    studies,
    study,
    series,
    selected,
    setSelected,
    onStart,
    setOnStart,
    reading,
    sample,
    notice,
    setNotice,
    recents,
    clearRecent,
    busy,
    toImage,
    setToImage,
    load,
    openFolder: () => load(() => window.basira.openFolder()),
    openDicomdir: () => load(() => window.basira.openDicomdir()),
    openSamples: () => load(() => window.basira.openSamples(), 'samples'),
    openRecent: (id: string) => load(() => window.basira.openRecent(id)),
    closeStudy: () => guard(discardStudy),
    /** Without a question: sign-out has asked already. */
    discardStudy,
  }
}

/** After the dialogs have given the focus back to where it was. */
export function useImageFocus(toImage: boolean, notice: Notice | null, done: () => void) {
  useEffect(() => {
    if (!toImage || notice) return
    done()
    document.querySelector<HTMLElement>('.image')?.focus()
  })
}

/** A drop opens the files; it must never load them in place of the page. */
export function useFileDrop(load: Load, blocked: boolean) {
  useEffect(() => {
    const over = (event: DragEvent) => event.preventDefault()
    function drop(event: DragEvent) {
      event.preventDefault()
      const files = [...(event.dataTransfer?.files ?? [])]
      if (files.length && !blocked) load(() => window.basira.openDropped(files))
    }
    addEventListener('dragover', over)
    addEventListener('drop', drop)
    return () => {
      removeEventListener('dragover', over)
      removeEventListener('drop', drop)
    }
  })
}
