// What the user's Ollama has, the download that runs, and the check of a chosen model.
import { useEffect, useRef, useState } from 'react'
import { catalogue, OLLAMA_DOWNLOAD } from '../core/local-models'
import type { LocalDownload, LocalList } from '../shared/ipc'
import { browserNotOpened } from './browserNotOpened'
import { failed, refusals } from './localModelText'

/** `onUse` gets a model that was checked and may be used. */
export function useOllama(onUse: (name: string) => void) {
  /** Undefined while Ollama is asked. */
  const [list, setList] = useState<LocalList>()
  const [download, setDownload] = useState<LocalDownload>(null)
  const [said, setSaid] = useState('')
  const [refused, setRefused] = useState('')
  const [selected, setSelected] = useState('')
  // Each counts what makes an awaited answer out of date.
  const listing = useRef(0)
  const checking = useRef(0)
  const last = useRef<LocalDownload>(null)
  const cancelled = useRef(false)

  async function refresh() {
    const mine = ++listing.current
    setList(undefined)
    setRefused('')
    setSelected('')
    const found = await window.basira.localList().catch(() => ({ state: 'error' }) as const)
    if (mine === listing.current) setList(found)
  }

  /** Says the start and the end of a download, not its progress. */
  function change(next: LocalDownload) {
    const before = last.current
    last.current = next
    setDownload(next)
    const name = (id: string) => catalogue.find((model) => model.id === id)?.name ?? id
    if (next?.state === 'failed') setSaid(`${name(next.model)}: ${failed}`)
    else if (next) {
      if (before?.model !== next.model || before.state !== 'running')
        setSaid(`Downloading ${name(next.model)}.`)
    } else if (before?.state === 'running') {
      setSaid(`${name(before.model)}: download ${cancelled.current ? 'cancelled' : 'finished'}.`)
      if (!cancelled.current) void refresh()
    }
    if (next?.state !== 'running') cancelled.current = false
  }

  useEffect(() => {
    let told = false
    const stop = window.basira.onLocalProgress((next) => {
      told = true
      change(next)
    })
    // A download goes on while this window is closed. A later event is newer than this answer.
    void window.basira.localState().then((state) => told || change(state))
    void refresh()
    return () => {
      stop()
      // A check that is still under way must not change the settings after the window closed.
      checking.current++
    }
  }, [])

  async function use(name: string) {
    const mine = ++checking.current
    setRefused('')
    const result = await window.basira.localCheck(name).catch(() => 'error' as const)
    if (mine !== checking.current) return
    if (result === 'ok') onUse(name)
    else setRefused(refusals[result](name))
  }

  function get() {
    setRefused('')
    window.basira
      .localGet()
      .catch(() => setRefused(browserNotOpened(OLLAMA_DOWNLOAD)))
  }

  function cancel() {
    cancelled.current = true
    void window.basira.localCancel()
  }

  return { list, download, said, refused, selected, setSelected, refresh, use, get, cancel }
}
