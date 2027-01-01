// The pages of the print preview, scrolled. Each is the same boxes that main's document has.
import type { KeyboardEvent, RefObject } from 'react'
import { sheets } from '../core/pages'
import { cellOf, columnsOf, GAP, type Mode, rowsOf } from '../core/preview'
import { type Block, NOTICE_BODY, NOTICE_HEAD, TITLE } from '../core/report'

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

type Props = {
  box: RefObject<HTMLDivElement | null>
  onScroll: () => void
  onKeyDown: (event: KeyboardEvent) => void
  pages: Block[][]
  mode: Mode
  landscape: boolean
  zoom: number
  /** How far the view is scrolled, and its height. */
  top: number
  viewHeight: number
  urls: string[]
  labels: string[]
}

export function PrintPages(props: Props) {
  const { box, onScroll, onKeyDown, pages, mode, landscape, zoom, top, viewHeight, urls, labels } = props
  const count = pages.length
  const sheet = sheets[landscape ? 'landscape' : 'portrait']
  const [width, height] = [sheet.width * zoom, sheet.height * zoom]
  const shown = pages.flatMap((blocks, index) => {
    const cell = cellOf(index, mode, count)
    const y = GAP + cell.row * (height + GAP)
    // Only what is in view, and a screen more on each side.
    if (y + height < top - viewHeight || y > top + 2 * viewHeight) return []
    return [{ blocks, index, left: GAP + cell.column * (width + GAP), y }]
  })

  // Focusable so that the keyboard can scroll it.
  return (
    <div
      className="print-view"
      ref={box}
      role="region"
      aria-label="Pages"
      tabIndex={0}
      onScroll={onScroll}
      onKeyDown={onKeyDown}
    >
      <div
        className="print-pages"
        style={{ width: columnsOf(mode, count) * (width + GAP) + GAP, height: rowsOf(mode, count) * (height + GAP) + GAP }}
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
              <Sheet blocks={blocks} number={index + 1} urls={urls} labels={labels} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
