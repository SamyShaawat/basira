/* global document, localStorage */
// Runs from <head>, before the first paint. The CSP allows no inline script.
let theme = 'light'
try {
  if (localStorage.getItem('theme') === 'dark') theme = 'dark'
} catch {
  // No storage: stay light.
}
document.documentElement.dataset.theme = theme
