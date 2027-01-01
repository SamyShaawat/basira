// The number fields of the Settings window: what they hold and what Save takes of them.
import { defaults, fraction, limits, type Settings as Values, within } from '../core/settings'
import type { Theme } from './theme'

/** The number fields, their tab and their text, in the order Save checks them. */
export const fields = {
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
export type Field = keyof typeof fields
export const numbers = Object.keys(fields) as Field[]

/** The number fields as they are typed. */
export const texts = (values: Values) =>
  Object.fromEntries(numbers.map((key) => [key, String(values[key])])) as Record<Field, string>

/** What is typed in the window, not yet stored. */
export type Draft = Omit<Values, Field> & Record<Field, string> & { theme: Theme }

/** Without representative slices their fields are greyed, as recorded. */
export const off = (draft: Draft, key: Field) =>
  !draft.sample && (['percent', 'min', 'max', 'threshold'] as Field[]).includes(key)

/** What is wrong with a number field, if anything. */
export function problem(draft: Draft, key: Field): string | undefined {
  const value = draft[key]
  if (key === 'threshold')
    return value && fraction(Number(value))
      ? undefined
      : 'Enter a number from 0 to 1, with at most two decimals.'
  if (!value || !within(Number(value), limits[key]))
    return `Enter a whole number from ${limits[key][0]} to ${limits[key][1]}.`
  if (key === 'max' && Number(value) < Number(draft.min))
    return `Enter at least the minimum of ${draft.min}.`
  return undefined
}

/** The numbers that Save stores. */
export function savedNumbers(draft: Draft, settings: Values) {
  // Text left wrong in a greyed field: the stored value stays.
  const typed = Object.fromEntries(
    numbers.map((key) => [key, problem(draft, key) ? settings[key] : Number(draft[key])]),
  ) as Record<Field, number>
  // And the minimum is never stored above the maximum.
  if (typed.min > typed.max) Object.assign(typed, { min: settings.min, max: settings.max })
  return typed
}

/** The window after "Reset to defaults". */
export function restored({ advanced, custom, endpoint }: Draft): Draft {
  // Custom models are kept: the button does not announce their loss.
  return { ...defaults, ...texts(defaults), advanced, custom, endpoint, theme: 'light' }
}
