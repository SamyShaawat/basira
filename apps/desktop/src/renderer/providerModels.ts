// The models of the Custom and of the cloud providers, and the words about their answers. No React
// here: other parts of the app import these.
import { builtIn } from '../core/built-in-models'
import { endpointChoice, nearby, serverOf } from '../core/endpoint'
import {
  modelName,
  providers,
  type Models,
  type ProviderId,
  type RemoteId,
} from '../core/providers'
import type { Settings } from '../core/settings'
import type { CloudFailure, KeyTest } from '../shared/ipc'

/** What Save has to do with the keys. */
export type KeyDraft = {
  typed: Partial<Record<RemoteId, string>>
  removed: Partial<Record<RemoteId, boolean>>
  /** The origin of the server that the entries of 'custom' were made for: for no other. */
  server?: string
}

export const results: Record<KeyTest, (name: string) => string> = {
  works: (name) => `${name} accepted the key.`,
  refused: (name) => `${name} refused this key.`,
  limit: (name) => `${name} says a limit is reached. Try again later.`,
  error: (name) => `${name} could not check the key. Try again later.`,
  offline: (name) => `No answer from ${name}. Check the network connection.`,
  'no-key': () => 'Enter an API key first.',
  workspace: () => 'This key covers a whole organization. Use a key made for one workspace.',
  'no-list': (name) => `${name} cannot check the key. Use Test model instead.`,
}

export const needsKey = (name: string) => `Please configure your ${name} API key in Settings.`

/** Why a cloud provider gave no answer, to a test, an analysis or a chat. */
export const unansweredBy: Record<CloudFailure, (name: string) => string> = {
  'no-key': needsKey,
  refused: (name) => `${name} refused your API key. Check it in Settings.`,
  limit: (name) => `Your ${name} account has no credit left or has reached a limit.`,
  unavailable: (name) => `${name} does not offer this model to your key. Choose another model.`,
  'too-large': (name) => `The picture or the request is too large for ${name}.`,
  overloaded: (name) => `${name} is overloaded. Try again later.`,
  declined: (name) => `${name} did not answer: its safety rules refused the request.`,
  offline: results.offline,
  error: (name) => `${name} could not answer. Try again.`,
}

/** What the user's own server says in other words than a cloud provider. */
export const unansweredByOwn: Partial<Record<CloudFailure, string>> = {
  refused:
    'Your custom endpoint refused your API key or wants one. Enter it in Settings > AI providers, with Custom chosen.',
  limit: 'Your custom endpoint is busy. Try again later.',
  unavailable:
    'Your custom endpoint does not have this model or address. Check both in Settings > Custom models.',
  offline:
    'No answer from your custom endpoint. Check that it runs, and its address in Settings > Custom models.',
}

export const NO_MODELS = 'No models configured'

/** The choices of a Model list; the ones without a label stand in no group. */
export type ModelGroups = { label?: string; choices: { value: string; text: string }[] }[]

/** The Custom provider's models, in the form of cloudModels as far as the panel needs it. */
export function ownModels({ custom, endpoint }: Pick<Settings, 'custom' | 'endpoint'>) {
  const mine = custom.flatMap(({ name, model, url }) =>
    url ? [{ name: `[Custom] ${name}`, model, value: endpointChoice(model, url) }] : [],
  )
  const chosen = mine.find(({ value }) => value === endpoint)
  const server = serverOf(chosen?.value)
  /** The host of a server on the internet: what is sent there leaves this PC. */
  const away = server && !nearby(server) ? server.host : undefined
  return {
    provider: { id: 'custom' as const, name: `your custom endpoint${away ? ` at ${away}` : ''}` },
    away,
    value: chosen?.value ?? '',
    modelId: chosen?.model ?? 'No model selected',
    name: chosen?.name ?? NO_MODELS,
    groups: [
      {
        choices: mine.length
          ? mine.map(({ name, value }) => ({ value, text: name }))
          : [{ value: '', text: NO_MODELS }],
      },
    ] as ModelGroups,
  }
}

type Provider = (typeof providers)[number]

/** What the stored choice stands for, among our lines, the user's own models and the list. */
function standing(
  provider: Provider,
  stored: string,
  known: Models[ProviderId] | undefined,
  mine: Settings['custom'],
) {
  // What is none of our lines, as main sorted it: families ('+') and single models ('@').
  const others = Object.entries(known ?? {}).filter(([key]) => /^[+@]/.test(key))
  const versions = builtIn[provider.id]
  const own = provider.models.find((line) => line.id === stored)
  const added = mine.find((c) => `=${c.model}` === stored)
  // One model is named by the choice itself, or by the family the choice follows.
  const single = stored.startsWith('@') ? stored.slice(1) : undefined
  const named = others.find(([key]) => key === stored)?.[1] ?? single
  const version = versions.find((v) => v.id === named)
  const listed = version
    ? undefined
    : others.find(([key, model]) => key === stored || model === single)
  // The choice is kept, but while the list does not hold it the recommended line stands in.
  const gone = !!known && !own && !added && !version && !listed
  const value =
    own || added ? stored : version ? `@${version.id}` : (listed?.[0] ?? provider.models[0].id)
  return { others, own, added, single, version, listed, gone, value }
}

/**
 * A cloud provider's models: the choices and the one that stands. For this tab and the panel beside
 * the viewer. `current` is the exact model of each line, as main last knew it.
 */
export function cloudModels(
  id: ProviderId,
  models: Settings['models'],
  custom: Settings['custom'],
  current: Models | undefined,
) {
  const provider = providers.find((p) => p.id === id)!
  const known = current?.[id]
  const exact = (line: (typeof provider.models)[number]) => known?.[line.id] ?? line.model
  const versions = builtIn[id]
  const recommended = provider.models[0]
  const mine = custom.filter((c) => c.provider === id)
  const { others, own, added, single, version, listed, gone, value } = standing(
    provider,
    models[id],
    known,
    mine,
  )
  const other = listed?.[1]
  const chosen = own ?? recommended
  const modelId = added?.model ?? version?.id ?? other ?? exact(chosen)
  /** The model's name alone, as the top bar shows it. */
  const name =
    added?.name ??
    version?.name ??
    other ??
    modelName(chosen, exact(chosen)).replace(' (recommended)', '')
  // A family that has a built-in entry of its newest model is there under that entry.
  // A line, a family (also one shown at its built-in entry) or the line that stands in.
  const follows = !added && (gone || !single)
  const extra = others.filter(([, model]) => !versions.some((v) => v.id === model))
  const groups: ModelGroups = [
    {
      label: 'Always the newest',
      choices: provider.models.map((line) => ({
        value: line.id,
        text: modelName(line, exact(line)),
      })),
    },
    {
      label: 'Custom models',
      choices: mine.map((c) => ({ value: `=${c.model}`, text: c.name })),
    },
    {
      label: 'All versions',
      choices: versions.map(({ id, name, hint }) => ({
        value: `@${id}`,
        text: hint ? `${name} (${hint})` : name,
      })),
    },
    {
      label: `Also offered by ${provider.name}`,
      choices: extra.map(([key, model]) => ({
        value: key,
        text: /preview/i.test(model) ? `${model} (preview)` : model,
      })),
    },
  ].filter(({ choices }) => choices.length > 0)
  return { provider, value, modelId, added, other, follows, gone, recommended, exact, name, groups }
}

export const badKey = 'Use at most 512 characters, without accents or other special letters.'
