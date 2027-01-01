import { useState, type KeyboardEvent } from 'react'
import { version } from '../../package.json'
import { arrowed } from './arrowed'
import { Dialog } from './Dialog'
import './help.css'
import { NOTICE } from './notice'

export type HelpPage = 'new' | 'about'

/** Only what works today: a line comes with the slice that builds its feature. */
const news = [
  'Open a folder, a DICOMDIR or dropped files, or the synthetic sample studies, and open a recent one again.',
  'See the series of a study, each with a small picture, and move through the images with the wheel, keys or slider, or play them as a movie.',
  'Change contrast by dragging or with CT presets, move, zoom and fit the image, read the value of the pixel under the pointer, and drag the bars beside the image to set the panel widths.',
  'Measure distances, angles and oval regions, undo and redo, and be asked before measurements, observations, chat questions or a summary are lost.',
  'Download, choose and test an AI model on this PC with Ollama, or store and test a cloud provider API key. Nothing of a study is sent to a provider.',
  'Let that model describe one image, a quick sample, a series or a study, with study context if you like, and stop it at any time. Basira can offer an analysis when a study opens. Its observations are unverified.',
  'Ask that model questions about the open study; the image on the screen goes along only when you tick its box. Its answers are unverified.',
  'Combine the observations and your measurements into a summary with that model, edit it and export it as PDF, Word, HTML or text.',
  'Light and dark themes, settings that are kept, and a list of keyboard shortcuts.',
  'Take a guided tour of the main screen with the Tour button or F1, or from the welcome window at the start. It changes nothing in your study.',
]

/** Title of each tab and its paragraphs. */
const pages: [title: string, ...paragraphs: string[]][] = [
  [
    'Terms',
    'Basira is for education and reference only. It is not for diagnosis, treatment or any decision about a patient.',
    'What an AI model writes can be wrong, incomplete or made up. Never rely on it without checking it yourself.',
    'You are responsible for what you open in Basira and for what you do with what it shows. Check images and measurements on approved diagnostic equipment.',
    'Use only data that you are allowed to use. Follow the rules of your institute.',
  ],
  [
    'Disclaimer',
    'Warning: Basira is not a medical device. No regulator has cleared, approved or certified it.',
    'It must not be used for diagnosis, treatment planning, emergencies, patient care or any clinical work.',
    'Pictures, values and measurements can differ from those of diagnostic equipment, and can be wrong.',
  ],
  [
    'Privacy',
    'Your images stay on this PC. Basira sends no study data over the internet.',
    'Only an AI model running on this PC, through Ollama, is ever given anything of a study. A cloud AI provider gets none.',
    'A cloud provider API key is only tested: with a stored key, Basira asks that provider to check the key and for its list of models. These requests hold the key and nothing of a study.',
    'Settings are kept on this PC. API keys are encrypted by the operating system; where it cannot do that, they are kept only until Basira closes. Measurements, observations, study context, chat questions and answers, summaries and the list of recent studies are gone when Basira closes; an export is a file that you save.',
    'Basira has no telemetry: it reports nothing about you or your use of it.',
  ],
  [
    'Report an issue',
    'Write down what you did, what you expected and what happened. Name the series and the slide numbers, and say what is wrong.',
    'Do NOT write a patient name, number or any other identifier, and do not send a screenshot of real patient data.',
    'There is no contact address yet. Your institute gives you one.',
  ],
  [
    'About',
    'Basira (Arabic for "insight") is a viewer for CT, MR and X-ray images, for learning and reference.',
    'It is not a medical device and is not for diagnosis or treatment.',
    `Version ${version}`,
  ],
]

const notice = <strong className="help-notice">{NOTICE}</strong>

export function Help({ page, onClose }: { page: HelpPage; onClose: () => void }) {
  const [tab, setTab] = useState(0)

  function onTabKey(event: KeyboardEvent<HTMLElement>) {
    const next = arrowed(event.key, tab, pages.length)
    if (next === undefined) return
    event.preventDefault()
    setTab(next)
    document.getElementById(`about-tab-${next}`)!.focus()
  }

  const close = (className: string) => (
    <>
      {notice}
      <button type="button" className={className} onClick={onClose}>
        Close
      </button>
    </>
  )

  if (page === 'new')
    return (
      <Dialog title="What's new" onClose={onClose} actions={close('button primary')}>
        <div className="whats-new" role="region" aria-label="What's new in Basira">
          <h3>What's new in Basira</h3>
          <ul>
            {news.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      </Dialog>
    )

  return (
    <Dialog
      title="About and terms"
      onClose={onClose}
      focus="[role=tab][aria-selected=true]"
      actions={close('button')}
    >
      <div className="about">
        <div role="tablist" aria-label="About and terms" onKeyDown={onTabKey}>
          {pages.map(([title], at) => (
            <button
              key={title}
              id={`about-tab-${at}`}
              type="button"
              role="tab"
              aria-selected={at === tab}
              aria-controls={`about-panel-${at}`}
              tabIndex={at === tab ? 0 : -1}
              onClick={() => setTab(at)}
            >
              {title}
            </button>
          ))}
        </div>
        {pages.map(([title, ...paragraphs], at) => (
          <div
            key={title}
            id={`about-panel-${at}`}
            role="tabpanel"
            aria-labelledby={`about-tab-${at}`}
            // Focusable so that the keyboard can scroll it.
            tabIndex={0}
            hidden={at !== tab}
          >
            <p className="draft">Draft text, not yet approved by the owner</p>
            <h3>{title}</h3>
            {paragraphs.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </div>
        ))}
      </div>
    </Dialog>
  )
}
