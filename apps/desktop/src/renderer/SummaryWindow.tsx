// The Summary window: the editable text, its preview, the observations and the export. The text is
// shown as plain text only.
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import {
  type ExportRequest,
  type ExportResult,
  type Format,
  formats,
  headings,
  MAX_TEXT_LENGTH,
} from '../core/report'
import { arrowed } from './arrowed'
import { Dialog } from './Dialog'
import { measurePages } from './measurePages'
import { PrintPreview } from './PrintPreview'
import './summary.css'
import type { Summary } from './useSummary'

const AMBER =
  'Non-diagnostic reference only. AI-generated content is unverified and not for diagnosis or ' +
  'treatment. A disclaimer is added to every exported page.'
const tabs = ['Summary', 'Observations'] as const

const failures = {
  permission: 'You may not write to that folder.',
  space: 'The disk is full.',
  missing: 'The folder is not there.',
  other: 'The file could not be written.',
}

function request(format: Format, { text, images }: Summary): ExportRequest {
  if (format === 'txt') return { format, text }
  if (format === 'pdf') return { format, images, pages: measurePages(text, images.length) }
  return { format, text, images }
}

/** What the export will carry besides the text. */
function pictures({ images, burned }: Summary, format: Format) {
  if (!images.length) return 'No key images go into the export.'
  if (format === 'txt') return 'Plain text holds no key images.'
  const count = images.length === 1 ? '1 key image goes' : `${images.length} key images go`
  const warning = burned
    ? ' The pictures may have text drawn into them, such as a name. It is part of the picture.'
    : ''
  return `${count} into the export.${warning}`
}

const clamp = (percent: number) => Math.min(80, Math.max(20, percent))

/** The editor above, the preview below, and the line between them that moves. */
function Editor({ text, onEdit }: { text: string; onEdit: (text: string) => void }) {
  const [share, setShare] = useState(55)
  const split = useRef<HTMLDivElement>(null)

  function drag(event: PointerEvent) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    const { top, height } = split.current!.getBoundingClientRect()
    setShare(clamp(Math.round(((event.clientY - top) / height) * 100)))
  }

  function onKey(event: KeyboardEvent) {
    const by = { ArrowUp: -5, ArrowDown: 5 }[event.key]
    if (!by) return
    event.preventDefault()
    setShare((now) => clamp(now + by))
  }

  return (
    <div className="split" ref={split}>
      <textarea
        aria-label="Summary text"
        dir="auto"
        maxLength={MAX_TEXT_LENGTH}
        value={text}
        style={{ flexGrow: share }}
        onChange={(event) => onEdit(event.target.value)}
      />
      <div
        role="separator"
        aria-label="Editor and preview"
        aria-orientation="horizontal"
        aria-valuenow={share}
        aria-valuemin={20}
        aria-valuemax={80}
        tabIndex={0}
        onKeyDown={onKey}
        onPointerDown={(event) => {
          event.preventDefault()
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerMove={drag}
      />
      {/* Focusable so that the keyboard can scroll it. */}
      <div
        className="preview"
        role="region"
        aria-label="Preview"
        tabIndex={0}
        style={{ flexGrow: 100 - share }}
      >
        {headings(text).map(({ line, heading }, i) =>
          heading ? (
            <h3 key={i} dir="auto">
              {line}
            </h3>
          ) : (
            <p key={i} dir="auto">
              {line}
            </p>
          ),
        )}
      </div>
    </div>
  )
}

type DoneProps = {
  result: Exclude<ExportResult, { state: 'cancelled' }>
  onClose: () => void
}

/** Where the export went, or why there is none. */
const ExportDone = ({ result, onClose }: DoneProps) => (
  <Dialog
    title={result.state === 'done' ? 'Export Complete' : 'Export Failed'}
    onClose={onClose}
    actions={
      <button type="button" className="button" onClick={onClose}>
        OK
      </button>
    }
  >
    <div className="dialog-body">
      <p className="dialog-text exported">
        {result.state === 'done' ? `Summary exported to:\n${result.path}` : failures[result.reason]}
      </p>
    </div>
  </Dialog>
)

type Props = {
  summary: Summary
  onEdit: (text: string) => void
  /** This text was saved to a file. */
  onSaved: (text: string) => void
  onClose: () => void
}

export function SummaryWindow({ summary, onEdit, onSaved, onClose }: Props) {
  const [tab, setTab] = useState<(typeof tabs)[number]>('Summary')
  const [format, setFormat] = useState<Format>('pdf')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<ExportResult>()
  const [preview, setPreview] = useState(false)
  const { text } = summary

  async function save() {
    if (busy) return
    setBusy(true)
    let answer: ExportResult
    try {
      answer = await window.basira.exportSummary(request(format, summary))
    } catch {
      answer = { state: 'failed', reason: 'other' }
    }
    setBusy(false)
    if (answer.state === 'cancelled') return
    if (answer.state === 'done') onSaved(text)
    setResult(answer)
  }

  function onTabKey(event: KeyboardEvent) {
    const to = arrowed(event.key, tabs.indexOf(tab), tabs.length)
    if (to === undefined) return
    event.preventDefault()
    setTab(tabs[to]!)
    document.getElementById(`summary-tab-${tabs[to]}`)!.focus()
  }

  return (
    <>
      <Dialog
        title="Summary"
        onClose={onClose}
        focus="textarea"
        actions={
          <button type="button" className="button" onClick={onClose}>
            Close
          </button>
        }
      >
        <div className="summary-window">
          <div role="tablist" aria-label="Summary window" onKeyDown={onTabKey}>
            {tabs.map((name) => (
              <button
                key={name}
                id={`summary-tab-${name}`}
                type="button"
                role="tab"
                aria-selected={name === tab}
                aria-controls={name === tab ? 'summary-panel' : undefined}
                tabIndex={name === tab ? 0 : -1}
                onClick={() => setTab(name)}
              >
                {name}
              </button>
            ))}
          </div>
          <div id="summary-panel" role="tabpanel" aria-labelledby={`summary-tab-${tab}`}>
            {tab === 'Summary' ? (
              <>
                <p className="amber">{AMBER}</p>
                <Editor text={text} onEdit={onEdit} />
              </>
            ) : (
              // Focusable so that the keyboard can scroll it.
              <div className="notes" role="region" aria-label="All observations" tabIndex={0}>
                {summary.observations}
              </div>
            )}
          </div>
          {summary.shortened && (
            <p className="sent">
              The observations were too long to be sent whole: each long one was cut to the same
              length.
            </p>
          )}
          <p className="sent">{pictures(summary, format)}</p>
          <div className="export">
            <label htmlFor="summary-format">Export as:</label>
            <select
              id="summary-format"
              value={format}
              onChange={(event) => setFormat(event.target.value as Format)}
            >
              {Object.entries(formats).map(([id, { name }]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
            <button type="button" className="button" aria-disabled={busy} onClick={save}>
              Export
            </button>
            <button type="button" className="button" onClick={() => setPreview(true)}>
              Print preview
            </button>
          </div>
        </div>
      </Dialog>
      {preview && <PrintPreview summary={summary} onClose={() => setPreview(false)} />}
      {result && result.state !== 'cancelled' && (
        <ExportDone result={result} onClose={() => setResult(undefined)} />
      )}
    </>
  )
}
