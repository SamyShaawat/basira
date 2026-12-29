// The Local models window: what the user's Ollama has, downloads, and the choice of one model.
// Only main talks to Ollama.
import { useEffect, useRef, useState } from 'react'
import { catalogue, OLLAMA_ADDRESS } from '../core/local-models'
import type { LocalCheck, LocalDownload, LocalList } from '../shared/ipc'
import { Dialog } from './Dialog'

const refusals: Record<Exclude<LocalCheck, 'ok'>, (name: string) => string> = {
  cloud: (name) => `${name} runs in Ollama's cloud, so Basira does not use it.`,
  'no-images': (name) => `${name} cannot read images.`,
  missing: (name) => `${name} is not installed any more. Click Refresh.`,
  offline: () => 'Ollama does not answer. Start it, then try again.',
  error: (name) => `Ollama could not check ${name}. Try again.`,
}

/** Why a chosen model gave no answer, to a test or an analysis. */
export function unanswered(reason: Exclude<LocalCheck, 'ok'>, name: string): string {
  if (reason === 'missing') return `${name} is not installed. Open Local models to download it.`
  if (reason === 'error') return `Ollama could not answer with ${name}. Try again.`
  return refusals[reason](name)
}

const failed =
  'The download did not finish. Check the internet connection and the free disk space, then ' +
  'click Download again: it continues where it stopped.'

/** Bytes as Ollama's library writes them. */
const amount = (bytes: number) =>
  bytes >= 1e9
    ? `${(bytes / 1e9).toFixed(1)} GB`
    : bytes >= 1e6
      ? `${Math.round(bytes / 1e6)} MB`
      : `${Math.round(bytes / 1e3)} KB`

function progress({ done, total, speed }: Extract<LocalDownload, { state: 'running' }>) {
  if (!total) return 'Starting...'
  const parts = [`${amount(done)} of ${amount(total)}`]
  if (speed) {
    const seconds = (total - done) / speed
    parts.push(`${amount(speed)}/s`)
    parts.push(seconds < 60 ? 'less than 1 min left' : `about ${Math.ceil(seconds / 60)} min left`)
  }
  return parts.join(' · ')
}

type Props = {
  /** The model was checked and may be used. */
  onUse: (name: string) => void
  onClose: () => void
}

export function LocalModels({ onUse, onClose }: Props) {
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

  const running = download?.state === 'running' ? download : undefined
  const models = list?.state === 'running' ? list.models : []
  const others = models.filter(({ name }) => !catalogue.some((model) => model.id === name))
  const chosen = others.find(({ name }) => name === selected)?.name

  function status() {
    if (!list) return 'Checking Ollama...'
    if (list.state === 'offline')
      return (
        <>
          Ollama is not running at {OLLAMA_ADDRESS}. Install it from{' '}
          <button type="button" className="inline-link" onClick={() => window.basira.localGet()}>
            ollama.com/download
          </button>
          , start it, then click Refresh.
        </>
      )
    if (list.state !== 'running')
      return `The program at ${OLLAMA_ADDRESS} does not answer like Ollama.`
    const left = list.cloud
      ? ` ${list.cloud} model(s) that run in Ollama's cloud are left out.`
      : ''
    return `Ollama is running at ${OLLAMA_ADDRESS}. ${models.length} model(s) installed.${left}`
  }

  return (
    <Dialog
      title="Local models"
      onClose={onClose}
      actions={
        <>
          <button type="button" className="button first" onClick={refresh}>
            Refresh
          </button>
          {/* Not `disabled`, here and below: a greyed button keeps the focus. */}
          <button
            type="button"
            className="button"
            aria-disabled={!chosen}
            onClick={() => chosen && use(chosen)}
          >
            Use selected
          </button>
          <button type="button" className="button last" onClick={onClose}>
            Close
          </button>
        </>
      }
    >
      <div className="local">
        <h3>Run a model on this PC with Ollama</h3>
        <p>
          Local models keep images on this computer and need no API key. Each download is a one-time
          step. Smaller models are quicker but describe less detail. Ollama downloads models from
          the internet; nothing of a study is sent.
        </p>
        <p className="box" role="status">
          {status()}
        </p>
        <p className="announce" aria-live="polite">
          {said}
        </p>
        {refused && <p role="alert">{refused}</p>}
        <ul className="local-list" aria-label="Models">
          {catalogue.map((model) => {
            const installed = models.some(({ name }) => name === model.id)
            const here = running?.model === model.id ? running : undefined
            const action = here ? 'Cancel' : installed ? 'Use' : 'Download'
            const greyed =
              action === 'Download' && (!!running || (!!list && list.state !== 'running'))
            return (
              <li key={model.id} className="box">
                <strong id={`local-${model.id}`}>
                  {model.name} · {model.size}
                </strong>
                <span>
                  {installed && !here && 'Installed'}
                  {/* One button, so that the focus stays while what it does changes. */}
                  <button
                    type="button"
                    className="button"
                    aria-describedby={`local-${model.id}`}
                    aria-disabled={greyed}
                    onClick={(event) => {
                      // The second click of a double click must not cancel what the first began.
                      if (greyed || event.detail > 1) return
                      if (here) {
                        cancelled.current = true
                        void window.basira.localCancel()
                      } else if (installed) void use(model.id)
                      else void window.basira.localDownload(model.id)
                    }}
                  >
                    {action}
                  </button>
                </span>
                <p className="muted">{model.advice}</p>
                {here && (
                  <>
                    <progress
                      aria-label={`Downloading ${model.name}`}
                      max={here.total || undefined}
                      value={here.total ? here.done : undefined}
                    />
                    <p className="muted">{progress(here)}</p>
                  </>
                )}
                {download?.state === 'failed' && download.model === model.id && !installed && (
                  <p className="muted">{failed}</p>
                )}
              </li>
            )
          })}
        </ul>
        <h3 id="local-others">Other installed models</h3>
        {/* Not controlled: React would mark the first row while none is chosen. */}
        <select
          size={4}
          aria-labelledby="local-others"
          onChange={(event) => setSelected(event.target.value)}
        >
          {others.map(({ name, size }) => (
            <option key={name} value={name}>
              {name} · {amount(size)}
            </option>
          ))}
        </select>
      </div>
    </Dialog>
  )
}
