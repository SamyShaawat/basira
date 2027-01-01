// The dialogs that set up a model: Local models, what is missing to use one, and Settings.
import type { Settings as Values } from '../core/settings'
import { ProviderConfiguration } from './Dialog'
import { LocalModels } from './LocalModels'
import { Settings } from './Settings'
import type { Theme } from './theme'
import type { useDialogs } from './useDialogs'

type Props = {
  dialogs: ReturnType<typeof useDialogs>
  settings: Values
  theme: Theme
  onSave: (settings: Values, theme: Theme) => void
  /** A model of Local models is to be used. */
  onUse: (name: string) => void
  /** Why a request was not sent, while the dialog says so. */
  refused?: string
  onCloseRefused: () => void
}

export function SetupDialogs(props: Props) {
  const { dialogs, settings, theme, onSave, onUse, refused, onCloseRefused } = props
  const { showLocal, setShowLocal, showSettings, setShowSettings } = dialogs
  return (
    <>
      {showLocal && (
        <LocalModels
          onUse={(name) => {
            onUse(name)
            setShowLocal(false)
          }}
          onClose={() => setShowLocal(false)}
        />
      )}
      {refused && <ProviderConfiguration text={refused} onClose={onCloseRefused} />}
      {showSettings && (
        <Settings
          settings={settings}
          theme={theme}
          onSave={(next, theme) => {
            onSave(next, theme)
            setShowSettings(false)
          }}
          onClose={() => setShowSettings(false)}
        />
      )}
    </>
  )
}
