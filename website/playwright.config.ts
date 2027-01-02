// The tests run against the built site, as a visitor gets it: as it is today, and built again with
// the sample data of tests/data, where a version and a video exist.
import { defineConfig } from '@playwright/test'
import { RELEASED, TODAY } from './tests/servers'

const serve = (port: number, outDir: string, env: Record<string, string> = {}) => ({
  command: `astro build --outDir ${outDir} && astro preview --outDir ${outDir} --host 127.0.0.1 --port ${port} --ignore-lock`,
  url: `http://127.0.0.1:${port}/basira/`,
  // Astro would put the server in the background when it finds that an agent runs it.
  env: { ASTRO_PREVIEW_BACKGROUND: '1', ASTRO_TELEMETRY_DISABLED: '1', ...env },
  timeout: 120_000,
})

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  workers: 4,
  forbidOnly: !!process.env.CI,
  use: { baseURL: TODAY.url, reducedMotion: 'reduce' },
  webServer: [serve(TODAY.port, 'dist'), serve(RELEASED.port, 'dist-released', { SITE_DATA: './tests/data/' })],
})
