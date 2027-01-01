// The keys on the AI providers page: what is typed, what main has, and what Save does with them.
import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { serverOf } from '../core/endpoint'
import { keyText, providerIds, type Models, type RemoteId } from '../core/providers'
import type { KeyList } from '../shared/ipc'
import { badKey, type KeyDraft } from './providerModels'

/** `show` opens the AI providers page with a provider chosen. */
export function useSettingsKeys(endpoint: string, show: (id: RemoteId) => void) {
  const [keys, setKeys] = useState<KeyDraft>({ typed: {}, removed: {} })
  const [list, setList] = useState<KeyList>()
  const [keyError, setKeyError] = useState<string>()
  /** The exact model of each line, as far as main knows. */
  const [current, setCurrent] = useState<Models>()
  const refresh = () => {
    // What is known at once, then what the providers list now.
    for (const fetch of [false, true]) void window.basira.providerModels(fetch).then(setCurrent)
  }
  // With a model of the Custom provider, also whether the key is for its server.
  const readKeys = () => window.basira.providerKeys(endpoint || undefined).then(setList)
  useEffect(refresh, [])
  useEffect(() => void readKeys(), [endpoint])

  /** Applies the typed keys and the removals; false keeps the window open. */
  async function save(): Promise<boolean> {
    const fail = (id: RemoteId, message: string) => {
      flushSync(() => {
        show(id)
        setKeyError(message)
      })
      document.getElementById('setting-key')!.focus()
      return false
    }
    const server = serverOf(endpoint)?.origin
    const changes = [...providerIds, 'custom' as const].flatMap((id) => {
      // A key typed for another server than the chosen one is not stored.
      if (id === 'custom' && keys.server !== server) return []
      const typed = keys.typed[id]?.trim()
      return typed || keys.removed[id] ? [{ id, typed }] : []
    })
    const bad = changes.find(({ typed }) => typed && !keyText(typed))
    if (bad) return fail(bad.id, badKey)
    let unsealed: RemoteId | undefined
    for (const { id, typed } of changes) {
      const done = typed
        ? await window.basira
            .saveKey(id, typed, id === 'custom' ? endpoint : undefined)
            .catch(() => 'failed' as const)
        : await window.basira.removeKey(id).catch(() => false)
      if (done === 'failed' || done === false)
        return fail(id, 'The key could not be stored. Try again, or choose Cancel.')
      if (done === 'memory') unsealed = id
    }
    // Where the window did not say so before, it stays once, so that the user knows.
    if (unsealed && !list?.memory) {
      setKeys({ typed: {}, removed: {} })
      refresh()
      // The window stays for the user to know, also when the keys cannot be read again.
      await readKeys().catch(() => setKeyError('The key is kept only until Basira closes.'))
      show(unsealed)
      return false
    }
    return true
  }

  return {
    draft: keys,
    onDraft(this: void, next: KeyDraft) {
      setKeys(next)
      setKeyError(undefined)
    },
    list,
    current,
    error: keyError,
    clearError: () => setKeyError(undefined),
    changed: () =>
      Object.values(keys.typed).some((key) => key.trim()) || Object.keys(keys.removed).length > 0,
    save,
  }
}
