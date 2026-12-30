// The cloud providers and their model lines. The user chooses a line; the newest version of it
// that the provider lists for the key is used (src/main/models.ts). `model` is the built-in one.
// The first line of each provider is the recommended one. Every other family that a list holds
// is offered too, by a general rule, and so is every single version (otherModels, builtIn).
import { builtIn } from './built-in-models'

export type ProviderId = 'openai' | 'gemini' | 'claude' | 'openrouter'
/** Who answers when it is not Ollama: 'custom' is a server of the user's own (endpoint.ts). */
export type RemoteId = ProviderId | 'custom'
/**
 * `pattern` takes the version from an id of this line. It matches no preview, snapshot or other
 * variant. `name` is what is shown, with % for the version.
 */
export type Line = { id: string; model: string; name: string; pattern: RegExp }
type Provider = {
  id: ProviderId
  name: string
  models: readonly [Line, ...Line[]]
  /** Its list says whether a model reads images. */
  saysImages: boolean
}
/** The exact model id of each line of each provider. */
export type Models = Record<ProviderId, Record<string, string>>

const line = (id: string, model: string, name: string, pattern: RegExp): Line => ({
  id,
  model,
  name,
  pattern,
})

// Ids and patterns were checked against each provider's documentation (docs/slices).
export const providers: readonly Provider[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    saysImages: false,
    models: [
      line('astra', 'gpt-6.3-astra', 'GPT-% Astra (recommended)', /^gpt-(\d{1,3}(?:\.\d{1,3})?)-astra$/),
      line('sol', 'gpt-6.2-sol', 'GPT-% Sol', /^gpt-(\d{1,3}(?:\.\d{1,3})?)-sol$/),
      line('luna', 'gpt-6-luna', 'GPT-% Luna', /^gpt-(\d{1,3}(?:\.\d{1,3})?)-luna$/),
    ],
  },
  {
    id: 'gemini',
    name: 'Gemini',
    saysImages: false,
    models: [
      line('flash', 'gemini-3.8-flash', 'Gemini % Flash (recommended)', /^gemini-(\d{1,3}(?:\.\d{1,3})?)-flash$/),
      line('carbon', 'gemini-4-carbon', 'Gemini % Carbon', /^gemini-(\d{1,3}(?:\.\d{1,3})?)-carbon$/),
      line('flash-lite', 'gemini-3.5-flash-lite', 'Gemini % Flash-Lite', /^gemini-(\d{1,3}(?:\.\d{1,3})?)-flash-lite$/),
    ],
  },
  {
    id: 'claude',
    name: 'Claude',
    saysImages: true,
    // A minor version has one or two digits: eight are the date of a snapshot.
    models: [
      line('sonnet', 'claude-sonnet-5-6', 'Claude Sonnet % (recommended)', /^claude-sonnet-(\d{1,3}(?:-\d{1,2})?)$/),
      line('opus', 'claude-opus-5-6', 'Claude Opus %', /^claude-opus-(\d{1,3}(?:-\d{1,2})?)$/),
      line('haiku', 'claude-haiku-5-5', 'Claude Haiku %', /^claude-haiku-(\d{1,3}(?:-\d{1,2})?)$/),
    ],
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    saysImages: true,
    models: [
      line('gpt-sol', 'openai/gpt-6.2-sol', 'GPT-% Sol (OpenRouter)', /^openai\/gpt-(\d{1,3}(?:\.\d{1,3})?)-sol$/),
      line('claude-sonnet', 'anthropic/claude-sonnet-5.6', 'Claude Sonnet % (OpenRouter)', /^anthropic\/claude-sonnet-(\d{1,3}(?:\.\d{1,2})?)$/),
      line('gemini-flash', 'google/gemini-3.8-flash', 'Gemini % Flash (OpenRouter)', /^google\/gemini-(\d{1,3}(?:\.\d{1,3})?)-flash$/),
    ],
  },
]

export const providerIds: readonly ProviderId[] = providers.map(({ id }) => id)

const version = ({ pattern }: Line, id: string) => pattern.exec(id)?.[1]?.split(/[.-]/)

/** The name of the line with the version of this id. */
export const modelName = (line: Line, id: string) =>
  line.name.replace('%', version(line, id)?.join('.') ?? '')

/** Versions are numbers: 6.10 is after 6.9, and 5 is 5.0. */
function later(a: readonly string[], b: readonly string[]) {
  const [[x = 0, y = 0], [v = 0, w = 0]] = [a.map(Number), b.map(Number)]
  return x > v || (x === v && y > w)
}

/** The id of the line's newest version among these. */
export function newest(line: Line, ids: readonly string[]): string | undefined {
  let best: string | undefined
  for (const id of ids) {
    const found = version(line, id)
    if (found && (!best || later(found, version(line, best)!))) best = id
  }
  return best
}

/** How many models of a list are offered at most. OpenRouter's whole list had 491 models. */
export const MAX_MODELS = 1000

// An id from outside: these characters only.
export const MODEL_ID = /^[A-Za-z0-9._:/-]{1,128}$/
/** The stored name of another family: '+', then the id with % for its version. */
export const otherLine = /^\+[A-Za-z0-9._:/%-]{1,128}$/

// Moving aliases, experiments, fine-tuned models and ':' variants: never offered.
const unsteady = /experimental|latest|(?<![a-z])(?:alpha|beta|exp)(?![a-z])|^ft:|:[a-z]+$/i
const preview = /preview/i
/** A snapshot by date or number. */
const dated = /\d{4}|(?<![\d.])0\d|-\d\d-\d\d$/
const dateSuffix = /-(?:\d{8}|\d{4}-\d\d-\d\d|\d\d-\d{4}|\d\d-\d\d|\d{4}|0\d\d)$/
// Ids that are plainly not for reading an image and writing text. "instruct" is OpenAI's old kind;
// elsewhere it is the name of chat models.
const otherKind =
  /embed|audio|speech|transcri|whisper|realtime|image|video|sora|lyria|banana|dall-e|moderation|search|guard|rerank|robotics|computer-use|gpt-[\d.]+(?:-turbo)?-instruct|babbage|davinci|(?<![a-z])(?:tts|live|veo|aqa)(?![a-z])/i

/**
 * What a list holds beyond our lines and the built-in models. `+family`: the newest version of a
 * family that is none of our lines, which the choice follows. A family is the id without the
 * version, the first number of the model's own part that is not a size. `@id`: one model that
 * stays, which is every other version, snapshot with no base in sight and preview.
 */
export function otherModels(provider: ProviderId, ids: readonly string[]): Record<string, string> {
  const own = providers.find(({ id }) => id === provider)!.models
  const known = new Set(builtIn[provider].map(({ id }) => id))
  const usable = [...new Set(ids)].filter(
    (id) => MODEL_ID.test(id) && !unsteady.test(id) && !otherKind.test(id),
  )
  // Claude writes 5.6 as 5-6.
  const number =
    provider === 'claude'
      ? /(?<!\d)\d{1,3}(?:-\d{1,2})?(?!\d)/
      : /(?<![\d.])\d{1,3}(?:\.\d{1,3})?(?![\d.]|[bkmx](?![a-z]))/
  const found = new Map<string, { id: string; version: string[] }>()
  for (const id of usable) {
    if (preview.test(id) || dated.test(id) || own.some(({ pattern }) => pattern.test(id))) continue
    const at = id.lastIndexOf('/') + 1
    const match = number.exec(id.slice(at))
    const family = match
      ? id.slice(0, at + match.index) + '%' + id.slice(at + match.index + match[0].length)
      : id
    const version = match ? match[0].split(/[.-]/) : []
    const before = found.get(family)
    if (!before || later(version, before.version)) found.set(family, { id, version })
  }
  const followed = new Set([...found.values()].map(({ id }) => id))
  const listed = new Set(usable)
  // A snapshot of a model that is offered already would be there twice.
  const copy = (id: string) => {
    const base = id.replace(dateSuffix, '')
    return base !== id && (listed.has(base) || known.has(base))
  }
  const entries: [string, string][] = [
    ...[...found].map(([family, { id }]): [string, string] => [`+${family}`, id]),
    ...usable
      .filter((id) => !followed.has(id) && !known.has(id) && !copy(id))
      .map((id): [string, string] => [`@${id}`, id]),
  ]
  // By id, previews after the others.
  entries.sort(
    ([, a], [, b]) =>
      Number(preview.test(a)) - Number(preview.test(b)) ||
      a.localeCompare(b, 'en', { numeric: true }),
  )
  return Object.fromEntries(entries.slice(0, MAX_MODELS))
}

/** Whether the page named a provider and a line, family or custom model of it, and no more. */
export const cloudChoice = (provider: unknown, model: unknown) =>
  providerIds.includes(provider as ProviderId) &&
  typeof model === 'string' &&
  (otherLine.test(model) || MODEL_ID.test(model.replace(/^=/, '')))

/** Whether this is a model of one of our lines, of the built-in version or a later one. */
export const isOwnLine = (provider: ProviderId, id: string) =>
  providers
    .find((one) => one.id === provider)!
    .models.some((line) => newest(line, [id, line.model]) === id)

/** A key as it is kept and sent: trimmed, 1 to 512 printable ASCII characters. */
export function keyText(value: unknown): string | undefined {
  const key = typeof value === 'string' ? value.trim() : ''
  return /^[\x20-\x7e]{1,512}$/.test(key) ? key : undefined
}
