// What the measurements of an image show: their words, their drawings and the line under the image.
import {
  angle,
  angleNote,
  angleText,
  length,
  lengthNote,
  lengthText,
  type MeasureText,
  type Point,
  roiNote,
  roiText,
} from '../core/measure'
import type { Drawing, Measurement } from './Drawings'
import type { View } from './viewport'

export const COLOUR = 'ROI needs a greyscale image.'
export const HINT = 'Point at the image to see the position and value.'

/** The nearest point of the image: its pixels reach half a pixel around their centres. */
export const within = ({ x, y }: Point, { columns, rows }: View) => ({
  x: Math.min(columns - 0.5, Math.max(-0.5, x)),
  y: Math.min(rows - 0.5, Math.max(-0.5, y)),
})
export const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y

/** The words of a measurement, on the image and in a summary. */
export function textOf(
  measurement: Measurement,
  { calibration }: View,
): (MeasureText & { note: string }) | undefined {
  const { points } = measurement
  const [a, b, c] = points as [Point, Point, Point?]
  if (measurement.kind === 'roi') {
    const { stats } = measurement
    return stats && { ...roiText(stats, calibration), note: roiNote(stats) }
  }
  if (measurement.kind === 'length') {
    if (same(a, b)) return undefined
    const value = length(a, b, calibration)
    return { ...lengthText(value, calibration), note: lengthNote(value, calibration) }
  }
  // No second arm while the pointer is still on the end of the first.
  const degrees = c && !same(b, c) ? angle(a, b, c, calibration) : undefined
  return degrees === undefined ? undefined : { ...angleText(degrees), note: angleNote(degrees) }
}

/** The measurements as they are drawn on the image on the screen. */
export const drawingsOf = (all: Measurement[], view: View): Drawing[] =>
  all.flatMap((measurement) => {
    const { kind, points } = measurement
    // Without a move there is nothing yet.
    const distinct = points.filter(
      (p, i) => !i || (!same(p, points[i - 1]!) && !same(p, points[0]!)),
    )
    if (distinct.length < 2) return []
    const label = textOf(measurement, view)?.label
    return [{ kind, points: distinct.map(view.toCanvas), label }]
  })

/** What the line under the playback bar goes by, besides the measurements of the image. */
type Line = {
  /** The measurement being drawn on this image. */
  drawing: Measurement | undefined
  /** The image whose new measurement, or refusal, keeps the line. */
  held: string
  /** The colour image on which a region was asked for. */
  refused: string
  pointer: [number, number] | undefined
}

/** The line under the playback bar. */
export function lineText(view: View, all: Measurement[], line: Line): string {
  const { drawing, held, refused, pointer } = line
  // Of the last one that has a value.
  const last = all.map((measurement) => textOf(measurement, view)?.line).findLast(Boolean)
  const fresh = held === view.instance ? (refused === view.instance ? COLOUR : last) : undefined
  const drawn = drawing && textOf(drawing, view)?.line
  return drawn ?? fresh ?? (pointer && view.read(pointer)) ?? last ?? HINT
}
