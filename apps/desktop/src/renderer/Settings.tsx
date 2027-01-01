import { type ReactNode, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { Settings as Values } from '../core/settings'
import { AnalysisSettings } from './AnalysisSettings'
import { AppearanceSettings } from './AppearanceSettings'
import { Dialog } from './Dialog'
import { CustomModels } from './CustomModels'
import { Providers } from './Providers'
import {
  type Draft,
  type Field,
  fields,
  numbers,
  off,
  problem,
  restored,
  savedNumbers,
  texts,
} from './settingsFields'
import { Check, ColumnCheck, type Form, NumberField } from './SettingsInputs'
import type { Theme } from './theme'
import { tabKeys } from './tabKeys'
import { useSettingsKeys } from './useSettingsKeys'

const titles = {
  Providers: 'AI providers',
  Custom: 'Custom models',
  Analysis: 'Analysis',
  Viewer: 'Viewer',
  Summary: 'Summary',
  Appearance: 'Appearance',
}
type Tab = keyof typeof titles
const allTabs = Object.keys(titles) as Tab[]
const basicTabs: Tab[] = ['Providers', 'Appearance']

type Props = {
  settings: Values
  theme: Theme
  onSave: (settings: Values, theme: Theme) => void
  onClose: () => void
}

/** Nothing changes until Save, the keys included. */
export function Settings({ settings, theme, onSave, onClose }: Props) {
  const [draft, setDraft] = useState<Draft>(() => ({ ...settings, ...texts(settings), theme }))
  const tabs = draft.advanced ? allTabs : basicTabs
  const [tab, setTab] = useState<Tab>('Providers')
  /** The first field that Save refused, and why. */
  const [wrong, setWrong] = useState<{ key: Field; message: string }>()
  const form: Form = { draft, setDraft, wrong, setWrong }
  const keys = useSettingsKeys(draft.endpoint, (id) => {
    setTab('Providers')
    setDraft((d) => ({ ...d, provider: id }))
  })
  // While keys are being stored the window stays, and Save is not taken twice.
  const storing = useRef(false)
  const close = () => storing.current || onClose()

  async function save() {
    if (storing.current) return
    const bad = numbers.find((key) => !off(draft, key) && problem(draft, key))
    if (bad) {
      // The field is shown before it takes the focus.
      flushSync(() => {
        setDraft((d) => ({ ...d, advanced: true }))
        setTab(fields[bad][0])
        setWrong({ key: bad, message: problem(draft, bad)! })
      })
      return document.getElementById(`setting-${bad}`)!.focus()
    }
    keys.clearError()
    if (keys.changed()) {
      storing.current = true
      const done = await keys.save()
      storing.current = false
      if (!done) return
    }
    const { theme: chosen, ...values } = draft
    onSave({ ...values, ...savedNumbers(draft, settings) }, chosen)
  }

  function setAdvanced(advanced: boolean) {
    setDraft({ ...draft, advanced })
    if (!advanced && tab !== 'Providers') setTab('Appearance')
  }

  function reset() {
    setDraft(restored(draft))
    setWrong(undefined)
  }

  const panel = (name: Tab, children: ReactNode) => (
    <div
      id={`panel-${name}`}
      role="tabpanel"
      aria-labelledby={`tab-${name}`}
      hidden={tab !== name}
    >
      {children}
    </div>
  )

  return (
    <Dialog
      title="Settings"
      onClose={close}
      focus="[role=tab][aria-selected=true]"
      actions={
        <Actions
          advanced={draft.advanced}
          onAdvanced={setAdvanced}
          onReset={reset}
          onCancel={close}
          onSave={save}
        />
      }
    >
      <div className="settings">
        <TabList tabs={tabs} tab={tab} onTab={setTab} />
        <div className="panels">
          {panel(
            'Providers',
            <Providers
              choice={draft}
              onChoice={(choice) => setDraft({ ...draft, ...choice })}
              draft={keys.draft}
              onDraft={keys.onDraft}
              list={keys.list}
              current={keys.current}
              error={keys.error}
            />,
          )}
          {panel(
            'Custom',
            <CustomModels
              custom={draft.custom}
              endpoint={draft.endpoint}
              models={draft.models}
              onChange={(change) => setDraft({ ...draft, ...change })}
            />,
          )}
          {panel('Analysis', <AnalysisSettings form={form} />)}
          {panel(
            'Viewer',
            <>
              <NumberField name="width" form={form} />
              <NumberField name="center" form={form} />
              <ColumnCheck name="overlay" label="Show metadata overlay" form={form} />
              <NumberField name="rate" form={form} />
            </>,
          )}
          {panel(
            'Summary',
            <>
              <Check name="withMeasurements" label="Include measurements in summary" form={form} />
              <Check name="withImages" label="Include key images in summary" form={form} />
            </>,
          )}
          {panel(
            'Appearance',
            <AppearanceSettings
              theme={draft.theme}
              onTheme={(next) => setDraft({ ...draft, theme: next })}
            />,
          )}
        </div>
      </div>
    </Dialog>
  )
}

type ActionsProps = {
  advanced: boolean
  onAdvanced: (advanced: boolean) => void
  onReset: () => void
  onCancel: () => void
  onSave: () => void
}

function Actions({ advanced, onAdvanced, onReset, onCancel, onSave }: ActionsProps) {
  return (
    <>
      <label className="advanced">
        <input
          type="checkbox"
          checked={advanced}
          onChange={(event) => onAdvanced(event.target.checked)}
        />
        Show advanced settings
      </label>
      <button type="button" className="button" onClick={onReset}>
        Reset to defaults
      </button>
      <button type="button" className="button" onClick={onCancel}>
        Cancel
      </button>
      <button type="button" className="button primary" onClick={onSave}>
        Save
      </button>
    </>
  )
}

type TabListProps = { tabs: Tab[]; tab: Tab; onTab: (tab: Tab) => void }

function TabList({ tabs, tab, onTab }: TabListProps) {
  return (
    <div role="tablist" aria-label="Settings" onKeyDown={tabKeys(tabs, tab, onTab, 'tab-')}>
      {tabs.map((name) => (
        <button
          key={name}
          id={`tab-${name}`}
          type="button"
          role="tab"
          aria-selected={name === tab}
          aria-controls={`panel-${name}`}
          tabIndex={name === tab ? 0 : -1}
          onClick={() => onTab(name)}
        >
          {titles[name]}
        </button>
      ))}
    </div>
  )
}
