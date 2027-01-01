// The Custom models tab of the Settings window: models the lists of Basira do not hold.
import { useRef, useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
import { endpoint, endpointChoice, ENDPOINT_EXAMPLE } from '../core/endpoint'
import { MODEL_ID, providers, type ProviderId, type RemoteId } from '../core/providers'
import {
  chosenEndpoint,
  customName,
  defaults,
  hasCustom,
  MAX_CUSTOM,
  type Custom,
  type Settings,
} from '../core/settings'
import { Dialog } from './Dialog'

const providerName = (id: RemoteId) => providers.find((p) => p.id === id)?.name ?? 'Custom'
/** The ids of a provider's first two lines, as examples. */
const examples = (id: ProviderId) =>
  providers
    .find((p) => p.id === id)!
    .models.slice(0, 2)
    .map((line) => line.model)
const openRouterHint = `'${examples('openrouter')[1]}'`

type Values = Pick<Settings, 'custom' | 'models' | 'endpoint'>
type Props = Values & { onChange: (change: Values) => void }

export function CustomModels({ custom, models, endpoint: at, onChange: change }: Props) {
  /** The row in the second window, or 'new'. */
  const [editing, setEditing] = useState<number | 'new'>()
  const tab = useRef<HTMLDivElement>(null)
  /** With an edit of the chosen one the choice of the Custom provider follows it. */
  const onChange = (next: Omit<Values, 'endpoint'>, chosen = at) =>
    change({ ...next, endpoint: chosenEndpoint(next.custom, chosen) })
  const full = custom.length >= MAX_CUSTOM

  /** A chosen default follows an edit; without its model, it is the recommended line again. */
  function choices(old: Custom, next?: Custom) {
    if (old.provider === 'custom' || models[old.provider] !== `=${old.model}`) return models
    const value =
      next?.provider === old.provider ? `=${next.model}` : defaults.models[old.provider]
    return { ...models, [old.provider]: value }
  }

  const follow = (old: Custom, next: Custom) =>
    old.url && next.url && endpointChoice(old.model, old.url) === at
      ? endpointChoice(next.model, next.url)
      : at

  function keep(entry: Custom) {
    if (editing === 'new') onChange({ custom: [...custom, entry], models })
    else
      onChange({
        custom: custom.map((c, at) => (at === editing ? entry : c)),
        models: choices(custom[editing!]!, entry),
      }, follow(custom[editing!]!, entry))
    setEditing(undefined)
  }

  function remove(at: number) {
    flushSync(() =>
      onChange({ custom: custom.filter((_, i) => i !== at), models: choices(custom[at]!) }),
    )
    const buttons = tab.current!.querySelectorAll<HTMLElement>('[data-remove]')
    const next = buttons[at] ?? buttons[at - 1]
    ;(next ?? tab.current!.querySelector<HTMLElement>('.primary')!).focus()
  }

  return (
    <div ref={tab}>
      <p className="muted">
        Add models that are not in the built-in catalog. Each model appears immediately under the
        provider selected here. For OpenRouter, use the full model path (e.g., {openRouterHint}).
      </p>
      {/* Focusable so that the keyboard can scroll it. */}
      <div className="custom-table" tabIndex={0} role="group" aria-label="Custom models">
        <table>
          <thead>
            <tr>
              <th>Display name</th>
              <th>Model ID</th>
              <th>Provider</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {custom.map((c, at) => (
              <tr key={at}>
                <td>{c.name}</td>
                <td>{c.model}</td>
                <td>{providerName(c.provider)}</td>
                <td>
                  <button
                    type="button"
                    className="button"
                    aria-label={`Edit ${c.name}`}
                    onClick={() => setEditing(at)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="button"
                    data-remove
                    aria-label={`Remove ${c.name}`}
                    onClick={() => remove(at)}
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="custom-add">
        {full && <span className="muted">You can add at most {MAX_CUSTOM} custom models.</span>}
        {/* Not `disabled`: it keeps the focus that the second window gives back. */}
        <button
          type="button"
          className="button primary"
          aria-disabled={full}
          onClick={() => full || setEditing('new')}
        >
          Add custom model
        </button>
      </div>
      {editing !== undefined && (
        // Its keys stay here: Escape must not close the Settings window too.
        <div onKeyDown={(event) => event.stopPropagation()}>
          <ModelForm
            old={editing === 'new' ? undefined : custom[editing]}
            others={custom.filter((_, at) => at !== editing)}
            onKeep={keep}
            onClose={() => setEditing(undefined)}
          />
        </div>
      )}
    </div>
  )
}

type Field = 'name' | 'model' | 'url'
type FormProps = {
  /** The entry that is edited; none when one is added. */
  old: Custom | undefined
  others: Custom[]
  onKeep: (entry: Custom) => void
  onClose: () => void
}

function ModelForm({ old, others, onKeep, onClose }: FormProps) {
  const [name, setName] = useState(old?.name ?? '')
  const [model, setModel] = useState(old?.model ?? '')
  const [provider, setProvider] = useState<RemoteId>(old?.provider ?? 'openai')
  const [url, setUrl] = useState(old?.url ?? '')
  const [wrong, setWrong] = useState<{ field: Field; text: string }>()

  function submit(event: FormEvent) {
    event.preventDefault()
    const [display, id] = [customName(name), model.trim()]
    const refuse = (field: Field, text: string) => {
      setWrong({ field, text })
      document.getElementById(`custom-${field}`)!.focus()
    }
    if (!display) return refuse('name', 'Enter a display name of 1 to 100 characters.')
    if (!MODEL_ID.test(id)) {
      const text = 'Enter a model ID of 1 to 128 letters, digits and . _ : / - characters.'
      return refuse('model', text)
    }
    const server = provider === 'custom' ? endpoint(url) : undefined
    if (provider === 'custom' && !server)
      return refuse(
        'url',
        `Enter an https address, or an http address of a server on this PC or in your own network by its number, such as ${ENDPOINT_EXAMPLE}.`,
      )
    if (hasCustom(others, provider, id, server))
      return refuse('model', 'This provider already has a custom model with this ID.')
    onKeep({ provider, name: display, model: id, ...(server && { url: server }) })
  }

  const field = (
    id: Field,
    label: string,
    value: string,
    set: (value: string) => void,
    placeholder: string,
  ) => (
    <div className="field">
      <label htmlFor={`custom-${id}`}>{label}</label>
      <input
        id={`custom-${id}`}
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder}
        value={value}
        aria-invalid={wrong?.field === id}
        aria-describedby={wrong?.field === id ? 'custom-error' : undefined}
        onChange={(event) => {
          set(event.target.value)
          setWrong(undefined)
        }}
      />
      {wrong?.field === id && (
        <p id="custom-error" role="alert">
          {wrong.text}
        </p>
      )}
    </div>
  )

  return (
    <Dialog
      title={old ? 'Edit custom model' : 'Add custom model'}
      onClose={onClose}
      focus="#custom-name"
      actions={
        <>
          <button type="button" className="button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="custom-form" className="button primary">
            {old ? 'Save model' : 'Add model'}
          </button>
        </>
      }
    >
      <form id="custom-form" className="custom-form" onSubmit={submit}>
        <p className="muted">
          Add a custom model by providing its display name and API model ID. For OpenRouter, use
          the full path (e.g., {openRouterHint}).
        </p>
        {field('name', 'Display name:', name, setName, 'e.g., My Custom Model')}
        {field('model', 'Model ID:', model, setModel, `e.g., ${examples('openai')[1]}`)}
        <div className="field">
          <label htmlFor="custom-provider">Provider:</label>
          <select
            id="custom-provider"
            value={provider}
            onChange={(event) => {
              setProvider(event.target.value as RemoteId)
              setWrong(undefined)
            }}
          >
            {providers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
            <option value="custom">Other endpoint</option>
          </select>
        </div>
        {provider === 'custom' &&
          field('url', 'API endpoint:', url, setUrl, ENDPOINT_EXAMPLE)}
        <fieldset>
          <legend>Model ID examples</legend>
          <ul className="muted">
            {providers.map((p) => (
              <li key={p.id}>
                <strong>{p.name}:</strong> {examples(p.id).join(', ')}
              </li>
            ))}
          </ul>
        </fieldset>
      </form>
    </Dialog>
  )
}
