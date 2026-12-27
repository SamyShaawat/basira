import { useLayoutEffect, useRef, type ReactNode } from 'react'
import type { OpenResult, SkipReason } from '../shared/ipc'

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
}

/** A modal dialog: the rest of the window is inert, and focus returns when it closes. */
export function Dialog({ title, onClose, children, actions, focus = '.dialog-actions button' }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const element = dialog.current!
    element.showModal()
    element.querySelector<HTMLElement>(focus)?.focus()
    return () => element.close()
  }, [])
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
      actions={
        <button type="button" className="button" onClick={onCancel}>
          Cancel
        </button>
      }
    >
      <div className="dialog-body">
        <p className="dialog-text">
          {files === 'samples'
            ? 'Preparing the sample studies'
            : files === 1
              ? '1 file read'
              : `${files} files read`}
        </p>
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

const Warning = () => (
  <svg viewBox="0 0 42 42" aria-hidden>
    <path d="M18 5q3-4 6 0l17 30q2 5-3 5H4q-5 0-3-5z" fill="#fdc412" />
    <path d="M21 14v13M21 32v2" stroke="#3b2f00" strokeWidth="4" strokeLinecap="round" />
  </svg>
)

type UnsavedProps = { count: number; onCancel: () => void; onDiscard: () => void }

/** Asked before measurements are lost. Cancel is first, so it has the focus. */
export function Unsaved({ count, onCancel, onDiscard }: UnsavedProps) {
  return (
    <Dialog
      title="Unsaved measurements"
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
        <p className="dialog-text">
          This study has {count === 1 ? '1 measurement. It is' : `${count} measurements. They are`}{' '}
          not saved and will be lost.
        </p>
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
