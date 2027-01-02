// Checks of accessibility that several test files make on a page.

/** Texts whose colour is under 4.5:1 against what lies behind them. */
export function faintTexts() {
  const rgb = (colour: string) => colour.match(/[\d.]+/g)!.map(Number)
  const light = ([r, g, b]: number[]) => {
    const [x, y, z] = [r!, g!, b!].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
    return 0.2126 * x! + 0.7152 * y! + 0.0722 * z!
  }
  const behind = (element: Element | null): number[] => {
    if (!element) return [255, 255, 255]
    const colour = rgb(getComputedStyle(element).backgroundColor)
    return colour[3] === 0 ? behind(element.parentElement) : colour
  }
  const faint: string[] = []
  let seen = 0
  for (const element of document.querySelectorAll('body *')) {
    const text = [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent!.trim())
    if (!text || !element.checkVisibility({ checkOpacity: true, visibilityProperty: true })) continue
    // Text that only a screen reader gets.
    if (element.getBoundingClientRect().width <= 1 || element.closest('.sr-only, .visually-hidden')) continue
    seen++
    const [a, b] = [light(rgb(getComputedStyle(element).color)), light(behind(element))].sort((p, q) => q - p)
    const ratio = (a! + 0.05) / (b! + 0.05)
    if (ratio < 4.5) faint.push(`${ratio.toFixed(2)} ${element.tagName} "${element.textContent!.trim().slice(0, 40)}"`)
  }
  return { faint, seen }
}

export const CONTROLS = 'a[href], button, input, select, summary'

/** The visible controls without a name, as the start of their markup. */
export function unnamedControls(controls: Element[]) {
  return controls
    .filter((control) => control.checkVisibility())
    .filter(
      (control) =>
        !(
          // A list's options are not its name.
          (control.tagName !== 'SELECT' && control.textContent!.trim()) ||
          control.getAttribute('aria-label') ||
          control.getAttribute('title') ||
          control.querySelector('img[alt]:not([alt=""])') ||
          (control as HTMLInputElement).labels?.length
        ),
    )
    .map((control) => control.outerHTML.slice(0, 80))
}
