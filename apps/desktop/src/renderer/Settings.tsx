import { useState, type KeyboardEvent } from 'react'
import { flushSync } from 'react-dom'
import { defaults, limits, type Settings as Values, within } from '../core/settings'
import { Dialog } from './Dialog'
import type { Theme } from './theme'

const fields = [
  ['width', 'Default window width:'],
  ['center', 'Default window level:'],
  ['rate', 'Playback speed (images per second):'],
] as const
type Field = (typeof fields)[number][0]
type Tab = 'Viewer' | 'Appearance'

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

/** Nothing changes until Save. */
export function Settings({ settings, theme, onSave, onClose }: Props) {
  const [draft, setDraft] = useState({ ...texts(settings), theme, advanced: settings.advanced })
  const tabs: Tab[] = draft.advanced ? ['Viewer', 'Appearance'] : ['Appearance']
  const [tab, setTab] = useState(tabs[0]!)
  /** The first field that Save refused. */
  const [wrong, setWrong] = useState<Field>()

  function onTabKey(event: KeyboardEvent<HTMLElement>) {
    const at = tabs.indexOf(tab)
    const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: -1 }[event.key]
    if (to === undefined) return
    event.preventDefault()
    const next = tabs.at(to % tabs.length)!
    setTab(next)
    document.getElementById(`tab-${next}`)!.focus()
  }

  function save() {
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
    const { width, center, rate, advanced } = draft
    onSave({ width: +width, center: +center, rate: +rate, advanced }, draft.theme)
  }

  return (
    <Dialog
      title="Settings"
      onClose={onClose}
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
                if (!advanced) setTab('Appearance')
              }}
            />
            Show advanced settings
          </label>
          <button
            type="button"
            className="button"
            onClick={() => {
              setDraft({ ...draft, ...texts(defaults), theme: 'light' })
              setWrong(undefined)
            }}
          >
            Reset to defaults
          </button>
          <button type="button" className="button" onClick={onClose}>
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
              {name}
            </button>
          ))}
        </div>
        <div id="panel-Viewer" role="tabpanel" aria-labelledby="tab-Viewer" hidden={tab !== 'Viewer'}>
          {fields.map(([key, label]) => (
            <div key={key} className="field">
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
