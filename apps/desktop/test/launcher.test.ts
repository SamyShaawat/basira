import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { appId, writeLauncher } from '../src/main/launcher'

let data: string
let file: string
let logo: string
let copy: string
const write = (command = ['/a/electron', '/a/app'], env = { XDG_DATA_HOME: data }) =>
  writeLauncher(env, logo, command)
const lines = () => readFileSync(file, 'utf8').split('\n')

beforeEach(() => {
  data = mkdtempSync(join(tmpdir(), 'launcher-'))
  file = join(data, 'applications', `${appId}.desktop`)
  logo = join(data, 'logo.png')
  copy = join(data, appId, 'icon.png')
  writeFileSync(logo, 'logo')
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  vi.restoreAllMocks()
  rmSync(data, { recursive: true, force: true })
})

test('the desktop name of package.json is the launcher name', () => {
  const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  expect(manifest.desktopName).toBe(`${appId}.desktop`)
})

// The file exists only on Linux; the paths below are not Windows paths.
test.skipIf(process.platform === 'win32')('writes the entry and refreshes its own', () => {
  write(['/old/electron'])
  write()
  expect(lines().slice(1)).toEqual([
    '[Desktop Entry]',
    'Type=Application',
    'Name=Basira',
    'Exec="/a/electron" "/a/app"',
    `Icon=${copy}`,
    `StartupWMClass=${appId}`,
    'NoDisplay=true',
    '',
  ])
})

test.skipIf(process.platform === 'win32')('does not rewrite an unchanged file', () => {
  write()
  utimesSync(file, 0, 0)
  write()
  expect(statSync(file).mtimeMs).toBe(0)
})

test('copies the logo to the data folder and refreshes a copy that differs', () => {
  write()
  expect(readFileSync(copy, 'utf8')).toBe('logo')
  writeFileSync(logo, 'new logo')
  write()
  expect(readFileSync(copy, 'utf8')).toBe('new logo')
})

test('does not rewrite an equal copy of the logo', () => {
  write()
  utimesSync(copy, 0, 0)
  write()
  expect(statSync(copy).mtimeMs).toBe(0)
})

test('keeps a file of that name that it did not write', () => {
  mkdirSync(join(data, 'applications'))
  writeFileSync(file, '[Desktop Entry]\nName=Mine\n')
  write()
  expect(readFileSync(file, 'utf8')).toBe('[Desktop Entry]\nName=Mine\n')
  expect(console.warn).toHaveBeenCalledOnce()
  expect(existsSync(copy)).toBe(false)
})

// Root and Windows write into a read-only folder.
test.skipIf(process.platform === 'win32' || process.getuid?.() === 0)(
  'an unwritable folder gives one warning and no error',
  () => {
    chmodSync(data, 0o500)
    expect(() => write()).not.toThrow()
    chmodSync(data, 0o700)
    expect(console.warn).toHaveBeenCalledOnce()
    expect(vi.mocked(console.warn).mock.calls[0]![0]).not.toContain('\n')
  },
)

test.skipIf(process.platform === 'win32')('quotes and escapes paths as the specification says', () => {
  const odd = join(data, 'my icons\\x')
  write(['/my apps/$x`y"z\\w 100%'], { XDG_DATA_HOME: odd })
  const written = readFileSync(join(odd, 'applications', `${appId}.desktop`), 'utf8').split('\n')
  expect(written).toContain(`Icon=${join(data, 'my icons\\\\x', appId, 'icon.png')}`)
  // Quoting adds one backslash, the string escape doubles each.
  expect(written).toContain('Exec="/my apps/\\\\$x\\\\`y\\\\"z\\\\\\\\w 100%%"')
})

test('a relative XDG_DATA_HOME is ignored, as the base directory specification says', () => {
  const warn = vi.mocked(console.warn)
  // HOME points into the temporary folder, so nothing real is touched.
  vi.stubEnv('HOME', data)
  vi.stubEnv('USERPROFILE', data)
  expect(homedir()).toBe(data)
  write(['/e'], { XDG_DATA_HOME: 'relative' })
  expect(statSync(join(data, '.local/share/applications', `${appId}.desktop`)).isFile()).toBe(true)
  expect(warn).not.toHaveBeenCalled()
  vi.unstubAllEnvs()
})
