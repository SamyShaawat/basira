// The settings and their limits. What is stored is not trusted.
import { otherLine, providerIds, providers, type ProviderId } from './providers'

export type Settings = {
  /** The window of a CT image whose file gives none. */
  width: number
  center: number
  /** Cine playback, in images per second. */
  rate: number
  advanced: boolean
  /** "Show metadata overlay". Nothing is drawn, on or off, as in the recorded reference. */
  overlay: boolean
  /** The cloud AI provider, and the default model line of each. */
  provider: ProviderId
  models: Record<ProviderId, string>
}

const models = (pick: (provider: (typeof providers)[number]) => string) =>
  Object.fromEntries(providers.map((p) => [p.id, pick(p)])) as Record<ProviderId, string>

export const defaults: Settings = {
  width: 400,
  center: 40,
  rate: 10,
  advanced: false,
  overlay: true,
  provider: 'openai',
  models: models((p) => p.models[0].id),
}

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
    overlay: stored.overlay !== false,
    provider: providerIds.find((id) => id === stored.provider) ?? defaults.provider,
    models: models((p) => {
      const id = (stored.models as Partial<Settings['models']> | null | undefined)?.[p.id]
      // An exact model id, as the release before stored it, is read as its line.
      const line =
        typeof id === 'string' && p.models.find((line) => line.id === id || line.pattern.test(id))
      if (line) return line.id
      // Another family: only its form can be checked here.
      return typeof id === 'string' && otherLine.test(id) ? id : defaults.models[p.id]
    }),
  }
}
