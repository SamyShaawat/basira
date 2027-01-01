// The panel beside the viewer: the choice of the provider and model, a test of it, what to
// analyze and what was found. A cloud provider gets what is analyzed or asked (ADR 0020), and the
// panel says so before anything is sent.
import type { Models } from '../core/providers'
import type { Settings } from '../core/settings'
import { AiTabs, type Tab } from './AiTabs'
import { Chat, type ChatProps } from './Chat'
import { useLocalChoices } from './modelChoices'
import { type Choice, type CloudChoice, ModelSection } from './ModelSection'
import { AnalysisProgress, Observations } from './Observations'
import { cloudModels, ownModels } from './providerModels'
import { type ScopeProps, ScopeSection } from './ScopeSection'
import { SummaryProgress, SummaryTab, type SummaryTabProps } from './SummaryTab'
import './summary.css'
import { PlanProgress } from './usePlanner'
import type { Run } from './useAnalysis'
import { useModelTest } from './useModelTest'

export type { Tab }
const HERE = 'Runs on this PC with Ollama. Images stay on this computer.'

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

type Props = ScopeProps & {
  settings: Settings
  /** Stored at once. */
  onChoice: (change: Choice) => void
  tab: Tab
  onTab: (tab: Tab) => void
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
}

export function AnalyzePanel(props: Props) {
  const { settings, onChoice, models, onModels, hasKey, onSettings, onLocalModels } = props
  const { tab, onTab, run, onPick } = props
  const { provider, local } = settings
  const running = run?.state === 'running' || props.planning
  const answering = props.chat.chat.running
  const summarizing = props.summary.running
  const writing = writingNow(answering, summarizing)
  const found = run?.observations.length
  const cloud = chosenModels(settings, models)
  const localChoices = useLocalChoices(local)
  /** The host of the custom model's server, if it is on the internet. */
  const away = cloud && 'away' in cloud ? cloud.away : undefined
  // One answer at a time, over every provider.
  const held = !!writing
  const test = useModelTest(
    provider,
    cloud ? cloud.value : local,
    cloud?.provider.id,
    local,
    hasKey,
  )

  const note = noteOf(test.outcome, cloud, hasKey, away)

  return (
    <aside id="ai-side" className="analyze" aria-label="AI">
      {run?.state === 'running' && <AnalysisProgress run={run} onStop={props.onStop} />}
      {props.planning && <PlanProgress onStop={props.onStopPlan} />}
      {summarizing && <SummaryProgress onStop={props.onStopSummary} />}
      <AiTabs tab={tab} onTab={onTab} found={found} />
      <div id="ai-panel" role="tabpanel" aria-labelledby={`ai-tab-${tab}`}>
        {tab === 'Observations' ? (
          <Observations run={run} onPick={onPick} onLocalModels={onLocalModels} />
        ) : tab === 'Summary' ? (
          <SummaryTab {...props.summary} />
        ) : tab === 'Chat' ? (
          <Chat
            {...props.chat}
            cloud={cloud?.provider.name}
            blocked={blocked(running, summarizing, test.testing)}
          />
        ) : (
          <>
            <ModelSection
              settings={settings}
              onChoice={onChoice}
              cloud={cloud}
              localChoices={localChoices}
              test={test}
              note={note}
              warn={!!cloud && (provider !== 'custom' || !!away)}
              running={running}
              held={held}
              onModels={onModels}
              onSettings={onSettings}
              onLocalModels={onLocalModels}
            />
            <ScopeSection
              {...props}
              to={cloud?.provider}
              away={away}
              patient={settings.patient}
              measure={settings.measure}
              running={running}
              writing={writing}
            />
            <p className="disclaimer">
              Educational use only. AI output can be wrong and is not a diagnosis.
            </p>
          </>
        )}
      </div>
    </aside>
  )
}

/** The models of the chosen provider; none for Ollama. */
function chosenModels(settings: Settings, models: Models | undefined): CloudChoice {
  const { provider } = settings
  if (provider === 'ollama') return
  if (provider === 'custom') return ownModels(settings)
  return cloudModels(provider, settings.models, settings.custom, models)
}

/** What holds Start analysis and Test model back. */
function writingNow(answering: boolean, summarizing: boolean): string | undefined {
  if (answering) return 'An answer is being written in Chat.'
  if (summarizing) return 'A summary is being written.'
  return undefined
}

// A cloud provider's note keeps its sentence about what is sent under the result.
function noteOf(
  outcome: string | undefined,
  cloud: CloudChoice,
  hasKey: boolean,
  away: string | undefined,
) {
  const sent = cloud && about(cloud.provider.name, hasKey, cloud.provider.id === 'custom', away)
  return [outcome, sent].filter(Boolean).join('\n') || about()
}

/** Why Send waits in Chat, if it does. */
function blocked(running: boolean, summarizing: boolean, testing: boolean): string | undefined {
  if (running) return 'An analysis is running. Send works when it ends.'
  if (summarizing) return 'A summary is being written. Send works when it ends.'
  if (testing) return 'The model is being tested. Send works when the test ends.'
  return undefined
}
