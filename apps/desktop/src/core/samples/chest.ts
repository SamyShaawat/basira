// A procedural chest: one anatomical model in patient millimetres (LPS: +x left, +y posterior, +z up).
// The CT slices cut it; the scout and the X-rays are line integrals through the same model.
import { blur, Grid, lerpTable, noiseTile, oval, random, sample, smooth, type Node3, type Point } from './raster'

export const NODULE = { x: -74.609375, y: -8.984375, z: 32, diameter: 8, hu: 30 }

// z, half width, front y, back y
const BODY: [number, number, number, number][] = [[-270, 155, -100, 118], [-170, 148, -102, 115], [-80, 160, -112, 124], [-20, 166, -120, 126],
  [52, 176, -118, 128], [97, 190, -108, 128], [120, 195, -88, 122], [133, 178, -78, 112], [145, 130, -65, 100],
  [165, 66, -55, 80], [215, 58, -50, 70]]
const CAVITY: [number, number, number, number][] = [[-180, 136, -86, 100], [-125, 142, -92, 105], [-60, 140, -95, 102], [-20, 134, -92, 100],
  [30, 124, -85, 100], [52, 116, -78, 100], [74, 106, -68, 97], [97, 92, -52, 92], [120, 70, -38, 85],
  [138, 42, -22, 72]]
// z, half width of the mediastinum in front, in the middle and behind
const MEDIASTINUM: [number, number, number, number][] = [[-180, 10, 14, 22], [-100, 14, 22, 24], [-60, 18, 26, 26], [-20, 10, 34, 26], [30, 8, 32, 26],
  [74, 18, 38, 30], [97, 30, 46, 34], [138, 40, 44, 40]]
// z, centre x, centre y, half axes
const HEART: [number, number, number, number, number][] = [[-100, 34, -40, 16, 12], [-82, 32, -38, 60, 44], [-58, 24, -34, 64, 49], [-36, 14, -28, 52, 45],
  [-14, 5, -24, 37, 33], [2, 0, -22, 16, 16]]

/** Right half of the inside of the rib cage, from the back midline to the front, in units of the table. */
const HALF: Point[] = [[0, 0.24], [0.17, 0.46], [0.4, 0.93], [0.67, 0.95], [0.89, 0.64], [1, 0.08], [0.94, -0.42],
  [0.73, -0.8], [0.4, -0.97], [0, -1]]
const RING = smooth([...HALF, ...HALF.slice(1, -1).reverse().map(([x, y]): Point => [-x, y])], 8)
const HALF_STEPS = (HALF.length - 1) * 8

/** A point of the cavity wall, `off` mm outwards; t runs 0 (spine) to 1 (sternum); side -1 is the patient's right. */
function wall(z: number, t: number, side: number, off = 0): Point {
  const [w, front, back] = lerpTable(CAVITY, z)
  const i = Math.min(HALF_STEPS - 1e-6, Math.max(0, t * HALF_STEPS))
  const a = RING[Math.floor(i)]!
  const b = RING[Math.floor(i) + 1]!
  const u = a[0] + (b[0] - a[0]) * (i % 1)
  const v = a[1] + (b[1] - a[1]) * (i % 1)
  const x = u * w
  const y = v > 0 ? v * back : -v * front
  const d = Math.hypot(x, y - 8) || 1
  return [side * (x + (x / d) * off), y + ((y - 8) / d) * off]
}

const cavity = (z: number, off: number): Point[] =>
  Array.from({ length: 96 }, (_, i) => wall(z, i < 48 ? i / 48 : (96 - i) / 48, i < 48 ? -1 : 1, off))

function skin(z: number, inset: number): Point[] {
  const [w, front, back] = lerpTable(BODY, z)
  return Array.from({ length: 144 }, (_, i): Point => {
    const t = (i / 144) * 2 * Math.PI
    const s = Math.sin(t)
    const c = Math.cos(t)
    const x = Math.sign(s) * Math.abs(s) ** 0.78 * (w - inset)
    let y = Math.sign(c) * Math.abs(c) ** (c > 0 ? 0.62 : 0.72) * (c > 0 ? back - inset : front + inset) * (c > 0 ? 1 : -1)
    if (c > 0) y -= 7 * Math.exp(-((x / 16) ** 2))
    const k = 1 + 0.008 * Math.sin(5 * t + z / 40) + 0.006 * Math.sin(11 * t + z / 17)
    return [x * k, y * k]
  })
}

/** A muscle lying on the chest wall between two positions, thickest in the middle. */
function band(z: number, side: number, t0: number, t1: number, off: number, thick: number): Point[] {
  const n = 16
  const at = (i: number, outer: boolean) => {
    const s = i / n
    const bulge = thick * Math.sin(Math.PI * (0.04 + 0.92 * s)) ** 0.6
    return wall(z, t0 + (t1 - t0) * s, side, off + (outer ? bulge * (1 + 0.08 * Math.sin(9 * s + z / 9)) : 0))
  }
  const [w, front, back] = lerpTable(BODY, z)
  return [...Array.from({ length: n + 1 }, (_, i) => at(i, false)), ...Array.from({ length: n + 1 }, (_, i) => at(n - i, true))]
    .map(([x, y]): Point => {
      const k = Math.min(1, (Math.abs(x / (w - 8)) ** 2.6 + Math.abs(y / (y > 0 ? back - 7 : -front - 7)) ** 2.6) ** (-1 / 2.6))
      return [x * k, y * k]
    })
}

/** 0 outside the range, 1 inside, with a ramp of `soft` mm, so nothing starts abruptly on the films. */
const ramp = (z: number, low: number, high: number, soft = 24) => Math.min(1, Math.max(0, Math.min(z - low, high - z) / soft))

function muscle(g: Grid, points: Point[], hu: number): void {
  g.poly(points, hu)
  g.line([...points, points[0]!], 2.8, -95, 0.9)
}

const vertebraY = (z: number) => 0.24 * lerpTable(CAVITY, z)[2] + 16

const tube = (...nodes: Node3[]): Node3[] => {
  // Round the corners of a path so vessels and bones curve.
  const at = (i: number) => nodes[Math.min(nodes.length - 1, Math.max(0, i))]!
  const out: Node3[] = []
  for (let i = 0; i + 1 < nodes.length; i++) {
    for (let s = 0; s < 6; s++) {
      const t = s / 6
      out.push(at(i).map((p1, k) => {
        const p0 = at(i - 1)[k]!
        const p2 = at(i + 1)[k]!
        const p3 = at(i + 2)[k]!
        return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t)
      }) as Node3)
    }
  }
  out.push(nodes[nodes.length - 1]!)
  return out
}
const mirror = (path: Node3[]): Node3[] => path.map(([x, y, z, r]) => [-x, y, z, r])
const both = (path: Node3[]) => [path, mirror(path)]

function ribs() {
  const bone: Node3[][] = []
  const cartilage: Node3[][] = []
  for (let i = 0; i < 12; i++) {
    const zBack = 146 - i * 22
    const drop = Math.min(92, 28 + i * 11)
    const end = i < 7 ? 0.84 : i < 10 ? 0.72 : 0.48
    for (const side of [-1, 1]) {
      const path: Node3[] = [[side * 15, vertebraY(zBack) + 8, zBack + 4, 5]]
      for (let s = 0; s <= 24; s++) {
        const t = 0.13 + (end - 0.13) * (s / 24)
        const z = zBack - drop * Math.min(1, (t - 0.13) / 0.72) ** 1.3
        const [x, y] = wall(z, t, side, 7.5 + 1.8 * Math.sin(s * 0.7 + i * 2.3 + side) + 0.9 * Math.sin(s * 1.9 + i))
        const taper = Math.min(1, 0.45 + (24 - s) * 0.14)
        const uneven = 1 + 0.09 * Math.sin(s * 0.8 + i * 1.7 + side * 2) + 0.04 * Math.sin(s * 1.9 + i)
        path.push([x, y, z + 2 * Math.sin(s * 0.5 + i + side), (i === 0 ? 4.5 : 5.8) * taper * uneven])
      }
      bone.push(path)
      const [x, y, z] = path[path.length - 1]!
      if (i < 7) {
        const zs = z + 14 + i * 4
        const front = lerpTable(CAVITY, zs)[1]
        cartilage.push(tube([x, y, z, 5], [x * 0.55, (y + front) / 2 - 8, z + 2, 4.5], [side * 15, front - 8, zs, 4.5]))
      }
    }
  }
  return { bone, cartilage }
}

/** Hounsfield values of a contrast scan. */
const BLOOD = 180
const MYOCARDIUM = 90
const LIVER = 110
const SPLEEN = 120

interface Vessel { path: Node3[]; hu: number }

function greatVessels(): Vessel[] {
  const v = (hu: number, ...nodes: Node3[]): Vessel => ({ path: tube(...nodes), hu })
  return [
    // aorta: root, ascending, arch, descending
    v(BLOOD, [6, -18, -46, 15], [-10, -36, -20, 17], [-20, -40, 10, 17], [-19, -38, 34, 16], [-8, -30, 54, 14],
      [10, -12, 60, 13.5], [24, 10, 56, 13], [29, 23, 36, 12.5], [30, 24, -20, 12], [23, 17, -90, 11.5], [14, 14, -190, 11], [10, 12, -275, 10]),
    v(BLOOD, [-33, -32, -34, 11], [-34, -34, 10, 10], [-33, -30, 58, 10]), // superior vena cava
    v(BLOOD, [10, -46, -34, 13], [15, -40, -12, 14], [18, -26, 8, 13]), // pulmonary trunk
    v(BLOOD, [16, -22, 6, 11], [-2, -12, 8, 10], [-26, -10, 4, 9.5], [-44, -4, -2, 8], [-58, 4, -14, 6]),
    v(BLOOD, [18, -26, 8, 12], [30, -6, 20, 11], [46, 10, 18, 9], [58, 16, 2, 7]),
    v(BLOOD, [-10, -30, 55, 8], [-18, -26, 80, 7.5], [-24, -18, 100, 6]), // brachiocephalic trunk
    v(BLOOD, [-24, -18, 100, 5], [-18, -8, 135, 4.5], [-20, -6, 200, 4]),
    v(BLOOD, [-24, -18, 100, 5], [-50, -18, 115, 4.5], [-105, -12, 114, 4.5], [-165, 0, 95, 4]),
    v(BLOOD, [6, -18, 58, 6], [13, -16, 100, 5], [19, -8, 140, 4.5], [20, -6, 200, 4]), // left carotid
    v(BLOOD, [20, -4, 58, 6], [27, 4, 95, 5.5], [50, -6, 120, 5], [105, -12, 114, 4.5], [165, 0, 95, 4]),
    v(BLOOD, [-33, -30, 56, 9], [-12, -48, 72, 7], [18, -46, 84, 7], [45, -36, 104, 6], [110, -26, 108, 5]), // veins
    v(BLOOD, [-33, -30, 56, 9], [-38, -30, 86, 8], [-50, -30, 104, 6.5], [-110, -26, 108, 5]),
    v(150, [-26, -20, -80, 12], [-30, -22, -140, 12], [-24, 4, -200, 11], [-18, 6, -275, 10]), // vena cava below
    v(BLOOD, [-30, -8, 0, 5], [-12, 16, -26, 7], [6, 6, -30, 9]), // pulmonary veins to the left atrium
    v(BLOOD, [52, 6, -12, 5], [32, 8, -30, 7], [10, 6, -32, 9]),
  ]
}

const TRACHEA = tube([0, -2, 215, 9.5], [0, 2, 130, 9.5], [-2, 8, 80, 10], [-4, 12, 40, 10.5], [-4, 13, 26, 10])
const BRONCHI = [
  tube([-4, 13, 30, 9], [-20, 14, 14, 7.5], [-32, 12, 4, 6], [-46, 12, -10, 4], [-62, 14, -30, 3]),
  tube([-24, 13, 11, 5], [-44, 2, 22, 3.5], [-60, -8, 36, 2.5]),
  tube([-4, 13, 30, 8], [16, 18, 16, 6.5], [34, 18, 4, 5.5], [48, 16, -12, 4], [62, 20, -32, 3]),
  tube([34, 18, 4, 4], [52, 4, 14, 3], [68, -10, 24, 2]),
]
const ESOPHAGUS = tube([0, 16, 215, 7], [3, 24, 100, 7.5], [8, 30, 30, 7.5], [2, 14, -50, 8], [14, 6, -120, 8])

/** The height below which the slice is abdomen, for the dome on one side. */
const DOMES = [{ x: -62, y: -16, top: -66 }, { x: 68, y: -18, top: -86 }]
const dome = (x: number, y: number) =>
  Math.max(...DOMES.map((d) => d.top - 46 * (((x - d.x) / 82) ** 2 + ((y - d.y) / 92) ** 2)))

/** Branching pulmonary vessels, grown from each hilum towards random targets inside the lung. */
function lungVessels(): Node3[][] {
  const rnd = random(41)
  const inLung = (x: number, y: number, z: number) => {
    const [w, front, back] = lerpTable(CAVITY, z)
    const v = (y - 8) / (y > 8 ? back - 10 : front - 2)
    return z < 130 && (x / (w - 6)) ** 2 + v * v < 0.95 && z > dome(x, y) + 4
  }
  const out: Node3[][] = []
  const grow = (from: Node3, dir: number[], length: number, depth: number) => {
    const d = dir.map((c) => c + (rnd() - 0.5) * 0.9)
    const n = Math.hypot(...d) || 1
    const end = from.slice(0, 3).map((c, k) => c + (d[k]! / n) * length)
    if (!inLung(end[0]!, end[1]!, end[2]!)) return
    const r = from[3] * 0.78
    const mid = from.slice(0, 3).map((c, k) => (c + end[k]!) / 2 + (rnd() - 0.5) * length * 0.25)
    const to: Node3 = [end[0]!, end[1]!, end[2]!, r]
    out.push([from, [mid[0]!, mid[1]!, mid[2]!, (from[3] + r) / 2], to])
    if (depth === 0) return
    for (let i = 0; i < 2 + (rnd() < 0.35 ? 1 : 0); i++) {
      grow(to, d.map((c) => c / n + (rnd() - 0.5) * 2.1), length * (0.72 + rnd() * 0.18), depth - 1)
    }
  }
  for (const side of [-1, 1]) {
    for (const [dx, dy, dz] of [[1, -0.2, 1.3], [1, -0.7, 0.3], [1, 0.8, 0.3], [0.8, -0.5, -0.8], [0.7, 0.8, -0.9], [1, 0.1, -0.2], [0.5, 0.5, 1]] as const) {
      grow([side * 40, 4, -2, 3.8], [side * dx, dy, dz], 27, 7)
    }
  }
  // Twigs that show as the fine dots and lines of the lung periphery.
  for (let i = 0; i < 16000; i++) {
    const x = (rnd() - 0.5) * 270
    const y = -90 + rnd() * 190
    const z = -150 + rnd() * 280
    if (!inLung(x, y, z) || Math.abs(x) < 30) continue
    const r = 0.45 + rnd() * 0.55
    const toward = [x - Math.sign(x) * 40, y - 4, z + 2]
    const n = Math.hypot(...toward) || 1
    const end = toward.map((c) => (c / n + (rnd() - 0.5)) * 5)
    out.push([[x, y, z, r], [x + end[0]!, y + end[1]!, z + end[2]!, r * 0.8]])
  }
  return out
}

/**
 * The vessels and bronchi one slice shows: a tree per direction from each hilum, tapering outwards, plus the
 * dots of vessels crossing the slice. Drawn only over lung. The films use the three dimensional `lungVessels`.
 */
function lungMarkings(g: Grid, z: number, index: number): void {
  const rnd = random(500 + index)
  const [w, front, back] = lerpTable(CAVITY, z)
  const inside = (x: number, y: number) => (x / (w - 7)) ** 2 + ((y - 8) / (y > 8 ? back - 12 : front - 4)) ** 2 < 0.94
  const vessel = (from: Point, to: Point, r0: number, r1: number) => {
    // Thin vessels only partly fill the slice, so they are less dense than thick ones.
    const hu = Math.min(150, -700 + 340 * r0)
    const bend = (rnd() - 0.5) * 0.3
    const mid: Node3 = [(from[0] + to[0]) / 2 - (to[1] - from[1]) * bend, (from[1] + to[1]) / 2 + (to[0] - from[0]) * bend, 0, (r0 + r1) / 2]
    g.tube([[from[0], from[1], 0, r0], mid, [to[0], to[1], 0, r1]], 0, (old, c) => (old < -350 ? old + (hu - old) * c : old))
  }
  const dot = (x: number, y: number, r: number, hu: number, below = -350) =>
    g.tube([[x, y, 0, r], [x, y, 0, r]], 0, (old, c) => (old < below ? old + (hu - old) * c : old))
  const grow = (from: Point, angle: number, r: number, generation: number) => {
    let length = (6 + r * 4.2) * (0.75 + rnd() * 0.5)
    const at = (l: number): Point => [from[0] + Math.cos(angle) * l, from[1] + Math.sin(angle) * l]
    while (length > 3 && !inside(...at(length))) length *= 0.6
    // Near the hilum a branch may still be under the mediastinum: only the wall of the chest stops it.
    if (length <= 3) return
    const to = at(length)
    vessel(from, to, r, r * 0.8)
    if (generation === 1 || (generation === 2 && rnd() < 0.5)) {
      // the bronchus beside its artery, cut across
      const [x, y] = [to[0] - Math.sin(angle) * (r + 2), to[1] + Math.cos(angle) * (r + 2)]
      dot(x, y, r * 0.7 + 1.6, -220)
      dot(x, y, r * 0.7 + 0.3, -950, -150)
    }
    if (r * 0.7 < 0.72 || generation > 6) return
    const turn = (rnd() < 0.5 ? -1 : 1) * (0.45 + rnd() * 0.5)
    grow(to, angle - turn * 0.3 + (rnd() - 0.5) * 0.3, r * 0.74, generation + 1)
    // Not every side branch stays in the slice.
    if (generation < 2 || rnd() < 0.7) grow(to, angle + turn, r * 0.6, generation + 1)
  }
  const size = lerpTable<[number]>([[-125, 2.2], [-60, 3.2], [-10, 4], [30, 3.6], [80, 2.4], [125, 1.7]], z)[0]
  for (const s of [-1, 1]) {
    const hilum: Point = [s * Math.min(34, w * 0.42), 5]
    for (const spread of [-1.55, -0.95, -0.35, 0.3, 0.95, 1.5]) {
      grow(hilum, (s > 0 ? 0 : Math.PI) + s * spread + (rnd() - 0.5) * 0.25, size * (0.8 + rnd() * 0.3), 0)
    }
    for (let placed = 0, tries = 0; placed < 60 && tries < 400; tries++) {
      const x = s * (15 + rnd() * (w - 20))
      const y = front + rnd() * (back - front)
      if (!inside(x, y)) continue
      placed++
      dot(x, y, 0.5 + rnd() * 0.7, -330)
    }
  }
}

function model() {
  return { ribs: ribs(), vessels: greatVessels(), lung: lungVessels() }
}
type Model = ReturnType<typeof model>

/** Bends every outline a little, so that no organ looks drawn with a ruler. */
function warp(g: Grid, seed: number, mm: number): void {
  const { data, width, height } = g
  const from = data.slice()
  const k = mm / g.step
  const first = Math.max(1, Math.floor((-145 - g.y0) / g.step))
  const last = Math.min(height - 1, Math.ceil((145 - g.y0) / g.step))
  for (let y = first; y < last; y++) {
    for (let x = 1; x < width - 1; x++) {
      const u = Math.min(width - 2, Math.max(0, x + k * sample(TEXTURE.slow, x + seed * 13, y)))
      const v = Math.min(height - 2, Math.max(0, y + k * sample(TEXTURE.slow, x + 97, y + seed * 11 + 41)))
      const i = u | 0
      const j = v | 0
      const at = j * width + i
      const top = from[at]! + (from[at + 1]! - from[at]!) * (u - i)
      const low = from[at + width]! + (from[at + width + 1]! - from[at + width]!) * (u - i)
      data[y * width + x] = top + (low - top) * (v - j)
    }
  }
}

const between = (z: number, low: number, high: number) => z > low && z < high

/** Organs and body wall of one level, without bone and fine detail: enough for the projections too. */
function softTissue(g: Grid, z: number): void {
  g.poly(skin(z, 0), 15)
  g.poly(skin(z, 2.4), -102)
  if (z > 138) {
    // neck
    g.poly(skin(z, 9), 45)
    for (const s of [-1, 1]) g.poly(oval(s * 30, -20, 15, 11, s * 0.7, 0.2, 5), 60)
    g.poly(oval(0, -16, 24, 12, 0, 0.1, 6), 75)
    return
  }
  const thick = (table: [number, number][]) => lerpTable(table, z)[0]
  g.poly(cavity(z, 13.5), 56) // intercostals
  g.line([...cavity(z, 14), cavity(z, 14)[0]!], 1.6, -50, 0.7)
  for (const s of [-1, 1]) {
    const lay = (t0: number, t1: number, off: number, thick: number, hu: number) => {
      if (thick > 1) muscle(g, band(z, s, t0, t1, off, thick), hu)
    }
    const pec = thick([[-70, 0], [-20, 9], [30, 17], [74, 31], [120, 27], [140, 8]])
    lay(0.57, 0.95, 16, pec, 62)
    if (between(z, 40, 130)) g.line([wall(z, 0.64, s, 16 + pec * 0.35), wall(z, 0.77, s, 17 + pec * 0.5), wall(z, 0.86, s, 18 + pec * 0.55)], 2.2, -70)
    lay(0.42, 0.72, 15, thick([[-110, 4], [-40, 8], [60, 11], [135, 14]]) * ramp(z, -120, 160), 55) // serratus
    lay(0.34, 0.6, 26, thick([[-110, 5], [-40, 11], [40, 17], [100, 20]]) * ramp(z, -130, 112), 66) // latissimus
    lay(0.2, 0.53, 15, 13 * ramp(z, -30, 150), 57) // subscapularis
    lay(0.17, 0.5, 33, 15 * ramp(z, -30, 150), 63) // infraspinatus
    lay(0.0, 0.34, thick([[-60, 17], [-12, 34], [138, 49]]), thick([[-60, 5], [20, 9], [110, 17]]) * ramp(z, -90, 170, 40), 59) // trapezius
    lay(0.82, 0.99, 14, 11 * ramp(z, -200, -75), 58) // rectus
    const y = vertebraY(z)
    const size = thick([[-270, 1.25], [-80, 1], [60, 0.92], [138, 0.8]])
    muscle(g, oval(s * 27 * size, y + 46, 20 * size, 19 * size, s * 0.45, 0.2, 7 + s), 66) // erector spinae
    muscle(g, oval(s * 12 * size, y + 35, 10 * size, 11 * size, 0, 0.3, 11), 60)
    g.line([[s * 7, y + 52], [s * 26, y + 62], [s * 46, y + 50]], 1.6, -60)
  }
  if (between(z, 95, 140)) for (const s of [-1, 1]) g.poly(oval(s * 168, 12, 24, 30, s * 0.3, 0.25, 13), 62) // deltoid

  g.poly(cavity(z, 0), z > 137 ? -90 : -865)
  const [front, mid, back] = lerpTable(MEDIASTINUM, z)
  const [, yFront, yBack] = lerpTable(CAVITY, z)
  const yv = vertebraY(z)
  const median = smooth([[-front, yFront - 3], [front, yFront - 3], [front * 1.1 + 2, yFront * 0.66], [mid * 1.15, -18],
    [mid * 1.05, 8], [back * 1.25, yv + 4], [back * 0.6, Math.min(yv + 24, yBack)], [-back * 0.6, Math.min(yv + 24, yBack)],
    [-back * 1.05, yv + 2], [-mid * 0.92, 6], [-mid, -20], [-front - 3, yFront * 0.66]], 6)
  g.poly(median, -88)
  // nodes and small vessels in the mediastinal fat
  const rnd = random(Math.round(z) + 500)
  for (let i = 0; i < 26; i++) {
    const x = (rnd() - 0.5) * mid * 1.7
    const y = yFront + 12 + rnd() * (yv - yFront - 30)
    g.poly(oval(x, y, 1.5 + rnd() * 3.5, 1.5 + rnd() * 2.5, rnd() * 3, 0.5, i + 80), 25, 0.75)
  }
  if (between(z, -101, 4)) {
    const [cx, cy, rx, ry] = lerpTable(HEART, z)
    g.poly(oval(cx, cy, rx + 3, ry + 3, 0.45, 0.14, 17), -40, 0.8)
    g.poly(oval(cx, cy, rx, ry, 0.45, 0.14, 17), MYOCARDIUM)
    if (z < -20) {
      g.poly(oval(cx - rx * 0.47, cy - ry * 0.02, rx * 0.32, ry * 0.5, 0.5, 0.25, 19), BLOOD - 8) // right atrium
      g.poly(oval(cx + rx * 0.02, cy - ry * 0.46, rx * 0.36, ry * 0.29, 0.6, 0.3, 21), BLOOD - 15) // right ventricle
      g.poly(oval(cx + rx * 0.42, cy + ry * 0.04, rx * 0.27, ry * 0.38, 0.75, 0.2, 23), BLOOD) // left ventricle
      g.poly(oval(cx - rx * 0.02, cy + ry * 0.55, rx * 0.32, ry * 0.26, 0.1, 0.2, 29), BLOOD) // left atrium
    }
  }
  abdomen(g, z)
}

function abdomen(g: Grid, z: number): void {
  if (z > DOMES[0]!.top) return
  // Keep the organs inside the rib cage.
  const clip = (points: Point[]): Point[] =>
    points.map(([x, y]) => {
      const [w, front, back] = lerpTable(CAVITY, z)
      const v = (y - 4) / (y > 4 ? back - 6 : -front + 2)
      const k = Math.min(1, 1 / Math.hypot(x / (w - 1), v))
      return [x * k, 4 + (y - 4) * k]
    })
  if (z < -115) g.poly(cavity(z, 0), 15, Math.min(1, (-115 - z) / 70))
  for (const [i, d] of DOMES.entries()) {
    const k = (d.top - z) / 46
    if (k <= 0) continue
    const r = Math.sqrt(k)
    g.poly(clip(oval(d.x, d.y, 82 * r, 92 * r, i - 0.5, 0.22, 31 + i)), LIVER)
  }
  if (z < -84) g.poly(clip(oval(-48, -18, Math.min(88, (-84 - z) * 3), Math.min(78, (-84 - z) * 2.6), 0.3, 0.2, 37)), LIVER) // liver
  if (z < -96) {
    const k = Math.min(1, (-96 - z) / 25)
    g.poly(oval(60, -30, 36 * k, 31 * k, 0.4, 0.2, 41), -90)
    g.poly(oval(60, -30, 31 * k, 26 * k, 0.4, 0.2, 41), 32) // stomach wall
    g.poly(oval(60, -29, 27 * k, 22 * k, 0.4, 0.2, 41), 8)
    g.poly(oval(58, -42, 21 * k, 9 * k, 0.15, 0.1, 43), -930) // gas
    g.poly(clip(oval(100, 42, 20 * k, 40 * k, -0.6, 0.2, 47)), -85)
    g.poly(clip(oval(102, 43, 16 * k, 35 * k, -0.6, 0.2, 47)), SPLEEN) // spleen
  }
  if (z < -150) for (const s of [-1, 1]) g.poly(oval(s * 62, 55, 27, 24, s * 0.5, 0.15, 53), 40) // kidneys
}

/** Veins inside the liver, on the slices only: summed along the beam they would show as columns on a film. */
function liverVeins(g: Grid, z: number): void {
  const size = Math.min(1, (DOMES[0]!.top - z) / 60)
  if (size <= 0) return
  const veins: [number, number, number][] = [[-66, -30, 5], [-84, 8, 4], [-52, 18, 3.5], [-98, -22, 2.5], [-58, -4, 6], [-36, -38, 3]]
  for (const [x, y, r] of veins) g.poly(oval(x + Math.sin(z / 13) * 6, y, r * 1.5 * size, r * size, x, 0.6, r * 10), BLOOD - 45, 0.85)
}

function bonePoly(g: Grid, points: Point[], cortex: number, marrow = 235): void {
  g.poly(points, 690)
  let cx = 0
  let cy = 0
  for (const p of points) {
    cx += p[0] / points.length
    cy += p[1] / points.length
  }
  g.poly(points.map(([x, y]): Point => {
    const d = Math.hypot(x - cx, y - cy) || 1
    const k = Math.max(0, d - cortex) / d
    return [cx + (x - cx) * k, cy + (y - cy) * k]
  }), marrow)
}

function boneTube(g: Grid, path: Node3[], z: number): void {
  g.tube(path, z, (old, c) => old + (720 - old) * c, 1)
  const core = path.map(([x, y, pz, r]): Node3 => [x, y, pz, r * 0.64])
  g.tube(core, z, (old, c) => old + (235 - old) * c, 0.5)
}

function vertebra(g: Grid, z: number): void {
  const y = vertebraY(z)
  const s = lerpTable<[number]>([[-270, 1.3], [-80, 1.08], [40, 0.95], [140, 0.82]], z)[0]
  const p = (points: Point[]): Point[] => points.map(([x, v]) => [x * s, y + v * s])
  // neural arch with transverse and spinous processes
  const arch: Point[] = [[0, 26], [9, 25], [13, 15], [19, 12], [33, 19], [36, 25], [30, 28], [17, 25], [13, 33], [5, 41],
    [3.5, 58], [0, 66], [-3.5, 58], [-5, 41], [-13, 33], [-17, 25], [-30, 28], [-36, 25], [-33, 19], [-19, 12], [-13, 15], [-9, 25]]
  bonePoly(g, p(smooth(arch, 4)), 2, 260)
  bonePoly(g, p(smooth([[0, -17], [11, -15], [19, -6], [18, 7], [10, 13], [0, 11], [-10, 13], [-18, 7], [-19, -6], [-11, -15]], 6)), 2.4, 215)
  g.poly(p(oval(0, 20, 10, 9)), 5) // canal
  g.poly(p(oval(0, 21, 5.2, 4.2)), 36) // cord
}

function scapula(g: Grid, z: number): void {
  if (!between(z, -12, 134)) return
  const grow = Math.min(1, (z + 12) / 110)
  for (const s of [-1, 1]) {
    const t0 = 0.33 - 0.14 * grow
    const points = [0, 0.25, 0.5, 0.75, 1].map((k) => wall(z, t0 + (0.29 + 0.21 * grow - t0 + 0.1) * k, s, 30 - 3 * Math.sin(k * 3)))
    const width = [2.6, 4.2, 2.4, 2, 3.2]
    const blade = points.map(([x, y], i): Node3 => [x, y, 0, width[i]!])
    g.tube(tube(...blade), 0, (old, c) => old + (560 - old) * c)
    g.tube(tube(...blade.map(([x, y, pz, r]): Node3 => [x, y, pz, r * 0.4])), 0, (old, c) => old + (260 - old) * c)
    bonePoly(g, oval(points[0]![0], points[0]![1], 5.5, 4, s * -0.8), 1.5)
    bonePoly(g, oval(points[4]![0], points[4]![1], 8, 6, s * 0.9), 1.8)
    if (between(z, 88, 128)) {
      bonePoly(g, oval(s * 150, 24, 9, 14, s * 0.5, 0.2, 61), 2) // glenoid
      const mid = points[2]!
      g.tube([[mid[0], mid[1], 0, 3], [mid[0] + s * 12, mid[1] + 6, 0, 2], [mid[0] + s * 24, mid[1] + 3, 0, 1.2]], 0, (old, c) => old + (520 - old) * c)
    }
    const r2 = 23 ** 2 - (z - 112) ** 2
    if (r2 > 30) bonePoly(g, oval(s * 180, 8, Math.sqrt(r2), Math.sqrt(r2), 0, 0.08, 67), 2.2, 210) // humeral head
  }
}

function sternum(g: Grid, z: number): void {
  if (!between(z, -78, 100)) return
  const y = lerpTable(CAVITY, z)[1] - 8.5
  const w = z > 62 ? 26 : 16 + 2 * Math.sin(z / 9)
  bonePoly(g, smooth([[-w, y - 1], [-w * 0.6, y - 5.5], [0, y - 4], [w * 0.6, y - 5.5], [w, y - 1], [w * 0.55, y + 5], [0, y + 4], [-w * 0.55, y + 5]], 6), 1.8)
}

const CLAVICLES = both(tube([22, -52, 90, 9.5], [58, -66, 106, 7], [100, -56, 118, 6.5], [138, -26, 124, 7], [172, 6, 128, 7.5]))

const WHITE = (() => {
  const rnd = random(17)
  return Float32Array.from({ length: 65536 }, () => rnd() - 0.5)
})()
const TEXTURE = { streak: noiseTile(3, 8), fine: noiseTile(5, 4), grain: noiseTile(9, 2), slow: noiseTile(13, 32) }

/** Tissue texture, partial volume blur and acquisition noise. */
function reconstruct(g: Grid, seed: number): void {
  const { data, width } = g
  for (let i = 0, x = 0, y = 0; i < data.length; i++, x++) {
    if (x === width) {
      x = 0
      y++
    }
    const hu = data[i]!
    if (hu > 25 && hu < 80) data[i] = hu + 14 * sample(TEXTURE.streak, x + y, y * 2 - x + seed * 31) + 9 * sample(TEXTURE.slow, x, y + seed) - (sample(TEXTURE.fine, x * 2 + y, y - x + seed) > 0.62 ? 45 : 0)
    else if (hu > 195 && hu < 330) data[i] = hu + 150 * sample(TEXTURE.fine, x + seed * 17, y) + 60 * sample(TEXTURE.grain, x, y + seed * 7)
    else if (hu > -130 && hu < -60) data[i] = hu + 18 * sample(TEXTURE.fine, x, y + seed * 29) + (sample(TEXTURE.streak, x * 2, y + seed * 3) > 0.55 ? 25 : 0)
    else if (hu >= 80 && hu <= 195) data[i] = hu + 9 * sample(TEXTURE.slow, x + seed * 3, y) + 6 * sample(TEXTURE.fine, x, y + seed)
    else if (hu < -750 && hu > -950) data[i] = hu + 30 * sample(TEXTURE.slow, x + seed * 5, y) + 20 * sample(TEXTURE.fine, x, y) + Math.max(0, y - width * 0.45) * 0.45
  }
  blur(data, width, 0.13)
  const rnd = random(1000 + seed)
  const ox = (rnd() * 256) | 0
  const oy = (rnd() * 256) | 0
  for (let i = 0, x = 0, y = 0; i < data.length; i++, x++) {
    if (x === width) {
      x = 0
      y++
    }
    // Offset and white noise together, so the 256 pixel tile does not show as a repeat.
    data[i]! += 11 * sample(TEXTURE.grain, x + ox, y + oy) + 9 * sample(TEXTURE.grain, y * 3 + oy, x + ox * 2) + 24 * sample(WHITE, x + oy, y + ox)
  }
}

export const CT_SIZE = 512
export const CT_PIXEL = 0.78125
/** Table positions of the twelve key levels, apex to bases; image 5 holds the nodule. */
export const CT_LEVELS = [120, 98, 76, 54, NODULE.z, 9, -13, -35, -57, -79, -101, -123]

function axial(m: Model, z: number, index: number): Grid {
  const g = new Grid(CT_SIZE, CT_SIZE, -200 + CT_PIXEL / 2, -200 + CT_PIXEL / 2, CT_PIXEL, -1000)
  softTissue(g, z)
  liverVeins(g, z)
  warp(g, index, 3.2)
  // the table, drawn after the warp so it stays a clean curve
  for (const [off, width, hu] of [[0, 3.4, -320], [9, 1.6, -640]] as const) {
    g.line(Array.from({ length: 21 }, (_, i): Point => [-190 + i * 19, 151 + off - 34 * ((i - 10) / 10) ** 2]), width, hu)
  }
  // fissures
  for (const s of [-1, 1]) {
    if (between(z, -75, 80)) {
      const t = 0.3 + (80 - z) / 420
      const path = [[s * 34, 24] as Point, wall(z, t + 0.08, s, -36), wall(z, t + 0.15, s, -3)].map(([x, y]): Node3 => [x, y, 0, 0.6])
      g.tube(path, 0, (old, c) => (old < -600 ? old + (-660 - old) * c * 0.8 : old))
    }
  }
    lungMarkings(g, z, index)
  for (const path of BRONCHI) {
    const lumen = path.map(([x, y, pz, r]): Node3 => [x, y, pz, r - 1.3])
    g.tube(path, z, (old, c) => old + (20 - old) * c, 2)
    g.tube(lumen, z, (old, c) => old + (-960 - old) * c, 1.5)
  }
  for (const { path, hu } of m.vessels) g.tube(path, z, (old, c) => old + (hu - old) * c, 1)
  for (const [path, wallHu, lumen, hu] of [[TRACHEA, 35, 2.2, -990], [ESOPHAGUS, 32, 5, -500]] as const) {
    g.tube(path.map(([x, y, pz, r]): Node3 => [x, y, pz, r + 0.8]), z, (old, c) => old + (wallHu - old) * c, 1)
    g.tube(path.map(([x, y, pz, r]): Node3 => [x, y, pz, r - lumen]), z, (old, c) => old + (hu - old) * c, 1)
  }
  for (const s of [-1, 1]) {
    // axillary nodes and vessels in the fat
    for (const [t, off, r] of [[0.55, 27, 4.5], [0.6, 22, 3], [0.53, 36, 2.2]] as const) {
      if (between(z, 30, 130)) g.poly(oval(...wall(z, t + Math.sin(z / 31) * 0.02, s, off), r, r * 0.8, s, 0.4, t * 100), 30)
    }
    // thyroid
    if (z > 108) g.poly(oval(s * 15, -5, 9, 13, s * 0.5, 0.2, 71), 105)
  }
  if (between(z, -101, -20)) g.poly(oval(-38, -52, 9, 6, 0.3, 0.4, 73), -92)

  vertebra(g, z)
  sternum(g, z)
  scapula(g, z)
  for (const path of CLAVICLES) boneTube(g, path, z)
  for (const path of m.ribs.cartilage) g.tube(path, z, (old, c) => old + (150 - old) * c, 1)
  for (const path of m.ribs.bone) boneTube(g, path, z)

  if (z === NODULE.z) {
    // Clear the vessels around the nodule, then draw it.
    const { x, y, diameter, hu } = NODULE
    g.tube([[x, y, z, 9], [x, y, z, 9]], z, (old, c) => old + (-865 - old) * c)
    g.tube([[x, y, z, diameter / 2], [x, y, z, diameter / 2]], z, (old, c) => old + (hu - old) * c)
  }
  reconstruct(g, index)
  return g
}

// Soft tissue of the projections: summed coarse slices, in mm of water.
const VOXEL = 3.2
const SLICE = 4
const Z_LOW = -276
const Z_HIGH = 216
const NX = 130
const NY = 114

function softProjections() {
  const nz = (Z_HIGH - Z_LOW) / SLICE + 1
  const frontal = new Float32Array(NX * nz)
  const lateral = new Float32Array(NY * nz)
  const g = new Grid(NX, NY, -((NX - 1) * VOXEL) / 2, -((NY - 1) * VOXEL) / 2, VOXEL)
  g.subRows = 1
  for (let k = 0; k < nz; k++) {
    const z = Z_LOW + k * SLICE
    g.data.fill(-1000)
    softTissue(g, z)
    for (let y = 0; y < NY; y++) {
      for (let x = 0; x < NX; x++) {
        const hu = g.data[y * NX + x]!
        // Lung is made a little more lucent than its HU so the film has its contrast.
        const mu = hu < -700 ? 0.09 : Math.max(0, (hu + 1000) / 1000)
        frontal[k * NX + x]! += mu * VOXEL
        lateral[k * NY + y]! += mu * VOXEL
      }
    }
  }
  // Smooth the steps between slices and structures.
  blur(frontal, NX, 0.25)
  blur(lateral, NY, 0.25)
  return { frontal, lateral, nz }
}

type Soft = ReturnType<typeof softProjections>

export interface Image { rows: number; columns: number; pixels: Uint16Array }

interface View { side: boolean; columns: number; rows: number; step: number; zTop: number; armsUp: boolean }

/** The soft tissue as this view sees it, summed onto the detector. */
function onDetector(g: Grid, soft: Soft, { side, columns, rows, step, zTop }: View): void {
  const { data } = g
  const source = side ? soft.lateral : soft.frontal
  const n = side ? NY : NX
  for (let j = 0; j < rows; j++) {
    const fz = Math.min(soft.nz - 1.001, Math.max(0, (zTop - j * step - Z_LOW) / SLICE))
    const k = Math.floor(fz)
    for (let i = 0; i < columns; i++) {
      const fu = Math.min(n - 1.001, Math.max(0, (g.x0 + i * step) / VOXEL + (n - 1) / 2))
      const u = Math.floor(fu)
      const top = source[k * n + u]! * (1 - fu + u) + source[k * n + u + 1]! * (fu - u)
      const bottom = source[(k + 1) * n + u]! * (1 - fu + u) + source[(k + 1) * n + u + 1]! * (fu - u)
      data[j * columns + i] = top + (bottom - top) * (fz - k)
    }
  }
}

/** Draws on a film, given in patient millimetres. */
function film(g: Grid, side: boolean) {
  const flat = (path: Node3[]): Node3[] => path.map(([x, y, z, r]) => [side ? y : x, -z, 0, r])
  const add = (path: Node3[], density: number, core = 1) => g.chord(flat(path), density, core)
  const shade = (points: Point[], value: number) => g.poly(points, value, 1, true)
  return { g, side, flat, add, shade }
}
type Film = ReturnType<typeof film>

/** Vessels, airways, ribs and collar bones. */
function chestCage({ side, add }: Film, m: Model): void {
  // The seven trees of a side share their first segment's start: draw those faintly, or they sum to a dot.
  for (const path of m.lung) {
    const r = path[0]![3]
    if (r > 0.75) add(path, (side ? 0.7 : 1) * (r > 3.5 ? 0.08 : r > 1.6 ? 0.7 : 0.32))
  }
  add(TRACHEA, -0.75)
  for (const path of BRONCHI.filter((_, i) => i % 2 === 0)) add(path.slice(0, 14), -0.45)
  for (const path of m.ribs.bone) {
    // On a frontal film the back of a rib shows clearly and its front end only faintly.
    const middle = Math.round(path.length * 0.6)
    add(path, side ? 0.6 : 0.55, 0.66)
    add(path.slice(0, middle + 1), side ? 0.1 : 0.6, 0.66)
  }
  for (const path of m.ribs.cartilage) add(path, 0.08)
  for (const path of CLAVICLES) add(path, side ? 0.3 : 1.6, 0.62)
}

function spine({ g, side, flat, add, shade }: Film): void {
  for (let k = 0; k < 18; k++) {
    const z = 210 - k * 22.6
    const s = lerpTable<[number]>([[-190, 1.3], [-80, 1.1], [40, 0.94], [150, 0.74], [210, 0.66]], z)[0]
    const y = vertebraY(z)
    const h = 9.3 * Math.min(1.15, s + 0.04)
    if (!side) {
      const w = 18 * s
      const body = smooth([[-w, -z - h], [0, -z - h * 0.82], [w, -z - h], [w * 0.84, -z], [w, -z + h], [0, -z + h * 0.82], [-w, -z + h], [-w * 0.84, -z]], 5)
      shade(body, 5)
      for (const e of [-h, h]) g.tube(flat([[-w, 0, z - e, 1.3], [0, 0, z - e * 0.8, 1.3], [w, 0, z - e, 1.3]]), 0, (old, c) => old + 4 * c)
      for (const t of [-1, 1]) {
        add(tube([t * w * 0.6, y, z + 5, 2.6], [t * w * 0.74, y, z, 3], [t * w * 0.6, y, z - 4, 2.6], [t * w * 0.48, y, z, 2.8], [t * w * 0.6, y, z + 5, 2.6]), 0.8)
        add(tube([t * w, y, z, 4.5], [t * 35 * s, y + 8, z + 5, 4]), 0.55, 0.6)
      }
      shade(oval(0, -z + h * 0.7, 3.2 * s, h * 0.8), 6)
    } else {
      const w = 15.5 * s
      const lean = (-z / 200) * 3
      const body = smooth([[y - w, -z - h], [y, -z - h * 0.93], [y + w, -z - h + lean], [y + w * 0.86, -z], [y + w, -z + h + lean], [y, -z + h * 0.93], [y - w, -z + h], [y - w * 0.82, -z]], 5)
      shade(body, 13)
      for (const e of [-h, h]) g.tube([[y - w, -z + e, 0, 1.2], [y, -z + e * 0.93, 0, 1.2], [y + w, -z + e + lean, 0, 1.2]], 0, (old, c) => old + 12 * c)
      add([[0, y + w, z + 4, 4], [0, y + 30 * s, z + 3, 3.6]], 0.7, 0.55)
      add([[0, y + 28 * s, z, 4.5], [0, y + 64 * s, z - 17 * s, 3]], 0.6, 0.6)
    }
  }
}

/** What lies in front of the lungs on the side view, and behind them on the front view. */
function chestWall({ side, add, shade }: Film): void {
  if (side) {
    add(tube([0, lerpTable(CAVITY, 92)[1] - 9, 92, 8], [0, lerpTable(CAVITY, 30)[1] - 10, 30, 6.5], [0, lerpTable(CAVITY, -65)[1] - 9, -65, 5.5]), 0.9, 0.6)
  } else {
    for (const s of [-1, 1]) {
      // scapula: blade and its borders, rotated clear of the lungs
      shade(smooth([[s * 92, -120], [s * 150, -112], [s * 158, -88], [s * 138, -40], [s * 118, -8], [s * 108, -50]], 5), 2.6)
      add(tube([s * 92, 0, 120, 3.5], [s * 108, 0, 50, 3], [s * 119, 0, 6, 4.5], [s * 138, 0, 42, 4], [s * 156, 0, 98, 6.5]), 0.45)
      add(tube([s * 100, 0, 106, 3], [s * 135, 0, 122, 4.5], [s * 168, 0, 134, 6]), 0.6)
    }
  }
}

function arms({ side, add }: Film, armsUp: boolean): void {
  for (const s of side ? [1] : [-1, 1]) {
    const up = armsUp || side
    const shoulder: Node3 = [s * 180, 8, 110, 0]
    const elbow: Node3 = side
      ? [s * 180, -185, 172, 0]
      : up ? [s * 172, 8, 290, 0] : [s * 224, 8, -90, 0]
    const mid = shoulder.map((c, i) => (c + elbow[i]!) / 2) as Node3
    const limb = (r0: number, r1: number, r2: number): Node3[] => [[...shoulder.slice(0, 3), r0], [mid[0], mid[1], mid[2], r1], [elbow[0], elbow[1], elbow[2], r2]] as Node3[]
    if (up) add(limb(44, 34, 28), side ? 0.4 : 0.8)
    add(limb(12, 11, 12), 0.75, 0.6)
    add([[s * 180, 8, 112, 23], [s * 180.5, 8, 111, 23]], 0.35, 0.8)
  }
}

function noduleAndGas({ side, add }: Film): void {
  add([[NODULE.x, NODULE.y, NODULE.z, 4], [NODULE.x + 0.2, NODULE.y, NODULE.z, 4]], side ? 0.2 : 0.6)
  // gas in the stomach and the bowel
  for (const [x, y, z, r] of [[52, -30, -122, 19], [70, -20, -185, 14], [40, -45, -215, 11], [-55, -40, -232, 13], [20, -50, -250, 10]] as const) {
    for (const [dx, dz, k] of [[0, 0, 0.7], [11, -5, 0.45], [-7, -8, 0.5], [4, 8, 0.35], [14, 6, 0.3]] as const) {
      add([[x + dx, y + dx, z + dz, r * k], [x + dx + 7, y + dx + 4, z + dz - 4, r * k * 0.6]], -0.3)
    }
  }
}

function project(m: Model, soft: Soft, view: View, seed: number): Image {
  const { side, columns, rows, step, zTop } = view
  // Detector coordinates: u is x (frontal) or y (lateral, front on the left), v is -z.
  const g = new Grid(columns, rows, -((columns - 1) * step) / 2, -zTop, step)
  onDetector(g, soft, view)
  blur(g.data, columns, 0.25)
  const on = film(g, side)
  chestCage(on, m)
  spine(on)
  chestWall(on)
  arms(on, view.armsUp)
  noduleAndGas(on)
  return develop(g, view, seed)
}

/** Detail enhancement, film curve and quantum noise, to 12 bits. */
function develop(g: Grid, view: View, seed: number): Image {
  const { data, width: columns, height: rows } = g
  const local = boxBlur(data, columns, rows, Math.round(9 / view.step))
  const pixels = new Uint16Array(data.length)
  const full = view.side ? 385 : 265
  const half = view.side ? 172 : 168
  // Film curve with a toe and a long shoulder: air black, lung dark, mediastinum and bone bright, no clipping.
  const curve = Float32Array.from({ length: 2049 }, (_, i) => {
    const t = (i / 1024) ** 2.3
    return Math.min(1, (1.3 * t) / (t + 0.36))
  })
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const at = j * columns + i
      const a = Math.max(0, data[at]! + 1.1 * (data[at]! - local[at]!))
      let v = curve[Math.min(2048, ((a / full) * 1024) | 0)]!
      v = v * 3900 + 55 * sample(TEXTURE.grain, i + seed, j) * Math.sqrt(v) + 90 * sample(WHITE, i + seed * 71 + (j >> 8) * 13, j) * Math.sqrt(v + 0.05)
      const u = Math.abs(g.x0 + i * view.step)
      if (u > half) v = 0
      pixels[at] = Math.min(4095, Math.max(0, v + 19 + 10 * sample(WHITE, j + seed, i)))
    }
  }
  return { rows, columns, pixels }
}

function boxBlur(data: Float32Array, width: number, height: number, r: number): Float32Array {
  const pass = (from: Float32Array, lines: number, run: number, stride: number, next: number) => {
    const out = new Float32Array(from.length)
    for (let line = 0; line < lines; line++) {
      const start = line * next
      const last = start + (run - 1) * stride
      let sum = from[start]! * r
      for (let i = 0; i <= r; i++) sum += from[start + i * stride]!
      for (let i = 0; i < run; i++) {
        out[start + i * stride] = sum / (2 * r + 1)
        sum += from[i + r + 1 < run ? start + (i + r + 1) * stride : last]! - from[i > r ? start + (i - r) * stride : start]!
      }
    }
    return out
  }
  return pass(pass(data, height, width, 1, width), width, height, width, 1)
}

export const SCOUT = { columns: 512, rows: 512, step: 0.8, zTop: 196 }
export const DX = { columns: 880, rows: 1024, step: 0.4, zTop: 172 }

export function chestImages() {
  const m = model()
  const soft = softProjections()
  return {
    axial: CT_LEVELS.map((z, i) => axial(m, z, i)),
    scout: project(m, soft, { ...SCOUT, side: false, armsUp: true }, 3),
    pa: project(m, soft, { ...DX, side: false, armsUp: false }, 4),
    lateral: project(m, soft, { ...DX, side: true, armsUp: true }, 5),
  }
}
