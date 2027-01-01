import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { flushSync } from 'react-dom'
import { keyText, providerIds, type Models, type RemoteId } from '../core/providers'
import { serverOf } from '../core/endpoint'
import {
  defaults,
  fraction,
  languages,
  limits,
  type Settings as Values,
  within,
} from '../core/settings'
import { Dialog } from './Dialog'
import { CustomModels } from './CustomModels'
import { badKey, type KeyDraft, Providers } from './Providers'
import type { Theme } from './theme'
import type { KeyList } from '../shared/ipc'

/** The number fields, their tab and their text, in the order Save checks them. */
const fields = {
  percent: ['Analysis', 'Representative sample percent:'],
  min: ['Analysis', 'Representative min slices:'],
  max: ['Analysis', 'Representative max slices:'],
  threshold: ['Analysis', 'Content score threshold:'],
  batch: ['Analysis', 'Slides per batch:'],
  delay: ['Analysis', 'Delay between slides (ms):'],
  tokens: ['Analysis', 'Max tokens:'],
  width: ['Viewer', 'Default window width:'],
  center: ['Viewer', 'Default window level:'],
  rate: ['Viewer', 'Playback speed (images per second):'],
} as const
type Field = keyof typeof fields
const numbers = Object.keys(fields) as Field[]
const titles = {
  Providers: 'AI providers',
  Custom: 'Custom models',
  Analysis: 'Analysis',
  Viewer: 'Viewer',
  Summary: 'Summary',
  Appearance: 'Appearance',
}
type Tab = keyof typeof titles

/** The number fields as they are typed. */
const texts = (values: Values) =>
  Object.fromEntries(numbers.map((key) => [key, String(values[key])])) as Record<Field, string>

type Props = {
  settings: Values
  theme: Theme
  onSave: (settings: Values, theme: Theme) => void
  onClose: () => void
}

/** Nothing changes until Save, the keys included. */
export function Settings({ settings, theme, onSave, onClose }: Props) {
  const [draft, setDraft] = useState(() => ({ ...settings, ...texts(settings), theme }))
  const tabs: Tab[] = draft.advanced
    ? ['Providers', 'Custom', 'Analysis', 'Viewer', 'Summary', 'Appearance']
    : ['Providers', 'Appearance']
  const [tab, setTab] = useState<Tab>('Providers')
  /** The first field that Save refused, and why. */
  const [wrong, setWrong] = useState<{ key: Field; message: string }>()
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
  const readKeys = () => window.basira.providerKeys(draft.endpoint || undefined).then(setList)
  useEffect(refresh, [])
  useEffect(() => void readKeys(), [draft.endpoint])
  // While keys are being stored the window stays, and Save is not taken twice.
  const storing = useRef(false)
  const close = () => storing.current || onClose()

  /** Applies the typed keys and the removals; false keeps the window open. */
  async function saveKeys(): Promise<boolean> {
    const fail = (id: RemoteId, message: string) => {
      flushSync(() => {
        setTab('Providers')
        setDraft((d) => ({ ...d, provider: id }))
        setKeyError(message)
      })
      document.getElementById('setting-key')!.focus()
      return false
    }
    const server = serverOf(draft.endpoint)?.origin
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
            .saveKey(id, typed, id === 'custom' ? draft.endpoint : undefined)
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
      await readKeys()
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

  /** Without representative slices their fields are greyed, as recorded. */
  const off = (key: Field) =>
    !draft.sample && (['percent', 'min', 'max', 'threshold'] as Field[]).includes(key)

  /** What is wrong with a number field, if anything. */
  function problem(key: Field) {
    const value = draft[key]
    if (key === 'threshold')
      return value && fraction(Number(value))
        ? undefined
        : 'Enter a number from 0 to 1, with at most two decimals.'
    if (!value || !within(Number(value), limits[key]))
      return `Enter a whole number from ${limits[key][0]} to ${limits[key][1]}.`
    if (key === 'max' && Number(value) < Number(draft.min))
      return `Enter at least the minimum of ${draft.min}.`
  }

  async function save() {
    if (storing.current) return
    const bad = numbers.find((key) => !off(key) && problem(key))
    if (bad) {
      // The field is shown before it takes the focus.
      flushSync(() => {
        setDraft((d) => ({ ...d, advanced: true }))
        setTab(fields[bad][0])
        setWrong({ key: bad, message: problem(bad)! })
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
    const { theme: chosen, ...values } = draft
    // Text left wrong in a greyed field: the stored value stays.
    const typed = Object.fromEntries(
      numbers.map((key) => [key, problem(key) ? settings[key] : Number(draft[key])]),
    ) as Record<Field, number>
    // And the minimum is never stored above the maximum.
    if (typed.min > typed.max) Object.assign(typed, { min: settings.min, max: settings.max })
    onSave({ ...values, ...typed }, chosen)
  }

  function number(key: Field) {
    const refused = wrong?.key === key && !off(key)
    const [min, max] = key === 'threshold' ? [0, 1] : limits[key]
    return (
      <div className="field">
        <label htmlFor={`setting-${key}`}>{fields[key][1]}</label>
        <input
          id={`setting-${key}`}
          type="number"
          min={min}
          max={max}
          step={key === 'threshold' ? 0.01 : 1}
          value={draft[key]}
          disabled={off(key)}
          aria-invalid={refused}
          aria-describedby={refused ? 'setting-error' : undefined}
          onChange={(event) => {
            setDraft({ ...draft, [key]: event.target.value })
            // The message at the maximum is about the minimum too.
            if (refused || (key === 'min' && wrong?.key === 'max')) setWrong(undefined)
          }}
        />
        {refused && (
          <p id="setting-error" role="alert">
            {wrong.message}
          </p>
        )}
      </div>
    )
  }

  type Box =
    | 'auto'
    | 'measure'
    | 'sample'
    | 'score'
    | 'overlay'
    | 'withMeasurements'
    | 'withImages'
  const check = (key: Box, label: string, disabled = false) => (
    <label className="check">
      <input
        type="checkbox"
        checked={draft[key]}
        disabled={disabled}
        onChange={(event) => setDraft({ ...draft, [key]: event.target.checked })}
      />
      {label}
    </label>
  )
  /** A checkbox in the column of the inputs. */
  const column = (...box: Parameters<typeof check>) => <div className="field">{check(...box)}</div>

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
                if (!advanced && tab !== 'Providers') setTab('Appearance')
              }}
            />
            Show advanced settings
          </label>
          <button
            type="button"
            className="button"
            onClick={() => {
              // Custom models are kept: the button does not announce their loss.
              const { advanced, custom, endpoint } = draft
              setDraft({ ...defaults, ...texts(defaults), advanced, custom, endpoint, theme: 'light' })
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
        <div className="panels">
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
              endpoint={draft.endpoint}
              models={draft.models}
              onChange={(change) => setDraft({ ...draft, ...change })}
            />
          </div>
          <div
            id="panel-Analysis"
            role="tabpanel"
            aria-labelledby="tab-Analysis"
            hidden={tab !== 'Analysis'}
          >
            {column('auto', 'Auto-analyze on open')}
            {column('measure', 'Enable AI auto-measurements (approximate)')}
            {column('sample', 'Use representative slices (fast)')}
            {number('percent')}
            {number('min')}
            {number('max')}
            {column(
              'score',
              'Use content-aware scoring (skip air/background slices)',
              !draft.sample,
            )}
            {number('threshold')}
            {number('batch')}
            {number('delay')}
            <div className="field">
              <label htmlFor="setting-language">Summary language:</label>
              <select
                id="setting-language"
                value={draft.language}
                onChange={(event) =>
                  setDraft({ ...draft, language: event.target.value as Values['language'] })
                }
              >
                {Object.entries(languages).map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            {number('tokens')}
            <p className="muted">Slides per batch and AI auto-measurements have no effect yet.</p>
          </div>
          <div
            id="panel-Viewer"
            role="tabpanel"
            aria-labelledby="tab-Viewer"
            hidden={tab !== 'Viewer'}
          >
            {number('width')}
            {number('center')}
            {column('overlay', 'Show metadata overlay')}
            {number('rate')}
          </div>
          <div
            id="panel-Summary"
            role="tabpanel"
            aria-labelledby="tab-Summary"
            hidden={tab !== 'Summary'}
          >
            {check('withMeasurements', 'Include measurements in summary')}
            {check('withImages', 'Include key images in summary')}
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
              You can also switch themes from View &gt; Dark mode or the button in the top bar.
            </p>
          </div>
        </div>
      </div>
    </Dialog>
  )
}
