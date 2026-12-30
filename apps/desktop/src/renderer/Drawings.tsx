// The measurements over the image, at the places of the canvas.
import type { Point, RoiStats } from '../core/measure'

/**
 * In image points. A length has its two ends, an angle its corner and then the end of each
 * arm, a region two corners of the box around its oval.
 */
export type Measurement = (
  | { kind: 'length' | 'angle'; points: Point[] }
  | { kind: 'roi'; points: Point[]; stats?: RoiStats }
) & {
  /** What a summary says of a finished one. */
  note?: string
}

type Place = [number, number]
export type Drawing = { kind: Measurement['kind']; points: Place[]; label?: string }

/** Whether some part of the line is within the area from (0, 0): Liang-Barsky clipping. */
function crosses([x1, y1]: Place, [x2, y2]: Place, width: number, height: number) {
  let [from, to] = [0, 1]
  for (const [p, q] of [
    [x1 - x2, x1],
    [x2 - x1, width - x1],
    [y1 - y2, y1],
    [y2 - y1, height - y1],
  ] as const) {
    if (p < 0) from = Math.max(from, q / p)
    else if (p > 0) to = Math.min(to, q / p)
    else if (q < 0) return false
  }
  return from <= to
}

/** The box of an oval: its middle and radii. */
function oval([[x1, y1], [x2, y2]]: Place[] & [Place, Place]) {
  return { cx: (x1 + x2) / 2, cy: (y1 + y2) / 2, rx: Math.abs(x2 - x1) / 2, ry: Math.abs(y2 - y1) / 2 }
}

/**
 * Whether some part of the oval line is within the area. Seen from the oval as a unit circle
 * the area is a rectangle: the circle meets it when its nearest point is inside the circle
 * and its farthest corner is not.
 */
function ringCrosses(ends: [Place, Place], width: number, height: number) {
  const { cx, cy, rx, ry } = oval(ends)
  if (!rx || !ry) return crosses(...ends, width, height)
  const [left, right] = [-cx / rx, (width - cx) / rx]
  const [top, bottom] = [-cy / ry, (height - cy) / ry]
  const nearest = Math.hypot(Math.max(left, Math.min(0, right)), Math.max(top, Math.min(0, bottom)))
  const farthest = Math.hypot(Math.max(-left, right), Math.max(-top, bottom))
  return nearest <= 1 && farthest >= 1
}

/** Where line `i` starts: both arms of an angle at its corner, which is its first point. */
const start = (kind: Drawing['kind'], i: number) => (kind === 'angle' ? 0 : i)

/**
 * Puts the label at its place, moved into the image area if need be. A drawing that is
 * completely out of view has none. A length's label is centred on the place, others start there.
 */
function place(text: SVGTextElement | null, { kind, points }: Drawing) {
  if (!text) return
  const { clientWidth: width, clientHeight: height } = text.ownerSVGElement!
  const ends = points as [Place, Place]
  let shown: boolean
  let x: number, y: number
  if (kind === 'roi') {
    const { cx, cy, rx, ry } = oval(ends)
    shown = ringCrosses(ends, width, height)
    ;[x, y] = [cx - rx, cy - ry - 10]
  } else {
    shown = points.slice(1).some((end, i) => crosses(points[start(kind, i)]!, end, width, height))
    const [[x1, y1], [x2, y2]] = ends
    ;[x, y] = kind === 'angle' ? [x1 + 6, y1 - 10] : [(x1 + x2) / 2, (y1 + y2) / 2 - 6]
  }
  text.setAttribute('visibility', shown ? 'visible' : 'hidden')
  const length = text.getComputedTextLength()
  const before = kind === 'length' ? length / 2 : 0
  const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v))
  text.setAttribute('x', String(clamp(x, before + 2, width - length + before - 2)))
  text.setAttribute('y', String(clamp(y, 17, height - 5)))
}

export function Drawings({ drawings }: { drawings: Drawing[] }) {
  return (
    <svg className="drawings">
      {drawings.map((drawing, i) => {
        const { kind, points, label } = drawing
        return (
          <g key={i} className={kind}>
            {kind === 'roi' ? (
              <ellipse {...oval(points as [Place, Place])} />
            ) : (
              points.slice(1).map(([x, y], j) => {
                const [x1, y1] = points[start(kind, j)]!
                return <line key={j} x1={x1} y1={y1} x2={x} y2={y} />
              })
            )}
            {label !== undefined && <text ref={(text) => place(text, drawing)}>{label}</text>}
          </g>
        )
      })}
    </svg>
  )
}
