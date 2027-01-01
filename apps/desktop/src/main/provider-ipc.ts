import { app, safeStorage } from 'electron'
import { join } from 'node:path'
import { boundKey, keyFor, readChoice } from '../core/endpoint'
import { keyText, providerIds, type ProviderId, type RemoteId } from '../core/providers'
import { channels } from '../shared/ipc'
import { cloud } from './cloud'
import { custom, testOwnKey } from './custom'
import { type Handle, one } from './ipc'
import { type Fetch, testKey } from './key-test'
import { keyStore } from './keys'
import { modelStore } from './models'

/** Returns what asks a provider for an answer: the key and the exact model stay in main. */
export function providerIpc(
  handle: Handle,
  fetch: Fetch,
  ownServer: Fetch,
): { provider: ReturnType<typeof cloud>; own: ReturnType<typeof custom> } {
  const keys = keyStore(join(app.getPath('userData'), 'provider-keys.json'), safeStorage)
  const models = modelStore(join(app.getPath('userData'), 'provider-models.json'), keys.get, fetch)
  const known = (id: unknown) => providerIds.includes(id as ProviderId)
  /** A provider; only the Custom one comes with a choice of server, and must. */
  const named = (id: unknown, choice: unknown) =>
    id === 'custom' ? !!readChoice(choice) : known(id) && choice === undefined
  const sealed = () => keys.get('custom')
  /** The key of the Custom provider for the server of this choice. */
  const ownKey = async (choice: unknown) => keyFor(await sealed(), readChoice(choice)!.url)
  handle(
    channels.providerKeys,
    // With a choice of the Custom provider: whether the key stored is for its server.
    one((choice) => choice === undefined || !!readChoice(choice)),
    async (choice) => {
      const list = await keys.list()
      if (choice !== undefined && (await ownKey(choice))) list.keys.push('custom')
      return list
    },
  )
  handle(
    channels.saveKey,
    ([id, key, choice, ...rest]) => !rest.length && !!keyText(key) && named(id, choice),
    async (id, key, choice) => {
      // The page names the model; which server gets the key is main's own.
      if (id === 'custom')
        return keys.save('custom', boundKey(readChoice(choice)!.url, keyText(key)!))
      const saved = await keys.save(id as ProviderId, keyText(key)!)
      // Not waited for: the window closes at once.
      if (saved !== 'failed') void models.refresh(id as ProviderId, true)
      return saved
    },
  )
  handle(
    channels.providerModels,
    one((refresh) => typeof refresh === 'boolean'),
    async (refresh) => {
      if (refresh) await Promise.all(providerIds.map((id) => models.refresh(id)))
      return models.current()
    },
  )
  handle(
    channels.removeKey,
    one((id) => id === 'custom' || known(id)),
    (id) => keys.remove(id as RemoteId),
  )
  handle(
    channels.testKey,
    ([id, key, choice, ...rest]) =>
      !rest.length && (key === undefined || !!keyText(key)) && named(id, choice),
    async (id, key, choice) =>
      id === 'custom'
        ? testOwnKey(readChoice(choice)!.url, keyText(key) ?? (await ownKey(choice)), ownServer)
        : testKey(id as ProviderId, keyText(key) ?? (await keys.get(id as ProviderId)), fetch),
  )
  return { provider: cloud(fetch, keys.get, models.current), own: custom(ownServer, sealed) }
}
