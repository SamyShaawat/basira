// The toolbar of the print preview: fit, zoom, orientation, page, view and Print.
import { useState, type ReactNode } from 'react'
import { cellOf, clampZoom, firstOf, type Mode, rowsOf, type Scale } from '../core/preview'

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

type Props = {
  mode: Mode
  scale: Scale
  zoom: number
  landscape: boolean
  /** The current page, from 0, and how many there are. */
  page: number
  count: number
  busy: boolean
  onMode: (mode: Mode) => void
  onScale: (scale: Scale) => void
  onLandscape: (landscape: boolean) => void
  onGo: (page: number) => void
  onPrint: () => void
}

export function PrintTools(props: Props) {
  const { mode, scale, zoom, landscape, page, count, busy } = props
  const { onMode, onScale, onLandscape, onGo, onPrint } = props
  /** What is typed in the page box, until Enter. */
  const [typed, setTyped] = useState<string>()
  const overview = mode === 'all'
  const rows = rowsOf(mode, count)
  const { row } = cellOf(page, mode, count)

  function jump() {
    const number = Number(typed)
    if (typed?.trim() && Number.isInteger(number)) onGo(number - 1)
    setTyped(undefined)
  }

  return (
    <div className="print-tools">
      <Group name="Fit">
        <Tool icon="width" name="Fit width" on={!overview && scale === 'width'} off={overview} onClick={() => onScale('width')} />
        <Tool icon="page" name="Fit page" on={!overview && scale === 'page'} off={overview} onClick={() => onScale('page')} />
      </Group>
      <Group name="Zoom">
        <select
          aria-label="Zoom"
          value={zooms.includes(zoom) ? zoom : 'now'}
          onChange={(event) => onScale(Number(event.target.value))}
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
        <Tool icon="out" name="Zoom out" off={clampZoom(zoom / STEP) === zoom} onClick={() => onScale(clampZoom(zoom / STEP))} />
        <Tool icon="in" name="Zoom in" off={clampZoom(zoom * STEP) === zoom} onClick={() => onScale(clampZoom(zoom * STEP))} />
      </Group>
      <Group name="Orientation">
        <Tool icon="portrait" name="Portrait" on={!landscape} onClick={() => onLandscape(false)} />
        <Tool icon="landscape" name="Landscape" on={landscape} onClick={() => onLandscape(true)} />
      </Group>
      <Group name="Page">
        <Tool icon="first" name="First page" off={overview || row === 0} onClick={() => onGo(0)} />
        <Tool icon="previous" name="Previous page" off={overview || row === 0} onClick={() => onGo(firstOf(row - 1, mode, count))} />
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
        <Tool icon="next" name="Next page" off={overview || row === rows - 1} onClick={() => onGo(firstOf(row + 1, mode, count))} />
        <Tool icon="last" name="Last page" off={overview || row === rows - 1} onClick={() => onGo(count - 1)} />
      </Group>
      <Group name="View">
        <Tool icon="single" name="Show single page" on={mode === 'single'} onClick={() => onMode('single')} />
        <Tool icon="facing" name="Show facing pages" on={mode === 'facing'} onClick={() => onMode('facing')} />
        <Tool icon="all" name="Show overview of all pages" on={overview} onClick={() => onMode('all')} />
      </Group>
      <button type="button" className="button print" aria-disabled={busy} onClick={onPrint}>
        Print...
      </button>
    </div>
  )
}
