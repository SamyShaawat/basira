type Press = Pick<KeyboardEvent, 'key' | 'code' | 'altKey' | 'ctrlKey' | 'shiftKey'>

const punctuation: Record<string, string> = { Comma: ',', Period: '.', Slash: '/', NumpadEnter: 'Enter' }

// What the layout types when it is Latin (AZERTY has A where QWERTY has Q), else the
// physical key, so that Arabic and other layouts still work.
const name = ({ key, code }: Press) =>
  /^[a-z,./]$/i.test(key) ? key.toUpperCase() : (punctuation[code] ?? code.replace(/^Key/, ''))

/** The letter of Alt+letter, which opens a menu. AltGr arrives as Ctrl+Alt and is not one. */
export const menuLetter = (press: Press) =>
  press.altKey && !press.ctrlKey ? name(press) : undefined

/** The press as the menus write it, e.g. 'Ctrl+Shift+L'. With Alt it is never a shortcut. */
export function shortcut(press: Press): string | undefined {
  if (press.altKey) return
  // Some layouts need Shift to type a punctuation mark at all.
  const shift = press.shiftKey && !/^[,./]$/.test(press.key)
  return [press.ctrlKey && 'Ctrl', shift && 'Shift', name(press)].filter(Boolean).join('+')
}
