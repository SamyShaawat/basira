// The number fields and checkboxes of the Settings pages.
import type { Dispatch, SetStateAction } from 'react'
import { limits } from '../core/settings'
import { type Draft, type Field, fields, off } from './settingsFields'

/** What the pages read and change. */
export type Form = {
  draft: Draft
  setDraft: Dispatch<SetStateAction<Draft>>
  /** The first field that Save refused, and why. */
  wrong: { key: Field; message: string } | undefined
  setWrong: (wrong: Form['wrong']) => void
}

export function NumberField({ name: key, form }: { name: Field; form: Form }) {
  const { draft, setDraft, wrong, setWrong } = form
  const refused = wrong?.key === key && !off(draft, key)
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
        disabled={off(draft, key)}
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

type CheckProps = { name: Box; label: string; disabled?: boolean; form: Form }

export function Check({ name, label, disabled = false, form: { draft, setDraft } }: CheckProps) {
  return (
    <label className="check">
      <input
        type="checkbox"
        checked={draft[name]}
        disabled={disabled}
        onChange={(event) => setDraft({ ...draft, [name]: event.target.checked })}
      />
      {label}
    </label>
  )
}

/** A checkbox in the column of the inputs. */
export const ColumnCheck = (props: CheckProps) => (
  <div className="field">
    <Check {...props} />
  </div>
)
