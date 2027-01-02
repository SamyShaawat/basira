// The menu bar and the top bar, and the menu that is open in either.
import { useContext, useState } from 'react'
import type { Open } from './Menu'
import { MenuBar } from './MenuBar'
import { buildMenus } from './menus'
import type { Theme } from './theme'
import { TopBar } from './TopBar'
import type { useDialogs } from './useDialogs'
import { Locked } from './useModal'
import type { useStudyWork } from './useStudyWork'
import type { Account } from './UserMenu'

type Props = ReturnType<typeof useStudyWork> & {
  dialogs: ReturnType<typeof useDialogs>
  theme: Theme
  toggleTheme: () => void
  onTour: () => void
  account: Account
}

export function Bars(props: Props) {
  const { work, model, page, analyzing, dialogs, theme, toggleTheme, onTour, account } = props
  const [open, setOpen] = useState<Open>(null)
  // Open menus close at the lock.
  if (useContext(Locked) && open) setOpen(null)
  const { analysis, planner } = work
  const { series, onStart } = page
  const themeLabel = theme === 'dark' ? 'Light mode' : 'Dark mode'
  const openSettings = () => dialogs.setShowSettings(true)
  const { menus, openList } = buildMenus({
    openFolder: page.openFolder,
    openDicomdir: page.openDicomdir,
    openSamples: page.openSamples,
    openRecent: page.openRecent,
    recents: page.recents,
    clearRecent: page.clearRecent,
    closeStudy: series && page.closeStudy,
    settings: openSettings,
    exit: () => void window.basira.exit(),
    themeLabel,
    toggleTheme,
    startPage: series && (() => page.setOnStart(true)),
    scope: analyzing.scope,
    analyze: analyzing.canAnalyze ? analyzing.analyze : undefined,
    stop: analysis.run?.state === 'running' ? analysis.stop : planner.running ? planner.stop : undefined,
    addContext: series && !onStart ? () => analyzing.setShowContext(true) : undefined,
    createSummary: analyzing.canSummarize ? analyzing.createSummary : undefined,
    tour: onTour,
    welcome: () => dialogs.setWelcome(true),
    help: dialogs.setHelp,
    shortcuts: () => dialogs.setShowKeys(true),
  })
  return (
    <>
      <MenuBar menus={menus} open={open} setOpen={setOpen} />
      <TopBar
        openList={openList}
        open={open}
        setOpen={setOpen}
        study={page.study}
        sample={page.sample}
        modelLabel={model.modelLabel}
        modelTip={model.modelTip}
        onModel={openSettings}
        onTour={onTour}
        theme={theme}
        themeLabel={themeLabel}
        onTheme={toggleTheme}
        account={account}
      />
    </>
  )
}
