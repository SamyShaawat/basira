// The measurements over the image, at the places of the canvas.
import type { Point } from '../core/measure'

export type Line = { a: Point; b: Point }
type Place = [number, number]
type Drawing = { ends: [Place, Place]; label: string }

/** Whether some part of the line is within the area from (0, 0): Liang-Barsky clipping. */
function crosses([[x1, y1], [x2, y2]]: [Place, Place], width: number, height: number) {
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

/**
 * Puts the label above the middle of its line, moved into the image area if need be. A line
 * that is completely out of view has none.
 */
function place(text: SVGTextElement | null, ends: [Place, Place]) {
  if (!text) return
  const { clientWidth, clientHeight } = text.ownerSVGElement!
  const shown = crosses(ends, clientWidth, clientHeight)
  text.setAttribute('visibility', shown ? 'visible' : 'hidden')
  const [[x1, y1], [x2, y2]] = ends
  const [x, y] = [(x1 + x2) / 2, (y1 + y2) / 2 - 6]
  const half = text.getComputedTextLength() / 2 + 2
  const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v))
  text.setAttribute('x', String(clamp(x, half, clientWidth - half)))
  text.setAttribute('y', String(clamp(y, 17, clientHeight - 5)))
}

export function Drawings({ drawings }: { drawings: Drawing[] }) {
  return (
    <svg className="drawings">
      {drawings.map(({ ends, label }, i) => (
        <g key={i}>
          <line x1={ends[0][0]} y1={ends[0][1]} x2={ends[1][0]} y2={ends[1][1]} />
          <text ref={(text) => place(text, ends)}>{label}</text>
        </g>
      ))}
    </svg>
  )
}
