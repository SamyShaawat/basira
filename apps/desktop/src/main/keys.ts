// The stored API keys. Only main holds them; on disk they are sealed by the operating system.
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import type { SafeStorage } from 'electron'
import { keyText, providerIds, type RemoteId } from '../core/providers'
import type { KeySave } from '../shared/ipc'

type Entries = Partial<Record<RemoteId, unknown>>

/** safeStorage is used only when a key is asked for, so that nobody else meets a keyring prompt. */
export function keyStore(file: string, safe: SafeStorage, platform = process.platform) {
  // What could not be sealed, until the application closes.
  const held = new Map<RemoteId, string>()
  // Linux without a password manager: Chromium would seal with a password anyone knows.
  const plain = () => platform === 'linux' && safe.getSelectedStorageBackend() === 'basic_text'

  function read(): Entries {
    try {
      return (JSON.parse(readFileSync(file, 'utf8')) as Entries | null) ?? {}
    } catch {
      // None yet, or damaged.
      return {}
    }
  }

  // Read, change and write in one step, so that two calls cannot lose each other's key.
  function write(id: RemoteId, entry?: string) {
    const entries = read()
    if (entry === undefined && !entries[id]) return
    entries[id] = entry
    writeFileSync(`${file}.tmp`, JSON.stringify(entries), { mode: 0o600 })
    renameSync(`${file}.tmp`, file)
  }

  /** For 'custom' the text holds the server too (endpoint.ts), which checks it. */
  async function get(id: RemoteId): Promise<string | undefined> {
    const entry = read()[id]
    if (held.has(id) || typeof entry !== 'string') return held.get(id)
    try {
      const text = (await safe.decryptStringAsync(Buffer.from(entry, 'base64'))).result
      return id === 'custom' ? text : keyText(text)
    } catch {
      // Sealed by another user or computer, or damaged: as if there were none.
      return undefined
    }
  }

  return {
    get,
    /** Which providers have a key, and whether keys here last only until the application closes. */
    async list() {
      const keys: RemoteId[] = []
      for (const id of providerIds) if (await get(id)) keys.push(id)
      return { keys, memory: held.size > 0 || plain() }
    },
    async save(id: RemoteId, key: string): Promise<KeySave> {
      try {
        if (!plain() && (await safe.isAsyncEncryptionAvailable())) {
          write(id, (await safe.encryptStringAsync(key)).toString('base64'))
          held.delete(id)
          return 'stored'
        }
        // An older key on disk must not come back at the next start.
        write(id)
        held.set(id, key)
        return 'memory'
      } catch {
        // The error is not passed on: nothing about the key leaves this module.
        return 'failed'
      }
    },
    remove(id: RemoteId): boolean {
      try {
        write(id)
        held.delete(id)
        return true
      } catch {
        return false
      }
    },
  }
}
