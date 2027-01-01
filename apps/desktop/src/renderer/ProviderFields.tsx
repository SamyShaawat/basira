// The Model and Privacy groups of the AI providers tab.
import type { ReactNode } from 'react'

type ModelProps = {
  value: string
  options: ReactNode
  modelId: string
  onChange: (value: string) => void
  onFocus?: () => void
  /** Notes under the list. */
  children?: ReactNode
}

export function ModelGroup({ value, options, modelId, onChange, onFocus, children }: ModelProps) {
  return (
    <fieldset>
      <legend>Model</legend>
      <div className="field">
        <label htmlFor="setting-model">Default model:</label>
        <select
          id="setting-model"
          value={value}
          onFocus={onFocus}
          onChange={(event) => onChange(event.target.value)}
        >
          {options}
        </select>
        <span>Model ID:</span>
        <span className="model-id">{modelId}</span>
      </div>
      {children}
    </fieldset>
  )
}

type PrivacyProps = {
  patient: boolean
  onPatient: (patient: boolean) => void
  /** What the choice means for what leaves this computer. */
  children: ReactNode
}

export function PrivacyGroup({ patient, onPatient, children }: PrivacyProps) {
  return (
    <fieldset>
      <legend>Privacy</legend>
      <label className="check">
        <input
          type="checkbox"
          checked={patient}
          onChange={(event) => onPatient(event.target.checked)}
        />
        Include the patient&apos;s name, ID and birth date in AI requests
      </label>
      <p className="muted">{children}</p>
    </fieldset>
  )
}

/** What a server that is not on this PC gets, and where its key is kept. */
export const sentTo = (to: string, keyKept: string) =>
  'Off by default. The images you analyze or attach, your study context, your chat, what a ' +
  `summary is made of and, if the AI chooses the series, the list of series are sent to ${to} ${keyKept}`
