// The tools of the viewer and the window presets, with their keys.
import type { Measurement } from './Drawings'
import type { Voi } from './viewport'

export const tools = ['Select', 'Pan', 'Measure', 'Angle', 'ROI', 'Contrast'] as const
export type Tool = (typeof tools)[number]
export const tips: Record<Tool, string> = {
  Select: 'Inspect positions and pixel values (Esc)',
  Pan: 'Drag to move the image. The middle mouse button also pans (P)',
  Measure: 'Click two points to measure a distance (M)',
  Angle: 'Click the corner first, then one point on each arm (A)',
  ROI: 'Drag an oval to see the mean value and area inside it (R)',
  Contrast: 'Drag sideways for contrast and up or down for brightness (C)',
}
export const toolKeys: Record<string, Tool> = {
  Escape: 'Select',
  P: 'Pan',
  M: 'Measure',
  A: 'Angle',
  R: 'ROI',
  C: 'Contrast',
}
/** What a drag or a click with the tool draws. */
export const kinds: Partial<Record<Tool, Measurement['kind']>> = {
  Measure: 'length',
  Angle: 'angle',
  ROI: 'roi',
}

/** The CT presets as name, width and level, in the order of their keys 1 to 5. */
export const presets = [
  ['Soft tissue', 400, 40],
  ['Lung', 1500, -600],
  ['Bone', 2000, 300],
  ['Brain', 80, 40],
  ['Liver', 150, 90],
] as const
export const AUTO = 'Auto from image'
export type Chosen = Voi & { name: string }
