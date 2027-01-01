// The Appearance page of the Settings window.
import type { Theme } from './theme'

type Props = { theme: Theme; onTheme: (theme: Theme) => void }

export function AppearanceSettings({ theme, onTheme }: Props) {
  return (
    <>
      <fieldset>
        <legend>Color theme</legend>
        <div className="field">
          <label htmlFor="setting-theme">Application theme:</label>
          <select
            id="setting-theme"
            value={theme}
            onChange={(event) => onTheme(event.target.value as Theme)}
          >
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </div>
      </fieldset>
      <p className="muted">
        You can also switch themes from View &gt; Dark mode or the button in the top bar.
      </p>
    </>
  )
}
