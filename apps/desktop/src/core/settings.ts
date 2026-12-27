// The settings of the viewer and their limits. What is stored is not trusted.

export type Settings = {
  /** The window of a CT image whose file gives none. */
  width: number
  center: number
  /** Cine playback, in images per second. */
  rate: number
  advanced: boolean
}

export const defaults: Settings = { width: 400, center: 40, rate: 10, advanced: false }

/** The lowest and the highest whole number of each. */
export const limits = {
  width: [1, 65535],
  center: [-32768, 32767],
  rate: [1, 60],
} as const

export const within = (value: unknown, [min, max]: readonly [number, number]): value is number =>
  Number.isInteger(value) && (value as number) >= min && (value as number) <= max

/** What is stored, as text. Each field that is missing or wrong is its default. */
export function parseSettings(text: string | null): Settings {
  let stored: Partial<Record<keyof Settings, unknown>> = {}
  try {
    stored = (JSON.parse(text ?? '') as typeof stored | null) ?? {}
  } catch {
    // No JSON: all defaults.
  }
  const number = (key: keyof typeof limits) =>
    within(stored[key], limits[key]) ? (stored[key] as number) : defaults[key]
  return {
    width: number('width'),
    center: number('center'),
    rate: number('rate'),
    advanced: stored.advanced === true,
  }
}
