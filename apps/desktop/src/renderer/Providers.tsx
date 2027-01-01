// The AI providers tab of the Settings window. Keys live in main: here there is only what is typed.
import { useRef, useState } from 'react'
import { builtIn } from '../core/built-in-models'
import { endpointChoice, nearby, serverOf } from '../core/endpoint'
import {
  keyText,
  modelName,
  providers,
  type Models,
  type ProviderId,
  type RemoteId,
} from '../core/providers'
import type { Settings } from '../core/settings'
import { catalogue } from '../core/local-models'
import { LocalModels } from './LocalModels'
import type { CloudFailure, KeyList, KeyTest } from '../shared/ipc'

/**
 * The models of the user's own Ollama for a Model list: the catalogue, then what else is installed.
 * `read` asks Ollama; it is called when a list gets the focus, so that nothing is asked before.
 */
export function useLocalChoices(chosen: string) {
  const [installed, setInstalled] = useState<string[]>([])
  const read = () =>
    void window.basira.localList().then(
      (found) => setInstalled(found.state === 'running' ? found.models.map((m) => m.name) : []),
      // No answer: the catalogue and the choice are still offered.
      () => setInstalled([]),
    )
  const listed = catalogue.some(({ id }) => id === chosen)
  const others = new Set(listed ? installed : [chosen, ...installed])
  for (const { id } of catalogue) others.delete(id)
  const options = (
    <>
      {catalogue.map(({ id, name, size, hint }) => (
        <option key={id} value={id}>
          {name} ({size}
          {hint && `, ${hint}`})
        </option>
      ))}
      {others.size > 0 && (
        <optgroup label="Other installed models">
          {[...others].map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </optgroup>
      )}
    </>
  )
  return { options, read }
}

/** What Save has to do with the keys. */
export type KeyDraft = {
  typed: Partial<Record<RemoteId, string>>
  removed: Partial<Record<RemoteId, boolean>>
  /** The origin of the server that the entries of 'custom' were made for: for no other. */
  server?: string
}

export const results: Record<KeyTest, (name: string) => string> = {
  works: (name) => `${name} accepted the key.`,
  refused: (name) => `${name} refused this key.`,
  limit: (name) => `${name} says a limit is reached. Try again later.`,
  error: (name) => `${name} could not check the key. Try again later.`,
  offline: (name) => `No answer from ${name}. Check the network connection.`,
  'no-key': () => 'Enter an API key first.',
  workspace: () => 'This key covers a whole organization. Use a key made for one workspace.',
  'no-list': (name) => `${name} cannot check the key. Use Test model instead.`,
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

/** What the user's own server says in other words than a cloud provider. */
export const unansweredByOwn: Partial<Record<CloudFailure, string>> = {
  refused:
    'Your custom endpoint refused your API key or wants one. Enter it in Settings > AI providers, with Custom chosen.',
  limit: 'Your custom endpoint is busy. Try again later.',
  unavailable:
    'Your custom endpoint does not have this model or address. Check both in Settings > Custom models.',
  offline:
    'No answer from your custom endpoint. Check that it runs, and its address in Settings > Custom models.',
}

export const NO_MODELS = 'No models configured'

/** The Custom provider's models, in the form of cloudModels as far as the panel needs it. */
export function ownModels({ custom, endpoint }: Pick<Settings, 'custom' | 'endpoint'>) {
  const mine = custom.flatMap(({ name, model, url }) =>
    url ? [{ name: `[Custom] ${name}`, model, value: endpointChoice(model, url) }] : [],
  )
  const chosen = mine.find(({ value }) => value === endpoint)
  const server = serverOf(chosen?.value)
  /** The host of a server on the internet: what is sent there leaves this PC. */
  const away = server && !nearby(server) ? server.host : undefined
  return {
    provider: { id: 'custom' as const, name: `your custom endpoint${away ? ` at ${away}` : ''}` },
    away,
    value: chosen?.value ?? '',
    modelId: chosen?.model ?? 'No model selected',
    name: chosen?.name ?? NO_MODELS,
    options: mine.length ? (
      mine.map(({ name, value }) => (
        <option key={value} value={value}>
          {name}
        </option>
      ))
    ) : (
      <option value="">{NO_MODELS}</option>
    ),
  }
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
  // What is none of our lines, as main sorted it: families ('+') and single models ('@').
  const others = Object.entries(known ?? {}).filter(([key]) => /^[+@]/.test(key))
  const versions = builtIn[id]
  const recommended = provider.models[0]
  const stored = models[id]
  const own = provider.models.find((line) => line.id === stored)
  const mine = custom.filter((c) => c.provider === id)
  const added = mine.find((c) => `=${c.model}` === stored)
  // One model is named by the choice itself, or by the family the choice follows.
  const single = stored.startsWith('@') ? stored.slice(1) : undefined
  const named = others.find(([key]) => key === stored)?.[1] ?? single
  const version = versions.find((v) => v.id === named)
  const listed = version
    ? undefined
    : others.find(([key, model]) => key === stored || model === single)
  // The choice is kept, but while the list does not hold it the recommended line stands in.
  const gone = !!known && !own && !added && !version && !listed
  const value = own || added ? stored : version ? `@${version.id}` : (listed?.[0] ?? recommended.id)
  const other = listed?.[1]
  const chosen = own ?? recommended
  const modelId = added?.model ?? version?.id ?? other ?? exact(chosen)
  /** The model's name alone, as the top bar shows it. */
  const name =
    added?.name ??
    version?.name ??
    other ??
    modelName(chosen, exact(chosen)).replace(' (recommended)', '')
  // A family that has a built-in entry of its newest model is there under that entry.
  // A line, a family (also one shown at its built-in entry) or the line that stands in.
  const follows = !added && (gone || !single)
  const extra = others.filter(([, model]) => !versions.some((v) => v.id === model))
  const options = (
    <>
      <optgroup label="Always the newest">
        {provider.models.map((line) => (
          <option key={line.id} value={line.id}>
            {modelName(line, exact(line))}
          </option>
        ))}
      </optgroup>
      {mine.length > 0 && (
        <optgroup label="Custom models">
          {mine.map((c) => (
            <option key={c.model} value={`=${c.model}`}>
              {c.name}
            </option>
          ))}
        </optgroup>
      )}
      <optgroup label="All versions">
        {versions.map(({ id, name, hint }) => (
          <option key={id} value={`@${id}`}>
            {name}
            {hint && ` (${hint})`}
          </option>
        ))}
      </optgroup>
      {extra.length > 0 && (
        <optgroup label={`Also offered by ${provider.name}`}>
          {extra.map(([key, model]) => (
            <option key={key} value={key}>
              {model}
              {/preview/i.test(model) && ' (preview)'}
            </option>
          ))}
        </optgroup>
      )}
    </>
  )
  return { provider, value, modelId, added, other, follows, gone, recommended, exact, name, options }
}

export const badKey = 'Use at most 512 characters, without accents or other special letters.'

type Props = {
  choice: Pick<Settings, 'provider' | 'models' | 'custom' | 'local' | 'patient' | 'endpoint'>
  onChoice: (choice: Partial<Pick<Settings, 'provider' | 'models' | 'local' | 'patient' | 'endpoint'>>) => void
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
  // With Ollama or Custom nothing of a cloud provider is shown: any of them serves for what is worked out.
  const id: ProviderId = 
    choice.provider === 'ollama' || choice.provider === 'custom' ? 'openai' : choice.provider
  const [choosing, setChoosing] = useState(false)
  const localChoices = useLocalChoices(local)
  const { provider, value, modelId, added, other, follows, gone, recommended, exact, options } =
    cloudModels(id, models, custom, current)
  const own = ownModels(choice)
  /** Whose key the field holds. */
  const keyId: RemoteId = choice.provider === 'custom' ? 'custom' : id
  const server = keyId === 'custom' ? serverOf(own.value)?.origin : undefined
  // What was typed or removed for another server does not count for this one.
  const same = keyId !== 'custom' || draft.server === server
  const entries: KeyDraft = same
    ? draft
    : {
        typed: { ...draft.typed, custom: '' },
        removed: { ...draft.removed, custom: false },
        server,
      }
  const typed = entries.typed[keyId] ?? ''
  const stored = !entries.removed[keyId] && !!list?.keys.includes(keyId)
  const noServer = keyId === 'custom' && !server
  const [shown, setShown] = useState(false)
  const [status, setStatus] = useState('')
  const [testing, setTesting] = useState(false)
  // Counts what makes an awaited answer out of date.
  const asked = useRef(0)
  const forget = () => {
    asked.current++
    setStatus('')
  }

  /** The words for an outcome of the key test. */
  const said = (result: KeyTest) =>
    keyId !== 'custom'
      ? results[result](provider.name)
      : result === 'offline'
        ? unansweredByOwn.offline!
        : results[result]('Your custom endpoint')

  async function test() {
    if (testing) return
    const key = typed.trim() ? keyText(typed) : undefined
    if (typed.trim() && !key) return setStatus(badKey)
    // A key that is to be removed is not tested.
    if (!key && entries.removed[keyId]) return setStatus(said('no-key'))
    const mine = ++asked.current
    setTesting(true)
    setStatus('Testing the key...')
    let result: KeyTest
    try {
      result = await window.basira.testKey(keyId, key, server && own.value)
    } catch {
      result = 'error'
    }
    setTesting(false)
    if (mine === asked.current) setStatus(said(result))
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
        <option value="custom">Custom</option>
      </select>
    </div>
  )

  const patient = (
    <label className="check">
      <input
        type="checkbox"
        checked={choice.patient}
        onChange={(event) => onChoice({ patient: event.target.checked })}
      />
      Include the patient's name, ID and birth date in AI requests
    </label>
  )

  const keyKept = list?.memory
    ? 'This computer has no protected key store, so a key is kept only until Basira closes.'
    : 'API keys are encrypted by your operating system.'

  const keyFields = (
    <fieldset>
      <legend>API key{keyId === 'custom' && ' (optional)'}</legend>
      <div className="key">
        <label htmlFor="setting-key">API key:</label>
        <input
          id="setting-key"
          type={shown ? 'text' : 'password'}
          autoComplete="off"
          spellCheck={false}
          placeholder={
            stored
              ? 'A key is stored. Type to replace it.'
              : keyId === 'custom'
                ? 'No key stored for this server'
                : 'Enter your API key'
          }
          value={typed}
          disabled={noServer}
          onChange={(event) => {
            forget()
            onDraft({ ...entries, typed: { ...entries.typed, [keyId]: event.target.value } })
          }}
        />
        <button
          type="button"
          className="button"
          disabled={noServer}
          onClick={() => setShown(!shown)}
        >
          {shown ? 'Hide' : 'Show'}
        </button>
        <div>
          <button
            type="button"
            className="button"
            disabled={noServer}
            aria-disabled={testing}
            onClick={test}
          >
            Test key
          </button>
          {stored && (
            <button
              type="button"
              className="button"
              onClick={() => {
                forget()
                onDraft({
                  ...entries,
                  typed: { ...entries.typed, [keyId]: '' },
                  removed: { ...entries.removed, [keyId]: true },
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
      {keyId === 'custom' && (
        <p className="muted">
          {server
            ? `A key saved here is sent to ${server} and to no other server.`
            : 'Add a custom model first: the key is stored for its server only.'}
        </p>
      )}
    </fieldset>
  )

  if (choice.provider === 'custom')
    return (
      <>
        {choose}
        {keyFields}
        <fieldset>
          <legend>Model</legend>
          <div className="field">
            <label htmlFor="setting-model">Default model:</label>
            <select
              id="setting-model"
              value={own.value}
              onChange={(event) => {
                // A test of another server's key says nothing here.
                forget()
                setShown(false)
                onChoice({ endpoint: event.target.value })
              }}
            >
              {own.options}
            </select>
            <span>Model ID:</span>
            <span className="model-id">{own.modelId}</span>
          </div>
          <p className="muted">
            A server at any https address, or over http one on this PC or in your own network. Add
            its models under Custom models, which &quot;Show advanced settings&quot; shows.
          </p>
        </fieldset>
        <fieldset>
          <legend>Privacy</legend>
          {patient}
          <p className="muted">
            Off by default. The images you analyze or attach, your study context, your chat, what a
            summary is made of and, if the AI chooses the series, the list of series are sent to{' '}
            {own.away
              ? `${own.away} on the internet. They leave this PC.`
              : 'the endpoint saved with your custom model.'}{' '}
            {keyKept}
          </p>
        </fieldset>
      </>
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
              onFocus={localChoices.read}
              onChange={(event) => onChoice({ local: event.target.value })}
            >
              {localChoices.options}
            </select>
            <span>Model ID:</span>
            <span className="model-id">{local}</span>
          </div>
        </fieldset>
        <fieldset>
          <legend>Privacy</legend>
          {patient}
          <p className="muted">Off by default. Nothing of a study leaves this computer.</p>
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
      {keyFields}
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
        {follows && (
          <p className="muted">Basira uses the newest version of the model you choose.</p>
        )}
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
        {patient}
        <p className="muted">
          Off by default. The images you analyze or attach, your study context, your chat, what a
          summary is made of and, if the AI chooses the series, the list of series are sent to{' '}
          {provider.name} under your own API key.{' '}
          {keyKept}
        </p>
      </fieldset>
    </>
  )
}
