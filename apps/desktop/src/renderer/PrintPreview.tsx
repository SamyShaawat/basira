// The print preview: the page boxes that the PDF and the printer get, only scaled.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { sheets } from '../core/pages'
import {
  cellOf,
  columnsOf,
  firstOf,
  GAP,
  type Mode,
  rowsOf,
  type Scale,
  clampZoom,
  zoomOf,
} from '../core/preview'
import '../core/print.css'
import { type Block, NOTICE_BODY, NOTICE_HEAD, TITLE } from '../core/report'
import { Dialog } from './Dialog'
import { measurePages } from './measurePages'
import './preview.css'
import type { Summary } from './useSummary'

/** As recorded: each press is a tenth. */
const STEP = 1.1
const zooms = [0.125, 0.25, 0.5, 1, 2, 4, 8]
const percent = (zoom: number) => `${Math.round(zoom * 1000) / 10}%`

const icons = {
  width: 'M3 4v12M17 4v12M6 10h8M8 8l-2 2 2 2M12 8l2 2-2 2',
  page: 'M4 8V4h4M12 4h4v4M16 12v4h-4M8 16H4v-4M8 8l4 4M12 8l-4 4',
  out: 'M9 3a6 6 0 1 0 0 12A6 6 0 0 0 9 3M13.5 13.5L18 18M6 9h6',
  in: 'M9 3a6 6 0 1 0 0 12A6 6 0 0 0 9 3M13.5 13.5L18 18M6 9h6M9 6v6',
  portrait: 'M5 2h10v16H5zM7.5 13L10 6l2.5 7M8.3 11h3.4',
  landscape: 'M2 5h16v10H2zM7.5 13L10 6.5l2.5 6.5M8.3 11h3.4',
  first: 'M4 4v12M16 4l-8 6 8 6z',
  previous: 'M17 10H4M9 5l-5 5 5 5',
  next: 'M3 10h13M11 5l5 5-5 5',
  last: 'M16 4v12M4 4l8 6-8 6z',
  single: 'M5 2h10v16H5zM7.5 6h5M7.5 9h5M7.5 12h5',
  facing: 'M2 3h7.5v14H2zM10.5 3H18v14h-7.5zM4 7h3.5M4 10h3.5M12.5 7H16M12.5 10H16',
  all: 'M3 2h6v7H3zM11 2h6v7h-6zM3 11h6v7H3zM11 11h6v7h-6z',
}

type ToolProps = {
  icon: keyof typeof icons
  name: string
  /** For a button that stays pressed. */
  on?: boolean
  off?: boolean
  onClick: () => void
}

const Tool = ({ icon, name, on, off = false, onClick }: ToolProps) => (
  <button
    type="button"
    className="button"
    aria-label={name}
    // The name says it: no description beside it.
    data-tip={name}
    aria-pressed={on}
    // Not `disabled`: a button that greys itself keeps the focus.
    aria-disabled={off}
    onClick={off ? undefined : onClick}
  >
    <svg viewBox="0 0 20 20" aria-hidden>
      <path d={icons[icon]} />
    </svg>
  </button>
)

const Group = ({ name, children }: { name: string; children: ReactNode }) => (
  <div role="group" aria-label={name}>
    {children}
  </div>
)

type SheetProps = { blocks: Block[]; number: number; urls: string[]; labels: string[] }

/** The same boxes as main's document has. */
const Sheet = ({ blocks, number, urls, labels }: SheetProps) => (
  <>
    {number === 1 && <h1>{TITLE}</h1>}
    {blocks.map((block, i) =>
      'image' in block ? (
        <figure key={i}>
          <figcaption>{labels[block.image]}</figcaption>
          <img alt={labels[block.image]} src={urls[block.image]} />
        </figure>
      ) : (
        <div key={i} className="line" dir={block.dir ?? 'auto'}>
          {block.text}
        </div>
      ),
    )}
    <footer>
      <strong>{NOTICE_HEAD}</strong>
      {NOTICE_BODY}
      <span>Page {number}</span>
    </footer>
  </>
)

export function PrintPreview({ summary, onClose }: { summary: Summary; onClose: () => void }) {
  const { text, images } = summary
  const [landscape, setLandscape] = useState(false)
  const [mode, setMode] = useState<Mode>('single')
  const [scale, setScale] = useState<Scale>('page')
  const [at, setAt] = useState(0)
  /** What is typed in the page box, until Enter. */
  const [typed, setTyped] = useState<string>()
  const [view, setView] = useState({ width: 0, height: 0 })
  const [top, setTop] = useState(0)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  const pages = useMemo(
    () => measurePages(text, images.length, landscape),
    [text, images.length, landscape],
  )
  const [urls, setUrls] = useState<string[]>([])
  useEffect(() => {
    const made = images.map(({ png }) =>
      URL.createObjectURL(new Blob([png as Uint8Array<ArrayBuffer>], { type: 'image/png' })),
    )
    setUrls(made)
    return () => made.forEach((url) => URL.revokeObjectURL(url))
  }, [images])

  // Without the bars, which would come and go with the pages' size.
  useLayoutEffect(() => {
    const element = box.current!
    const read = () => setView({ width: element.clientWidth, height: element.clientHeight })
    read()
    const observer = new ResizeObserver(read)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const count = pages.length
  const sheet = sheets[landscape ? 'landscape' : 'portrait']
  const zoom = zoomOf(scale, mode, count, sheet, view)
  const columns = columnsOf(mode, count)
  const rows = rowsOf(mode, count)
  const [width, height] = [sheet.width * zoom, sheet.height * zoom]
  const step = height + GAP
  const page = Math.min(at, count - 1)
  const { row } = cellOf(page, mode, count)

  // The page stays when its size or place changes.
  useLayoutEffect(() => {
    box.current!.scrollTop = row * step
  }, [step, columns])

  function onScroll() {
    const { scrollTop, clientHeight } = box.current!
    setTop(scrollTop)
    // The page stays the current one while it is seen whole, or is in the middle.
    const [from, to] = [row * step + GAP, (row + 1) * step]
    const middle = scrollTop + clientHeight / 2
    if (from >= scrollTop - 1 && to <= scrollTop + clientHeight + 1) return
    if (from <= middle && middle <= to) return
    const now = Math.min(rows - 1, Math.max(0, Math.floor((middle - GAP / 2) / step)))
    setAt(firstOf(now, mode, count))
  }

  function go(to: number) {
    const next = Math.min(count - 1, Math.max(0, to))
    setAt(next)
    box.current!.scrollTop = cellOf(next, mode, count).row * step
  }

  function jump() {
    const number = Number(typed)
    if (typed?.trim() && Number.isInteger(number)) go(number - 1)
    setTyped(undefined)
  }

  function show(next: Mode) {
    // The overview starts with all pages in view, and leaving it with a whole page.
    if ((next === 'all') !== (mode === 'all')) setScale('page')
    setMode(next)
  }

  async function print() {
    if (busy) return
    setBusy(true)
    const result = await window.basira
      .printSummary({ pages, images, landscape })
      .catch(() => 'failed' as const)
    setBusy(false)
    setFailed(result === 'failed')
  }

  const overview = mode === 'all'
  const shown = pages.flatMap((blocks, index) => {
    const cell = cellOf(index, mode, count)
    const y = GAP + cell.row * step
    // Only what is in view, and a screen more on each side.
    if (y + height < top - view.height || y > top + 2 * view.height) return []
    return [{ blocks, index, left: GAP + cell.column * (width + GAP), y }]
  })

  return (
    <>
      <Dialog
        title="Print Preview"
        onClose={onClose}
        focus=".print-view"
        actions={
          <button type="button" className="button" onClick={onClose}>
            Close
          </button>
        }
      >
        <div className="print-preview">
          <div className="print-tools">
            <Group name="Fit">
              <Tool icon="width" name="Fit width" on={!overview && scale === 'width'} off={overview} onClick={() => setScale('width')} />
              <Tool icon="page" name="Fit page" on={!overview && scale === 'page'} off={overview} onClick={() => setScale('page')} />
            </Group>
            <Group name="Zoom">
              <select
                aria-label="Zoom"
                value={zooms.includes(zoom) ? zoom : 'now'}
                onChange={(event) => setScale(Number(event.target.value))}
              >
                {!zooms.includes(zoom) && (
                  <option value="now" hidden>
                    {percent(zoom)}
                  </option>
                )}
                {zooms.map((one) => (
                  <option key={one} value={one}>
                    {percent(one)}
                  </option>
                ))}
              </select>
              <Tool icon="out" name="Zoom out" off={clampZoom(zoom / STEP) === zoom} onClick={() => setScale(clampZoom(zoom / STEP))} />
              <Tool icon="in" name="Zoom in" off={clampZoom(zoom * STEP) === zoom} onClick={() => setScale(clampZoom(zoom * STEP))} />
            </Group>
            <Group name="Orientation">
              <Tool icon="portrait" name="Portrait" on={!landscape} onClick={() => setLandscape(false)} />
              <Tool icon="landscape" name="Landscape" on={landscape} onClick={() => setLandscape(true)} />
            </Group>
            <Group name="Page">
              <Tool icon="first" name="First page" off={overview || row === 0} onClick={() => go(0)} />
              <Tool icon="previous" name="Previous page" off={overview || row === 0} onClick={() => go(firstOf(row - 1, mode, count))} />
              <input
                aria-label="Page number"
                inputMode="numeric"
                disabled={overview}
                value={typed ?? page + 1}
                onChange={(event) => setTyped(event.target.value)}
                onBlur={jump}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') jump()
                }}
              />
              <span className="count">/ {count}</span>
              <Tool icon="next" name="Next page" off={overview || row === rows - 1} onClick={() => go(firstOf(row + 1, mode, count))} />
              <Tool icon="last" name="Last page" off={overview || row === rows - 1} onClick={() => go(count - 1)} />
            </Group>
            <Group name="View">
              <Tool icon="single" name="Show single page" on={mode === 'single'} onClick={() => show('single')} />
              <Tool icon="facing" name="Show facing pages" on={mode === 'facing'} onClick={() => show('facing')} />
              <Tool icon="all" name="Show overview of all pages" on={overview} onClick={() => show('all')} />
            </Group>
            <button type="button" className="button print" aria-disabled={busy} onClick={print}>
              Print...
            </button>
          </div>
          {/* Focusable so that the keyboard can scroll it. */}
          <div className="print-view" ref={box} role="region" aria-label="Pages" tabIndex={0} onScroll={onScroll}>
            <div
              className="print-pages"
              style={{ width: columns * (width + GAP) + GAP, height: rows * step + GAP }}
            >
              {shown.map(({ blocks, index, left, y }) => (
                <div
                  key={index}
                  className="print-page"
                  role="group"
                  aria-label={`Page ${index + 1} of ${count}`}
                  style={{ left, top: y, width, height }}
                >
                  <div
                    className={landscape ? 'sheet landscape' : 'sheet'}
                    style={{ transform: `scale(${zoom})` }}
                  >
                    <Sheet blocks={blocks} number={index + 1} urls={urls} labels={images.map(({ label }) => label)} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Dialog>
      {failed && (
        <Dialog
          title="Print Failed"
          onClose={() => setFailed(false)}
          actions={
            <button type="button" className="button" onClick={() => setFailed(false)}>
              OK
            </button>
          }
        >
          <div className="dialog-body">
            <p className="dialog-text">The summary could not be printed. Check the printer and try again.</p>
          </div>
        </Dialog>
      )}
    </>
  )
}
