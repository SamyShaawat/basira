// The settings and their limits. What is stored is not trusted.
import { depths, type Depth } from './analysis'
import { endpoint, endpointChoice } from './endpoint'
import { localName } from './local-models'
import { MODEL_ID, otherLine, providerIds, providers, type ProviderId, type RemoteId } from './providers'

/** The languages a summary can be written in. */
export const languages = {
  en: 'English',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  zh: 'Chinese',
  ja: 'Japanese',
  ar: 'Arabic',
} as const

/** A model the user added: `model` is its exact id. */
export type Custom = {
  provider: RemoteId
  name: string
  model: string
  /** Of the Custom provider only: the address of its server. */
  url?: string
}

export type Settings = {
  /** The window of a CT image whose file gives none. */
  width: number
  center: number
  /** Cine playback, in images per second. */
  rate: number
  advanced: boolean
  /** "Show metadata overlay". Nothing is drawn, on or off, as in the recorded reference. */
  overlay: boolean
  /** The chosen AI provider, and the default model line of each cloud provider. */
  provider: RemoteId | 'ollama'
  /** The exact name of the model Ollama is to use. */
  local: string
  /** A line, another family ('+'), '@' and one model's id, or '=' and a custom model's id. */
  models: Record<ProviderId, string>
  custom: Custom[]
  /** The chosen model of the Custom provider (endpoint.ts), or '' without one. */
  endpoint: string
  /** "Include the patient's name, ID and birth date in AI requests". */
  patient: boolean
  /** How much each image of an analysis is looked at. */
  depth: Depth
  /** The Analysis and Summary tabs. An analysis takes its tab but for `measure` and `batch`, which
   * have no effect yet; a summary takes the language, the tokens and what it includes. */
  auto: boolean
  measure: boolean
  sample: boolean
  percent: number
  min: number
  max: number
  score: boolean
  threshold: number
  batch: number
  delay: number
  language: keyof typeof languages
  tokens: number
  withMeasurements: boolean
  withImages: boolean
  /** The welcome dialog stays away at start: the tour has ended once, or its box was ticked. */
  toured: boolean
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
  local: 'qwen3.5:2b',
  models: models((p) => p.models[0].id),
  custom: [],
  endpoint: '',
  patient: false,
  depth: 'balanced',
  auto: false,
  measure: false,
  sample: false,
  percent: 10,
  min: 6,
  max: 30,
  score: false,
  threshold: 0.15,
  batch: 10,
  delay: 500,
  language: 'en',
  tokens: 4096,
  withMeasurements: true,
  withImages: true,
  toured: false,
}

/** The lowest and the highest whole number of each. */
export const limits = {
  width: [1, 65535],
  center: [-32768, 32767],
  rate: [1, 60],
  percent: [1, 100],
  // 32 is the most images a sampled analysis sends (ORC-11).
  min: [1, 32],
  max: [1, 32],
  batch: [1, 50],
  delay: [0, 10000],
  tokens: [256, 32768],
} as const

export const within = (value: unknown, [min, max]: readonly [number, number]): value is number =>
  Number.isInteger(value) && (value as number) >= min && (value as number) <= max

/** The content score threshold: 0 to 1, with at most two decimals. */
export const fraction = (value: unknown): value is number =>
  typeof value === 'number' && value >= 0 && value <= 1 && Number(value.toFixed(2)) === value

export const MAX_CUSTOM = 100

/** A display name as it is kept: trimmed, 1 to 100 characters, no control characters. */
export function customName(value: unknown): string | undefined {
  const name = typeof value === 'string' ? value.trim() : ''
  return name && name.length <= 100 && !/\p{Cc}/u.test(name) ? name : undefined
}

/** Whether the provider has a custom model with this id, on this server. */
export const hasCustom = (
  custom: readonly Custom[],
  provider: RemoteId,
  model: string,
  url?: string,
) => custom.some((c) => c.provider === provider && c.model === model && c.url === url)

/** The valid entries; the rest are dropped. */
function customModels(stored: unknown): Custom[] {
  const kept: Custom[] = []
  for (const entry of Array.isArray(stored) ? stored : []) {
    const { provider, name, model, url } = (entry ?? {}) as Partial<Record<keyof Custom, unknown>>
    const id = [...providerIds, 'custom' as const].find((id) => id === provider)
    const text = customName(name)
    if (!id || !text || typeof model !== 'string' || !MODEL_ID.test(model)) continue
    // An address only where there is one to have, and only as it is kept.
    const at = id === 'custom' ? endpoint(url) : undefined
    if (id === 'custom' ? !at || at !== url : url !== undefined) continue
    if (kept.length < MAX_CUSTOM && !hasCustom(kept, id, model, at))
      kept.push({ provider: id, name: text, model, ...(at && { url: at }) })
  }
  return kept
}

/** The stored choice while its model is there, else the first model of the Custom provider. */
export function chosenEndpoint(custom: readonly Custom[], stored: unknown): string {
  const all = custom.flatMap(({ model, url }) => (url ? [endpointChoice(model, url)] : []))
  return all.find((one) => one === stored) ?? all[0] ?? ''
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
  // Only the opposite of the default, exactly, changes a box.
  const box = (key: 'auto' | 'measure' | 'sample' | 'score' | 'withMeasurements' | 'withImages') =>
    stored[key] === !defaults[key] ? !defaults[key] : defaults[key]
  // Two numbers that contradict each other are both unusable.
  const ordered = number('min') <= number('max')
  return {
    width: number('width'),
    center: number('center'),
    rate: number('rate'),
    advanced: stored.advanced === true,
    overlay: stored.overlay !== false,
    provider:
      [...providerIds, 'custom' as const, 'ollama' as const].find((id) => id === stored.provider) ?? defaults.provider,
    local: localName(stored.local) ? stored.local : defaults.local,
    models: models((p) => {
      const id = (stored.models as Partial<Settings['models']> | null | undefined)?.[p.id]
      if (typeof id === 'string' && id.startsWith('='))
        return hasCustom(custom, p.id, id.slice(1)) ? id : defaults.models[p.id]
      // One model, by its id.
      if (typeof id === 'string' && id.startsWith('@'))
        return MODEL_ID.test(id.slice(1)) ? id : defaults.models[p.id]
      // An exact model id, as the release before stored it, is read as its line.
      const line =
        typeof id === 'string' && p.models.find((line) => line.id === id || line.pattern.test(id))
      if (line) return line.id
      // Another family: only its form can be checked here.
      return typeof id === 'string' && otherLine.test(id) ? id : defaults.models[p.id]
    }),
    custom,
    endpoint: chosenEndpoint(custom, stored.endpoint),
    patient: stored.patient === true,
    depth: (Object.keys(depths) as Depth[]).find((id) => id === stored.depth) ?? defaults.depth,
    auto: box('auto'),
    measure: box('measure'),
    sample: box('sample'),
    percent: number('percent'),
    min: ordered ? number('min') : defaults.min,
    max: ordered ? number('max') : defaults.max,
    score: box('score'),
    threshold: fraction(stored.threshold) ? stored.threshold : defaults.threshold,
    batch: number('batch'),
    delay: number('delay'),
    language:
      (Object.keys(languages) as Settings['language'][]).find((id) => id === stored.language) ??
      defaults.language,
    tokens: number('tokens'),
    withMeasurements: box('withMeasurements'),
    withImages: box('withImages'),
    toured: stored.toured === true,
  }
}
