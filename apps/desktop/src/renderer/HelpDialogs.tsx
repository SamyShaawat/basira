// The dialogs of help: the shortcuts, the welcome and the help pages.
import { Help } from './Help'
import { Shortcuts } from './Shortcuts'
import type { useDialogs } from './useDialogs'
import { Welcome } from './Welcome'

type Props = {
  dialogs: ReturnType<typeof useDialogs>
  /** The welcome was told to stay away at start. */
  never: boolean
  onNever: (never: boolean) => void
  onTour: () => void
  onSamples: () => void
}

export function HelpDialogs({ dialogs, never, onNever, onTour, onSamples }: Props) {
  const { showKeys, setShowKeys, welcome, setWelcome, help, setHelp } = dialogs
  return (
    <>
      {showKeys && <Shortcuts onClose={() => setShowKeys(false)} />}
      {welcome && (
        <Welcome
          never={never}
          onClose={(next, then) => {
            if (next !== never) onNever(next)
            setWelcome(false)
            if (then === 'tour') onTour()
            if (then === 'samples') onSamples()
          }}
        />
      )}
      {help && <Help page={help} onClose={() => setHelp(undefined)} />}
    </>
  )
}
