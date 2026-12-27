// The settings and their limits. What is stored is not trusted.
import { MODEL_ID, otherLine, providerIds, providers, type ProviderId } from './providers'

/** A model the user added: `model` is its exact id. */
export type Custom = { provider: ProviderId; name: string; model: string }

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
  /** A line, or '=' and the id of a custom model. */
  models: Record<ProviderId, string>
  custom: Custom[]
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
  custom: [],
}

/** The lowest and the highest whole number of each. */
export const limits = {
  width: [1, 65535],
  center: [-32768, 32767],
  rate: [1, 60],
} as const

export const within = (value: unknown, [min, max]: readonly [number, number]): value is number =>
  Number.isInteger(value) && (value as number) >= min && (value as number) <= max

export const MAX_CUSTOM = 100

/** A display name as it is kept: trimmed, 1 to 100 characters, no control characters. */
export function customName(value: unknown): string | undefined {
  const name = typeof value === 'string' ? value.trim() : ''
  return name && name.length <= 100 && !/\p{Cc}/u.test(name) ? name : undefined
}

/** Whether the provider has a custom model with this id. */
export const hasCustom = (custom: readonly Custom[], provider: ProviderId, model: string) =>
  custom.some((c) => c.provider === provider && c.model === model)

/** The valid entries; the rest are dropped. */
function customModels(stored: unknown): Custom[] {
  const kept: Custom[] = []
  for (const entry of Array.isArray(stored) ? stored : []) {
    const { provider, name, model } = (entry ?? {}) as Partial<Record<keyof Custom, unknown>>
    const id = providerIds.find((id) => id === provider)
    const text = customName(name)
    if (!id || !text || typeof model !== 'string' || !MODEL_ID.test(model)) continue
    if (kept.length < MAX_CUSTOM && !hasCustom(kept, id, model))
      kept.push({ provider: id, name: text, model })
  }
  return kept
}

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
  const custom = customModels(stored.custom)
  return {
    width: number('width'),
    center: number('center'),
    rate: number('rate'),
    advanced: stored.advanced === true,
    overlay: stored.overlay !== false,
    provider: providerIds.find((id) => id === stored.provider) ?? defaults.provider,
    models: models((p) => {
      const id = (stored.models as Partial<Settings['models']> | null | undefined)?.[p.id]
      if (typeof id === 'string' && id.startsWith('='))
        return hasCustom(custom, p.id, id.slice(1)) ? id : defaults.models[p.id]
      // An exact model id, as the release before stored it, is read as its line.
      const line =
        typeof id === 'string' && p.models.find((line) => line.id === id || line.pattern.test(id))
      if (line) return line.id
      // Another family: only its form can be checked here.
      return typeof id === 'string' && otherLine.test(id) ? id : defaults.models[p.id]
    }),
    custom,
  }
}
