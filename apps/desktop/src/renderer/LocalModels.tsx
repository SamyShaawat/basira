// The Local models window: what the user's Ollama has, downloads, and the choice of one model.
// Only main talks to Ollama.
import { catalogue, OLLAMA_ADDRESS } from '../core/local-models'
import type { LocalList } from '../shared/ipc'
import { Dialog } from './Dialog'
import { amount } from './localModelText'
import { ModelCard } from './ModelCard'
import { useOllama } from './useOllama'

export { unanswered } from './localModelText'

/** What the window says about Ollama itself. */
function status(list: LocalList | undefined, installed: number) {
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
  return `Ollama is running at ${OLLAMA_ADDRESS}. ${installed} model(s) installed.${left}`
}

type Props = {
  /** The model was checked and may be used. */
  onUse: (name: string) => void
  onClose: () => void
}

export function LocalModels({ onUse, onClose }: Props) {
  const ollama = useOllama(onUse)
  const { list, download, said, refused, selected, setSelected, refresh, use } = ollama
  const running = download?.state === 'running' ? download : undefined
  const models = list?.state === 'running' ? list.models : []
  const others = models.filter(({ name }) => !catalogue.some((model) => model.id === name))
  const chosen = others.find(({ name }) => name === selected)?.name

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
          {status(list, models.length)}
        </p>
        <p className="announce" aria-live="polite">
          {said}
        </p>
        {refused && <p role="alert">{refused}</p>}
        <ul className="local-list" aria-label="Models">
          {catalogue.map((model) => {
            const installed = models.some(({ name }) => name === model.id)
            return (
              <ModelCard
                key={model.id}
                model={model}
                installed={installed}
                here={running?.model === model.id ? running : undefined}
                busy={!!running || (!!list && list.state !== 'running')}
                broke={download?.state === 'failed' && download.model === model.id && !installed}
                onUse={() => void use(model.id)}
                onCancel={ollama.cancel}
              />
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
