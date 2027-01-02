// Takes the pictures of the README and the website. Apart from the tests: `capture` and
// `capture:website`.
import { defineConfig } from '@playwright/test'

export default defineConfig({ testDir: 'e2e', testMatch: '*.capture.ts', workers: 1, timeout: 300_000 })
