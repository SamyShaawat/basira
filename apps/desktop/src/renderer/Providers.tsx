// The AI providers tab of the Settings window. Keys live in main: here there is only what is typed.
import { useRef, useState } from 'react'
import { keyText, modelName, providers, type Models, type ProviderId } from '../core/providers'
import type { Settings } from '../core/settings'
import { catalogue } from '../core/local-models'
import { LocalModels } from './LocalModels'
import type { CloudFailure, KeyList, KeyTest } from '../shared/ipc'

/** What Save has to do with the keys. */
export type KeyDraft = {
  typed: Partial<Record<ProviderId, string>>
  removed: Partial<Record<ProviderId, boolean>>
}

export const results: Record<KeyTest, (name: string) => string> = {
  works: (name) => `${name} accepted the key.`,
  refused: (name) => `${name} refused this key.`,
  limit: (name) => `${name} says a limit is reached. Try again later.`,
  error: (name) => `${name} could not check the key. Try again later.`,
  offline: (name) => `No answer from ${name}. Check the network connection.`,
  'no-key': () => 'Enter an API key first.',
  workspace: () => 'This key covers a whole organization. Use a key made for one workspace.',
}

export const needsKey = (name: string) => `Please configure your ${name} API key in Settings.`

/** Why a cloud provider gave no answer, to a test, an analysis or a chat. */
export const unansweredBy: Record<CloudFailure, (name: string) => string> = {
  'no-key': needsKey,
  refused: (name) => `${name} refused your API key. Check it in Settings.`,
  limit: (name) => `Your ${name} account has no credit left or has reached a limit.`,
  unavailable: (name) => `${name} does not offer this model to your key. Choose another model.`,
  'too-large': (name) => `The picture or the request is too large for ${name}.`,
  overloaded: (name) => `${name} is overloaded. Try again later.`,
  declined: (name) => `${name} did not answer: its safety rules refused the request.`,
  offline: results.offline,
  error: (name) => `${name} could not answer. Try again.`,
}

/**
 * A cloud provider's models: the choices and the one that stands. For this tab and the panel beside
 * the viewer. `current` is the exact model of each line, as main last knew it.
 */
export function cloudModels(
  id: ProviderId,
  models: Settings['models'],
  custom: Settings['custom'],
  current: Models | undefined,
) {
  const provider = providers.find((p) => p.id === id)!
  const known = current?.[id]
  const exact = (line: (typeof provider.models)[number]) => known?.[line.id] ?? line.model
  // The families that are none of our lines, as main sorted them.
  const others = Object.entries(known ?? {}).filter(([line]) => line.startsWith('+'))
  const recommended = provider.models[0]
  const own = provider.models.find((line) => line.id === models[id])
  const other = others.find(([line]) => line === models[id])
  const mine = custom.filter((c) => c.provider === id)
  const added = mine.find((c) => `=${c.model}` === models[id])
  // The choice is kept, but while the list does not hold it the recommended line stands in.
  const gone = !!known && !own && !other && !added
  const value = own || other || added ? models[id] : recommended.id
  const modelId = added?.model ?? other?.[1] ?? exact(own ?? recommended)
  const chosen = own ?? recommended
  /** The model's name alone, as the top bar shows it. */
  const name =
    added?.name ?? other?.[1] ?? modelName(chosen, exact(chosen)).replace(' (recommended)', '')
  const options = (
    <>
      {provider.models.map((line) => (
        <option key={line.id} value={line.id}>
          {modelName(line, exact(line))}
        </option>
      ))}
      {mine.length > 0 && (
        <optgroup label="Custom models">
          {mine.map((c) => (
            <option key={c.model} value={`=${c.model}`}>
              {c.name}
            </option>
          ))}
        </optgroup>
      )}
      {others.length > 0 && (
        <optgroup label={`Also offered by ${provider.name}`}>
          {others.map(([line, model]) => (
            <option key={line} value={line}>
              {model}
            </option>
          ))}
        </optgroup>
      )}
    </>
  )
  return { provider, value, modelId, added, other, gone, recommended, exact, name, options }
}

export const badKey = 'Use at most 512 characters, without accents or other special letters.'

type Props = {
  choice: Pick<Settings, 'provider' | 'models' | 'custom' | 'local'>
  onChoice: (choice: Partial<Pick<Settings, 'provider' | 'models' | 'local'>>) => void
  draft: KeyDraft
  onDraft: (draft: KeyDraft) => void
  /** What main has, once it has answered. */
  list: KeyList | undefined
  current: Models | undefined
  /** Why Save did not close the window. */
  error: string | undefined
}

export function Providers({ choice, onChoice, draft, onDraft, list, current, error }: Props) {
  const { models, custom, local } = choice
  // With Ollama nothing of a cloud provider is shown: any of them serves for what is worked out.
  const id: ProviderId = choice.provider === 'ollama' ? 'openai' : choice.provider
  const [choosing, setChoosing] = useState(false)
  const { provider, value, modelId, added, other, gone, recommended, exact, options } =
    cloudModels(id, models, custom, current)
  const typed = draft.typed[id] ?? ''
  const stored = !draft.removed[id] && !!list?.keys.includes(id)
  const [shown, setShown] = useState(false)
  const [status, setStatus] = useState('')
  const [testing, setTesting] = useState(false)
  // Counts what makes an awaited answer out of date.
  const asked = useRef(0)
  const forget = () => {
    asked.current++
    setStatus('')
  }

  async function test() {
    if (testing) return
    const key = typed.trim() ? keyText(typed) : undefined
    if (typed.trim() && !key) return setStatus(badKey)
    // A key that is to be removed is not tested.
    if (!key && draft.removed[id]) return setStatus(results['no-key'](provider.name))
    const mine = ++asked.current
    setTesting(true)
    setStatus('Testing the key...')
    let result: KeyTest
    try {
      result = await window.basira.testKey(id, key)
    } catch {
      result = 'error'
    }
    setTesting(false)
    if (mine === asked.current) setStatus(results[result](provider.name))
  }

  const choose = (
    <div className="field">
      <label htmlFor="setting-provider">Provider:</label>
      <select
        id="setting-provider"
        value={choice.provider}
        onChange={(event) => {
          forget()
          setShown(false)
          onChoice({ provider: event.target.value as Settings['provider'] })
        }}
      >
        {providers.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
        <option value="ollama">Ollama</option>
      </select>
    </div>
  )

  if (choice.provider === 'ollama')
    return (
      <>
        {choose}
        <fieldset>
          <legend>Ollama</legend>
          <p className="muted">
            Runs on this PC with Ollama. Images stay on this computer. No API key is needed.
          </p>
          <button type="button" className="button local-open" onClick={() => setChoosing(true)}>
            Local models...
          </button>
        </fieldset>
        <fieldset>
          <legend>Model</legend>
          <div className="field">
            <label htmlFor="setting-model">Default model:</label>
            <select
              id="setting-model"
              value={local}
              onChange={(event) => onChoice({ local: event.target.value })}
            >
              {catalogue.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.name} ({model.size})
                </option>
              ))}
              {!catalogue.some((model) => model.id === local) && (
                <option value={local}>{local}</option>
              )}
            </select>
            <span>Model ID:</span>
            <span className="model-id">{local}</span>
          </div>
        </fieldset>
        <fieldset>
          <legend>Privacy</legend>
          <p className="muted">Nothing of a study leaves this computer.</p>
        </fieldset>
        {choosing && (
          // Its keys stay here: Escape must not close the Settings window too.
          <div onKeyDown={(event) => event.stopPropagation()}>
            <LocalModels
              onUse={(name) => {
                onChoice({ local: name })
                setChoosing(false)
              }}
              onClose={() => setChoosing(false)}
            />
          </div>
        )}
      </>
    )

  return (
    <>
      {choose}
      <fieldset>
        <legend>API key</legend>
        <div className="key">
          <label htmlFor="setting-key">API key:</label>
          <input
            id="setting-key"
            type={shown ? 'text' : 'password'}
            autoComplete="off"
            spellCheck={false}
            placeholder={stored ? 'A key is stored. Type to replace it.' : 'Enter your API key'}
            value={typed}
            onChange={(event) => {
              forget()
              onDraft({ ...draft, typed: { ...draft.typed, [id]: event.target.value } })
            }}
          />
          <button type="button" className="button" onClick={() => setShown(!shown)}>
            {shown ? 'Hide' : 'Show'}
          </button>
          <div>
            <button type="button" className="button" aria-disabled={testing} onClick={test}>
              Test key
            </button>
            {stored && (
              <button
                type="button"
                className="button"
                onClick={() => {
                  forget()
                  onDraft({
                    typed: { ...draft.typed, [id]: '' },
                    removed: { ...draft.removed, [id]: true },
                  })
                  // The button goes away: the focus must not go with it.
                  document.getElementById('setting-key')!.focus()
                }}
              >
                Remove key
              </button>
            )}
          </div>
          <p role="status">{status}</p>
          {error && <p role="alert">{error}</p>}
        </div>
      </fieldset>
      <fieldset>
        <legend>Model</legend>
        <div className="field">
          <label htmlFor="setting-model">Default model:</label>
          <select
            id="setting-model"
            value={value}
            onChange={(event) =>
              onChoice({ models: { ...models, [id]: event.target.value } })
            }
          >
            {options}
          </select>
          <span>Model ID:</span>
          <span className="model-id">{modelId}</span>
        </div>
        {!added && <p className="muted">Basira uses the newest version of the model you choose.</p>}
        {(added || (other && !provider.saysImages)) && (
          <p className="muted">Not checked by Basira: this model may not accept images.</p>
        )}
        {gone && (
          <p className="muted">
            {provider.name} does not list the model you chose now. Basira uses{' '}
            {modelName(recommended, exact(recommended))}.
          </p>
        )}
      </fieldset>
      <fieldset>
        <legend>Privacy</legend>
        <p className="muted">
          The images you analyze or attach, your study context and your chat questions are sent to{' '}
          {provider.name} under your own API key.{' '}
          {list?.memory
            ? 'This computer has no protected key store, so a key is kept only until Basira closes.'
            : 'API keys are encrypted by your operating system.'}
        </p>
      </fieldset>
    </>
  )
}
