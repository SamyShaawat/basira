// What is between the top bar and the status bar: the start page, or the open study.
import { useState } from 'react'
import type { Settings } from '../core/settings'
import { AnalyzeSide } from './AnalyzeSide'
import type { Widths } from './Divider'
import { StartPage } from './StartPage'
import type { useDialogs } from './useDialogs'
import type { useStudyWork } from './useStudyWork'
import type { Account } from './UserMenu'
import { Workspace } from './Workspace'

type Props = ReturnType<typeof useStudyWork> & {
  dialogs: ReturnType<typeof useDialogs>
  settings: Settings
  onChoice: (change: Partial<Settings>) => void
  onTour: () => void
  account: Account
}

export function MainArea(props: Props) {
  const { work, model, page, analyzing, dialogs, settings, onChoice, onTour, account } = props
  const { study, series } = page
  // Of the side panels, for this session.
  const [widths, setWidths] = useState<Widths>({})
  if (!series || page.onStart)
    return (
      <StartPage
        onOpenFolder={page.openFolder}
        onOpenDicomdir={page.openDicomdir}
        onOpenSamples={page.openSamples}
        onShortcuts={() => dialogs.setShowKeys(true)}
        onTour={onTour}
        account={account}
        onReturn={
          series &&
          (() => {
            page.setToImage(true)
            page.setOnStart(false)
          })
        }
      />
    )
  return (
    <Workspace
      studies={page.studies}
      selected={page.selected}
      onSelect={page.setSelected}
      widths={widths}
      setWidths={setWidths}
      series={series}
      settings={settings}
      tool={props.tool}
      onTool={props.setTool}
      measurements={props.measurements}
      onMeasurements={props.setMeasurements}
      goto={analyzing.goto}
      onWent={() => analyzing.setGoto(undefined)}
      onScreenImage={(index, voi) => {
        analyzing.screen.current = { index, voi }
      }}
    >
      <AnalyzeSide
        {...work}
        analyzing={analyzing}
        model={model}
        settings={settings}
        study={study!}
        series={series}
        onChoice={onChoice}
        onSettings={() => dialogs.setShowSettings(true)}
        onLocalModels={() => dialogs.setShowLocal(true)}
      />
    </Workspace>
  )
}
