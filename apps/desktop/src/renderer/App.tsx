import { useLayoutEffect, useState } from 'react'
import { Menu, type Entry, type Open } from './Menu'
import { NOTICE } from './notice'
import { menuLetter, shortcut } from './shortcut'
import { StartPage } from './StartPage'
import { useTheme } from './theme'

const openEntries: Entry[] = [
  { label: 'Open folder...', keys: 'Ctrl+O' },
  { label: 'Open DICOMDIR...', keys: 'Ctrl+Shift+O' },
  { label: 'Open sample study' },
]
const recent: Entry = { label: 'Open recent', submenu: true }
const openList: Entry[] = [...openEntries, '-', recent]

export function App() {
  const [theme, toggleTheme] = useTheme()
  const [open, setOpen] = useState<Open>(null)
  // The one tab stop of the menu bar.
  const [current, setCurrent] = useState(0)
  const themeLabel = theme === 'dark' ? 'Light mode' : 'Dark mode'

  const menus: Record<string, Entry[]> = {
    File: [
      ...openEntries,
      recent,
      '-',
      { label: 'Close study', keys: 'Ctrl+W' },
      '-',
      { label: 'Settings...', keys: 'Ctrl+,' },
      '-',
      { label: 'Exit', keys: 'Ctrl+Q', run: () => void window.baseerah.exit() },
    ],
    View: [
      { label: themeLabel, keys: 'Ctrl+Shift+L', run: toggleTheme },
      { label: 'Start page' },
    ],
    Analyze: [
      { label: 'Start analysis', keys: 'Ctrl+Enter' },
      '-',
      { label: 'Analyze this image' },
      { label: 'Analyze a quick sample of this series' },
      { label: 'Analyze every image in this series' },
      { label: 'Analyze every series in this study' },
      { label: 'Let AI choose the series...' },
      '-',
      { label: 'Stop analysis', keys: 'Ctrl+.' },
      '-',
      { label: 'Add study context...' },
      { label: 'Create summary', keys: 'Ctrl+Shift+S' },
    ],
    Help: [
      { label: 'Interactive tour', keys: 'F1' },
      { label: 'Welcome and tutorial...' },
      { label: "What's new" },
      { label: 'Open sample study' },
      { label: 'Keyboard shortcuts', keys: 'Ctrl+/' },
      '-',
      { label: 'About and terms' },
    ],
  }
  const names = Object.keys(menus)

  function show(index: number, focus: boolean) {
    const at = (index + names.length) % names.length
    setCurrent(at)
    if (focus) setOpen({ name: names[at]!, focus: 'first' })
  }

  // A layout effect: the keys must work as soon as the menu bar is on screen.
  useLayoutEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat) return
      const letter = menuLetter(event)
      if (letter) {
        const index = names.findIndex((name) => name[0] === letter)
        if (index < 0) return
        event.preventDefault()
        show(index, true)
        return
      }
      const pressed = shortcut(event)
      for (const entry of Object.values(menus).flat()) {
        if (entry === '-' || !pressed || entry.keys !== pressed || !entry.run) continue
        event.preventDefault()
        // The focused entry goes away with its menu: the focus goes to the menu's button.
        document.querySelector<HTMLElement>('[aria-expanded="true"]')?.focus()
        setOpen(null)
        entry.run()
      }
    }
    function onPointerDown(event: PointerEvent) {
      if (!(event.target as Element).closest('.menu-anchor')) setOpen(null)
    }
    const onBlur = () => setOpen(null)
    addEventListener('keydown', onKeyDown)
    addEventListener('pointerdown', onPointerDown)
    addEventListener('blur', onBlur)
    return () => {
      removeEventListener('keydown', onKeyDown)
      removeEventListener('pointerdown', onPointerDown)
      removeEventListener('blur', onBlur)
    }
  })

  return (
    <>
      <nav className="menubar" role="menubar" aria-label="Main menu">
        {names.map((name, index) => (
          <Menu
            key={name}
            name={name}
            entries={menus[name]!}
            open={open}
            setOpen={(next) => {
              setCurrent(index)
              setOpen(next)
            }}
            onSide={(step) => {
              const to = (index + step + names.length) % names.length
              // Move along the bar; an open menu moves with the focus.
              const bar = document.querySelectorAll<HTMLElement>('.menubar > div > button')
              if (open) show(to, true)
              else bar[to]?.focus()
              setCurrent(to)
            }}
            className="menu-title"
            tabIndex={index === current ? 0 : -1}
          >
            <u>{name[0]}</u>
            {name.slice(1)}
          </Menu>
        ))}
      </nav>
      <header className="topbar">
        <h1>Baseerah</h1>
        <Menu name="Open" entries={openList} open={open} setOpen={setOpen} className="button open">
          Open
        </Menu>
        <span className="study">No study open</span>
        <button type="button" className="button model" disabled>
          No AI model
        </button>
        <button type="button" className="button" disabled>
          Tour
        </button>
        <button type="button" className="button theme" onClick={toggleTheme}>
          {themeLabel}
        </button>
      </header>
      <StartPage />
      <footer className="statusbar">
        <span>Ready</span>
        <span className="count">Observations: 0</span>
        <strong>{NOTICE}</strong>
      </footer>
    </>
  )
}
