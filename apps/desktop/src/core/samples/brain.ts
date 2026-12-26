// Six axial T2 levels of a procedural head, from the midbrain to the vertex. Signal is 12 bit.
import { blur, Grid, noiseTile, oval, random, sample, smooth, type Node3, type Point } from './raster'
import type { Image } from './chest'

export const MR_SIZE = 384
export const MR_PIXEL = 0.6
export const MR_LEVELS = [-10, 4, 18, 32, 46, 60]

const CSF = 3000
const GREY = 1750
const WHITE = 1080
/** Head half width and half length per level, mm. */
const HEAD = [[75, 97], [77, 98], [76, 97], [74, 95], [71, 91], [59, 76]]

const NOISE = { warp: noiseTile(21, 16), bias: noiseTile(23, 64), grain: noiseTile(27, 2), mottle: noiseTile(29, 8) }

/** A head-shaped outline: a little narrower in front than behind. */
function outline(a: number, b: number, inset: number, seed: number, wobble = 0.006): Point[] {
  const rnd = random(seed)
  return smooth(Array.from({ length: 28 }, (_, i): Point => {
    const t = (i / 28) * 2 * Math.PI
    const c = Math.cos(t)
    const k = 1 + (rnd() - 0.5) * wobble
    return [Math.sin(t) * (a - inset) * (1 - 0.07 * c) * k, -c * (b - inset) * k]
  }), 8)
}

/** Lowers `dist` to the distance in mm from the curve, up to 8 mm. */
function distanceTo(g: Grid, dist: Float32Array, curve: Point[], width = 0): void {
  const reach = 8
  for (let s = 0; s + 1 < curve.length; s++) {
    const [ax, ay] = curve[s]
    const dx = curve[s + 1][0] - ax
    const dy = curve[s + 1][1] - ay
    const length2 = dx * dx + dy * dy || 1e-9
    const x1 = Math.max(0, Math.floor((Math.min(ax, ax + dx) - reach - g.x0) / g.step))
    const x2 = Math.min(g.width - 1, Math.ceil((Math.max(ax, ax + dx) + reach - g.x0) / g.step))
    const y1 = Math.max(0, Math.floor((Math.min(ay, ay + dy) - reach - g.y0) / g.step))
    const y2 = Math.min(g.height - 1, Math.ceil((Math.max(ay, ay + dy) + reach - g.y0) / g.step))
    for (let j = y1; j <= y2; j++) {
      const py = g.y0 + j * g.step - ay
      for (let i = x1; i <= x2; i++) {
        const px = g.x0 + i * g.step - ax
        const t = Math.min(1, Math.max(0, (px * dx + py * dy) / length2))
        const d = Math.hypot(px - t * dx, py - t * dy) - width
        if (d < dist[j * g.width + i]) dist[j * g.width + i] = d
      }
    }
  }
}

/** A wandering groove from the surface inwards, sometimes forked. */
function sulcus(rnd: () => number, from: Point, heading: number, length: number, out: Point[][]): void {
  const curve: Point[] = [from]
  let [x, y] = from
  let angle = heading
  for (let at = 0; at < length; at += 2.4) {
    angle += (rnd() - 0.5) * 1.15 + (heading - angle) * 0.2
    x += Math.cos(angle) * 2.4
    y += Math.sin(angle) * 2.4
    curve.push([x, y])
    if (length > 12 && rnd() < 0.13) sulcus(rnd, [x, y], angle + (rnd() < 0.5 ? 1.1 : -1.1), length * 0.35, out)
  }
  out.push(curve)
}

function grooves(level: number, brain: Point[]): Point[][] {
  const rnd = random(100 + level)
  const out: Point[][] = []
  const depth = [14, 15, 15, 17, 21, 19][level]
  let travelled = 6
  for (let i = 0; i < brain.length; i++) {
    const [x, y] = brain[i]
    const next = brain[(i + 1) % brain.length]
    travelled += Math.hypot(next[0] - x, next[1] - y)
    if (travelled < (level > 3 ? 12.5 : 14)) continue
    travelled = rnd() * 4
    const inward = Math.atan2(-y, -x * 1.3) + (rnd() - 0.5) * 0.7
    sulcus(rnd, [x, y], inward, depth * (0.5 + rnd() * 0.9), out)
  }
  {
    // interhemispheric fissure; the corpus callosum interrupts it in the middle levels
    const back = brain.reduce((m, p) => Math.max(m, p[1]), 0)
    const front = brain.reduce((m, p) => Math.min(m, p[1]), 0)
    const run = (a: number, b: number) => {
      const curve: Point[] = []
      for (let y = a; y < b; y += 4) curve.push([Math.sin(y / 9 + level) * (level > 3 ? 1.6 : 0.6), y])
      curve.push([0, b])
      out.push(curve)
      for (let y = a + 8; y < b - 6; y += 17) {
        for (const s of [-1, 1]) if (rnd() < 0.75) sulcus(rnd, [0, y + rnd() * 6], s > 0 ? rnd() - 0.5 : Math.PI + rnd() - 0.5, 7 + rnd() * 9, out)
      }
    }
    if (level > 3) run(front, back)
    else {
      run(front, -34 - level)
      run(level === 0 ? 26 : 42, back)
    }
  }
  if (level < 2) {
    for (const s of [-1, 1]) {
      // Sylvian fissure, from the side surface inwards and back around the insula
      const curve = smooth([[s * (HEAD[level][0] - 16), -18], [s * 48, -15], [s * 38, -7], [s * 36, 5], [s * 39, 17], [s * 44, 24], [s * 39, 17], [s * 36, 5]], 5).slice(0, 26)
      out.push(curve, curve.map(([x, y]): Point => [x + s * 0.9, y + 0.6]))
      for (const i of [9, 16, 23]) sulcus(rnd, curve[i], s > 0 ? rnd() - 0.6 : Math.PI + 0.6 - rnd(), 10, out)
    }
  }
  return out
}

const half = (points: Point[], seed = 0): Point[][] => {
  const rnd = random(seed + 3)
  return [-1, 1].map((s) => smooth(points.map(([x, y]): Point => [s * (x + rnd() - 0.5), y + rnd() - 0.5]), 6))
}

function deepStructures(g: Grid, level: number): void {
  const fill = (points: Point[], value: number, alpha = 1) => g.poly(points, value, alpha)
  if (level === 1) {
    for (const s of [-1, 1]) {
      fill(oval(s * 25, -10, 7.5, 17, s * -0.45, 0.15, 5), 1420) // putamen
      fill(oval(s * 20, -8, 4, 10, s * -0.45, 0.2, 6), 1150) // pallidum
      fill(oval(s * 11, -27, 6, 9, s * 0.35, 0.15, 7), GREY) // caudate head
      fill(oval(s * 11, 12, 9, 14, s * 0.3, 0.12, 8), 1480) // thalamus
      fill(oval(s * 34, -9, 1.3, 15, s * -0.2, 0.3, 9), GREY, 0.85) // claustrum
    }
    for (const p of half([[1.2, -36], [4, -33], [8, -24], [6, -19], [3, -22], [1, -25]], 1)) fill(p, CSF) // frontal horns
    fill(oval(0, 6, 1.8, 13, 0, 0.3, 10), CSF) // third ventricle
    for (const p of half([[14, 26], [19, 27], [25, 38], [28, 50], [22, 44], [16, 34]], 2)) fill(p, CSF)
    fill(oval(0, 27, 7, 5, 0, 0.3, 11), 2500, 0.8)
  }
  if (level === 3) {
    // the roof of the lateral ventricles: two slim bodies
    for (const p of half([[3, -22], [6, -18], [9, -4], [11, 10], [14, 24], [10, 21], [6, 8], [3, -6]], 7)) fill(p, CSF)
  }
  if (level === 2) {
    for (const s of [-1, 1]) fill(oval(s * 19, -12, 3.5, 17, s * 0.1, 0.25, 12), 1500)
    for (const p of half([[1.5, -32], [6, -31], [11, -20], [13, -4], [15, 12], [20, 26], [24, 40], [18, 39], [11, 26], [6, 10], [3, -6], [1.5, -18]], 3)) fill(p, CSF)
    g.line([[0, -30], [0.4, 8]], 1.1, 1300)
  }
  if (level === 0) {
    fill(oval(0, 9, 17, 14, 0, 0.12, 13), 2500) // cisterns around the midbrain
    for (const p of half([[1, -2], [8, -6], [14, 4], [11, 16], [5, 21], [1, 17]], 4)) fill(p, 1250) // midbrain
    for (const s of [-1, 1]) fill(oval(s * 7, 5, 3, 2.2, s * 0.6, 0.2, 14), 700) // substantia nigra
    fill(oval(0, 14, 1.2, 1.2), CSF)
    for (const p of half([[24, -2], [30, 4], [33, 16], [29, 12]], 5)) fill(p, CSF) // temporal horns
    for (const s of [-1, 1]) fill(oval(s * 9, -13, 2, 2), 250) // carotid flow voids
    fill(oval(1, -5, 2, 2), 250)
  }
}

function level(index: number): Image {
  const origin = -((MR_SIZE - 1) * MR_PIXEL) / 2
  const g = new Grid(MR_SIZE, MR_SIZE, origin, origin, MR_PIXEL)
  const [a, b] = HEAD[index]
  const ring = (inset: number, value: number, seed = index + 2, wobble?: number) => g.poly(outline(a, b, inset, seed, wobble), value)
  ring(0, 1150) // skin
  ring(1.8, 2050) // fat
  ring(6.5, 750)
  ring(7.8, 130) // outer table
  ring(9.8, 1150) // marrow
  ring(12, 110) // inner table
  ring(14.6, 2500) // subarachnoid space
  g.line([[0, -b - 1], [0.3, -b + 4]], 2, 1100)
  if (index < 1) for (const s of [-1, 1]) g.poly(oval(s * (a - 10), -12, 6.5, 30, s * -0.1, 0.3, 91), 620) // temporalis
  else if (index < 4) for (const s of [-1, 1]) g.poly(oval(s * (a - 6), -26, 3.2, 27, s * -0.12, 0.3, 93), 650)

  // The brain: grey matter follows every surface and groove, white matter lies deeper.
  const brain = outline(a, b, 16.4, index + 9, 0.02)
  const inside = new Grid(MR_SIZE, MR_SIZE, origin, origin, MR_PIXEL)
  inside.poly(brain, 1)
  const dist = new Float32Array(MR_SIZE * MR_SIZE).fill(8)
  distanceTo(g, dist, [...brain, brain[0]])
  for (const curve of grooves(index, brain)) distanceTo(g, dist, curve)
  for (let j = 0; j < MR_SIZE; j++) {
    for (let i = 0; i < MR_SIZE; i++) {
      const at = j * MR_SIZE + i
      const cover = inside.data[at]
      if (!cover) continue
      const d = dist[at] + 0.55 * sample(NOISE.mottle, i + index * 40, j) + 0.35 * sample(NOISE.warp, i * 2, j * 2 + index * 17)
      const csf = Math.min(1, Math.max(0, (0.85 - d) / 0.9))
      const white = Math.min(1, Math.max(0, (d - 3.6 - 0.8 * sample(NOISE.warp, i, j + index * 60)) / 0.8))
      const tissue = GREY + (WHITE - GREY) * white
      // Narrow grooves only partly fill the slice: some are much fainter than others.
      const fluid = CSF * (0.84 + 0.22 * sample(NOISE.warp, i + 90, j + index * 33))
      const v = tissue + (fluid - tissue) * csf
      g.data[at] += (v - g.data[at]) * cover
    }
  }
  deepStructures(g, index)
  if (index > 3) g.poly(oval(0, b - 17, 3.4, 3), 180) // sagittal sinus
  if (index > 3) g.poly(oval(0, -b + 16, 2.6, 2.4), 180)

  // Vessels in the grooves show as dark dots.
  const rnd = random(300 + index)
  for (let i = 0; i < 30; i++) {
    const at = brain[Math.floor(rnd() * brain.length)]
    const path: Node3[] = [[at[0] * 1.012, at[1] * 1.012, 0, 0.5 + rnd() * 0.7]]
    g.tube([path[0], path[0]], 0, (old, c) => old + (350 - old) * c)
  }

  const { data } = g
  for (let i = 0; i < data.length; i++) {
    const x = i % MR_SIZE
    const y = (i / MR_SIZE) | 0
    if (data[i] > 0) data[i] *= 1 + 0.09 * sample(NOISE.bias, x, y + index * 30) + 0.07 * sample(NOISE.mottle, x + index * 50, y) + 0.05 * sample(NOISE.grain, x, y)
  }
  blur(data, MR_SIZE, 0.14)
  const pixels = new Uint16Array(data.length)
  for (let i = 0; i < data.length; i++) {
    // Rician noise, as in a magnitude image.
    const n = rnd() + rnd() + rnd() - 1.5
    const m = rnd() + rnd() + rnd() - 1.5
    pixels[i] = Math.min(4095, Math.hypot(data[i] + n * 100, m * 100))
  }
  return { rows: MR_SIZE, columns: MR_SIZE, pixels }
}

export const brainImages = (): Image[] => MR_LEVELS.map((_, i) => level(i))
