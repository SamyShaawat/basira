import { mkdir, mkdtemp, realpath, rm, symlink, truncate, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { deflateRawSync } from 'node:zlib'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import * as limits from '../src/core/limits'
import { match, reference } from '../src/core/media'
import { indexPaths, readDirectory, type IndexResult } from '../src/indexer/read'
import { studySession, type Helper } from '../src/main/open'
import { dicom, dicomdir, EXPLICIT } from './dicom'

// Every path the reading process opens.
const opened = vi.hoisted(() => [] as string[])
vi.mock('node:fs/promises', async (original) => {
  const fs = await original<typeof import('node:fs/promises')>()
  return {
    ...fs,
    open: (...args: Parameters<typeof fs.open>) => {
      opened.push(String(args[0]))
      return fs.open(...args)
    },
  }
})

let dir: string
let media: string
beforeEach(async () => {
  // The reader gives real paths; the temporary folder can be a link or a short Windows name.
  dir = await realpath(await mkdtemp(join(tmpdir(), 'dicomdir-test-')))
  media = join(dir, 'media')
  await mkdir(media)
  opened.length = 0
})
afterEach(() => rm(dir, { recursive: true, force: true }))

async function file(name: string, data: Buffer | string): Promise<string> {
  const path = join(dir, name)
  await mkdir(join(path, '..'), { recursive: true })
  await writeFile(path, data)
  return path
}
const image = (name: string) => file(`media/${name}`, dicom())
const set = (records: Parameters<typeof dicomdir>[0], options?: { undefinedLength?: boolean }) =>
  file('media/DICOMDIR', dicomdir(records, options))
const read = (path: string, options = {}) => indexPaths({ dicomdir: path }, () => {}, options)
const reasons = (result: IndexResult) =>
  result.skipped.map(({ name, reason }) => `${name} ${reason}`)
const instances = (result: IndexResult) =>
  result.studies.flatMap((study) => study.series.flatMap((series) => series.instances))

test('takes a reference apart, and refuses what could leave the media folder', () => {
  expect(reference('DICOM\\ST 1\\IMG1')).toEqual(['DICOM', 'ST 1', 'IMG1'])
  expect(reference('A \\ B')).toEqual(['A', 'B'])
  for (const bad of [
    '..\\x',
    'a\\..\\x',
    'a\\.. \\x',
    '.\\x',
    'a\\\\x',
    '\\etc\\passwd',
    'x\\',
    '',
    '../x',
    'a/b',
    '/etc/passwd',
    'C:\\x',
    'c:x',
    'a\0b',
    'a\nb',
    'a\x7fb',
  ])
    expect(reference(bad), JSON.stringify(bad)).toBeUndefined()
})

test('matches a name without regard to case', () => {
  expect(match(['b', 'img1', 'IMG2'], 'IMG1')).toBe('img1')
  expect(match(['img2'], 'IMG1')).toBeUndefined()
})

test.each([false, true])(
  'opens the referenced files and no others, undefined lengths %s',
  async (undefinedLength) => {
    await image('DICOM/ST1/IMG1')
    await image('DICOM/ST1/IMG2')
    await image('DICOM/ST1/NOTLISTED')
    const path = await set(
      [{ type: 'PATIENT' }, 'DICOM\\ST1\\IMG1', 'DICOM\\ST1\\IMG2'],
      { undefinedLength },
    )
    const result = await read(path)
    expect(instances(result).sort()).toEqual(
      ['IMG1', 'IMG2'].map((name) => join(media, 'DICOM/ST1', name)),
    )
    expect(result.skipped).toEqual([])
    expect(result.unreadable).toBe(false)
    expect(result.notDicomdir).toBeUndefined()
  },
)

test('finds files whose names differ in case only', async () => {
  await image('dicom/st1/img1')
  await image('dicom/st1/Img2')
  const result = await read(await set(['DICOM\\ST1\\IMG1', 'DICOM\\ST1\\IMG2']))
  // Windows opens either spelling, so only there the case of a returned path is not compared.
  const spelled = (path: string) => (process.platform === 'win32' ? path.toLowerCase() : path)
  expect(instances(result).map(spelled).sort()).toEqual(
    ['Img2', 'img1'].map((name) => spelled(join(media, 'dicom/st1', name))).sort(),
  )
})

test('skips inactive records, and reads a file referenced twice once', async () => {
  await image('a')
  await image('b')
  const result = await read(await set([{ file: 'a', inUse: 0 }, 'b', 'b', 'B']))
  expect(instances(result)).toEqual([join(media, 'b')])
  expect(result.skipped).toEqual([])
  expect(opened.filter((path) => path === join(media, 'b'))).toHaveLength(1)
  expect(opened).not.toContain(join(media, 'a'))
})

test('reports absent, outside and unusable references, and opens nothing outside', async () => {
  await image('good')
  await image('folder/inner')
  const canary = await file('canary', dicom())
  await file('media/text', 'x')
  const result = await read(
    await set([
      'good',
      'GONE',
      'good\\under-a-file',
      '..\\canary',
      '../canary',
      `C:\\canary`,
      'folder',
      'text',
    ]),
  )
  expect(instances(result)).toEqual([join(media, 'good')])
  expect(reasons(result)).toEqual([
    'GONE missing',
    'under-a-file missing',
    'canary outside',
    'canary outside',
    'canary outside',
    'folder special',
    'text not-dicom',
  ])
  expect(opened).not.toContain(canary)
})

test.skipIf(process.platform === 'win32')(
  'does not leave the media folder through a link',
  async () => {
    await image('real/inner')
    const canary = await file('away/canary', dicom())
    await symlink(join(dir, 'away'), join(media, 'out'))
    await symlink(canary, join(media, 'last'))
    await symlink(join(media, 'real'), join(media, 'in'))
    const result = await read(await set(['out\\canary', 'last', 'in\\inner']))
    expect(reasons(result)).toEqual(['canary outside', 'last link'])
    // A link that stays inside is followed to the file.
    expect(instances(result)).toEqual([join(media, 'real/inner')])
    expect(opened.some((path) => path.includes('canary') || path.endsWith('last'))).toBe(false)
    // Nor is a chosen DICOMDIR that is a link.
    await symlink(join(media, 'DICOMDIR'), join(dir, 'DICOMDIR'))
    expect(await readDirectory(join(dir, 'DICOMDIR'))).toBeUndefined()
  },
)

test('stops at the file limit', async () => {
  await image('a')
  await image('b')
  const result = await read(await set(['a', 'b']), { maxFiles: 1 })
  expect(result.truncated).toBe(true)
  expect(instances(result)).toHaveLength(1)
})

test('ends a list of references that is too long, and reports on absent files', async () => {
  const long = await read(await set(Array<string>(limits.MAX_ENTRIES + 1).fill('gone')))
  expect(long.truncated).toBe(true)
  // Silence would be taken for a hang.
  let reports = 0
  await indexPaths({ dicomdir: await set(['a', 'b', 'c']) }, () => reports++)
  expect(reports).toBe(3)
})

test.each([false, true])(
  'refuses a truncated directory, undefined lengths %s',
  async (undefinedLength) => {
    const whole = dicomdir(['aaaa', 'bbbb'], { undefinedLength })
    const at = whole.indexOf('bbbb')
    // Between the two records, inside the last one, and before the end.
    const between = whole.lastIndexOf(Buffer.from([0xfe, 0xff, 0x00, 0xe0]))
    for (const length of [between, at - 20, at + 2, whole.length - 4]) {
      const path = await file('media/DICOMDIR', whole.subarray(0, length))
      expect(await readDirectory(path), `${length}`).toBeUndefined()
    }
    expect(await readDirectory(await file('media/DICOMDIR', whole))).toEqual(['aaaa', 'bbbb'])
  },
)

test('refuses what is not a directory', async () => {
  // A real deflated directory, which the parser would inflate without a limit.
  const plain = dicomdir(['a'])
  const dataset = plain.indexOf(EXPLICIT) + EXPLICIT.length + 1
  // The meta group with its length, so that the parser knows where the deflated bytes start.
  const meta = Buffer.concat([
    Buffer.from([2, 0, 0x10, 0, 0x55, 0x49, 22, 0]),
    Buffer.from('1.2.840.10008.1.2.1.99'),
  ])
  const length = Buffer.from([2, 0, 0, 0, 0x55, 0x4c, 4, 0, meta.length, 0, 0, 0])
  const bomb = Buffer.concat([
    plain.subarray(0, 132),
    length,
    meta,
    deflateRawSync(plain.subarray(dataset)),
  ])
  const broken = dicomdir(['a'])
  broken.write('zz', broken.indexOf(Buffer.from([0xfe, 0xff, 0x00, 0xe0])))
  for (const [name, data] of Object.entries({
    text: 'plain text',
    image: dicom(),
    empty: dicomdir([]),
    deflated: bomb,
    broken,
  }))
    expect(await readDirectory(await file(name, data)), name).toBeUndefined()
  expect(await readDirectory(join(dir, 'gone'))).toBeUndefined()
  expect(await readDirectory(dir)).toBeUndefined()
  expect((await read(join(dir, 'text'))).notDicomdir).toBe(true)
})

test('keeps what follows a NUL, so that the reference is refused', async () => {
  const path = await set(['a\0b', 'c\0'])
  expect(await readDirectory(path)).toEqual(['a\0b', 'c'])
})

test('refuses a directory over its size limit', async () => {
  const whole = dicomdir(['a'])
  // A private element after the records fills the file up to the size asked for.
  const sized = async (size: number) => {
    const head = Buffer.from([9, 0, 0, 0x10, 0x4f, 0x42, 0, 0, 0, 0, 0, 0])
    head.writeUInt32LE(size - whole.length - head.length, 8)
    const path = await file('media/DICOMDIR', Buffer.concat([whole, head]))
    await truncate(path, size)
    return path
  }
  expect(await readDirectory(await sized(limits.MAX_DICOMDIR_BYTES))).toEqual(['a'])
  // The same content is refused when two bytes longer.
  expect(await readDirectory(await sized(limits.MAX_DICOMDIR_BYTES + 2))).toBeUndefined()
})

test('reads a dropped directory as a media set, not one found in a folder', async () => {
  await image('a')
  await image('unlisted')
  const path = await set(['a'])
  expect(instances(await indexPaths([path], () => {}))).toEqual([join(media, 'a')])
  const folder = await indexPaths([media], () => {})
  expect(instances(folder)).toHaveLength(2)
  expect(reasons(folder)).toEqual(['DICOMDIR no-image'])
})

test('a failed directory keeps the open study', async () => {
  const session = studySession(() => {
    let listen: (message: unknown) => void
    const helper: Helper = {
      postMessage: () =>
        listen({
          result: {
            studies: [],
            skipped: [],
            skippedTotal: 0,
            truncated: false,
            unreadable: false,
            notDicomdir: true,
          },
        }),
      on: (event: string, listener: (message: never) => void) => {
        if (event === 'message') listen = listener as (message: unknown) => void
      },
      kill: () => true,
    }
    return helper
  })
  expect(await session.open({ dicomdir: '/x' }, () => {})).toEqual({
    state: 'failed',
    reason: 'not-dicomdir',
  })
})
