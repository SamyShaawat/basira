// Tests of the packaged application: `pnpm package`, then `pnpm package:test`. `pnpm e2e` does not
// run them.
import { defineConfig } from '@playwright/test'
import base from './playwright.config'

export default defineConfig(base, {
  testDir: 'packaged',
  // They share one application folder.
  workers: 1,
})
