import { useRef, useState, type ReactNode } from 'react'
import { MAX_CONTEXT } from '../core/analysis'
import type { RemoteId } from '../core/providers'
import type { OpenResult, SkipReason } from '../shared/ipc'
import { destination } from './useAnalysis'
import { useModal } from './useModal'

export type Notice = Extract<OpenResult, { state: 'failed' | 'done' }>

const reasons: Record<SkipReason, string> = {
  'not-dicom': 'Not a DICOM file',
  'no-image': 'Holds no image',
  unreadable: 'Cannot be read, or is damaged',
  'no-ids': 'Has no study, series or image identifier',
  duplicate: 'The same image as another file',
  deflated: 'Deflated files are not supported',
  'too-large': 'Larger than the file size limit',
  'too-deep': 'Folder nested deeper than the limit',
  link: 'A symbolic link, which is not followed',
  special: 'Not an ordinary file',
  outside: 'Points outside the media folder',
  missing: 'Listed in the DICOMDIR but not found',
}

type Props = {
  title: string
  onClose: () => void
  children: ReactNode
  actions: ReactNode
  /** What has the focus when it opens. */
  focus?: string
  /** What the lock does to it while it is open: as a rule, what closing it does. */
  onLock?: () => void
}

/** A modal dialog: the rest of the window is inert, and focus returns when it closes. */
export function Dialog(props: Props) {
  const { title, onClose, children, actions, focus = '.dialog-actions button', onLock = onClose } = props
  const dialog = useRef<HTMLDialogElement>(null)
  useModal(dialog, focus, onLock)
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return
        event.preventDefault()
        onClose()
      }}
    >
      <div className="dialog-title">
        <h2>{title}</h2>
        <button type="button" aria-label="Close dialog" onClick={onClose}>
          ×
        </button>
      </div>
      {children}
      <div className="dialog-actions">{actions}</div>
    </dialog>
  )
}

type ProgressProps = { files: number | 'samples'; onCancel: () => void }

export function Progress({ files, onCancel }: ProgressProps) {
  return (
    <Dialog
      title={files === 'samples' ? 'Sample studies' : 'Reading files'}
      onClose={onCancel}
      // The reading goes on behind the lock, as an analysis does.
      onLock={() => {}}
      actions={
        <button type="button" className="button" onClick={onCancel}>
          Cancel
        </button>
      }
    >
      <div className="dialog-body loading">
        <p className="dialog-text">
          {files === 'samples'
            ? 'Preparing the sample studies'
            : files === 1
              ? '1 file read'
              : `${files} files read`}
        </p>
        {/* Without a value it is indeterminate: how much there is to read is not known. */}
        <progress aria-label="Loading" />
      </div>
    </Dialog>
  )
}

const count = (n: number) => `${n} ${n === 1 ? 'file' : 'files'}`

function words(notice: Notice): [title: string, text: string] {
  if (notice.state === 'failed' && notice.reason === 'not-dicomdir')
    return ['Error', 'Failed to load DICOMDIR file. It is not a DICOMDIR or it is damaged.']
  if (notice.state === 'failed')
    return notice.reason === 'unreadable'
      ? ['Error', 'The folder or file could not be read.']
      : ['Error', 'Reading the files stopped before it finished. Nothing was opened.']
  const { opened, skippedTotal, truncated } = notice
  const limit = truncated ? ' The file limit was reached, so the rest were not examined.' : ''
  if (opened)
    return ['Skipped files', `Opened ${count(opened)}. Skipped ${count(skippedTotal)}.${limit}`]
  return [
    'No DICOM Files',
    skippedTotal
      ? `No image could be opened. Skipped ${count(skippedTotal)}.${limit}`
      : `No DICOM files were found in the chosen folder or files.${limit}`,
  ]
}

export const Warning = () => (
  <svg viewBox="0 0 42 42" aria-hidden>
    <path d="M18 5q3-4 6 0l17 30q2 5-3 5H4q-5 0-3-5z" fill="#fdc412" />
    <path d="M21 14v13M21 32v2" stroke="#3b2f00" strokeWidth="4" strokeLinecap="round" />
  </svg>
)

type UnsavedProps = {
  measurements: number
  observations: number
  /** An analysis is being written. */
  running: boolean
  /** Questions of the chat. */
  questions: number
  /** A summary that was not exported since it last changed. */
  summary: boolean
  onCancel: () => void
  onDiscard: () => void
}

/** "This study has 2 measurements and 3 observations. They are not saved and will be lost." */
function lost({ measurements, observations, running, questions, summary }: UnsavedProps) {
  const some = (n: number, word: string) => n > 0 && `${n} ${word}${n === 1 ? '' : 's'}`
  const named = [
    some(measurements, 'measurement'),
    some(observations, 'observation'),
    running && 'an analysis under way',
    some(questions, 'chat question'),
    summary && 'a summary',
  ].filter(Boolean)
  const last = named.pop()
  const all = named.length ? `${named.join(', ')} and ${last}` : last
  const one = !named.length && measurements + observations + questions <= 1
  return `This study has ${all}. ${one ? 'It is' : 'They are'} not saved and will be lost.`
}

/** Asked before work is lost. Cancel is first, so it has the focus. */
export function Unsaved(props: UnsavedProps) {
  const { onCancel, onDiscard } = props
  return (
    <Dialog
      title="Unsaved work"
      onClose={onCancel}
      actions={
        <>
          <button type="button" className="button" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="button" onClick={onDiscard}>
            Discard and continue
          </button>
        </>
      }
    >
      <div className="dialog-body">
        <Warning />
        <p className="dialog-text">{lost(props)}</p>
      </div>
    </Dialog>
  )
}

type ReplaceProps = { onCancel: () => void; onReplace: () => void }

/** Asked before a new summary takes the place of changes that were not exported. */
export function ReplaceSummary({ onCancel, onReplace }: ReplaceProps) {
  return (
    <Dialog
      title="Replace the summary?"
      onClose={onCancel}
      actions={
        <>
          <button type="button" className="button" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="button" onClick={onReplace}>
            Replace
          </button>
        </>
      }
    >
      <div className="dialog-body">
        <Warning />
        <p className="dialog-text">
          Your changes to the summary were not exported and will be lost.
        </p>
      </div>
    </Dialog>
  )
}

/** Why an analysis with the chosen cloud provider did not start. */
export function ProviderConfiguration({ text, onClose }: { text: string; onClose: () => void }) {
  return (
    <Dialog
      title="Provider Configuration"
      onClose={onClose}
      actions={
        <button type="button" className="button" onClick={onClose}>
          OK
        </button>
      }
    >
      <div className="dialog-body">
        <Warning />
        <p className="dialog-text">{text}</p>
      </div>
    </Dialog>
  )
}

type ContextProps = { context: string; onSave: (context: string) => void; onClose: () => void }

/** The notes that go with an analysis. Blank text removes them. */
export function StudyContext({ context, onSave, onClose }: ContextProps) {
  const [text, setText] = useState(context)
  return (
    <Dialog
      title="Study context"
      onClose={onClose}
      focus="textarea"
      actions={
        <>
          <button type="button" className="button" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="button"
            onClick={() => onSave(text.trim() ? text.slice(0, MAX_CONTEXT) : '')}
          >
            Save
          </button>
        </>
      }
    >
      <div className="context">
        <label htmlFor="study-context">
          Enter any additional context or notes for the AI (optional):
        </label>
        <textarea
          id="study-context"
          maxLength={MAX_CONTEXT}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </div>
    </Dialog>
  )
}

/** Text drawn into an image goes out with its picture. */
export const BurnedIn = () => (
  <p className="burned">
    These images may have text drawn into them, such as a name. It is part of the picture that is
    sent.
  </p>
)

/** Said before each request while the box in Settings is ticked. */
export const PatientSent = () => (
  <p className="burned">The patient's name, ID and birth date are sent too, as chosen in Settings.</p>
)

/** Why each image goes twice while approximate sizes are on. */
export const TWICE = 'Each is sent twice, for approximate sizes.'

/** What answers: a model on this PC, by its name, or a provider. */
export type To = {
  provider?: RemoteId
  model: string
  /** The host of the custom model's server, if it is on the internet. */
  away?: string
  /** Approximate sizes are on. */
  measure: boolean
}

/** Where the images go, in the questions before an analysis. */
export function SentTo({ what, provider, model, away, measure }: To & { what: string }) {
  const to = provider ? destination(provider, away) : `${model} on this PC`
  const own = provider === 'custom'
  return (
    <>
      <p>
        {what} will be sent to {to}.{measure && ` ${TWICE}`}
      </p>
      {/* A server near this PC gets no such claim. The key of a custom one is optional. */}
      {provider && (!own || away) && (
        <p className="burned">
          They leave this PC and go to {to}
          {!own && ' under your own API key'}.
        </p>
      )}
    </>
  )
}

type QuestionProps = To & {
  /** The images that go, as words: "6 images". */
  images: string
  burned: boolean
  /** The patient's details go along. */
  patient: boolean
  onClose: () => void
  onStart: () => void
}

/** Asked after an open with "Auto-analyze on open". Nothing is sent before the yes. */
export function AnalyzeQuestion({ images, burned, patient, onClose, onStart, ...to }: QuestionProps) {
  return (
    <Dialog
      title="Analyze this study?"
      onClose={onClose}
      actions={
        <>
          <button type="button" className="button" onClick={onClose}>
            Not now
          </button>
          <button type="button" className="button" onClick={onStart}>
            Start analysis
          </button>
        </>
      }
    >
      <div className="context">
        <SentTo what={`${images} of this series`} {...to} />
        {patient && <PatientSent />}
        {burned && <BurnedIn />}
      </div>
    </Dialog>
  )
}

export function Message({ notice, onClose }: { notice: Notice; onClose: () => void }) {
  const [title, text] = words(notice)
  const skipped = notice.state === 'done' ? notice.skipped : []
  return (
    <Dialog
      title={title}
      onClose={onClose}
      actions={
        <button type="button" className="button" onClick={onClose}>
          {skipped.length ? 'Close' : 'OK'}
        </button>
      }
    >
      <div className="dialog-body">
        <Warning />
        <div className="dialog-text">
          <p>{text}</p>
          {skipped.length > 0 && (
            // Focusable so that the keyboard can scroll it.
            <ul tabIndex={0} aria-label="Skipped files">
              {skipped.map((file, index) => (
                <li key={index}>
                  {file.name}
                  <span>{reasons[file.reason]}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Dialog>
  )
}
