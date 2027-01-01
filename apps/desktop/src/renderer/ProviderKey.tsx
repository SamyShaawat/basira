// The key part of the AI providers tab: what is typed, shown, tested and removed.
import { useRef, useState } from 'react'
import { serverOf } from '../core/endpoint'
import { keyText, type ProviderId, type RemoteId } from '../core/providers'
import type { Settings } from '../core/settings'
import type { KeyList, KeyTest } from '../shared/ipc'
import { badKey, type KeyDraft, results, unansweredByOwn } from './providerModels'

type Options = {
  provider: Settings['provider']
  /** The cloud provider the tab shows, and its name. */
  id: ProviderId
  name: string
  /** The chosen model of the Custom provider. */
  ownValue: string
  draft: KeyDraft
  onDraft: (draft: KeyDraft) => void
  list: KeyList | undefined
}

export function useProviderKey(options: Options) {
  const { provider, id, name, ownValue, draft, onDraft, list } = options
  /** Whose key the field holds. */
  const keyId: RemoteId = provider === 'custom' ? 'custom' : id
  const server = keyId === 'custom' ? serverOf(ownValue)?.origin : undefined
  // What was typed or removed for another server does not count for this one.
  const same = keyId !== 'custom' || draft.server === server
  const entries: KeyDraft = same
    ? draft
    : {
        typed: { ...draft.typed, custom: '' },
        removed: { ...draft.removed, custom: false },
        server,
      }
  const typed = entries.typed[keyId] ?? ''
  const stored = !entries.removed[keyId] && !!list?.keys.includes(keyId)
  const noServer = keyId === 'custom' && !server
  const [shown, setShown] = useState(false)
  const [status, setStatus] = useState('')
  const [testing, setTesting] = useState(false)
  // Counts what makes an awaited answer out of date.
  const asked = useRef(0)
  const forget = () => {
    asked.current++
    setStatus('')
  }

  /** The words for an outcome of the key test. */
  const said = (result: KeyTest) =>
    keyId !== 'custom'
      ? results[result](name)
      : result === 'offline'
        ? unansweredByOwn.offline!
        : results[result]('Your custom endpoint')

  async function test() {
    if (testing) return
    const key = typed.trim() ? keyText(typed) : undefined
    if (typed.trim() && !key) return setStatus(badKey)
    // A key that is to be removed is not tested.
    if (!key && entries.removed[keyId]) return setStatus(said('no-key'))
    const mine = ++asked.current
    setTesting(true)
    setStatus('Testing the key...')
    let result: KeyTest
    try {
      result = await window.basira.testKey(keyId, key, server && ownValue)
    } catch {
      result = 'error'
    }
    setTesting(false)
    if (mine === asked.current) setStatus(said(result))
  }

  return {
    keyId,
    server,
    typed,
    stored,
    noServer,
    shown,
    status,
    testing,
    test,
    forget,
    hide: () => setShown(false),
    toggleShown: () => setShown(!shown),
    type(value: string) {
      forget()
      onDraft({ ...entries, typed: { ...entries.typed, [keyId]: value } })
    },
    remove(this: void) {
      forget()
      onDraft({
        ...entries,
        typed: { ...entries.typed, [keyId]: '' },
        removed: { ...entries.removed, [keyId]: true },
      })
      // The button goes away: the focus must not go with it.
      document.getElementById('setting-key')!.focus()
    },
  }
}

type FieldsProps = {
  apiKey: ReturnType<typeof useProviderKey>
  /** Why Save did not close the window. */
  error: string | undefined
}

export function KeyFields({ apiKey, error }: FieldsProps) {
  const { keyId, server, typed, stored, noServer, shown, status, testing } = apiKey
  return (
    <fieldset>
      <legend>API key{keyId === 'custom' && ' (optional)'}</legend>
      <div className="key">
        <label htmlFor="setting-key">API key:</label>
        <input
          id="setting-key"
          type={shown ? 'text' : 'password'}
          autoComplete="off"
          spellCheck={false}
          placeholder={
            stored
              ? 'A key is stored. Type to replace it.'
              : keyId === 'custom'
                ? 'No key stored for this server'
                : 'Enter your API key'
          }
          value={typed}
          disabled={noServer}
          onChange={(event) => apiKey.type(event.target.value)}
        />
        <button
          type="button"
          className="button"
          disabled={noServer}
          onClick={apiKey.toggleShown}
        >
          {shown ? 'Hide' : 'Show'}
        </button>
        <div>
          <button
            type="button"
            className="button"
            disabled={noServer}
            aria-disabled={testing}
            onClick={apiKey.test}
          >
            Test key
          </button>
          {stored && (
            <button type="button" className="button" onClick={apiKey.remove}>
              Remove key
            </button>
          )}
        </div>
        <p role="status">{status}</p>
        {error && <p role="alert">{error}</p>}
      </div>
      {keyId === 'custom' && (
        <p className="muted">
          {server
            ? `A key saved here is sent to ${server} and to no other server.`
            : 'Add a custom model first: the key is stored for its server only.'}
        </p>
      )}
    </fieldset>
  )
}
