import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { appDir, expect, launch, test } from './app'

const appId = 'io.github.samyshaawat.Basira'
const launcher = (data: string) => join(data, 'applications', `${appId}.desktop`)
const installed = (tool: string) => {
  try {
    execFileSync(tool, ['-version'], { stdio: 'ignore' })
    return true
  } catch (error) {
    return (error as NodeJS.ErrnoException).code !== 'ENOENT'
  }
}

test('the built app finds the icons and takes the desktop name', async ({ app }) => {
  // Loaded by Electron from where the built main file looks: out/main/../../resources.
  const sizes = await app.evaluate(
    ({ app, nativeImage }, names) =>
      names.map((name) =>
        nativeImage.createFromPath(`${app.getAppPath()}/out/main/../../resources/${name}`).getSize(),
      ),
    process.platform === 'win32' ? ['icon.png', 'icon.ico'] : ['icon.png'],
  )
  expect(sizes[0]).toEqual({ width: 512, height: 512 })
  if (process.platform === 'win32') expect(sizes[1]!.width).toBeGreaterThan(0)
  const main = await readFile(join(appDir, 'out/main/index.js'), 'utf8')
  expect(main).toContain('"../../resources/icon.png"')
  expect(main).toContain('"../../resources/icon.ico"')
  expect(await app.evaluate(() => process.env['CHROME_DESKTOP'])).toBe(
    process.platform === 'linux' ? `${appId}.desktop` : undefined,
  )
})

test('the X11 window carries the icon and the class of the launcher', async ({ app, page }) => {
  test.skip(process.platform !== 'linux' || !installed('xprop'), 'needs X11 and xprop')
  await expect(page).toHaveTitle('Basira')
  const id = await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]!.getNativeWindowHandle().readUInt32LE(0),
  )
  const xprop = (name: string) =>
    execFileSync('xprop', ['-id', String(id), name], { encoding: 'utf8', maxBuffer: 2 ** 26 })
  await expect.poll(() => xprop('WM_CLASS')).toContain(`, "${appId}"`)
  expect(xprop('_NET_WM_ICON')).toContain('Icon (128 x 128)')
})

for (const { title, ci, written } of [
  { title: 'a development run writes the Linux launcher', ci: '', written: true },
  { title: 'a development run in CI writes no launcher', ci: 'true', written: false },
]) {
  test(title, async ({ userData }) => {
    test.skip(process.platform !== 'linux', 'Linux only')
    const data = join(userData, 'data')
    // No server is needed: the file is written before the window loads.
    const app = await launch(userData, {
      ELECTRON_RENDERER_URL: 'http://127.0.0.1:9',
      XDG_DATA_HOME: data,
      CI: ci,
    })
    try {
      expect(existsSync(launcher(data))).toBe(written)
      if (!written) return
      const entry = await readFile(launcher(data), 'utf8')
      const icon = join(data, appId, 'icon.png')
      expect(entry).toContain(`\nIcon=${icon}\n`)
      expect(await readFile(icon)).toEqual(await readFile(join(appDir, 'resources/icon.png')))
      expect(entry).toContain(`\nStartupWMClass=${appId}\n`)
      expect(entry).toContain(`"${appDir}"\n`)
      if (installed('desktop-file-validate'))
        execFileSync('desktop-file-validate', [launcher(data)])
    } finally {
      await app.close()
    }
  })
}

test('the built app writes no launcher', async ({ userData }) => {
  const data = join(userData, 'data')
  const app = await launch(userData, { XDG_DATA_HOME: data, CI: '' })
  try {
    await app.firstWindow()
    expect(existsSync(launcher(data))).toBe(false)
  } finally {
    await app.close()
  }
})
