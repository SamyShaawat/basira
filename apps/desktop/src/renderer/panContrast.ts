// A drag of the left button with the Pan or the Contrast tool.
import type { Drag } from './useSketch'
import type { Chosen } from './viewerTools'
import { withViewport } from './viewportLoader'

export function panOrContrast(dragged: Drag, at: [number, number], choose: (chosen: Chosen) => void) {
  // Also sent when another button is pressed: without a move nothing changes.
  if (at[0] === dragged.at[0] && at[1] === dragged.at[1]) return
  if (dragged.tool === 'Pan') {
    const before = dragged.at
    withViewport((loaded) => loaded.pan(before, at))
  } else {
    const { start, step, from } = dragged
    // Whole units, unless a pixel is less than one.
    const by = (pixels: number) => (step < 1 ? pixels * step : Math.round(pixels * step))
    choose({
      name: 'Custom',
      width: Math.max(1, start.width + by(at[0] - from[0])),
      center: start.center + by(at[1] - from[1]),
    })
  }
  dragged.at = at
}
