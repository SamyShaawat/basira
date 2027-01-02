/* global window, Document, performance, Reflect, Proxy */
// DIAG, never merged: times every call to the browser's storage and cookies, from the first script on.
;(() => {
  const calls = []
  window.diagCalls = calls
  const time = (name, run) => {
    const from = performance.now()
    try {
      return run()
    } finally {
      const ms = performance.now() - from
      const caller = ms > 50 ? (new Error().stack.split('\n')[3] || '').trim() : ''
      calls.push({ name, ms, at: performance.timeOrigin + from, caller })
    }
  }
  for (const area of ['localStorage', 'sessionStorage']) {
    const { get } = Object.getOwnPropertyDescriptor(window, area)
    let proxy
    Object.defineProperty(window, area, {
      configurable: true,
      get() {
        const real = time(area + ' getter', () => get.call(window))
        return (proxy ??= new Proxy(real, {
          get(target, key) {
            const value = time(area + (typeof target[key] === 'function' ? ' method lookup' : '[' + String(key) + ']'), () => Reflect.get(target, key))
            if (typeof value !== 'function') return value
            return (...args) => time(area + '.' + String(key) + '(' + (args[0] ?? '') + ')', () => value.apply(target, args))
          },
          set: (target, key, value) => time(area + ' set ' + String(key), () => Reflect.set(target, key, value)),
        }))
      },
    })
  }
  const cookie = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie')
  Object.defineProperty(Document.prototype, 'cookie', {
    configurable: true,
    get() {
      return time('document.cookie get', () => cookie.get.call(this))
    },
    set(value) {
      time('document.cookie set', () => cookie.set.call(this, value))
    },
  })
})()
/* global document, localStorage */
// Runs from <head>, before the first paint. The CSP allows no inline script.
let theme = 'light'
try {
  if (localStorage.getItem('theme') === 'dark') theme = 'dark'
} catch {
  // No storage: stay light.
}
document.documentElement.dataset.theme = theme
