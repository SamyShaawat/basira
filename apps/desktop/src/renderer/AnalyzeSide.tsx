// The Analyze panel of the page: what it shows of the runs, and where the focus goes after its
// buttons.
import type { ComponentProps } from 'react'
import type { Settings } from '../core/settings'
import type { Series, Study } from '../shared/ipc'
import { AnalyzePanel } from './AnalyzePanel'
import { burned } from './useAnalysis'
import { skips, type useAnalyzing, type Work } from './useAnalyzing'
import type { useModelChoice } from './useModelChoice'

type Props = Work & {
  analyzing: ReturnType<typeof useAnalyzing>
  model: ReturnType<typeof useModelChoice>
  settings: Settings
  study: Study
  series: Series
} & Pick<ComponentProps<typeof AnalyzePanel>, 'onChoice' | 'onSettings' | 'onLocalModels'>

const focusTab = (name: string) => document.getElementById(`ai-tab-${name}`)!.focus()

export function AnalyzeSide(props: Props) {
  const { analysis, chat, writer, planner, analyzing, model, settings, study, series } = props
  const { scope, tab } = analyzing
  /** The button that was pressed goes away with what it stopped. */
  const stopped = (stop: () => void) => () => {
    stop()
    focusTab(tab)
  }
  return (
    <AnalyzePanel
      settings={settings}
      onChoice={props.onChoice}
      models={model.models}
      onModels={model.readModels}
      hasKey={model.hasKey}
      onSettings={props.onSettings}
      onLocalModels={props.onLocalModels}
      tab={tab}
      onTab={analyzing.setTab}
      scope={scope}
      onScope={analyzing.setScope}
      count={analyzing.count}
      upTo={skips(scope, settings)}
      burned={burned(scope, study, series)}
      noted={!!analyzing.context}
      onContext={() => analyzing.setShowContext(true)}
      onStart={() => {
        // The button goes away with its tab.
        if (analyzing.analyze(scope)) focusTab('Observations')
      }}
      onStop={stopped(analysis.stop)}
      run={analysis.run}
      onPick={analyzing.pick}
      chat={{ chat, patient: settings.patient, burned: !!series.burned, onSend: analyzing.sendQuestion }}
      summary={{
        hint: analyzing.noSummary,
        running: writer.running,
        exists: !!writer.summary,
        error: writer.error,
        onCreate: analyzing.createSummary,
        onOpen: writer.open,
        patient: settings.patient,
      }}
      planning={planner.running}
      studySeries={study.series}
      onStopPlan={stopped(planner.stop)}
      onStopSummary={stopped(writer.stop)}
    />
  )
}
