// The Analysis page of the Settings window.
import { languages, type Settings as Values } from '../core/settings'
import { ColumnCheck, type Form, NumberField } from './SettingsInputs'

export function AnalysisSettings({ form }: { form: Form }) {
  const { draft, setDraft } = form
  return (
    <>
      <ColumnCheck name="auto" label="Auto-analyze on open" form={form} />
      <ColumnCheck name="measure" label="Enable AI auto-measurements (approximate)" form={form} />
      <ColumnCheck name="sample" label="Use representative slices (fast)" form={form} />
      <NumberField name="percent" form={form} />
      <NumberField name="min" form={form} />
      <NumberField name="max" form={form} />
      <ColumnCheck
        name="score"
        label="Use content-aware scoring (skip air/background slices)"
        disabled={!draft.sample}
        form={form}
      />
      <NumberField name="threshold" form={form} />
      <NumberField name="batch" form={form} />
      <NumberField name="delay" form={form} />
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
      <NumberField name="tokens" form={form} />
      <p className="muted">Slides per batch has no effect yet.</p>
    </>
  )
}
