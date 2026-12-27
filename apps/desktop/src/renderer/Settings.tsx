import { Fragment, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { flushSync } from 'react-dom'
import { keyText, providers, type Models, type ProviderId } from '../core/providers'
import { defaults, limits, type Settings as Values, within } from '../core/settings'
import { Dialog } from './Dialog'
import { CustomModels } from './CustomModels'
import { badKey, type KeyDraft, Providers } from './Providers'
import type { Theme } from './theme'
import type { KeyList } from '../shared/ipc'

const fields = [
  ['width', 'Default window width:'],
  ['center', 'Default window level:'],
  ['rate', 'Playback speed (images per second):'],
] as const
type Field = (typeof fields)[number][0]
const titles = {
  Providers: 'AI providers',
  Custom: 'Custom models',
  Viewer: 'Viewer',
  Appearance: 'Appearance',
}
type Tab = keyof typeof titles

/** The fields as they are typed. */
const texts = ({ width, center, rate }: Values) => ({
  width: String(width),
  center: String(center),
  rate: String(rate),
})

type Props = {
  settings: Values
  theme: Theme
  onSave: (settings: Values, theme: Theme) => void
  onClose: () => void
}

/** Nothing changes until Save, the keys included. */
export function Settings({ settings, theme, onSave, onClose }: Props) {
  const [draft, setDraft] = useState(() => {
    const { advanced, overlay, provider, models, custom } = settings
    return { ...texts(settings), theme, advanced, overlay, provider, models, custom }
  })
  const tabs: Tab[] = draft.advanced
    ? ['Providers', 'Custom', 'Viewer', 'Appearance']
    : ['Providers', 'Appearance']
  const [tab, setTab] = useState<Tab>('Providers')
  /** The first field that Save refused. */
  const [wrong, setWrong] = useState<Field>()
  const [keys, setKeys] = useState<KeyDraft>({ typed: {}, removed: {} })
  const [list, setList] = useState<KeyList>()
  const [keyError, setKeyError] = useState<string>()
  /** The exact model of each line, as far as main knows. */
  const [current, setCurrent] = useState<Models>()
  const refresh = () => {
    // What is known at once, then what the providers list now.
    for (const fetch of [false, true]) void window.basira.providerModels(fetch).then(setCurrent)
    return window.basira.providerKeys().then(setList)
  }
  useEffect(() => void refresh(), [])
  // While keys are being stored the window stays, and Save is not taken twice.
  const storing = useRef(false)
  const close = () => storing.current || onClose()

  /** Applies the typed keys and the removals; false keeps the window open. */
  async function saveKeys(): Promise<boolean> {
    const fail = (id: ProviderId, message: string) => {
      flushSync(() => {
        setTab('Providers')
        setDraft((d) => ({ ...d, provider: id }))
        setKeyError(message)
      })
      document.getElementById('setting-key')!.focus()
      return false
    }
    const changes = providers.flatMap(({ id }) => {
      const typed = keys.typed[id]?.trim()
      return typed || keys.removed[id] ? [{ id, typed }] : []
    })
    const bad = changes.find(({ typed }) => typed && !keyText(typed))
    if (bad) return fail(bad.id, badKey)
    let unsealed: ProviderId | undefined
    for (const { id, typed } of changes) {
      const done = typed
        ? await window.basira.saveKey(id, typed).catch(() => 'failed' as const)
        : await window.basira.removeKey(id).catch(() => false)
      if (done === 'failed' || done === false)
        return fail(id, 'The key could not be stored. Try again, or choose Cancel.')
      if (done === 'memory') unsealed = id
    }
    // Where the window did not say so before, it stays once, so that the user knows.
    if (unsealed && !list?.memory) {
      setKeys({ typed: {}, removed: {} })
      await refresh()
      setTab('Providers')
      setDraft((d) => ({ ...d, provider: unsealed }))
      return false
    }
    return true
  }

  function onTabKey(event: KeyboardEvent<HTMLElement>) {
    const at = tabs.indexOf(tab)
    const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: -1 }[event.key]
    if (to === undefined) return
    event.preventDefault()
    const next = tabs.at(to % tabs.length)!
    setTab(next)
    document.getElementById(`tab-${next}`)!.focus()
  }

  async function save() {
    if (storing.current) return
    const bad = fields.find(
      ([key]) => !draft[key] || !within(Number(draft[key]), limits[key]),
    )?.[0]
    if (bad) {
      // The field is shown before it takes the focus.
      flushSync(() => {
        setDraft((d) => ({ ...d, advanced: true }))
        setTab('Viewer')
        setWrong(bad)
      })
      return document.getElementById(`setting-${bad}`)!.focus()
    }
    setKeyError(undefined)
    if (Object.values(keys.typed).some((key) => key.trim()) || Object.keys(keys.removed).length) {
      storing.current = true
      const done = await saveKeys()
      storing.current = false
      if (!done) return
    }
    const { width, center, rate, advanced, overlay, provider, models, custom } = draft
    onSave(
      { width: +width, center: +center, rate: +rate, advanced, overlay, provider, models, custom },
      draft.theme,
    )
  }

  return (
    <Dialog
      title="Settings"
      onClose={close}
      focus="[role=tab][aria-selected=true]"
      actions={
        <>
          <label className="advanced">
            <input
              type="checkbox"
              checked={draft.advanced}
              onChange={(event) => {
                const advanced = event.target.checked
                setDraft({ ...draft, advanced })
                if (!advanced && (tab === 'Custom' || tab === 'Viewer')) {
                  setTab('Appearance')
                }
              }}
            />
            Show advanced settings
          </label>
          <button
            type="button"
            className="button"
            onClick={() => {
              const { overlay, provider, models } = defaults
              setDraft({ ...draft, ...texts(defaults), overlay, provider, models, theme: 'light' })
              setWrong(undefined)
            }}
          >
            Reset to defaults
          </button>
          <button type="button" className="button" onClick={close}>
            Cancel
          </button>
          <button type="button" className="button primary" onClick={save}>
            Save
          </button>
        </>
      }
    >
      <div className="settings">
        <div role="tablist" aria-label="Settings" onKeyDown={onTabKey}>
          {tabs.map((name) => (
            <button
              key={name}
              id={`tab-${name}`}
              type="button"
              role="tab"
              aria-selected={name === tab}
              aria-controls={`panel-${name}`}
              tabIndex={name === tab ? 0 : -1}
              onClick={() => setTab(name)}
            >
              {titles[name]}
            </button>
          ))}
        </div>
        <div
          id="panel-Providers"
          role="tabpanel"
          aria-labelledby="tab-Providers"
          hidden={tab !== 'Providers'}
        >
          <Providers
            choice={draft}
            onChoice={(choice) => setDraft({ ...draft, ...choice })}
            draft={keys}
            onDraft={(next) => {
              setKeys(next)
              setKeyError(undefined)
            }}
            list={list}
            current={current}
            error={keyError}
          />
        </div>
        <div
          id="panel-Custom"
          role="tabpanel"
          aria-labelledby="tab-Custom"
          hidden={tab !== 'Custom'}
        >
          <CustomModels
            custom={draft.custom}
            models={draft.models}
            onChange={(change) => setDraft({ ...draft, ...change })}
          />
        </div>
        <div id="panel-Viewer" role="tabpanel" aria-labelledby="tab-Viewer" hidden={tab !== 'Viewer'}>
          {fields.map(([key, label]) => (
            <Fragment key={key}>
              <div className="field">
                <label htmlFor={`setting-${key}`}>{label}</label>
                <input
                  id={`setting-${key}`}
                  type="number"
                  min={limits[key][0]}
                  max={limits[key][1]}
                  value={draft[key]}
                  aria-invalid={wrong === key}
                  aria-describedby={wrong === key ? 'setting-error' : undefined}
                  onChange={(event) => {
                    setDraft({ ...draft, [key]: event.target.value })
                    if (wrong === key) setWrong(undefined)
                  }}
                />
                {wrong === key && (
                  <p id="setting-error" role="alert">
                    Enter a whole number from {limits[key][0]} to {limits[key][1]}.
                  </p>
                )}
              </div>
              {key === 'center' && (
                <div className="field">
                  <label className="overlay">
                    <input
                      type="checkbox"
                      checked={draft.overlay}
                      onChange={(event) => setDraft({ ...draft, overlay: event.target.checked })}
                    />
                    Show metadata overlay
                  </label>
                </div>
              )}
            </Fragment>
          ))}
        </div>
        <div
          id="panel-Appearance"
          role="tabpanel"
          aria-labelledby="tab-Appearance"
          hidden={tab !== 'Appearance'}
        >
          <fieldset>
            <legend>Color theme</legend>
            <div className="field">
              <label htmlFor="setting-theme">Application theme:</label>
              <select
                id="setting-theme"
                value={draft.theme}
                onChange={(event) => setDraft({ ...draft, theme: event.target.value as Theme })}
              >
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </div>
          </fieldset>
          <p className="muted">
            You can also switch themes from the View menu, with the button in the top bar or with
            Ctrl+Shift+L.
          </p>
        </div>
      </div>
    </Dialog>
  )
}
