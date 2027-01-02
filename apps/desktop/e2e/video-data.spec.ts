// The recording of the chapter videos: the synthetic folders of tools/video/make_data.ts open in
// the application as the scenes of the script say, and the stand-in servers of
// tools/video/stand-ins.ts answer it. Both are started as the owner starts them.
import type { Page } from '@playwright/test'
import { type ChildProcess, execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { connect } from 'node:net'
import { join, resolve } from 'node:path'
import { contentScore } from '../src/core/analysis'
import { choose, expect, launch, openFolder, test as base } from './app'
import { clickAt, discard, draw, fitted, SIZE } from './drawing'
import { seal } from './fake-provider'
import { request, stubBrowser, topSignIn, userButton } from './identity'
import * as ui from './locators'
import { hosts } from './ollama'

const TOOLS = resolve(import.meta.dirname, '../../../tools/video')
const NAMES = JSON.parse(readFileSync(join(TOOLS, 'sets.json'), 'utf8')) as Record<string, string>

/** Starts stand-ins.ts and gives it back once it has printed what to set. */
const standIns = async (...args: string[]) => {
  const child: ChildProcess = spawn('node', [join(TOOLS, 'stand-ins.ts'), ...args])
  let printed = ''
  child.stdout!.on('data', (part) => (printed += String(part)))
  while (!printed.includes('Ctrl+C')) {
    if (child.exitCode !== null) throw new Error('The stand-ins did not start')
    await new Promise((done) => setTimeout(done, 100))
  }
  return {
    printed,
    stop: async () => {
      const ended = once(child, 'exit')
      child.kill('SIGINT')
      await ended
    },
  }
}

const listening = (port: number) =>
  new Promise<boolean>((found) => {
    const socket = connect(port, '127.0.0.1')
    socket.on('connect', () => (socket.destroy(), found(true)))
    socket.on('error', () => found(false))
  })

const opened = (page: Page, title: string) => expect(ui.studyTitle(page)).toHaveText(title)
const close = (page: Page) => ui.dialog(page).getByRole('button', { name: /^(OK|Close)$/ }).click()
const says = async (page: Page, ...words: string[]) => {
  for (const one of words) await expect(ui.dialog(page)).toContainText(one)
  await close(page)
}

/** Draws between two points of an image of 256 by 256 with the measuring tool or the ROI. */
async function mark(page: Page, key: 'm' | 'r', from: number[], to: number[]) {
  // Drawings start only once the image is rendered, in the frame asked for before that text.
  await expect(page.locator('.window')).toHaveText(/^W /)
  await expect(page.getByText('Loading image...')).toBeHidden()
  await page.evaluate(() => new Promise(requestAnimationFrame))
  await page.keyboard.press(key)
  const place = await fitted(page)
  const at = ([x, y]: number[]) => [place.left + (x! * place.dx * SIZE) / 256, place.top + (y! * place.dy * SIZE) / 256] as const
  if (key === 'r') return draw(page, at(from), at(to))
  await clickAt(page, at(from))
  await clickAt(page, at(to))
}

base('every data set of the videos opens as its scenes say', async ({ app, page, data }) => {
  base.setTimeout(420_000) // Some 35,000 files are written and read, slowly on Windows.
  const out = join(data, 'sets')
  execFileSync('node', [join(TOOLS, 'make_data.ts'), out], { stdio: 'pipe' })
  expect(readdirSync(out).filter((name) => !name.endsWith('.txt')).sort()).toEqual(Object.values(NAMES).sort())
  const folder = (set: string) => join(out, NAMES[set]!)
  const open = (set: string) => openFolder(app, page, folder(set))
  const synthetic = (set: string) => opened(page, `${NAMES[set]} (synthetic)`)
  const dicomdir = async (set: string) => {
    await choose(app, join(folder(set), 'DICOMDIR'))
    await page.keyboard.press('Control+Shift+O')
  }

  await expect(ui.item(page, 'File')).toBeVisible()
  await open('chest-ct')
  await opened(page, 'SYNTHETIC CHEST')
  await expect(ui.rows(page)).toHaveCount(2)
  await open('patterns')
  await synthetic('patterns')
  await expect(ui.rows(page)).toHaveCount(4)
  await expect(page.locator('img.thumb')).toHaveCount(4)

  await open('square')
  await synthetic('square')
  await mark(page, 'm', [78, 78], [178, 78])
  await expect(page.locator('.readout')).toHaveText(/^Distance: (99\.\d|100\.\d) mm$/)
  for (const [set, key, words] of [
    ['no-spacing', 'm', 'px (uncalibrated)'],
    ['projection', 'm', 'mm at detector'],
    ['colour', 'r', 'ROI needs a greyscale image.'],
  ] as const) {
    await open(set)
    // The measurement of the set before is asked about.
    await discard(page)
    await synthetic(set)
    await mark(page, key, [60, 60], [160, 140])
    await expect(page.getByText(words).first()).toBeVisible()
  }
  await open('unequal-spacing')
  await synthetic('unequal-spacing')
  await open('no-window')
  await synthetic('no-window')
  await expect(page.locator('.window')).toHaveText('W 400 · L 40') // The default of Settings.
  await open('burned-in')
  await synthetic('burned-in')
  await ui.provider(page).selectOption('openai')
  await expect(ui.panel(page).locator('.burned')).toBeVisible()
  await open('blank-images')
  await synthetic('blank-images')
  await expect(page.getByText('Image 1 of 12').or(page.getByText('Image 7 of 12'))).toBeVisible()
  // The pictures a run with content scoring leaves out: the stored values, in the file's window.
  const blank = readdirSync(folder('blank-images')).filter((name) => {
    const pixels = readFileSync(join(folder('blank-images'), name)).subarray(-256 * 256 * 2)
    const grey = Array.from({ length: 256 * 256 }, (_, i) => (pixels.readUInt16LE(i * 2) * 255) / 2000)
    return contentScore(grey.flatMap((v) => [v, v, v, 255])) < 0.15
  })
  expect(blank).toHaveLength(4)

  await open('unreadable')
  await synthetic('unreadable')
  await expect(ui.rows(page).locator('.broken')).toHaveCount(1)
  await ui.rows(page).first().click()
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('alert')).toContainText('transfer syntax that is not supported')

  await dicomdir('disc')
  await synthetic('disc')
  await dicomdir('disc-missing')
  await says(page, 'MISSING', 'OUTSIDE')
  await synthetic('disc-missing')
  await dicomdir('damaged-disc')
  await says(page, 'Failed to load DICOMDIR file. It is not a DICOMDIR or it is damaged.')
  await open('text-only')
  await expect(page.getByRole('dialog', { name: 'No DICOM Files' })).toBeVisible()
  await close(page)
  await open('problems')
  await says(
    page,
    'broken.dcmCannot be read, or is damaged',
    'The same image as another file',
    'notes.txtNot a DICOM file',
    'linked folderA symbolic link, which is not followed',
  )
  await synthetic('problems')
  await open('over-limit')
  await expect(ui.dialog(page)).toContainText('the rest were not examined', { timeout: 60_000 })
  await close(page)
  await open('to-delete')
  await synthetic('to-delete')
  expect(readdirSync(folder('no-writing'))).toEqual([])

  let from = Date.now()
  await open('large')
  await expect(page.getByText(/files read/)).toBeVisible()
  // Its own wait: 15,000 small files take Windows (and its virus scanner) more than the usual 15 s.
  await expect(ui.studyTitle(page)).toHaveText(`${NAMES['large']} (synthetic)`, { timeout: 60_000 })
  // Printed for the checklist of the recording: the reading must be long enough to click "Cancel".
  console.log(`large study opened in ${Date.now() - from} ms`)
  await open('very-large')
  await synthetic('very-large')
  from = Date.now()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByText('Loading image...')).toBeVisible()
  await expect(page.getByText('Loading image...')).toBeHidden({ timeout: 60_000 })
  console.log(`very large image shown after ${Date.now() - from} ms`)
})

base('the stand-in model server answers as its model IDs say', async ({ app, page, data }) => {
  base.setTimeout(120_000)
  const servers = await standIns()
  try {
    const url = /provider "Other endpoint"\): (\S+)/.exec(servers.printed)![1]!
    await seal(app)
    execFileSync('node', [join(TOOLS, 'make_data.ts'), join(data, 'sets'), 'square'])
    await openFolder(app, page, join(data, 'sets', NAMES['square']!))
    await opened(page, `${NAMES['square']} (synthetic)`)
    for (const id of ['demo', 'demo-no-answer', 'demo-cut', 'demo-nonsense', 'demo-slow', 'demo-fail']) {
      await ui.addCustomModel(page, url, id, id)
      await ui.saveSettings(page)
    }
    await ui.provider(page).selectOption('custom')
    const use = async (id: string) => {
      await ui.tab(page, 'Analyze').click()
      await ui.model(page).selectOption({ label: `[Custom] ${id}` })
    }

    await use('demo')
    await ui.start(page).click()
    await ui.cards(page).first().click()
    await expect(ui.detail(page)).toContainText('Simulated answer')
    await use('demo-cut')
    await ui.start(page).click()
    await ui.cards(page).first().click()
    await expect(ui.panel(page)).toContainText('The answer was cut off.')
    await use('demo-no-answer')
    await ui.start(page).click()
    await expect(ui.panel(page)).toContainText('reached the token limit before it answered')
    await use('demo-slow')
    await ui.start(page).click()
    await ui.progress(page).getByRole('button', { name: 'Stop' }).click()
    await expect(ui.status(page)).toHaveText('Analysis cancelled')
    await use('demo-nonsense')
    await ui.what(page).selectOption('ai')
    await ui.start(page).click()
    await expect(ui.planner(page)).toContainText('The model named no series, so nothing was analyzed.')
    await page.keyboard.press('Escape')
    await use('demo-fail')
    await ui.what(page).selectOption('image')
    await ui.start(page).click()
    await expect(ui.panel(page)).toContainText('could not answer')

    await ui.showSettings(page)
    await ui.settingsTab(page, 'AI providers').click()
    await ui.settingsProvider(page).selectOption('custom')
    await ui.apiKey(page).fill('refused')
    await ui.settingsButton(page, 'Test key').click()
    await expect(ui.settings(page)).toContainText('Your custom endpoint refused this key.')
  } finally {
    await servers.stop()
  }
})

base('the stand-in sign-in servers sign in the test account', async ({ userData, env }) => {
  const servers = await standIns()
  const set = Object.fromEntries([...servers.printed.matchAll(/^ {4}(BASIRA_\w+)=(\S+)$/gm)].map(([, k, v]) => [k!, v!]))
  const app = await launch(userData, { ...env, ...set })
  try {
    const page = await app.firstWindow()
    await stubBrowser(app)
    await topSignIn(page).click()
    const asked = await (await fetch(await request(app))).text()
    expect(asked).toContain('A simulated identity provider')
    const link = /href="([^"]+)"/.exec(asked)![1]!.replaceAll('&amp;', '&')
    const answer = await fetch(new URL(link, await request(app)))
    await expect(userButton(page)).toBeVisible()
    expect(answer.status).toBe(200)
  } finally {
    await app.close()
    await servers.stop()
  }
})

base('the stand-in Ollama lists a model of the cloud', async ({ userData, env }) => {
  base.skip(await listening(11_434), 'an Ollama already uses its port here')
  const servers = await standIns('--ollama')
  const app = await launch(userData, env, [hosts('127.0.0.1:11434')])
  try {
    const page = await app.firstWindow()
    await ui.showSettings(page)
    await ui.settingsProvider(page).selectOption('Ollama')
    await ui.settingsButton(page, 'Local models...').click()
    await expect(ui.localModels(page)).toContainText("1 model(s) that run in Ollama's cloud are left out.")
  } finally {
    await app.close()
    await servers.stop()
  }
})

base('the data command refuses a folder it may not fill', async ({ data }) => {
  const run = (...args: string[]) => () => execFileSync('node', [join(TOOLS, 'make_data.ts'), ...args], { stdio: 'pipe' })
  expect(run()).toThrow('Give the folder')
  expect(run(join(TOOLS, 'data'))).toThrow('outside the repository')
  expect(run(join(data, 'x'), 'no-such-set')).toThrow('No such data set: no-such-set')
  writeFileSync(join(data, 'mine.txt'), 'kept')
  expect(run(data)).toThrow('was not made by this script')
  expect(readdirSync(data)).toEqual(['mine.txt'])
})
