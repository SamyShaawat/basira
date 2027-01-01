// The guided tour: a modal dialog over the whole window that dims it, keeps one control
// bright and explains it on a card beside it. It only reads the page; it changes nothing.
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { TourArt } from './TourArt'

export const TOUR_ENDED = 'Tour finished. Replay it any time from Help or with F1.'

type Step = [
  title: string,
  target: string,
  /** `sample` while the open study is ours. */
  text: (sample: boolean) => string,
  /** The control is on the Analyze tab, which is shown from this step on. */
  analyze?: true,
]

const steps: Step[] = [
  [
    'Welcome to Basira',
    '',
    (sample) =>
      `This short tour shows the main screen using ${sample ? 'synthetic sample scans' : 'the open study'}. Nothing of a study is sent to an AI model unless you start an analysis, send a question in Chat or create a summary.`,
  ],
  [
    'Open your scans',
    '.topbar .open',
    () =>
      'Open loads a folder of DICOM files, a DICOMDIR from a disc or USB export, the sample study, or a recent study. You can also drag a folder onto the window.',
  ],
  [
    'Pick a series',
    'aside.series',
    (sample) =>
      'A study can contain several series. Click one to show it in the viewer.' +
      (sample
        ? ' The samples are a chest CT with a scout and 12 axial images, a chest X-ray with two views and a brain MRI.'
        : ''),
  ],
  [
    'Move through the images',
    '.viewer .image',
    () =>
      'Scroll the mouse wheel over the image, drag the slider, or press Up and Down. Hold Ctrl while scrolling to zoom, and press F to fit the image again.',
  ],
  [
    'Measure and adjust contrast',
    '[aria-label="Image tools"]',
    (sample) =>
      'Choose Measure, then click two points. Lengths read in millimetres when the scan gives its pixel spacing' +
      (sample ? ': try the small round nodule in the right lung on CT image 5.' : '.') +
      ' ROI shows the mean value in an oval, Pan moves the image and the presets change the contrast.',
  ],
  [
    'Choose an AI model',
    'section[aria-labelledby="ai-model"]',
    () =>
      'With Ollama the images stay on this PC. A cloud provider gets the images you analyze, and the list of series if the AI is to choose, under your own API key. The note under the menus says where the model runs.',
    true,
  ],
  [
    'Choose what to analyze, then start',
    'section[aria-labelledby="ai-what"]',
    () =>
      'Start with This image or Quick sample to get an answer sooner. The panel shows how many images will be sent before you start, and Stop cancels at any time.',
    true,
  ],
  [
    'Review, ask and summarize',
    '[role="tablist"][aria-label="AI"]',
    () =>
      'Observations appear as each image finishes; choose one to see its image. Chat asks the chosen model, which sees the image on screen only if you include it; its answers are unverified. Summary combines the observations and your measurements with the same model; you can edit and export it.',
  ],
  [
    'Replay this tour any time',
    '.topbar .tour-button',
    () =>
      'Press F1 or choose Help > Interactive tour. Help also opens the sample study and the list of keyboard shortcuts.',
  ],
]

/** Between the card, the control and the edges of the window. */
const GAP = 12
const EDGE = 8

/** The part of the control that shows: a card of the panel can be taller than what scrolls it. */
function shown(element: Element) {
  const box = element.getBoundingClientRect()
  const view = element.parentElement!.closest('[role="tabpanel"]')?.getBoundingClientRect()
  if (!view) return box
  const top = Math.max(box.top, view.top)
  return new DOMRect(box.x, top, box.width, Math.min(box.bottom, view.bottom) - top)
}

/** Puts the card beside the control, else into the lower right corner; never outside the window. */
function place(card: HTMLElement, ring: HTMLElement, target: Element | null) {
  const { offsetWidth: width, offsetHeight: height } = card
  const right = innerWidth - width - EDGE
  const bottom = innerHeight - height - EDGE
  let [x, y] = [(innerWidth - width) / 2, (innerHeight - height) / 2]
  ring.hidden = !target
  if (target) {
    const box = shown(target)
    Object.assign(ring.style, {
      left: `${box.left - 3}px`,
      top: `${box.top - 3}px`,
      width: `${box.width + 6}px`,
      height: `${box.height + 6}px`,
    })
    const centred = box.left + (box.width - width) / 2
    const spots = [
      [box.right + GAP, box.top, box.right + GAP <= right],
      [box.left - GAP - width, box.top, box.left - GAP - width >= EDGE],
      [centred, box.bottom + GAP, box.bottom + GAP <= bottom],
      [centred, box.top - GAP - height, box.top - GAP - height >= EDGE],
    ] as const
    const spot = spots.find(([, , fits]) => fits)
    ;[x, y] = spot ? [spot[0], spot[1]] : [right, bottom]
  }
  card.style.left = `${Math.max(EDGE, Math.min(x, right))}px`
  card.style.top = `${Math.max(EDGE, Math.min(y, bottom))}px`
}

type Props = {
  sample: boolean
  /** A step of the Analyze tab comes on the screen. */
  onAnalyze: () => void
  onEnd: () => void
}

export function Tour({ sample, onAnalyze, onEnd }: Props) {
  const [at, setAt] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const [title, target, text] = steps[at]!
  const last = at === steps.length - 1

  useLayoutEffect(() => {
    const element = dialog.current!
    element.showModal()
    element.querySelector<HTMLElement>('.primary')!.focus()
    return () => element.close()
  }, [])

  // Followed at each frame: the control moves with the window, and shows once its tab does.
  useLayoutEffect(() => {
    let frame = 0
    let seen = ''
    const follow = () => {
      const element = target ? document.querySelector(target) : null
      const size = `${innerWidth} ${innerHeight}`
      // Out of sight, as a card of the panel in a low window: scrolled to once, and after a resize.
      if (element && seen !== size) {
        seen = size
        // One that does not fit is shown from its title on.
        const tall = element.clientHeight > element.parentElement!.clientHeight
        element.scrollIntoView({ block: tall ? 'start' : 'nearest', inline: 'nearest' })
      }
      place(card.current!, ring.current!, element)
      frame = requestAnimationFrame(follow)
    }
    follow()
    return () => cancelAnimationFrame(frame)
  }, [target])

  function go(to: number) {
    if (to < 0 || to >= steps.length) return
    setAt(to)
    if (steps[to]![3]) onAnalyze()
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') onEnd()
    else if (event.key === 'ArrowLeft') go(at - 1)
    else if (event.key === 'ArrowRight') go(at + 1)
    else return
    event.preventDefault()
  }

  return (
    <dialog
      ref={dialog}
      className={target ? 'tour' : 'tour dim'}
      aria-label="Interactive tour"
      aria-describedby="tour-step"
      onCancel={(event) => event.preventDefault()}
      onKeyDown={onKeyDown}
    >
      <div ref={ring} className="tour-ring" aria-hidden />
      <div ref={card} className="tour-card">
        <TourArt step={at} />
        {/* Read out as a whole at each step. */}
        <div id="tour-step" aria-live="polite" aria-atomic="true">
          <p className="tour-count">
            STEP {at + 1} OF {steps.length}
          </p>
          <h2>{title}</h2>
          <p>{text(sample)}</p>
        </div>
        <div className="tour-dots" aria-hidden>
          {steps.map(([name], index) => (
            <span key={name} className={index === at ? 'on' : undefined} />
          ))}
        </div>
        <div className="tour-actions">
          <button type="button" className="tour-skip" onClick={onEnd}>
            {last ? 'Close' : 'Skip tour'}
          </button>
          {/* aria-disabled: greyed on the first step, and a focus on it is not lost. */}
          <button type="button" className="button" aria-disabled={at === 0} onClick={() => go(at - 1)}>
            Back
          </button>
          <button type="button" className="primary" onClick={() => (last ? onEnd() : go(at + 1))}>
            {last ? 'Finish' : 'Next'}
          </button>
        </div>
      </div>
    </dialog>
  )
}
