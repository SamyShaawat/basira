import { BannerArt } from './BannerArt'
import { NOTICE } from './notice'

const cards = [
  ['Open a folder', 'Choose a folder of DICOM files. Subfolders are included.'],
  ['Open a DICOMDIR', 'Use the index file found on CDs, DVDs and USB exports.'],
  [
    'Try the sample studies',
    'Practise on a made-up chest CT, chest X-ray and brain MRI. No patient data.',
  ],
] as const

type Props = {
  onOpenFolder: () => void
  onOpenDicomdir: () => void
  onOpenSamples: () => void
  onShortcuts: () => void
  onTour: () => void
  onReturn?: () => void
}

export function StartPage({ onOpenFolder, onOpenDicomdir, onOpenSamples, onShortcuts, onTour, onReturn }: Props) {
  // What each card does.
  const run = [onOpenFolder, onOpenDicomdir, onOpenSamples]
  return (
    <main className="start">
      <div className="column">
        <section className="banner">
          <BannerArt />
          <h2>Start by opening a study</h2>
          <p>
            Look at scans and measure them, then have an AI model describe them for learning. First
            time? A short guided tour walks you through with a synthetic sample study.
          </p>
          <div>
            <button type="button" className="primary" onClick={onTour}>
              Take the guided tour
            </button>
            <button type="button" className="secondary" onClick={onOpenSamples}>
              Open the sample study
            </button>
          </div>
        </section>
        {onReturn && (
          <button type="button" className="primary return" onClick={onReturn}>
            Return to the open study
          </button>
        )}
        <h3>Start</h3>
        <div className="cards">
          {cards.map(([title, text], index) => (
            <button
              key={title}
              type="button"
              className="card"
              onClick={run[index]}
            >
              <strong>{title}</strong>
              <span>{text}</span>
            </button>
          ))}
        </div>
        <p className="muted hint">You can also drag a folder or DICOMDIR file onto this window.</p>
        <button type="button" className="link" onClick={onShortcuts}>
          Keyboard shortcuts
        </button>
        <p className="muted">
          {NOTICE}. This app is not a medical device and AI output is not a diagnosis.
        </p>
      </div>
    </main>
  )
}
