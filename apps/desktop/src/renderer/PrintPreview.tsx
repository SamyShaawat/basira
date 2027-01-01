// The print preview: the page boxes that the PDF and the printer get, only scaled.
import { useEffect, useMemo, useRef, useState } from 'react'
import { sheets } from '../core/pages'
import { GAP, type Mode, type Scale, zoomOf } from '../core/preview'
import '../core/print.css'
import { Dialog } from './Dialog'
import { measurePages } from './measurePages'
import './preview.css'
import { PrintPages } from './PrintPages'
import { PrintTools } from './PrintTools'
import { usePaging, useViewSize } from './usePageView'
import type { Summary } from './useSummary'

export function PrintPreview({ summary, onClose }: { summary: Summary; onClose: () => void }) {
  const { text, images } = summary
  const [landscape, setLandscape] = useState(false)
  const [mode, setMode] = useState<Mode>('single')
  const [scale, setScale] = useState<Scale>('page')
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

  const view = useViewSize(box)
  const count = pages.length
  const sheet = sheets[landscape ? 'landscape' : 'portrait']
  const zoom = zoomOf(scale, mode, count, sheet, view)
  const { page, top, onScroll, onKeyDown, go } = usePaging(box, mode, count, sheet.height * zoom + GAP)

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
          <PrintTools
            mode={mode}
            scale={scale}
            zoom={zoom}
            landscape={landscape}
            page={page}
            count={count}
            busy={busy}
            onMode={show}
            onScale={setScale}
            onLandscape={setLandscape}
            onGo={go}
            onPrint={print}
          />
          <PrintPages
            box={box}
            onScroll={onScroll}
            onKeyDown={onKeyDown}
            pages={pages}
            mode={mode}
            landscape={landscape}
            zoom={zoom}
            top={top}
            viewHeight={view.height}
            urls={urls}
            labels={images.map(({ label }) => label)}
          />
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
