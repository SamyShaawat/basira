// The panel beside the viewer: the choice of the provider and model, a test of it, what to
// analyze and what was found. A cloud provider gets what is analyzed or asked (ADR 0020), and the
// panel says so before anything is sent.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { type Depth, depths, type Scope, scopes } from '../core/analysis'
import { providers, type Models, type RemoteId } from '../core/providers'
import type { Settings } from '../core/settings'
import type { LocalTest, Series } from '../shared/ipc'
import { arrowed } from './arrowed'
import { BurnedIn, PatientSent } from './Dialog'
import { Chat, type ChatProps } from './Chat'
import { AnalysisProgress, Observations } from './Observations'
import { cloudModels, ownModels, useLocalChoices } from './Providers'
import { SummaryProgress, SummaryTab, type SummaryTabProps } from './SummaryTab'
import './summary.css'
import { PlanList, PlanProgress } from './usePlanner'
import { why, type Run } from './useAnalysis'

const tabs = ['Analyze', 'Observations', 'Chat', 'Summary'] as const
export type Tab = (typeof tabs)[number]
const HERE = 'Runs on this PC with Ollama. Images stay on this computer.'
const ASKING = 'Testing the model...'
const TESTING = `${ASKING} The first answer can take minutes while Ollama loads the model.`
const STOPPED = 'The test was stopped.'

/** Where the chosen model runs and what goes there; also the top bar's tooltip. */
export const about = (cloud?: string, hasKey?: boolean, own?: boolean, away?: string) =>
  away
    ? `Images leave this PC and go to ${away}.`
  : own
    ? 'Images are sent to the endpoint saved with your custom model.'
  : !cloud
    ? HERE
    : hasKey
      ? `The images you analyze leave this PC and go to ${cloud} under your own API key.`
      : `Add your ${cloud} API key in Settings before analyzing.`

/** `of` is the cloud provider that was asked: its reasons have no words for another. */
type Test = ({ state: 'testing'; text: string } | LocalTest) & { of?: RemoteId }

const short = (text: string) => {
  const letters = Array.from(text.trim())
  return letters.length > 200 ? `${letters.slice(0, 200).join('')}...` : letters.join('')
}

/** What the test of a model has to say. */
function words(test: Test, name: string, provider?: RemoteId): string {
  if (test.state === 'testing') {
    const waiting = provider ? ASKING : TESTING
    return test.text ? `${waiting}\n${test.text}` : waiting
  }
  if (test.state === 'stopped') return STOPPED
  if (test.state === 'failed') return `The test failed: ${why(test, name, provider)}`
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
  onChoice: (change: Partial<Pick<Settings, 'provider' | 'local' | 'models' | 'endpoint' | 'depth'>>) => void
  tab: Tab
  onTab: (tab: Tab) => void
  scope: Scope
  onScope: (scope: Scope) => void
  /** How many images the choice sends. */
  count: number
  /** Images of the choice that look empty are left out. */
  upTo: boolean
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
  /** The model is choosing the series. */
  planning: boolean
  onStopPlan: () => void
  /** The series the model can choose from. */
  studySeries: Series[]
}

export function AnalyzePanel(props: Props) {
  const { settings, onChoice, models, onModels, hasKey, onSettings, onLocalModels } = props
  const { tab, onTab, scope, onScope, count, upTo, burned } = props
  const { noted, onContext, run, onPick } = props
  const { provider, local, depth } = settings
  const running = run?.state === 'running' || props.planning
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
      : provider === 'custom'
        ? ownModels(settings)
        : cloudModels(provider, settings.models, settings.custom, models)
  const localChoices = useLocalChoices(local)
  const [test, setTest] = useState<Test>()
  // Counts what makes an awaited answer out of date.
  const asked = useRef(0)
  const testing = test?.state === 'testing'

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

  /** The host of the custom model's server, if it is on the internet. */
  const away = cloud && 'away' in cloud ? cloud.away : undefined
  /** The Custom provider has no model yet. */
  const empty = cloud?.value === ''
  // One answer at a time, over every provider.
  const held = !!writing

  async function testModel() {
    if (running || held || empty) return
    const mine = ++asked.current
    const of = cloud?.provider.id
    if (testing) {
      setTest({ state: 'stopped', of })
      return void window.basira.localStopTest()
    }
    setTest({ state: 'testing', text: '', of })
    const result = await window.basira
      .localTest(cloud ? cloud.value : local, of)
      .catch(() => ({ state: 'failed', reason: 'error' }) as const)
    if (mine === asked.current) setTest({ ...result, of })
  }

  /** What the test says, if there was one. */
  // The old one is still there while the panel is first drawn for another choice.
  const outcome =
    test && test.of === cloud?.provider.id ? words(test, local, test.of) : undefined
  // A cloud provider's note keeps its sentence about what is sent under the result.
  const note =
    [outcome, cloud && about(cloud.provider.name, hasKey, cloud.provider.id === 'custom', away)].filter(Boolean).join('\n') || about()

  // These keys move no image.
  const onTabKey = (event: KeyboardEvent) => {
    const to = arrowed(event.key, tabs.indexOf(tab), tabs.length)
    if (to === undefined) return
    event.preventDefault()
    const next = tabs[to]!
    onTab(next)
    document.getElementById(`ai-tab-${next}`)!.focus()
  }

  /** The list of series goes to no cloud provider (ADR 0021). */
  const noPlan = scope === 'ai' && !!cloud
  const images = `${count} ${count === 1 ? 'image' : 'images'}`

  return (
    <aside id="ai-side" className="analyze" aria-label="AI">
      {run?.state === 'running' && <AnalysisProgress run={run} onStop={props.onStop} />}
      {props.planning && <PlanProgress onStop={props.onStopPlan} />}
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
                  <option value="custom">Custom</option>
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
              <p className={cloud && (provider !== 'custom' || away) ? 'note warn' : 'note'}>{note}</p>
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
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
              <p className="hint-text">{scopes[scope].hint}</p>
              {scope === 'ai' && !cloud && <PlanList series={props.studySeries} />}
              {settings.patient && scope !== 'ai' && <PatientSent />}
              {burned && scope !== 'ai' && <BurnedIn />}
              <button type="button" className="context-link" onClick={onContext}>
                {noted ? 'Study context added · Edit' : 'Add study context (optional)'}
              </button>
              <button
                type="button"
                className="start-analysis"
                aria-disabled={running || !!writing || noPlan}
                aria-describedby={held || noPlan ? 'ai-sent' : undefined}
                onClick={() => running || writing || noPlan || props.onStart()}
              >
                Start analysis
              </button>
              <p id="ai-sent" className="sent">
                {held
                  ? `${writing} Start analysis and Test model work when it ends.`
                  : scope === 'ai'
                    ? noPlan
                      ? 'This choice works only with a model on this PC. Choose Ollama as the provider.'
                      : 'The list of series is sent to Ollama on this PC first. You approve the plan before any images are sent.'
                    : `${upTo ? 'Up to ' : ''}${images} will be sent to ${cloud?.provider.name ?? 'Ollama on this PC'}.${settings.measure ? ' Each is sent twice, for approximate sizes.' : ''}`}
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
