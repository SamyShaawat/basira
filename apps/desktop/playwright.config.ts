import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env['CI'],
  // A stalled CI machine took more than the default 5 s for a first image.
  // `toPass` does not take `expect.timeout`; it has its own.
  expect: { timeout: 15_000, toPass: { timeout: 15_000 } },
})
