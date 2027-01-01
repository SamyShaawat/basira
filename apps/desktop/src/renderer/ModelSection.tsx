// Step 1 of the panel: the provider, the model and the depth, what the choice means, and its test.
import { type Depth, depths } from '../core/analysis'
import type { Settings } from '../core/settings'
import { modelOptions, providerOptions, type useLocalChoices } from './modelChoices'
import type { cloudModels, ownModels } from './providerModels'
import { ASKING, TESTING, type useModelTest } from './useModelTest'

export type Choice = Partial<
  Pick<Settings, 'provider' | 'local' | 'models' | 'endpoint' | 'depth'>
>

/** The models of the chosen provider; none for Ollama. */
export type CloudChoice = ReturnType<typeof cloudModels> | ReturnType<typeof ownModels> | undefined

type Props = {
  settings: Settings
  onChoice: (change: Choice) => void
  cloud: CloudChoice
  localChoices: ReturnType<typeof useLocalChoices>
  test: ReturnType<typeof useModelTest>
  /** What the choice means for where the images go, under the result of a test. */
  note: string
  /** The note is about images that leave this PC. */
  warn: boolean
  running: boolean
  /** An answer or a summary is being written. */
  held: boolean
  onModels: () => void
  onSettings: () => void
  onLocalModels: () => void
}

export function ModelSection(props: Props) {
  const { settings, onChoice, cloud, localChoices, note, warn, running, held } = props
  const { onModels, onSettings, onLocalModels } = props
  const { provider, local, depth } = settings
  const { testing, outcome, toggle } = props.test
  /** The Custom provider has no model yet. */
  const empty = cloud?.value === ''
  return (
    <section aria-labelledby="ai-model">
      <h2 id="ai-model">1. Choose an AI model</h2>
      <div className="field">
        <label htmlFor="ai-provider">Provider</label>
        <select
          id="ai-provider"
          value={provider}
          disabled={running}
          onChange={(event) =>
            onChoice({ provider: event.target.value as Settings['provider'] })
          }
        >
          {providerOptions}
        </select>
        <label htmlFor="ai-model-id">Model</label>
        {cloud ? (
          <select
            key="cloud"
            id="ai-model-id"
            value={cloud.value}
            disabled={running}
            // A key saved a moment ago may have brought newer names since.
            onFocus={onModels}
            onChange={(event) =>
              onChoice(
                cloud.provider.id === 'custom'
                  ? { endpoint: event.target.value }
                  : { models: { ...settings.models, [cloud.provider.id]: event.target.value } },
              )
            }
          >
            {modelOptions(cloud.groups)}
          </select>
        ) : (
          <select
            key="local"
            id="ai-model-id"
            value={local}
            disabled={running}
            onFocus={localChoices.read}
            onChange={(event) => onChoice({ local: event.target.value })}
          >
            {localChoices.options}
          </select>
        )}
        <label htmlFor="ai-depth">Depth</label>
        <select
          id="ai-depth"
          value={depth}
          disabled={running}
          onChange={(event) => onChoice({ depth: event.target.value as Depth })}
        >
          {Object.entries(depths).map(([id, { name }]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </div>
      <p className={warn ? 'note warn' : 'note'}>{note}</p>
      {/* The start and the end, not each piece of the answer. */}
      <p className="announce" aria-live="polite">
        {testing ? (cloud ? ASKING : TESTING) : outcome}
      </p>
      <div className="links">
        <button type="button" onClick={onSettings}>
          API keys and models...
        </button>
        {/* One button, so that the focus stays while what it does changes. */}
        <button
          type="button"
          // The second click of a double click must not stop what the first began.
          aria-disabled={running || held || empty}
          aria-describedby={held ? 'ai-sent' : undefined}
          onClick={(event) => event.detail > 1 || running || held || empty || void toggle()}
        >
          {testing ? 'Stop test' : 'Test model'}
        </button>
        {!cloud && (
          <button type="button" onClick={onLocalModels}>
            Local models...
          </button>
        )}
      </div>
    </section>
  )
}
