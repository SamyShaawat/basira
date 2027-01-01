// Takes the README's pictures and animation. Apart from the tests: run it with `capture`.
import { defineConfig } from '@playwright/test'

export default defineConfig({ testDir: 'e2e', testMatch: 'readme.capture.ts', workers: 1, timeout: 300_000 })
