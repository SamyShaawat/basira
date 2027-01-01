// The entries of the menus. An entry without `run` is shown greyed: what is not possible now is
// left out of `Possible`.
import { type Scope, scopes } from '../core/analysis'
import type { RecentEntry } from '../shared/ipc'
import type { HelpPage } from './Help'
import type { Entry } from './Menu'

export type Possible = {
  openFolder: () => void
  openDicomdir: () => void
  openSamples: () => void
  openRecent: (id: string) => void
  recents: RecentEntry[]
  clearRecent: () => void
  closeStudy?: () => void
  settings: () => void
  exit: () => void
  themeLabel: string
  toggleTheme: () => void
  startPage?: () => void
  /** The scope chosen in the panel, which "Start analysis" takes. */
  scope: Scope
  analyze?: (scope: Scope) => void
  stop?: () => void
  addContext?: () => void
  createSummary?: () => void
  tour: () => void
  welcome: () => void
  help: (page: HelpPage) => void
  shortcuts: () => void
}

/** The menus of the menu bar, and the list of the Open button. */
export function buildMenus(can: Possible) {
  const { analyze, recents } = can
  const openEntries: Entry[] = [
    { label: 'Open folder...', keys: 'Ctrl+O', run: can.openFolder },
    { label: 'Open DICOMDIR...', keys: 'Ctrl+Shift+O', run: can.openDicomdir },
    { label: 'Open sample study', run: can.openSamples },
  ]
  const recent: Entry = {
    label: 'Open recent',
    sub: recents.length
      ? [
          ...recents.map(({ id, name }) => ({ id, label: name, run: () => can.openRecent(id) })),
          '-',
          { label: 'Clear list', run: can.clearRecent },
        ]
      : [],
  }
  const openList: Entry[] = [...openEntries, '-', recent]

  const menus: Record<string, Entry[]> = {
    File: [
      ...openEntries,
      recent,
      '-',
      { label: 'Close study', keys: 'Ctrl+W', run: can.closeStudy },
      '-',
      { label: 'Settings...', keys: 'Ctrl+,', run: can.settings },
      '-',
      { label: 'Exit', keys: 'Ctrl+Q', run: can.exit },
    ],
    View: [
      { label: can.themeLabel, keys: 'Ctrl+Shift+L', run: can.toggleTheme },
      { label: 'Start page', run: can.startPage },
    ],
    Analyze: [
      { label: 'Start analysis', keys: 'Ctrl+Enter', run: analyze && (() => analyze(can.scope)) },
      '-',
      ...(['image', 'sample', 'series', 'study'] as const).map((id) => ({
        label: scopes[id].menu,
        run: analyze && (() => analyze(id)),
      })),
      { label: scopes.ai.menu, run: analyze && (() => analyze('ai')) },
      '-',
      { label: 'Stop analysis', keys: 'Ctrl+.', run: can.stop },
      '-',
      { label: 'Add study context...', run: can.addContext },
      { label: 'Create summary', keys: 'Ctrl+Shift+S', run: can.createSummary },
    ],
    Help: [
      { label: 'Interactive tour', keys: 'F1', run: can.tour },
      { label: 'Welcome and tutorial...', run: can.welcome },
      { label: "What's new", run: () => can.help('new') },
      { label: 'Open sample study', run: can.openSamples },
      { label: 'Keyboard shortcuts', keys: 'Ctrl+/', run: can.shortcuts },
      '-',
      { label: 'About and terms', run: () => can.help('about') },
    ],
  }
  return { menus, openList }
}
