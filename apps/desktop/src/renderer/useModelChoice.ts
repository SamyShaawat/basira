// The model that is chosen: its name in the top bar, whether it can be asked, and what a request
// says about it.
import { useEffect, useState } from 'react'
import { catalogue } from '../core/local-models'
import type { Models, RemoteId } from '../core/providers'
import type { Settings } from '../core/settings'
import { about } from './AnalyzePanel'
import { cloudModels, needsKey, ownModels } from './providerModels'

/** As the recorded tooltip is built: the provider, the panel's note, what a click does. */
const tipOf = (own: boolean, provider: string | undefined, hasKey: boolean, away?: string) =>
  `${own ? 'Custom' : (provider ?? 'Ollama')}: ${about(provider, hasKey, own, away)} Click to change the model.`

/** Why nothing can be sent to the chosen provider, if so. */
function refusalOf(
  own: boolean,
  chosen: { value: string; provider: { name: string } } | undefined,
  keyless: boolean,
) {
  if (own) return chosen!.value ? undefined : 'Please add a custom model in Settings first.'
  return chosen && keyless ? needsKey(chosen.provider.name) : undefined
}

export function useModelChoice(saved: Settings, showSettings: boolean) {
  /** Which providers have a key, and the exact model of each line. Neither asks a provider. */
  const [keys, setKeys] = useState<RemoteId[]>()
  const [models, setModels] = useState<Models>()
  const readModels = () => void window.basira.providerModels(false).then(setModels)
  // Also after Settings, which can save or remove a key. With Ollama no key is looked at.
  const cloud =
    saved.provider === 'ollama' || saved.provider === 'custom' ? undefined : saved.provider
  const own = saved.provider === 'custom'
  useEffect(() => {
    if (showSettings || !cloud) return
    readModels()
    void window.basira.providerKeys().then(({ keys }) => setKeys(keys))
  }, [showSettings, cloud])

  const chosen = own
    ? ownModels(saved)
    : cloud && cloudModels(cloud, saved.models, saved.custom, models)
  const hasKey = !!cloud && !!keys?.includes(cloud)
  /** The host of a custom model's server, if it is on the internet. */
  const away = chosen && 'away' in chosen ? chosen.away : undefined
  const modelLabel = !chosen
    ? (catalogue.find(({ id }) => id === saved.local)?.name ?? saved.local)
    : (!own && keys && !keys.includes(cloud!) ? 'Needs key · ' : '') + chosen.name
  const modelTip = tipOf(own, chosen?.provider.name, hasKey, away)
  const refusal = refusalOf(own, chosen, !!keys && !hasKey)
  /** Where the images go, for the questions before a start. */
  const to = { provider: chosen?.provider.id, model: modelLabel, away, measure: saved.measure }
  /** What answers: a model on this PC, or a provider and its chosen line. */
  const asks = () => ({
    ...(chosen ? { provider: chosen.provider.id, model: chosen.value } : { model: saved.local }),
    depth: saved.depth,
    tokens: saved.tokens,
  })

  return { models, readModels, hasKey, modelLabel, modelTip, refusal, to, asks }
}
