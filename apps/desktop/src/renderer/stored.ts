import { parseSettings, type Settings } from '../core/settings'

let held: Settings | undefined

function stored() {
  try {
    return localStorage.getItem('settings')
  } catch {
    return null
  }
}

export const settings = () => (held ??= parseSettings(stored()))

export function keep(next: Settings) {
  held = next
  try {
    localStorage.setItem('settings', JSON.stringify(next))
  } catch {
    // Not kept, but it holds until the application closes.
  }
}
