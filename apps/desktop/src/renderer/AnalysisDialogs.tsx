// The dialogs around a request to a model: its notes, its summary, and the questions before a
// start.
import type { Settings } from '../core/settings'
import type { Series, Study } from '../shared/ipc'
import { AnalyzeQuestion, ReplaceSummary, StudyContext } from './Dialog'
import { SummaryWindow } from './SummaryWindow'
import { burned } from './useAnalysis'
import { skips, type useAnalyzing, type Work } from './useAnalyzing'
import type { useModelChoice } from './useModelChoice'
import { PlanError, PlanQuestion } from './usePlanner'

type Props = Pick<Work, 'writer' | 'planner'> & {
  analyzing: ReturnType<typeof useAnalyzing>
  to: ReturnType<typeof useModelChoice>['to']
  settings: Settings
  study?: Study
  series?: Series
  /** The question about the study that was just opened is shown. */
  offered: boolean
  /** The question about leaving is open. */
  leaving: boolean
}

/** "6 images", or "Up to 6 images" when some can be skipped. */
const imagesText = (count: number, upTo: boolean) =>
  `${upTo ? 'Up to ' : ''}${count} ${count === 1 ? 'image' : 'images'}`

export function AnalysisDialogs(props: Props) {
  const { writer, planner, analyzing, to, settings, study, series, offered, leaving } = props
  const { scope } = analyzing
  return (
    <>
      {analyzing.showContext && (
        <StudyContext
          context={analyzing.context}
          onSave={(next) => {
            analyzing.setContext(next)
            analyzing.setShowContext(false)
          }}
          onClose={() => analyzing.setShowContext(false)}
        />
      )}
      {writer.shown && writer.summary && (
        <SummaryWindow
          summary={writer.summary}
          onEdit={writer.edit}
          onSaved={writer.saved}
          onClose={writer.close}
        />
      )}
      {/* One question at a time: the one about leaving goes first. */}
      {analyzing.replacing && !leaving && (
        <ReplaceSummary
          onCancel={() => analyzing.setReplacing(false)}
          onReplace={analyzing.writeSummary}
        />
      )}
      {planner.error && <PlanError text={planner.error} onClose={planner.close} />}
      {planner.plan && !leaving && (
        <PlanQuestion
          plan={planner.plan}
          patient={settings.patient}
          images={imagesText(analyzing.plannedImages.length, skips('ai', settings))}
          {...to}
          onClose={planner.close}
          onStart={() => {
            planner.close()
            analyzing.analyze('ai')
            // After the dialog has given the focus back to a button that goes away with its tab.
            setTimeout(() => document.getElementById('ai-tab-Observations')?.focus())
          }}
        />
      )}
      {offered && (
        <AnalyzeQuestion
          images={imagesText(analyzing.count, skips(scope, settings))}
          {...to}
          burned={burned(scope, study!, series!)}
          patient={settings.patient}
          onClose={() => analyzing.setOffer(false)}
          onStart={() => {
            analyzing.setOffer(false)
            analyzing.analyze(scope)
          }}
        />
      )}
    </>
  )
}
