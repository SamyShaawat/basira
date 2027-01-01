import { useState } from 'react'
import { BannerArt } from './BannerArt'
import { Dialog } from './Dialog'
import './help.css'
import { NOTICE } from './notice'

type Props = {
  /** It was told to stay away at start. */
  never: boolean
  /** Closed in any way, with the box as it stands and what is to follow. */
  onClose: (never: boolean, then?: 'tour' | 'samples') => void
}

export function Welcome({ never, onClose }: Props) {
  const [box, setBox] = useState(never)
  return (
    <Dialog
      title="Welcome to Basira"
      onClose={() => onClose(box)}
      focus=".primary"
      actions={
        <>
          <button type="button" className="button first" onClick={() => onClose(box)}>
            Not now
          </button>
          <button type="button" className="button last" onClick={() => onClose(box, 'samples')}>
            Open the sample study
          </button>
          <button type="button" className="button primary" onClick={() => onClose(box, 'tour')}>
            Start the tour
          </button>
        </>
      }
    >
      <div className="welcome">
        <div className="welcome-art">
          <BannerArt />
        </div>
        <h3>Welcome to Basira</h3>
        <p>
          New here? A guided tour shows you the main screen in about two minutes: opening scans,
          moving through the images, measuring, choosing an AI model and reading what it writes. It
          uses synthetic sample scans, or the study that is open. You can take it later from Help
          &gt; Interactive tour or with F1.
        </p>
        <label>
          <input type="checkbox" checked={box} onChange={(event) => setBox(event.target.checked)} />
          Don't show this again
        </label>
        <strong className="help-notice">{NOTICE}</strong>
      </div>
    </Dialog>
  )
}
