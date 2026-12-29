// The panel beside the viewer: the choice of the provider and model, a test of it, what to
// analyze and what was found. A cloud provider can be chosen, but nothing of a study goes to one
// (ADR 0019): its test is the key test, and a start of an analysis says why nothing starts.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { type Depth, depths, type Scope, scopes } from '../core/analysis'
import { catalogue } from '../core/local-models'
import { providers, type Models } from '../core/providers'
import type { Settings } from '../core/settings'
import type { KeyTest, LocalTest } from '../shared/ipc'
import { arrowed } from './arrowed'
import { Chat, type ChatProps } from './Chat'
import { unanswered } from './LocalModels'
import { AnalysisProgress, Observations } from './Observations'
import { cloudModels, results, useLocalChoices } from './Providers'
import { SummaryProgress, SummaryTab, type SummaryTabProps } from './SummaryTab'
import './summary.css'
import type { Run } from './useAnalysis'

const tabs = ['Analyze', 'Observations', 'Chat', 'Summary'] as const
export type Tab = (typeof tabs)[number]
const HERE = 'Runs on this PC with Ollama. Images stay on this computer.'
const TESTING = 'Testing the model... The first answer can take minutes while Ollama loads the model.'
const STOPPED = 'The test was stopped.'

/** Where the chosen model runs and what goes there; also the top bar's tooltip. */
export const about = (cloud?: string) =>
  cloud ? `Basira sends no study data to ${cloud}. To analyze images, choose Ollama.` : HERE

type LocalState = { state: 'testing'; text: string } | LocalTest
const needsKey = (name: string) => `Please configure your ${name} API key in Settings.`

/** What a start of an analysis with a cloud provider says. The first is until sending is built. */
export const cloudRefusal = (name: string, hasKey: boolean) =>
  hasKey
    ? `Analysis with ${name} is not built yet. Choose Ollama to run a model on this PC.`
    : needsKey(name)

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
      ? `The test failed: ${needsKey(name)}`
      : results[result](name)

/** What the test of a model on this PC has to say. */
function words(test: LocalState, name: string): string {
  if (test.state === 'testing') return test.text ? `${TESTING}\n${test.text}` : TESTING
  if (test.state === 'stopped') return STOPPED
  if (test.state === 'failed') {
    return `The test failed: ${unanswered(test.reason, name)}`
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
  onChoice: (change: Partial<Pick<Settings, 'provider' | 'local' | 'models' | 'depth'>>) => void
  tab: Tab
  onTab: (tab: Tab) => void
  scope: Scope
  onScope: (scope: Scope) => void
  /** How many images the choice sends. */
  count: number
  /** A picture of the choice may have text drawn into it. */
  burned: boolean
  /** Study context was added. */
  noted: boolean
  onContext: () => void
  onStart: () => void
  onStop: () => void
  run: Run | undefined
  onPick: (index: number) => void
  /** The exact model of each cloud line, as far as main knows. */
  models: Models | undefined
  onModels: () => void
  /** The chosen cloud provider has a stored key. */
  hasKey: boolean
  onSettings: () => void
  onLocalModels: () => void
  chat: ChatProps
  summary: SummaryTabProps
  onStopSummary: () => void
}

export function AnalyzePanel(props: Props) {
  const { settings, onChoice, models, onModels, hasKey, onSettings, onLocalModels } = props
  const { tab, onTab, scope, onScope, count, burned, noted, onContext, run, onPick } = props
  const { provider, local, depth } = settings
  const running = run?.state === 'running'
  const answering = props.chat.chat.running
  const summarizing = props.summary.running
  /** What holds Start analysis and Test model back. */
  const writing = answering
    ? 'An answer is being written in Chat.'
    : summarizing
      ? 'A summary is being written.'
      : undefined
  const found = run?.observations.length
  const cloud =
    provider === 'ollama'
      ? undefined
      : cloudModels(provider, settings.models, settings.custom, models)
  const localChoices = useLocalChoices(local)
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

  // One answer at a time on this PC; the key test of a cloud provider is not held up.
  const held = !cloud && !!writing

  async function testModel() {
    if (checking || running || held) return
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

  // These keys move no image.
  const onTabKey = (event: KeyboardEvent) => {
    const to = arrowed(event.key, tabs.indexOf(tab), tabs.length)
    if (to === undefined) return
    event.preventDefault()
    const next = tabs[to]!
    onTab(next)
    document.getElementById(`ai-tab-${next}`)!.focus()
  }

  const images = `${count} ${count === 1 ? 'image' : 'images'}`

  return (
    <aside id="ai-side" className="analyze" aria-label="AI">
      {running && <AnalysisProgress run={run} onStop={props.onStop} />}
      {summarizing && <SummaryProgress onStop={props.onStopSummary} />}
      <div role="tablist" aria-label="AI" onKeyDown={onTabKey}>
        {tabs.map((title) => (
          <button
            key={title}
            id={`ai-tab-${title}`}
            type="button"
            role="tab"
            aria-selected={title === tab}
            aria-controls={title === tab ? 'ai-panel' : undefined}
            tabIndex={title === tab ? 0 : -1}
            onClick={() => onTab(title)}
          >
            {title === 'Observations' && found ? `Observations (${found})` : title}
          </button>
        ))}
      </div>
      <div id="ai-panel" role="tabpanel" aria-labelledby={`ai-tab-${tab}`}>
        {tab === 'Observations' ? (
          <Observations run={run} onPick={onPick} onLocalModels={onLocalModels} />
        ) : tab === 'Summary' ? (
          <SummaryTab {...props.summary} />
        ) : tab === 'Chat' ? (
          <Chat
            {...props.chat}
            cloud={cloud?.provider.name}
            blocked={
              running
                ? 'An analysis is running. Send works when it ends.'
                : summarizing
                  ? 'A summary is being written. Send works when it ends.'
                  : testing
                    ? 'The model is being tested. Send works when the test ends.'
                  : undefined
            }
          />
        ) : (
          <>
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
                    disabled={running}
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
                  aria-disabled={checking || running || held}
                  aria-describedby={held ? 'ai-sent' : undefined}
                  onClick={(event) => event.detail > 1 || void testModel()}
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
            <section aria-labelledby="ai-what">
              <h2 id="ai-what">2. Choose what to analyze</h2>
              <select
                aria-labelledby="ai-what"
                value={scope}
                disabled={running}
                onChange={(event) => onScope(event.target.value as Scope)}
              >
                {Object.entries(scopes).map(([id, { name }]) => (
                  <option key={id} value={id} disabled={id === 'ai'}>
                    {name}
                  </option>
                ))}
              </select>
              <p className="hint-text">{scopes[scope].hint}</p>
              {!cloud && burned && (
                <p className="burned">
                  These images may have text drawn into them, such as a name. It is part of the picture
                  that is sent.
                </p>
              )}
              <button type="button" className="context-link" onClick={onContext}>
                {noted ? 'Study context added · Edit' : 'Add study context (optional)'}
              </button>
              <button
                type="button"
                className="start-analysis"
                aria-disabled={running || !!writing}
                aria-describedby={held ? 'ai-sent' : undefined}
                onClick={() => running || writing || props.onStart()}
              >
                Start analysis
              </button>
              <p id="ai-sent" className="sent">
                {cloud
                  ? `No images will be sent to ${cloud.provider.name}. To analyze images, choose Ollama.`
                  : held
                    ? `${writing} Start analysis and Test model work when it ends.`
                    : `${images} will be sent to Ollama on this PC.`}
              </p>
            </section>
            <p className="disclaimer">
              Educational use only. AI output can be wrong and is not a diagnosis.
            </p>
          </>
        )}
      </div>
    </aside>
  )
}
