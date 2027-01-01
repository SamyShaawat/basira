// Which dialogs of the page are open that no study or request brings up.
import { useState } from 'react'
import type { HelpPage } from './Help'

const reloaded = () =>
  performance.getEntriesByType('navigation').some((entry) => (entry as PerformanceNavigationTiming).type === 'reload')

export function useDialogs(toured: boolean) {
  const [showSettings, setShowSettings] = useState(false)
  const [showLocal, setShowLocal] = useState(false)
  const [showKeys, setShowKeys] = useState(false)
  const [help, setHelp] = useState<HelpPage>()
  // Once at each start: not again when the page is only reloaded.
  const [welcome, setWelcome] = useState(() => !toured && !reloaded())
  return {
    showSettings,
    setShowSettings,
    showLocal,
    setShowLocal,
    showKeys,
    setShowKeys,
    help,
    setHelp,
    welcome,
    setWelcome,
  }
}
