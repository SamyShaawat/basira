// The menu bar, and the keys and clicks that open and close the menus of the page.
import { useLayoutEffect, useState } from 'react'
import { Menu, type Entry, type Open } from './Menu'
import { menuLetter, shortcut } from './shortcut'

type Props = {
  menus: Record<string, Entry[]>
  /** Shared with the Open menu of the top bar. */
  open: Open
  setOpen: (open: Open) => void
}

export function MenuBar({ menus, open, setOpen }: Props) {
  // The one tab stop of the menu bar.
  const [current, setCurrent] = useState(0)
  const names = Object.keys(menus)

  function show(index: number, focus: boolean) {
    const at = (index + names.length) % names.length
    setCurrent(at)
    if (focus) setOpen({ name: names[at]!, focus: 'first' })
  }

  // A layout effect: a key pressed as soon as the menus show is not lost.
  useLayoutEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      // An open dialog has the keyboard to itself.
      if (event.repeat || document.querySelector('dialog[open]')) return
      const letter = menuLetter(event)
      if (letter) {
        const index = names.findIndex((name) => name[0] === letter)
        if (index < 0) return
        event.preventDefault()
        show(index, true)
        return
      }
      const pressed = shortcut(event)
      // In a text field Ctrl+Enter belongs to the field.
      const typing = 'input:not([type=range]), textarea, [contenteditable]'
      if (pressed === 'Ctrl+Enter' && (event.target as Element).closest(typing)) return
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
  )
}
