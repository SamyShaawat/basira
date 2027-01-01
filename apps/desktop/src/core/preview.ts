// Where the pages of the print preview lie: columns of equal page boxes with gaps between them.
export type Mode = 'single' | 'facing' | 'all'
/** The width or a whole page fits the view, or a chosen factor. */
export type Scale = 'width' | 'page' | number
type Size = { width: number; height: number }

export const GAP = 16
const LEAST = 0.05
const MOST = 8
export const clampZoom = (zoom: number) => Math.min(MOST, Math.max(LEAST, zoom))

export const columnsOf = (mode: Mode, pages: number) =>
  mode === 'single' ? 1 : mode === 'facing' ? 2 : Math.ceil(Math.sqrt(pages))

/** Facing pages lie as in a book: the first one is on the right. */
export function cellOf(page: number, mode: Mode, pages: number) {
  const at = mode === 'facing' ? page + 1 : page
  const columns = columnsOf(mode, pages)
  return { row: Math.floor(at / columns), column: at % columns }
}

export const rowsOf = (mode: Mode, pages: number) => cellOf(pages - 1, mode, pages).row + 1

/** The first page of a row. */
export const firstOf = (row: number, mode: Mode, pages: number) =>
  Math.max(0, row * columnsOf(mode, pages) - (mode === 'facing' ? 1 : 0))

/** All pages fit in the overview; else one row does. */
export function zoomOf(scale: Scale, mode: Mode, pages: number, sheet: Size, view: Size): number {
  if (typeof scale === 'number') return clampZoom(scale)
  const columns = columnsOf(mode, pages)
  const rows = mode === 'all' ? rowsOf(mode, pages) : 1
  const wide = (view.width - (columns + 1) * GAP) / (columns * sheet.width)
  const high = (view.height - (rows + 1) * GAP) / (rows * sheet.height)
  return clampZoom(scale === 'width' ? wide : Math.min(wide, high))
}
