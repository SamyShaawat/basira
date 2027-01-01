/* eslint-disable @typescript-eslint/no-require-imports -- a CommonJS script for `electron -r` */
/* global require, process */
// Loaded into the main process with -r, to make the first load of the page fail on purpose.
// Node loads its fetch code when Electron builds the request for app://basira/, and that code reads
// the global `performance`. Undefined at that moment, the load fails with ERR_UNEXPECTED (#383).
// NO_PERFORMANCE: "once" breaks the first such read, "always" each one. Only reads from the fetch
// code are broken: other parts of Node read `performance` too, and do not fail there.
const { app } = require('electron')

const own = Object.getOwnPropertyDescriptor(globalThis, 'performance')
let broken = 0
Object.defineProperty(globalThis, 'performance', {
  configurable: true,
  enumerable: true,
  get() {
    const wanted = process.env.NO_PERFORMANCE === 'always' || broken === 0
    if (wanted && /lib\/web\/fetch\/index\.js/.test(new Error().stack)) {
      broken++
      return undefined
    }
    return own.get ? own.get.call(globalThis) : own.value
  },
  set(value) {
    Object.defineProperty(globalThis, 'performance', { configurable: true, writable: true, value })
  },
})

// The error code of each failed load, for the test to read.
globalThis.failedLoads = []
app.on('web-contents-created', (_event, contents) =>
  contents.on('did-fail-load', (_failed, code) => globalThis.failedLoads.push(code)),
)
