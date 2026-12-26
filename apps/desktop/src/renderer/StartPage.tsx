import { BannerArt } from './BannerArt'

const cards = [
  ['Open a folder', 'Reads the folder and its subfolders.'],
  ['Open a DICOMDIR', 'The index file on CDs, DVDs and USB exports.'],
  [
    'Try the sample studies',
    'Practise on a made-up chest CT, chest X-ray and brain MRI. No patient data.',
  ],
] as const

type Props = { onOpenFolder: () => void; onReturn?: () => void }

export function StartPage({ onOpenFolder, onReturn }: Props) {
  return (
    <main className="start">
      <div className="column">
        <section className="banner">
          <BannerArt />
          <h2>Start by opening a DICOM study</h2>
          <p>
            Look at scans and measure them, then have an AI model describe them for learning. First
            time? A short guided tour walks you through with a synthetic sample study.
          </p>
          <div>
            <button type="button" className="primary" disabled>
              Take the guided tour
            </button>
            <button type="button" className="secondary" disabled>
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
            // Only the first card works yet.
            <button
              key={title}
              type="button"
              className="card"
              disabled={index > 0}
              onClick={onOpenFolder}
            >
              <strong>{title}</strong>
              <span>{text}</span>
            </button>
          ))}
        </div>
        <p className="muted hint">Dropping a folder or files on this window works too.</p>
        <button type="button" className="link" disabled>
          Keyboard shortcuts
        </button>
        <p className="muted">
          Non-diagnostic viewer for learning and reference. It is not a medical device, and nothing
          an AI model says is a diagnosis.
        </p>
      </div>
    </main>
  )
}
