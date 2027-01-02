// The packaged application. With the inspect fuse off, Playwright's Electron launcher cannot drive
// it, so it is started as a user would, with Chromium's debugging port, and driven through that.
// BASIRA_APP names another executable, such as an installed one.
import { extractFile, listPackage } from '@electron/asar'
import { FuseV1Options, getCurrentFuseWire } from '@electron/fuses'
import { FuseState } from '@electron/fuses/dist/constants.js'
import { chromium, type Page } from '@playwright/test'
import { execFile, spawn, type ChildProcess } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, readlinkSync } from 'node:fs'
import { readFile, rm } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { promisify } from 'node:util'
import { appDir, drop, expect, NOTICE, offline, prepared, test, welcome } from '../e2e/app'
import { drawnAgain } from '../e2e/drawing'
import { menu } from '../e2e/locators'

const windows = process.platform === 'win32'
const executable = resolve(
  process.env['BASIRA_APP'] ??
    join(appDir, windows ? 'release/win-unpacked/Basira.exe' : 'release/linux-unpacked/basira'),
)
const folder = dirname(executable)
const asar = join(folder, 'resources/app.asar')
const { version } = JSON.parse(readFileSync(join(appDir, 'package.json'), 'utf8')) as {
  version: string
}

/** What the system gives a program started from its menu: no Node, pnpm or variables of a build. */
function cleanEnv(emptyFolder: string): Record<string, string> {
  const kept = windows
    ? ['SystemRoot', 'SystemDrive', 'TEMP', 'TMP', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA', 'ProgramData']
    : ['HOME', 'DISPLAY', 'XAUTHORITY']
  return {
    ...Object.fromEntries(kept.flatMap((name) => (process.env[name] ? [[name, process.env[name]]] : []))),
    PATH: windows ? join(process.env['SystemRoot']!, 'System32') : emptyFolder,
    DBUS_SESSION_BUS_ADDRESS: 'disabled:',
  }
}

/** The debugging address, which Chromium writes into the data folder once it listens. */
async function endpoint(userData: string, child: ChildProcess) {
  const file = join(userData, 'DevToolsActivePort')
  let address = ''
  await expect(() => {
    expect(child.exitCode, 'the application ended').toBeNull()
    const [port, path] = readFileSync(file, 'utf8').split('\n')
    expect(path).toBeTruthy()
    address = `ws://127.0.0.1:${port}${path}`
  }).toPass()
  return address
}

/** Starts the application, gives its window to `use`, then closes it. */
async function running(userData: string, use: (page: Page) => Promise<void>) {
  // A data folder that was used before still holds the address of that start.
  await rm(join(userData, 'DevToolsActivePort'), { force: true })
  const child = spawn(
    executable,
    [
      `--user-data-dir=${userData}`,
      '--remote-debugging-port=0',
      offline,
      '--password-store=basic',
      '--force-device-scale-factor=1',
    ],
    { env: cleanEnv(userData), stdio: 'ignore' },
  )
  const ended = new Promise((done) => child.once('exit', done))
  try {
    const browser = await chromium.connectOverCDP(await endpoint(userData, child))
    await expect.poll(() => browser.contexts()[0]?.pages().length).toBe(1)
    const page = browser.contexts()[0]!.pages()[0]!
    await expect(page.getByRole('menubar', { includeHidden: true })).toBeAttached()
    const later = welcome(page).getByRole('button', { name: 'Not now' })
    if (await later.count()) await later.click()
    await use(page)
    // The application's own Exit, which also writes the settings to disk.
    await page.evaluate(() => window.basira.exit()).catch(() => {})
    await expect.poll(() => child.exitCode, 'the application did not end').not.toBeNull()
    await browser.close()
  } finally {
    child.kill()
    await ended
  }
}

test('starts without development tools and shows the sample study', async ({ userData }) => {
  await running(userData, async (page) => {
    await expect(page).toHaveTitle('Basira')
    await expect(page.getByText(NOTICE, { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Open the sample study' }).click()
    await prepared(page)
    await drawnAgain(page)
    if (!windows) expect(sandboxOff()).toEqual([])

    await menu(page, 'Help', 'About and terms')
    const about = page.getByRole('dialog', { name: 'About and terms' })
    await about.getByRole('tab', { name: 'About', exact: true }).click()
    await expect(about.getByRole('tabpanel')).toContainText(`Version ${version}`)
  })
})

/** The processes of this application that run with the sandbox off. The renderer must be there. */
function sandboxOff(): string[] {
  const ours = readdirSync('/proc').flatMap((pid) => {
    try {
      if (readlinkSync(`/proc/${pid}/exe`) !== executable) return []
      return [readFileSync(`/proc/${pid}/cmdline`, 'utf8').replaceAll('\0', ' ')]
    } catch {
      return []
    }
  })
  expect(ours.some((line) => line.includes('--type=renderer'))).toBe(true)
  return ours.filter((line) => /--no-sandbox|--disable-setuid-sandbox/.test(line))
}

test('decodes compressed images: the worker and its WASM run from the archive', async ({
  userData,
  data,
}) => {
  await promisify(execFile)(
    'uv',
    ['run', '--offline', '--python', '3.12', '--no-project', '--with-requirements',
      'tools/phantom/codec-requirements.txt', 'python', 'tools/phantom/make_codecs.py', data],
    { cwd: join(appDir, '../..') },
  )
  await running(userData, async (page) => {
    // JPEG-LS and JPEG 2000: one decoder in WASM each.
    for (const syntax of ['1.2.840.10008.1.2.4.80', '1.2.840.10008.1.2.4.90']) {
      await drop(page, [join(data, `${syntax}.dcm`)])
      await expect(page.getByText('Loaded 1 image')).toBeVisible()
      await drawnAgain(page)
      await expect(page.getByText('This image cannot be shown.')).toHaveCount(0)
      await page.keyboard.press('Control+w')
      await expect(page.locator('.study')).toHaveText('No study open')
    }
  })
})

// The package workflow sets a setting, installs the same version over itself and reads it back.
// BASIRA_DATA is the data folder that has to survive that, BASIRA_SETTING "set" or "check".
test('keeps a setting', async ({ userData }) => {
  await running(process.env['BASIRA_DATA'] ?? userData, async (page) => {
    const theme = page.locator('html')
    if (process.env['BASIRA_SETTING'] !== 'check') {
      await page.getByRole('button', { name: 'Dark mode' }).click()
      await expect(theme).toHaveAttribute('data-theme', 'dark')
    }
    await page.reload()
    await expect(theme).toHaveAttribute('data-theme', 'dark')
  })
})

test('has its fuses set', async () => {
  const wire = await getCurrentFuseWire(executable)
  const set = (option: FuseV1Options) => wire[option] === FuseState.ENABLE
  expect({
    runAsNode: set(FuseV1Options.RunAsNode),
    nodeOptions: set(FuseV1Options.EnableNodeOptionsEnvironmentVariable),
    inspect: set(FuseV1Options.EnableNodeCliInspectArguments),
    onlyAsar: set(FuseV1Options.OnlyLoadAppFromAsar),
    asarIntegrity: set(FuseV1Options.EnableEmbeddedAsarIntegrityValidation),
    fileProtocolExtra: set(FuseV1Options.GrantFileProtocolExtraPrivileges),
  }).toEqual({
    runAsNode: false,
    nodeOptions: false,
    inspect: false,
    onlyAsar: true,
    asarIntegrity: true,
    fileProtocolExtra: false,
  })
})

test('holds the built application and the licences, and nothing of the build computer', async () => {
  // listPackage gives the folders too, with the system's separators.
  const entries = listPackage(asar, { isPack: false }).map((entry) => entry.replaceAll('\\', '/'))
  expect(entries.filter((entry) => !/^\/(out($|\/)|package\.json$)/.test(entry))).toEqual([])
  expect(entries.filter((entry) => /\.(map|tsx?|md)$|node_modules|\.spec\.|\.test\./.test(entry))).toEqual([])
  expect(entries).toContain('/out/main/index.js')

  for (const name of ['LICENSE', 'LICENSE.electron.txt', 'LICENSES.chromium.html', 'THIRD-PARTY-LICENSES.txt'])
    expect(existsSync(join(folder, name)), name).toBe(true)
  // The owner's words, which change only with the owner.
  expect(await readFile(join(folder, 'TERMS.txt'), 'utf8')).toContain(
    'Free to install and use for education and reference. No copying, changing or passing on. Not for diagnosis.',
  )
  const notices = await readFile(join(folder, 'THIRD-PARTY-LICENSES.txt'), 'utf8')
  // Packages, and libraries compiled into their WASM files.
  for (const name of ['react-dom', 'dicom-parser', '@cornerstonejs/core', 'Victor Derks', 'Independent JPEG Group', 'JPEG XL Project'])
    expect(notices).toContain(name)

  // The folders of whoever built it, which hold a user name.
  const personal = [homedir(), resolve(appDir, '../..')].flatMap((path) => [path, path.replaceAll('\\', '/')])
  const files = entries
    .map((entry) => entry.slice(1))
    .filter((entry) => /\.\w+$/.test(entry))
    .map((entry) => [entry, extractFile(asar, relative('.', entry))] as const)
  files.push(['THIRD-PARTY-LICENSES.txt', Buffer.from(notices)])
  expect(
    files.filter(([, bytes]) => personal.some((path) => bytes.includes(path))).map(([name]) => name),
  ).toEqual([])
})
