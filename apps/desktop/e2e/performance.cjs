/* eslint-disable @typescript-eslint/no-require-imports -- a CommonJS script for `electron -r` */
/* global require */
// For launches through Playwright only (#383). The global `performance` is a lazy getter that keeps
// what it got first. Node's fetch code loads perf_hooks, and Playwright reads the global over the
// debugger: a read in the middle of that load keeps the half-loaded, empty module for good, and
// app://basira/ fails. Setting the global ends the getter.
globalThis.performance = require('node:perf_hooks').performance
