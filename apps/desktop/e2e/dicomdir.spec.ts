import type { Page } from '@playwright/test'
import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, symlink } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { dicom, dicomdir } from '../test/dicom'
import { choose, drop, expect, fetchInstance, test, write } from './app'
import { rows, anyStatus, dialog, studyTitle, ready } from './locators'
import { callers } from './callers'

const study = { studyDescription: 'Disc study (synthetic)', patient: 'SAMPLE^SYNTHETIC', seriesDescription: 'Axial' }
const image = (instanceNumber: number) => dicom({ ...study, instanceNumber })

/** A media set of two images, with one more file that its DICOMDIR does not list. */
const disc = (root: string, more: string[] = []) =>
  write(root, {
    DICOMDIR: dicomdir([{ type: 'PATIENT' }, 'DICOM\\IM1', 'DICOM\\IM2', ...more]),
    // Lower case on disk, as disc file systems are often shown.
    'dicom/im1': image(1),
    'dicom/im2': image(2),
    'dicom/unlisted': image(3),
  })

async function opened(page: Page) {
  await expect(rows(page)).toHaveText(['AxialCT · 2 images'])
  await expect(studyTitle(page)).toHaveText('Disc study (synthetic)')
  await expect(anyStatus(page)).toHaveText('Loaded 2 images')
  // The window numbers appear only once the first image is drawn.
  await expect(page.getByRole('main').locator('.window')).toHaveText(/^W /)
}

/** Every file below a folder with the hash of its bytes; links are not followed. */
async function hashes(root: string): Promise<string[]> {
  const entries = await readdir(root, { recursive: true, withFileTypes: true })
  const found = entries
    .filter((entry) => entry.isFile())
    .map(async (entry) => {
      const path = join(entry.parentPath, entry.name)
      return `${path} ${createHash('sha256').update(await readFile(path)).digest('hex')}`
    })
  return (await Promise.all(found)).sort()
}

const error = (page: Page) => page.getByRole('dialog', { name: 'Error' })
const failed = 'Failed to load DICOMDIR file. It is not a DICOMDIR or it is damaged.'

test('every entry point opens the media set, and changes no file', async ({ app, page, data }) => {
  await disc(data)
  const before = await hashes(data)
  await choose(app, join(data, 'DICOMDIR'))
  await ready(page)
  for (const words of [
    'Choose a folder of DICOM files. Subfolders are included.',
    'Use the index file found on CDs, DVDs and USB exports.',
    'You can also drag a folder or DICOMDIR file onto this window.',
  ])
    await expect(page.getByText(words)).toBeVisible()
  const entries: [string, () => Promise<unknown>][] = [
    [
      'File menu',
      async () => {
        await page.getByRole('menuitem', { name: 'File', exact: true }).click()
        await page.getByRole('menuitem', { name: 'Open DICOMDIR...' }).click()
      },
    ],
    [
      'Open list',
      async () => {
        await page.getByRole('button', { name: 'Open', exact: true }).click()
        await page.getByRole('menuitem', { name: 'Open DICOMDIR...' }).click()
      },
    ],
    ['card', () => page.getByRole('button', { name: /^Open a DICOMDIR/ }).click()],
    ['shortcut', () => page.keyboard.press('Control+Shift+O')],
    ['drop', () => drop(page, [join(data, 'DICOMDIR')])],
  ]
  for (const [name, open] of entries)
    await test.step(name, async () => {
      await expect(studyTitle(page)).toHaveText('No study open')
      await open()
      await opened(page)
      await expect(dialog(page)).toHaveCount(0)
      await expect(page.getByRole('group', { name: 'Image area' })).toBeFocused()
      await page.keyboard.press('Control+w')
    })
  expect(await app.evaluate(() => (globalThis as unknown as { asked: unknown }).asked)).toEqual({
    title: 'Select DICOMDIR file',
    properties: ['openFile'],
  })
  expect(await hashes(data)).toEqual(before)
})

test('names absent and outside references, and never serves a file outside', async ({
  app,
  page,
  data,
}) => {
  const canary = dicom({ studyUid: '9.9', studyDescription: 'CANARY' })
  await write(data, { canary, 'away/CANARY2': canary })
  const linked = process.platform !== 'win32'
  await disc(join(data, 'media'), [
    'DICOM\\GONE',
    '..\\canary',
    ...(linked ? ['out\\CANARY2'] : []),
  ])
  if (linked) await symlink(join(data, 'away'), join(data, 'media/out'))
  await choose(app, join(data, 'media/DICOMDIR'))
  await ready(page)

  const result = await page.evaluate(() => window.basira.openDicomdir())
  // The folder's own name: a whole Windows path is escaped in JSON and would never match.
  expect(JSON.stringify(result)).not.toContain(basename(data))
  expect(JSON.stringify(result)).not.toContain('CANARY"')
  if (result.state !== 'done') throw new Error(result.state)
  expect(result.opened).toBe(2)
  for (const id of result.studies.flatMap((s) => s.series.flatMap((x) => x.instances))) {
    const { status, bytes } = await fetchInstance(page, id)
    expect(status).toBe(200)
    expect(Buffer.from(bytes).includes('CANARY')).toBe(false)
  }

  await page.keyboard.press('Control+Shift+O')
  await opened(page)
  const box = page.getByRole('dialog', { name: 'Skipped files' })
  await expect(box).toContainText(`Opened 2 files. Skipped ${linked ? 3 : 2} files.`)
  await expect(box.getByRole('listitem')).toHaveText([
    'GONEListed in the DICOMDIR but not found',
    'canaryPoints outside the media folder',
    ...(linked ? ['CANARY2Points outside the media folder'] : []),
  ])
})

test('a damaged or wrong DICOMDIR is an error and keeps the open study', async ({
  app,
  page,
  data,
}) => {
  await disc(data)
  const whole = dicomdir(['DICOM\\IM1'], { undefinedLength: true })
  await write(data, {
    'text/DICOMDIR': 'plain text',
    'cut/DICOMDIR': whole.subarray(0, whole.length - 4),
    'none/DICOMDIR': dicomdir(['GONE']),
  })
  await choose(app, join(data, 'DICOMDIR'))
  await ready(page)
  await page.keyboard.press('Control+Shift+O')
  await opened(page)

  for (const path of ['text/DICOMDIR', 'cut/DICOMDIR', 'gone/DICOMDIR', 'dicom/im1']) {
    await choose(app, join(data, path))
    await page.keyboard.press('Control+Shift+O')
    await expect(error(page), path).toContainText(failed)
    await error(page).getByRole('button', { name: 'OK' }).click()
    await opened(page)
  }

  await choose(app, join(data, 'none/DICOMDIR'))
  await page.keyboard.press('Control+Shift+O')
  const box = page.getByRole('dialog', { name: 'No DICOM Files' })
  await expect(box.getByRole('listitem')).toHaveText(['GONEListed in the DICOMDIR but not found'])
  await box.getByRole('button', { name: 'Close', exact: true }).click()
  await opened(page)
})

test('a cancelled dialog changes nothing, and only one dialog opens', async ({
  app,
  page,
  data,
}) => {
  await disc(data)
  await choose(app, join(data, 'DICOMDIR'))
  await ready(page)
  await page.keyboard.press('Control+Shift+O')
  await opened(page)
  await choose(app, null)
  await page.keyboard.press('Control+Shift+O')
  await expect.poll(() => app.evaluate(() => (globalThis as unknown as { asked: object }).asked)).toEqual({
    title: 'Select DICOMDIR file',
    properties: ['openFile'],
  })
  await opened(page)
  await expect(dialog(page)).toHaveCount(0)

  await app.evaluate(({ dialog }) => {
    let calls = 0
    dialog.showOpenDialog = (async () => {
      Object.assign(globalThis, { calls: ++calls })
      await new Promise((resolve) => setTimeout(resolve, 200))
      return { canceled: true, filePaths: [] }
    }) as typeof dialog.showOpenDialog
  })
  expect(
    await page.evaluate(() =>
      Promise.all([window.basira.openDicomdir(), window.basira.openFolder()]),
    ),
  ).toEqual([{ state: 'cancelled' }, { state: 'cancelled' }])
  expect(await app.evaluate(() => (globalThis as unknown as { calls: number }).calls)).toBe(1)
})

test('refuses the DICOMDIR call from elsewhere or with a payload', async ({ app, page, data }) => {
  await disc(data)
  await mkdir(join(data, 'empty'))
  await choose(app, join(data, 'DICOMDIR'))
  await ready(page)
  const open = (payload: string) => `'study:open-dicomdir'${payload}`
  const { other, raw } = await callers(app, {
    other: ['window.basira.openDicomdir()'],
    raw: [
      open(`, ${JSON.stringify(join(data, 'DICOMDIR'))}`),
      open(`, { dicomdir: '/x' }`),
      open(', undefined'),
    ],
  })
  expect([...other, ...raw]).toEqual(Array(4).fill(expect.stringMatching(/: Error: refused$/)))
})
