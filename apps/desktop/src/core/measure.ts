// The geometry of length, angle and elliptical region measurements, and their text.

/** Image pixels: x = column, y = row, continuous; the CENTRE of the first pixel is (0, 0). */
export type Point = { x: number; y: number }

/** Distance between rows and between columns: mm, or 1 pixel when uncalibrated. */
export type Calibration = { kind: 'mm' | 'detector' | 'uncalibrated'; row: number; column: number }

const valid = (spacing?: readonly number[]): spacing is readonly [number, number] =>
  spacing?.length === 2 && spacing.every((v) => Number.isFinite(v) && v > 0)

/** From Pixel Spacing and Imager Pixel Spacing, both [row spacing, column spacing]. */
export function calibrationOf(
  pixelSpacing?: readonly number[],
  imagerPixelSpacing?: readonly number[],
): Calibration {
  if (valid(pixelSpacing)) return { kind: 'mm', row: pixelSpacing[0], column: pixelSpacing[1] }
  if (valid(imagerPixelSpacing))
    return { kind: 'detector', row: imagerPixelSpacing[0], column: imagerPixelSpacing[1] }
  return { kind: 'uncalibrated', row: 1, column: 1 }
}

export function length(a: Point, b: Point, { row, column }: Calibration): number {
  return Math.hypot((b.x - a.x) * column, (b.y - a.y) * row)
}

/** Degrees from 0 to 180 between the arms; none when an arm ends on the vertex. */
export function angle(
  vertex: Point,
  a: Point,
  b: Point,
  { row, column }: Calibration,
): number | undefined {
  const [ax, ay] = [(a.x - vertex.x) * column, (a.y - vertex.y) * row]
  const [bx, by] = [(b.x - vertex.x) * column, (b.y - vertex.y) * row]
  if ((!ax && !ay) || (!bx && !by)) return undefined
  return (Math.atan2(Math.abs(ax * by - ay * bx), ax * bx + ay * by) * 180) / Math.PI
}

/** One frame of stored values, row by row, with the file's rescale values as they are. */
export type Image = {
  pixels: ArrayLike<number>
  rows: number
  columns: number
  modality: string
  slope?: number
  intercept?: number
}

export type RoiStats = {
  count: number
  mean: number
  /** Population standard deviation: the pixels are the whole region, not a sample of it. */
  sd: number
  min: number
  max: number
  /** Of the drawn ellipse, also where it leaves the image: mm², or px² when uncalibrated. */
  area: number
  unit: 'HU' | ''
}

/** The pixels whose centre is inside the axis-aligned ellipse between two corners. */
export function ellipse(
  { pixels, rows, columns, modality, slope, intercept }: Image,
  a: Point,
  b: Point,
  calibration: Calibration,
): RoiStats | undefined {
  const [cx, cy] = [(a.x + b.x) / 2, (a.y + b.y) / 2]
  const [rx, ry] = [Math.abs(b.x - a.x) / 2, Math.abs(b.y - a.y) / 2]
  if (!rx || !ry) return undefined
  const rescaled = Number.isFinite(slope) && Number.isFinite(intercept) && slope !== 0
  const [m, c] = rescaled ? [slope!, intercept!] : [1, 0]

  let [count, mean, squares, min, max] = [0, 0, 0, Infinity, -Infinity]
  for (let y = Math.max(0, Math.ceil(cy - ry)); y <= Math.min(rows - 1, cy + ry); y++)
    for (let x = Math.max(0, Math.ceil(cx - rx)); x <= Math.min(columns - 1, cx + rx); x++) {
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 > 1) continue
      const value = pixels[y * columns + x]! * m + c
      // Welford's running mean and sum of squared differences.
      const delta = value - mean
      mean += delta / ++count
      squares += delta * (value - mean)
      min = Math.min(min, value)
      max = Math.max(max, value)
    }
  if (!count) return undefined
  return {
    count,
    mean,
    sd: Math.sqrt(squares / count),
    min,
    max,
    area: Math.PI * rx * calibration.column * ry * calibration.row,
    unit: rescaled && modality === 'CT' ? 'HU' : '',
  }
}

/** The text on the image and the text of the line below it. */
export type MeasureText = { label: string; line: string }

const marks = { mm: '', detector: ' at detector', uncalibrated: ' (uncalibrated)' }
const unitOf = ({ kind }: Calibration) => (kind === 'uncalibrated' ? 'px' : 'mm')
/** One decimal, and no "-0.0". */
const decimal = (v: number) => v.toFixed(1).replace(/^-(?=0\.0$)/, '')

export function lengthText(value: number, calibration: Calibration): MeasureText {
  const text = `${decimal(value)} ${unitOf(calibration)}${marks[calibration.kind]}`
  return { label: text, line: `Distance: ${text}` }
}

export function angleText(degrees: number): MeasureText {
  return { label: `${decimal(degrees)} deg`, line: `Angle: ${decimal(degrees)} degrees` }
}

export function roiText(
  { mean, sd, area, unit }: RoiStats,
  calibration: Calibration,
): MeasureText {
  const size = area < 10 ? area.toFixed(1) : area.toFixed(0)
  const surface = `${size} ${unitOf(calibration)}²${marks[calibration.kind]}`
  const value = unit ? `${decimal(mean)} ${unit}` : decimal(mean)
  return {
    label: `Mean ${decimal(mean)} ± ${decimal(sd)} · ${surface}`,
    line: `ROI mean ${value} (SD ${decimal(sd)}), area ${surface}`,
  }
}
