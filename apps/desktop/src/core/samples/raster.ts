// Small drawing kit for the sample images: seeded noise, anti-aliased polygons and tubes, on a grid in millimetres.
export type Point = [number, number]
/** x, y, z, radius in mm. */
export type Node3 = [number, number, number, number]

export function random(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Tileable smooth noise, about -1..1, one feature per `cell` texels. */
export function noiseTile(seed: number, cell: number): Float32Array {
  const rnd = random(seed)
  const n = 256 / cell
  const lattice = Float32Array.from({ length: n * n }, () => rnd() * 2 - 1)
  const out = new Float32Array(65536)
  for (let y = 0; y < 256; y++) {
    const gy = y / cell
    const y0 = Math.floor(gy)
    const fy = (gy - y0) ** 2 * (3 - 2 * (gy - y0))
    for (let x = 0; x < 256; x++) {
      const gx = x / cell
      const x0 = Math.floor(gx)
      const fx = (gx - x0) ** 2 * (3 - 2 * (gx - x0))
      const a = lattice[(y0 % n) * n + (x0 % n)]!
      const b = lattice[(y0 % n) * n + ((x0 + 1) % n)]!
      const c = lattice[((y0 + 1) % n) * n + (x0 % n)]!
      const d = lattice[((y0 + 1) % n) * n + ((x0 + 1) % n)]!
      out[y * 256 + x] = a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy
    }
  }
  return out
}

export const sample = (tile: Float32Array, x: number, y: number): number => tile[((y & 255) << 8) | (x & 255)]!

/** Piecewise linear interpolation in a table of [key, value...] rows with ascending keys. */
export function lerpTable<Values extends number[]>(table: [number, ...Values][], key: number): Values {
  let i = 1
  while (i < table.length - 1 && table[i]![0] < key) i++
  const a = table[i - 1]!
  const b = table[i]!
  const t = Math.min(1, Math.max(0, (key - a[0]) / (b[0] - a[0])))
  return a.slice(1).map((v, k) => (v) + ((b[k + 1]) - (v)) * t) as Values
}

/** Closed Catmull-Rom curve through the points. */
export function smooth(points: Point[], steps = 8): Point[] {
  const out: Point[] = []
  const n = points.length
  for (let i = 0; i < n; i++) {
    const p0 = points[(i + n - 1) % n]!
    const p1 = points[i]!
    const p2 = points[(i + 1) % n]!
    const p3 = points[(i + 2) % n]!
    for (let s = 0; s < steps; s++) {
      const t = s / steps
      const at = (k: 0 | 1) =>
        0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t +
          (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t)
      out.push([at(0), at(1)])
    }
  }
  return out
}

export function oval(cx: number, cy: number, rx: number, ry: number, angle = 0, wobble = 0, seed = 1): Point[] {
  const rnd = random(seed)
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const points: Point[] = []
  for (let i = 0; i < 12; i++) {
    const t = (i / 12) * 2 * Math.PI
    const k = 1 + (rnd() - 0.5) * wobble
    const u = Math.cos(t) * rx * k
    const v = Math.sin(t) * ry * k
    points.push([cx + u * c - v * s, cy + u * s + v * c])
  }
  return smooth(points, 6)
}

/** A float image whose pixel (i, j) has its centre at (x0 + i*step, y0 + j*step) mm. */
export class Grid {
  readonly data: Float32Array
  private readonly mask: Float32Array
  /** Sub-rows per pixel row of a polygon: fewer is faster and rougher. */
  subRows = 2
  readonly width: number
  readonly height: number
  readonly x0: number
  readonly y0: number
  readonly step: number

  constructor(width: number, height: number, x0: number, y0: number, step: number, fill = 0) {
    this.width = width
    this.height = height
    this.x0 = x0
    this.y0 = y0
    this.step = step
    this.data = new Float32Array(width * height).fill(fill)
    this.mask = new Float32Array(width * height)
  }

  /** Scanline fill with sub-rows and exact horizontal coverage. `add` sums instead of painting over. */
  poly(points: Point[], value: number, alpha = 1, add = false): void {
    const { width, height, data, subRows } = this
    const n = points.length
    const px = new Float64Array(n)
    const py = new Float64Array(n)
    let low = Infinity
    let high = -Infinity
    for (let i = 0; i < n; i++) {
      px[i] = Math.min(width, Math.max(0, (points[i]![0] - this.x0) / this.step + 0.5))
      py[i] = (points[i]![1] - this.y0) / this.step + 0.5
      low = Math.min(low, py[i]!)
      high = Math.max(high, py[i]!)
    }
    const top = Math.max(0, Math.floor(low))
    const bottom = Math.min(height, Math.ceil(high))
    if (bottom <= top) return
    // Where each sub-row crosses the outline.
    const rows: number[][] = Array.from({ length: (bottom - top) * subRows }, () => [])
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const [from, to] = py[i]! < py[j]! ? [i, j] : [j, i]
      const first = Math.max(0, Math.ceil((py[from]! - top) * subRows - 0.5))
      const end = Math.min(rows.length, Math.ceil((py[to]! - top) * subRows - 0.5))
      for (let r = first; r < end; r++) {
        const y = top + (r + 0.5) / subRows
        rows[r]!.push(px[from]! + ((y - py[from]!) / (py[to]! - py[from]!)) * (px[to]! - px[from]!))
      }
    }
    // Coverage is built as differences, so the inside of a span costs nothing extra.
    const delta = new Float64Array(width + 2)
    for (let row = top; row < bottom; row++) {
      let left = width
      let right = 0
      for (let r = (row - top) * subRows; r < (row - top + 1) * subRows; r++) {
        const cross = rows[r]!.sort((a, b) => a - b)
        for (let k = 0; k < cross.length; k++) {
          const x = Math.floor(cross[k]!)
          const part = (cross[k]! - x) / subRows
          const sign = k % 2 ? -1 : 1
          delta[x]! += sign * (1 / subRows - part)
          delta[x + 1]! += sign * part
          left = Math.min(left, x)
          right = Math.max(right, x + 2)
        }
      }
      let cover = 0
      for (let x = left; x < Math.min(right, width + 2); x++) {
        cover += delta[x]!
        delta[x] = 0
        if (cover > 1e-6 && x < width) {
          const at = row * width + x
          data[at]! += (add ? value : value - data[at]!) * Math.min(1, cover) * alpha
        }
      }
    }
  }

  /** An open line of the given thickness. */
  line(points: Point[], thickness: number, value: number, alpha = 1): void {
    this.tube(points.map((p): Node3 => [p[0], p[1], 0, thickness / 2]), 0, (d, c) => d + (value - d) * c * alpha)
  }

  /**
   * The cut of a tube through the slab |z' - z| <= half. `blend(old, coverage)` returns the new pixel.
   */
  tube(path: Node3[], z: number, blend: (old: number, coverage: number) => number, half = 0.5): void {
    const edge = 1 / this.step
    this.stamp(path, z, (r, across, along) => {
      const dz = Math.max(0, along - half)
      if (dz >= r) return 0
      const cover = (Math.sqrt(r * r - dz * dz) - across) * edge + 0.5
      return cover > 1 ? 1 : cover
    }, blend)
  }

  /** Line integral (chord length in mm) of a tube seen along the third coordinate, hollow if `core` < 1. */
  chord(path: Node3[], density: number, core = 1): void {
    const inner = 1 - core
    this.stamp(path, 0, (r, d) => {
      if (d >= r) return 0
      const out = 2 * Math.sqrt(r * r - d * d)
      const q = r * core
      return inner && d < q ? out - inner * 2 * Math.sqrt(q * q - d * d) : out
    }, (old, v) => old + v * density)
  }

  /**
   * For each pixel near a segment, `value(radius, distance in the plane, distance along z)` at the closest
   * point of the segment. The largest value over the whole path is then blended in once.
   */
  private stamp(
    path: Node3[],
    z: number,
    value: (r: number, across: number, along: number) => number,
    blend: (old: number, v: number) => number,
  ): void {
    const { width, height, data, mask, step, x0, y0 } = this
    let left = width
    let right = -1
    let top = height
    let bottom = -1
    for (let s = 0; s + 1 < path.length; s++) {
      const [ax, ay, az, ar] = path[s]!
      const [bx, by, bz, br] = path[s + 1]!
      const dx = bx - ax
      const dy = by - ay
      // A flat drawing (a chord) has z = 0 throughout.
      const dz = bz - az
      const length2 = dx * dx + dy * dy + dz * dz || 1
      const reach = Math.max(ar, br) + step
      if (Math.min(az, bz) - reach - 3 > z || Math.max(az, bz) + reach + 3 < z) continue
      const x1 = Math.max(0, Math.ceil((Math.min(ax, bx) - reach - x0) / step))
      const x2 = Math.min(width - 1, Math.floor((Math.max(ax, bx) + reach - x0) / step))
      const y1 = Math.max(0, Math.ceil((Math.min(ay, by) - reach - y0) / step))
      const y2 = Math.min(height - 1, Math.floor((Math.max(ay, by) + reach - y0) / step))
      for (let y = y1; y <= y2; y++) {
        const py = y0 + y * step - ay
        for (let x = x1; x <= x2; x++) {
          const px = x0 + x * step - ax
          let t = (px * dx + py * dy + (z - az) * dz) / length2
          t = t < 0 ? 0 : t > 1 ? 1 : t
          const ex = px - t * dx
          const ey = py - t * dy
          const across2 = ex * ex + ey * ey
          if (across2 >= reach * reach) continue
          const v = value(ar + (br - ar) * t, Math.sqrt(across2), Math.abs(az + dz * t - z))
          if (v > mask[y * width + x]!) mask[y * width + x] = v
        }
      }
      left = Math.min(left, x1)
      right = Math.max(right, x2)
      top = Math.min(top, y1)
      bottom = Math.max(bottom, y2)
    }
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        const at = y * width + x
        if (mask[at]! > 0) {
          data[at] = blend(data[at]!, mask[at]!)
          mask[at] = 0
        }
      }
    }
  }
}

/** Separable 1-2-1 style blur, `amount` 0..0.33 per neighbour. */
export function blur(data: Float32Array, width: number, amount: number): void {
  const keep = 1 - 2 * amount
  for (const [stride, run] of [[1, width], [width, data.length / width]] as const) {
    for (let line = 0; line < data.length / run; line++) {
      let at = stride === 1 ? line * width : line
      let prev = data[at]!
      for (let i = 0; i < run; i++, at += stride) {
        const here = data[at]!
        data[at] = here * keep + (prev + (i + 1 < run ? data[at + stride]! : here)) * amount
        prev = here
      }
    }
  }
}
