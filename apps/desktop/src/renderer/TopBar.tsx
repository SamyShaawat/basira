// The header: the name, the Open menu, the study and the buttons.
import type { Study } from '../shared/ipc'
import { Menu, type Entry, type Open } from './Menu'
import type { Theme } from './theme'
import { type Account, UserMenu } from './UserMenu'
import { tip } from './Tooltip'

type Props = {
  openList: Entry[]
  open: Open
  setOpen: (open: Open) => void
  study?: Study
  /** The open study is the bundled samples. */
  sample: boolean
  modelLabel: string
  modelTip: string
  onModel: () => void
  onTour: () => void
  theme: Theme
  themeLabel: string
  onTheme: () => void
  account: Account
}

export function TopBar({ openList, open, setOpen, study, sample, account, ...buttons }: Props) {
  const { modelLabel, modelTip, onModel, onTour, theme, themeLabel, onTheme } = buttons
  return (
    <header className="topbar">
      <h1>Basira</h1>
      <Menu
        name="Open"
        entries={openList}
        open={open}
        setOpen={setOpen}
        className="button open"
        hint="Open a folder, a DICOMDIR, the sample study or a recent study"
      >
        Open
      </Menu>
      <span className="study">
        {!study
          ? 'No study open'
          : sample
            ? 'Sample study · synthetic CT, X-ray and MRI'
            : study.description || 'Unnamed study'}
      </span>
      <button type="button" className="button model" {...tip(modelTip)} onClick={onModel}>
        {modelLabel}
      </button>
      <button
        type="button"
        className="button tour-button"
        {...tip('Take the interactive tour (F1)')}
        onClick={onTour}
      >
        Tour
      </button>
      <button
        type="button"
        className="button theme"
        {...tip(`Switch to the ${theme === 'dark' ? 'light' : 'dark'} appearance (Ctrl+Shift+L)`)}
        onClick={onTheme}
      >
        {themeLabel}
      </button>
      <UserMenu {...account} open={open} setOpen={setOpen} />
    </header>
  )
}
