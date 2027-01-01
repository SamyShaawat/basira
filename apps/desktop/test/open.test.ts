import { mkdtemp, mkdir, rm, symlink, truncate, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import * as limits from '../src/core/limits'
import { group, publish, type Instance } from '../src/core/study'
import { clean, decode } from '../src/core/text'
import { indexPaths, readInstance } from '../src/indexer/read'
import { studySession, type Helper } from '../src/main/open'
import { dicom, IMPLICIT, uid } from './dicom'

let dir: string
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'open-test-'))
})
afterEach(async () => {
  vi.useRealTimers()
  await rm(dir, { recursive: true, force: true })
})

async function file(name: string, data: Buffer | string): Promise<string> {
  const path = join(dir, name)
  await mkdir(join(path, '..'), { recursive: true })
  await writeFile(path, data)
  return path
}
const index = (options = {}) => indexPaths([dir], () => {}, options)
const reasons = async (options = {}) =>
  (await index(options)).skipped.map(({ name, reason }) => `${name} ${reason}`)

const instance = (more: Partial<Instance>): Instance => ({
  path: 'p',
  studyUid: 's',
  seriesUid: 'e',
  sopUid: uid(),
  studyDescription: '',
  patient: '',
  patientId: '',
  birth: '',
  date: '',
  seriesDescription: '',
  modality: 'CT',
  ...more,
})

test('orders by position along the normal, then by instance number', () => {
  const axial = [1, 0, 0, 0, 1, 0]
  const at = (path: string, z: number, instanceNumber: number) =>
    instance({ path, position: [0, 0, z], orientation: axial, instanceNumber })
  // The positions give the order, the numbers only its direction: here against the normal.
  expect(group([at('c', 30, 1), at('a', -5, 3), at('b', 10, 2)]).studies[0]!.series[0]!.instances)
    .toEqual(['c', 'b', 'a'])
  // A flipped orientation turns the normal round.
  const flipped = [0, 1, 0, 1, 0, 0]
  expect(
    group([
      instance({ path: 'low', position: [0, 0, 0], orientation: flipped }),
      instance({ path: 'high', position: [0, 0, 9], orientation: flipped }),
    ]).studies[0]!.series[0]!.instances,
  ).toEqual(['high', 'low'])
  // The same position: the number decides.
  expect(group([at('second', 1, 2), at('first', 1, 1)]).studies[0]!.series[0]!.instances)
    .toEqual(['first', 'second'])
  // Several planes in one series, or a missing position: positions are not used.
  const mixed = [
    instance({ path: 'two', position: [0, 0, 0], orientation: axial, instanceNumber: 2 }),
    instance({ path: 'one', position: [0, 0, 9], orientation: [0, 1, 0, 0, 0, -1], instanceNumber: 1 }),
  ]
  expect(group(mixed).studies[0]!.series[0]!.instances).toEqual(['one', 'two'])
  expect(
    group([at('two', 0, 2), instance({ path: 'one', instanceNumber: 1 })]).studies[0]!.series[0]!
      .instances,
  ).toEqual(['one', 'two'])
})

test('takes the direction along the normal from the instance numbers', () => {
  const orientation = [1, 0, 0, 0, 1, 0]
  const at = (path: string, z: number, instanceNumber?: number) =>
    instance({ path, position: [0, 0, z], orientation, instanceNumber })
  const paths = (...made: Instance[]) => group(made).studies[0]!.series[0]!.instances

  // With the normal.
  expect(paths(at('c', 30, 3), at('a', -5, 1), at('b', 10, 2))).toEqual(['a', 'b', 'c'])
  // Against it.
  expect(paths(at('a', -5, 3), at('c', 30, 1), at('b', 10, 2))).toEqual(['c', 'b', 'a'])
  // Numbers out of step never move an image away from its place.
  expect(paths(at('a', -5, 1), at('b', 10, 3), at('c', 30, 2))).toEqual(['a', 'b', 'c'])
  expect(paths(at('a', -5, 2), at('b', 10, 3), at('c', 30, 1))).toEqual(['c', 'b', 'a'])
  // Without a number at both ends the order along the normal stays.
  expect(paths(at('c', 30), at('a', -5), at('b', 10))).toEqual(['a', 'b', 'c'])
  expect(paths(at('c', 30, 1), at('a', -5), at('b', 10, 2))).toEqual(['a', 'b', 'c'])
  expect(paths(at('c', 30), at('a', -5, 3), at('b', 10, 2))).toEqual(['a', 'b', 'c'])
  // Images in one place stay in the order of their numbers when the direction turns.
  expect(paths(at('low', 0, 3), at('second', 10, 2), at('first', 10, 1))).toEqual([
    'first',
    'second',
    'low',
  ])
})

test('groups studies newest first and series by number, and sets repeats apart', () => {
  const made = group([
    instance({ path: 'old', studyUid: 'a', date: '2025-01-01' }),
    instance({ path: 'x', studyUid: 'b', date: '2026-01-01', seriesUid: 'y', seriesNumber: 2 }),
    instance({ path: 'w', studyUid: 'b', date: '2026-01-01', seriesUid: 'z', seriesNumber: 1, sopUid: 'same' }),
    instance({ path: 'again', studyUid: 'b', date: '2026-01-01', seriesUid: 'z', sopUid: 'same' }),
  ])
  expect(made.studies.map((s) => s.series.map((x) => x.instances))).toEqual([
    [['w'], ['x']],
    [['old']],
  ])
  expect(made.duplicates).toEqual(['again'])
})

test('gives the page ids in place of paths', () => {
  const { studies } = group([instance({ path: '/secret/a' })])
  let n = 0
  const page = publish(studies, () => `id${++n}`)
  expect(JSON.stringify(page.studies)).not.toContain('secret')
  expect([...page.paths]).toEqual([[page.studies[0]!.series[0]!.instances[0], '/secret/a']])
})

test.each([
  ['', [0x41, 0xe9], 'A\uFFFD'],
  ['ISO_IR 100', [0xe9, 0x80], 'é\x80'],
  ['ISO_IR 192', [0xc3, 0xa9], 'é'],
  ['ISO_IR 144', [0xc0], 'Р'],
  ['ISO_IR 127', [0xc7], 'ا'],
  ['ISO_IR 101', [0x41, 0xa1], 'A\uFFFD'],
])('decodes the character set %s', (charset, bytes, text) => {
  expect(decode(Uint8Array.from(bytes), charset)).toBe(text)
})

test('makes shown text plain and bounded', () => {
  expect(clean('a\u0000b\nc\u202ed')).toBe('a b c d')
  expect(clean('<b>x</b>')).toBe('<b>x</b>')
  expect(clean('😀'.repeat(400))).toBe('😀'.repeat(limits.MAX_TEXT))
})

test('reads the header fields, explicit and implicit, with their character set', async () => {
  for (const syntax of [undefined, IMPLICIT]) {
    const path = await file(
      'a',
      dicom({
        ...(syntax && { syntax }),
        charset: 'ISO_IR 100',
        patient: Buffer.from('M\xfcller^Ana=x', 'latin1'),
        date: '20260112',
        studyDescription: 'Chest',
        seriesDescription: 'Axial',
        instanceNumber: 7,
        position: [1, 2, 3],
      }),
    )
    expect(await readInstance(path)).toMatchObject({
      patient: 'Müller Ana',
      date: '2026-01-12',
      studyDescription: 'Chest',
      seriesDescription: 'Axial',
      modality: 'CT',
      instanceNumber: 7,
      position: [1, 2, 3],
    })
  }
})

test('reads a header longer than the first read', async () => {
  const path = await file('big', dicom({ padding: limits.HEADER_BYTES * 2 }))
  expect(await readInstance(path)).toMatchObject({ modality: 'CT' })
})

test('gives up on a header longer than the limit', async () => {
  const path = await file('huge', dicom({ padding: limits.MAX_HEADER_BYTES }))
  expect(await readInstance(path)).toBe('unreadable')
})

test('names why each file is skipped', async () => {
  const good = dicom({ sopUid: '1.9' })
  await file('a-good', good)
  await file('b-again', good)
  await file('c.dcm', 'plain text')
  await file('d-empty', '')
  await file('e-no-pixels', dicom({ pixels: false }))
  await file('f-no-rows', dicom({ rows: 0 }))
  await file('g-no-uid', dicom({ studyUid: undefined }))
  await file('h-cut', good.subarray(0, good.length - 4))
  await file('i-cut-early', good.subarray(0, 150))
  await file('j-deflated', dicom({ syntax: '1.2.840.10008.1.2.1.99' }))
  await truncate(await file('k-large', good), limits.MAX_FILE_BYTES + 1)
  // Without the preamble a file is not taken for DICOM.
  await file('l-raw', good.subarray(132))
  expect(await reasons()).toEqual([
    'c.dcm not-dicom',
    'd-empty not-dicom',
    'e-no-pixels no-image',
    'f-no-rows no-image',
    'g-no-uid no-ids',
    'h-cut unreadable',
    'i-cut-early unreadable',
    'j-deflated deflated',
    'k-large too-large',
    'l-raw not-dicom',
    'b-again duplicate',
  ])
  expect((await index()).studies[0]!.series[0]!.instances).toEqual([join(dir, 'a-good')])
})

test('does not follow links or open pipes', async () => {
  await file('sub/a', dicom())
  await symlink(dir, join(dir, 'sub/loop'), 'junction')
  if (process.platform !== 'win32') {
    await symlink(join(dir, 'sub/a'), join(dir, 'sub/link'))
    execFileSync('mkfifo', [join(dir, 'sub/pipe')])
  }
  const result = await index()
  expect(result.studies[0]!.series[0]!.instances).toHaveLength(1)
  expect(result.skipped.map((s) => s.reason)).toEqual(
    process.platform === 'win32' ? ['link'] : ['link', 'link', 'special'],
  )
})

// It writes many files, which can take a slow machine more than the usual 5 s.
test('stops at the depth and file limits and lists a bounded number', { timeout: 30_000 }, async () => {
  await file('1/2/3/deep', dicom())
  await file('1/top', dicom())
  expect(await reasons({ maxDepth: 2 })).toEqual(['3 too-deep'])

  const limited = await index({ maxFiles: 1 })
  expect(limited.truncated).toBe(true)
  expect(limited.studies[0]!.series[0]!.instances).toHaveLength(1)
  expect((await index({ maxFiles: 2 })).truncated).toBe(false)

  await rm(join(dir, '1'), { recursive: true })
  for (let i = 0; i <= limits.MAX_SKIPPED_LISTED; i++) await file(`t${i}`, 'x')
  const many = await index()
  expect(many.skipped).toHaveLength(limits.MAX_SKIPPED_LISTED)
  expect(many.skippedTotal).toBe(limits.MAX_SKIPPED_LISTED + 1)
})

test('counts the files and reports a root that cannot be read', async () => {
  await file('a', dicom())
  await file('b', 'x')
  const seen: number[] = []
  await indexPaths([dir], (n) => seen.push(n))
  expect(seen.at(-1)).toBe(2)
  const missing = await indexPaths([join(dir, 'gone')], () => {})
  expect(missing.unreadable).toBe(true)
  expect((await index()).unreadable).toBe(false)
})

/** A helper process that does what the test says. */
function fake() {
  const listeners: Record<string, (message?: unknown) => void> = {}
  const helper: Helper = {
    postMessage: () => {},
    on: (event: string, listener: (message: never) => void) =>
      void (listeners[event] = listener as (message?: unknown) => void),
    kill: vi.fn(() => true),
  }
  return { helper, send: (m: unknown) => listeners['message']!(m), exit: () => listeners['exit']!() }
}
const found = (path: string) => ({
  result: {
    studies: path ? group([instance({ path })]).studies : [],
    skipped: [],
    skippedTotal: 0,
    truncated: false,
    unreadable: false,
  },
})

test('keeps the open study unless an open succeeds, and ends the helper', async () => {
  let last = fake()
  const session = studySession(() => (last = fake()).helper)
  const run = async (act: (f: ReturnType<typeof fake>) => void) => {
    const result = session.open(['/x'], () => {})
    act(last)
    return result
  }
  const first = await run((f) => f.send(found('/kept')))
  expect(first).toMatchObject({ state: 'done', opened: 1 })
  expect(last.helper.kill).toHaveBeenCalled()
  const id = (first as { studies: ReturnType<typeof publish>['studies'] }).studies[0]!.series[0]!
    .instances[0]!
  expect(session.source(id)).toBe('/kept')

  expect(await run((f) => f.send(found('')))).toMatchObject({ opened: 0 })
  expect(await run((f) => f.exit())).toEqual({ state: 'failed', reason: 'stopped' })
  expect(await run(() => session.cancel())).toEqual({ state: 'cancelled' })
  expect(session.source(id)).toBe('/kept')

  await run((f) => f.send(found('/new')))
  expect(session.source(id)).toBeUndefined()
  session.close()
  expect(session.source(id)).toBeUndefined()
})

test('stops a helper that goes silent, not one that keeps reporting', async () => {
  vi.useFakeTimers()
  let last = fake()
  const session = studySession(() => (last = fake()).helper)
  const counts: number[] = []
  const result = session.open(['/x'], (n) => counts.push(n))
  // A second open while one runs is refused.
  expect(await session.open(['/y'], () => {})).toEqual({ state: 'cancelled' })
  for (let n = 1; n <= 3; n++) {
    await vi.advanceTimersByTimeAsync(limits.FILE_TIMEOUT_MS - 1)
    last.send({ files: n })
  }
  expect(last.helper.kill).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(limits.FILE_TIMEOUT_MS)
  expect(await result).toEqual({ state: 'failed', reason: 'stopped' })
  expect(last.helper.kill).toHaveBeenCalled()
  expect(counts).toEqual([1, 2, 3])
})

test('a late exit of a cancelled helper leaves the next open alone', async () => {
  const made: ReturnType<typeof fake>[] = []
  const session = studySession(() => made[made.push(fake()) - 1]!.helper)
  const first = session.open(['/x'], () => {})
  session.cancel()
  expect(await first).toEqual({ state: 'cancelled' })
  const second = session.open(['/y'], () => {})
  // A killed process reports its end only after the next one has started.
  made[0]!.exit()
  made[1]!.send(found('/new'))
  expect(await second).toMatchObject({ state: 'done', opened: 1 })
})
