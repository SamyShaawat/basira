import { _electron, expect, test } from '@playwright/test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('opens a locked-down window with the title and notice', async () => {
  const userData = await mkdtemp(join(tmpdir(), 'desktop-e2e-'))
  const app = await _electron.launch({
    args: [join(import.meta.dirname, '..'), `--user-data-dir=${userData}`],
    // Without this Playwright adds --no-sandbox on Linux.
    chromiumSandbox: true,
  })
  try {
    expect(await app.evaluate(({ app }) => app.getPath('userData'))).toBe(userData)
    expect(await app.evaluate(() => process.argv)).not.toContain('--no-sandbox')

    const page = await app.firstWindow()
    await expect(page).toHaveTitle('AI DICOM Reader (working title)')
    await expect(page.getByText('Not for diagnostic use')).toBeVisible()
    expect(await page.evaluate(() => [typeof require, typeof process])).toEqual([
      'undefined',
      'undefined',
    ])
    expect(await page.evaluate(() => window.open('about:blank'))).toBeNull()
    expect(app.windows()).toHaveLength(1)
  } finally {
    await app.close()
    await rm(userData, { recursive: true, force: true })
  }
})
