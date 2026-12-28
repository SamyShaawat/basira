// The panel beside the viewer: the choice of the provider and model, and a test of it. A cloud
// provider can be chosen, but nothing of a study goes to one (ADR 0019): its test is the key test.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { catalogue } from '../core/local-models'
import { providers, type Models } from '../core/providers'
import type { Settings } from '../core/settings'
import type { KeyTest, LocalTest } from '../shared/ipc'
import { refusals } from './LocalModels'
import { cloudModels, results } from './Providers'

/** Only the first works; the others come with their slices. */
const tabs = ['Analyze', 'Observations', 'Chat', 'Summary']
const HERE = 'Runs on this PC with Ollama. Images stay on this computer.'
const TESTING = 'Testing the model... The first answer can take minutes while Ollama loads the model.'
const STOPPED = 'The test was stopped.'

/** Where the chosen model runs and what goes there; also the top bar's tooltip. */
export const about = (cloud?: string) =>
  cloud ? `Basira sends no study data to ${cloud}. To analyze images, choose Ollama.` : HERE

type LocalState = { state: 'testing'; text: string } | LocalTest
/** `key` is the key test of a cloud provider, without a result while it runs. */
type Test = LocalState | { state: 'key'; result?: KeyTest }

const short = (text: string) => {
  const letters = Array.from(text.trim())
  return letters.length > 200 ? `${letters.slice(0, 200).join('')}...` : letters.join('')
}

/** What the test of a cloud provider's key has to say. */
const keyWords = (result: KeyTest | undefined, name: string) =>
  !result
    ? 'Testing the key...'
    : result === 'no-key'
      ? `The test failed: Please configure your ${name} API key in Settings.`
      : results[result](name)

/** What the test of a model on this PC has to say. */
function words(test: LocalState, name: string): string {
  if (test.state === 'testing') return test.text ? `${TESTING}\n${test.text}` : TESTING
  if (test.state === 'stopped') return STOPPED
  if (test.state === 'failed') {
    const why =
      test.reason === 'missing'
        ? `${name} is not installed. Open Local models to download it.`
        : test.reason === 'error'
          ? `Ollama could not answer with ${name}. Try again.`
          : refusals[test.reason](name)
    return `The test failed: ${why}`
  }
  const reply = short(test.text)
  return (
    `The model works (${test.seconds.toFixed(1)} s). ` +
    (reply ? `It replied: ${reply}` : 'It replied with no text.') +
    (test.cut ? ' The reply was cut off.' : '')
  )
}

type Props = {
  settings: Settings
  /** Stored at once. */
  onChoice: (change: Partial<Pick<Settings, 'provider' | 'local' | 'models'>>) => void
  /** The exact model of each cloud line, as far as main knows. */
  models: Models | undefined
  onModels: () => void
  /** The chosen cloud provider has a stored key. */
  hasKey: boolean
  onSettings: () => void
  onLocalModels: () => void
}

export function AnalyzePanel(props: Props) {
  const { settings, onChoice, models, onModels, hasKey, onSettings, onLocalModels } = props
  const { provider, local } = settings
  const cloud =
    provider === 'ollama'
      ? undefined
      : cloudModels(provider, settings.models, settings.custom, models)
  const [test, setTest] = useState<Test>()
  // Counts what makes an awaited answer out of date.
  const asked = useRef(0)
  const testing = test?.state === 'testing'
  const checking = test?.state === 'key' && !test.result
  const name = catalogue.find(({ id }) => id === local)?.name ?? local

  useEffect(
    () =>
      window.basira.onLocalTestText((text) =>
        setTest((now) => (now?.state === 'testing' ? { ...now, text } : now)),
      ),
    [],
  )
  // Another provider, model or key, or no study: a test is stopped and its result dropped.
  useEffect(
    () => () => {
      asked.current++
      setTest(undefined)
      void window.basira.localStopTest()
    },
    [provider, cloud ? cloud.value : local, hasKey],
  )

  async function run() {
    if (checking) return
    const mine = ++asked.current
    if (testing) {
      setTest({ state: 'stopped' })
      return void window.basira.localStopTest()
    }
    if (provider === 'ollama') {
      setTest({ state: 'testing', text: '' })
      const result = await window.basira
        .localTest(local)
        .catch(() => ({ state: 'failed', reason: 'error' }) as const)
      if (mine === asked.current) setTest(result)
    } else {
      // No prompt goes to a cloud provider: the stored key is tested, as in Settings.
      setTest({ state: 'key' })
      const result = await window.basira.testKey(provider).catch(() => 'error' as const)
      if (mine === asked.current) setTest({ state: 'key', result })
    }
  }

  /** What the test says, if there was one. */
  const outcome =
    test &&
    (test.state === 'key'
      ? keyWords(test.result, cloud?.provider.name ?? '')
      : words(test, name))
  // A cloud provider's note keeps its sentence about study data under the result.
  const note = [outcome, cloud && about(cloud.provider.name)].filter(Boolean).join('\n') || about()

  // The greyed tabs are not reached, so these keys stay where they are and move no image.
  const onTabKey = (event: KeyboardEvent) => {
    if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) event.preventDefault()
  }

  return (
    <aside className="analyze" aria-label="AI">
      <div role="tablist" aria-label="AI" onKeyDown={onTabKey}>
        {tabs.map((title, index) => (
          <button
            key={title}
            id={`ai-tab-${title}`}
            type="button"
            role="tab"
            aria-selected={!index}
            aria-disabled={!!index}
            aria-controls={index ? undefined : 'ai-panel'}
            tabIndex={index ? -1 : 0}
          >
            {title}
          </button>
        ))}
      </div>
      <div id="ai-panel" role="tabpanel" aria-labelledby="ai-tab-Analyze">
        <section aria-labelledby="ai-model">
          <h2 id="ai-model">1. Choose an AI model</h2>
          <div className="field">
            <label htmlFor="ai-provider">Provider</label>
            <select
              id="ai-provider"
              value={provider}
              onChange={(event) =>
                onChoice({ provider: event.target.value as Settings['provider'] })
              }
            >
              {providers.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
              <option value="ollama">Ollama</option>
            </select>
            <label htmlFor="ai-model-id">Model</label>
            {cloud ? (
              <select
                key="cloud"
                id="ai-model-id"
                value={cloud.value}
                // A key saved a moment ago may have brought newer names since.
                onFocus={onModels}
                onChange={(event) =>
                  onChoice({
                    models: { ...settings.models, [cloud.provider.id]: event.target.value },
                  })
                }
              >
                {cloud.options}
              </select>
            ) : (
              <select
                key="local"
                id="ai-model-id"
                value={local}
                onChange={(event) => onChoice({ local: event.target.value })}
              >
                {catalogue.map(({ id, name, size }) => (
                  <option key={id} value={id}>
                    {name} ({size})
                  </option>
                ))}
                {!catalogue.some(({ id }) => id === local) && <option value={local}>{local}</option>}
              </select>
            )}
          </div>
          <p className={cloud ? 'note warn' : 'note'}>{note}</p>
          {/* The start and the end, not each piece of the answer. */}
          <p className="announce" aria-live="polite">
            {testing ? TESTING : outcome}
          </p>
          <div className="links">
            <button type="button" onClick={onSettings}>
              API keys and models...
            </button>
            {/* One button, so that the focus stays while what it does changes. */}
            <button
              type="button"
              // The second click of a double click must not stop what the first began.
              aria-disabled={checking}
              onClick={(event) => event.detail > 1 || void run()}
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
        <p className="disclaimer">
          Educational use only. AI output can be wrong and is not a diagnosis.
        </p>
      </div>
    </aside>
  )
}
