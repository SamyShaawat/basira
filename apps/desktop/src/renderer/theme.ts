import { useState } from 'react'

export type Theme = 'light' | 'dark'

/** public/theme-init.js has already put the stored theme on <html>. */
export function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState(document.documentElement.dataset['theme'] as Theme)
  function toggle() {
    const next = theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset['theme'] = next
    try {
      localStorage.setItem('theme', next)
    } catch {
      // Not kept, but the window still changes.
    }
    setTheme(next)
  }
  return [theme, toggle]
}
