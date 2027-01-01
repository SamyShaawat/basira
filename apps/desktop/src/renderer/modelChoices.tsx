// The entries of the Provider and Model lists, for the Settings tab and the panel beside the viewer.
import { useState } from 'react'
import { catalogue } from '../core/local-models'
import { providers } from '../core/providers'
import type { ModelGroups } from './providerModels'

export const providerOptions = (
  <>
    {providers.map(({ id, name }) => (
      <option key={id} value={id}>
        {name}
      </option>
    ))}
    <option value="ollama">Ollama</option>
    <option value="custom">Custom</option>
  </>
)

export const modelOptions = (groups: ModelGroups) =>
  groups.map(({ label, choices }) => {
    const options = choices.map(({ value, text }) => (
      <option key={value} value={value}>
        {text}
      </option>
    ))
    return label ? (
      <optgroup key={label} label={label}>
        {options}
      </optgroup>
    ) : (
      options
    )
  })

/**
 * The models of the user's own Ollama for a Model list: the catalogue, then what else is installed.
 * `read` asks Ollama; it is called when a list gets the focus, so that nothing is asked before.
 */
export function useLocalChoices(chosen: string) {
  const [installed, setInstalled] = useState<string[]>([])
  const read = () =>
    void window.basira.localList().then(
      (found) => setInstalled(found.state === 'running' ? found.models.map((m) => m.name) : []),
      // No answer: the catalogue and the choice are still offered.
      () => setInstalled([]),
    )
  const listed = catalogue.some(({ id }) => id === chosen)
  const others = new Set(listed ? installed : [chosen, ...installed])
  for (const { id } of catalogue) others.delete(id)
  const options = (
    <>
      {catalogue.map(({ id, name, size, hint }) => (
        <option key={id} value={id}>
          {name} ({size}
          {hint && `, ${hint}`})
        </option>
      ))}
      {others.size > 0 && (
        <optgroup label="Other installed models">
          {[...others].map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </optgroup>
      )}
    </>
  )
  return { options, read }
}
