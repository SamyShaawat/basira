import { createHash } from 'node:crypto'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { NODULE, sampleStudies, type SampleFile } from '../src/core/samples'
import { index, type IndexRequest, type IndexResult } from '../src/indexer/read'
import { studySession, type Helper } from '../src/main/open'
import type { OpenResult } from '../src/shared/ipc'

interface Parsed { name: string; text: (tag: string) => string; numbers: (tag: string) => number[]; u16: (tag: string) => number; pixels: Uint8Array }

// A minimal reader of Explicit VR Little Endian, strict about order and lengths.
function parse({ name, bytes }: SampleFile): Parsed {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const ascii = (at: number, n: number) => new TextDecoder().decode(bytes.subarray(at, at + n))
  expect(ascii(128, 4)).toBe('DICM')
  const values = new Map<string, Uint8Array>()
  let at = 132
  let last = ''
  while (at < bytes.length) {
    const tag = [view.getUint16(at, true), view.getUint16(at + 2, true)].map((n) => n.toString(16).padStart(4, '0')).join('')
    const long = ['OB', 'OW', 'SQ'].includes(ascii(at + 4, 2))
    const length = long ? view.getUint32(at + 8, true) : view.getUint16(at + 6, true)
    at += long ? 12 : 8
    expect(tag > last, `${name}: tag ${tag} out of order`).toBe(true)
    expect(length % 2, `${name}: ${tag} has an odd length`).toBe(0)
    if (ascii(at - (long ? 8 : 4), 2) === 'DS') {
      for (const number of ascii(at, length).split('\\')) expect(number.trimEnd().length, `${name}: ${tag} ${number}`).toBeLessThanOrEqual(16)
    }
    expect(at + length, `${name}: ${tag} is truncated`).toBeLessThanOrEqual(bytes.length)
    values.set(tag, bytes.subarray(at, at + length))
    last = tag
    at += length
  }
  const get = (tag: string) => {
    const value = values.get(tag)
    if (!value) throw new Error(`${name}: ${tag} is missing`)
    return value
  }
  const text = (tag: string) => new TextDecoder().decode(get(tag)).split('\0')[0].trimEnd()
  return {
    name,
    text,
    numbers: (tag) => text(tag).split('\\').map(Number),
    u16: (tag) => new DataView(get(tag).buffer, get(tag).byteOffset).getUint16(0, true),
    pixels: get('7fe00010'),
  }
}

const digest = (files: SampleFile[]) => files.map((f) => `${f.name} ${createHash('sha256').update(f.bytes).digest('hex')}`)

describe('sample studies (APP-04)', () => {
  let files: SampleFile[]
  let parsed: Parsed[]
  beforeAll(() => {
    files = sampleStudies()
    parsed = files.map(parse)
  }, 30_000)

  it('has the three studies with their series and image counts', () => {
    const counts = new Map<string, number>()
    for (const p of parsed) {
      const key = [p.text('00081030'), p.text('00080020'), p.text('0008103e'), p.text('00080060')].join(' | ')
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    expect(Object.fromEntries(counts)).toEqual({
      'CT chest (synthetic sample) | 20260112 | Scout | CT': 1,
      'CT chest (synthetic sample) | 20260112 | Axial chest 5 mm (12 key levels) | CT': 12,
      'Chest X-ray PA and lateral (synthetic sample) | 20260105 | Chest PA | DX': 1,
      'Chest X-ray PA and lateral (synthetic sample) | 20260105 | Chest lateral | DX': 1,
      'MRI brain (synthetic sample) | 20251120 | Axial T2 | MR': 6,
    })
    const unique = (tag: string) => new Set(parsed.map((p) => p.text(tag))).size
    expect([unique('0020000d'), unique('0020000e'), unique('00080018')]).toEqual([3, 5, 21])
    expect(new Set(files.map((f) => f.name)).size).toBe(21)
    for (const p of parsed) {
      for (const tag of ['0020000d', '0020000e', '00080018']) expect(p.text(tag)).toMatch(/^2\.25\.[1-9]\d{0,38}$/)
      expect(p.text('00020003')).toBe(p.text('00080018'))
    }
    expect(parsed.filter((p) => p.text('00080008').endsWith('LOCALIZER')).map((p) => p.text('0008103e'))).toEqual(['Scout'])
  })

  it('has as many pixel bytes as rows x columns x 2', () => {
    for (const p of parsed) expect(p.pixels.length, p.name).toBe(p.u16('00280010') * p.u16('00280011') * 2)
    const axial = parsed.filter((p) => p.text('0008103e').startsWith('Axial chest'))
    for (const p of axial) expect([p.u16('00280010'), p.u16('00280011'), p.numbers('00180050')[0]]).toEqual([512, 512, 5])
    const heights = axial.map((p) => p.numbers('00200032')[2])
    expect(heights).toEqual([...heights].sort((a, b) => b - a))
  })

  it('names nobody and says that the images are synthetic', () => {
    for (const p of parsed) {
      expect(p.text('00100010'), p.name).toBe('SAMPLE^SYNTHETIC')
      expect(p.text('00100020')).toBe('SAMPLE')
      expect(p.text('00100030')).toBe('')
      expect(p.text('00080090')).toBe('')
      expect(p.text('00280301')).toBe('NO')
      expect(p.text('00204000')).toContain('No patient')
    }
  })

  it('has the documented nodule in the right lung on CT image 5', () => {
    const slice = parsed.find((p) => p.name === 'ct-1-2-05.dcm')!
    const [x0, y0, z] = slice.numbers('00200032')
    const [spacing] = slice.numbers('00280030')
    expect(z).toBe(NODULE.z)
    expect(NODULE.x).toBeLessThan(0) // negative x is the patient's right
    const view = new DataView(slice.pixels.buffer, slice.pixels.byteOffset)
    const intercept = slice.numbers('00281052')[0]
    const hu = (dx: number, dy: number) => {
      const column = Math.round((NODULE.x + dx - x0) / spacing)
      const row = Math.round((NODULE.y + dy - y0) / spacing)
      return view.getInt16((row * 512 + column) * 2, true) + intercept
    }
    const mean = (radius: number) => {
      let sum = 0
      for (let i = 0; i < 16; i++) sum += hu(radius * Math.cos((i * Math.PI) / 8), radius * Math.sin((i * Math.PI) / 8))
      return sum / 16
    }
    for (const value of [hu(0, 0), mean(2)]) {
      expect(value).toBeGreaterThan(-20)
      expect(value).toBeLessThan(90)
    }
    expect(mean(2.5)).toBeGreaterThan(-100) // still inside: at least 5 mm across
    expect(mean(6.5)).toBeLessThan(-700) // lung all around: less than 13 mm across
  })

  it('shows contrast: blood above liver, liver above chest muscle', () => {
    const at = (name: string, x: number, y: number) => {
      const slice = parsed.find((p) => p.name === name)!
      const [x0, y0] = slice.numbers('00200032')
      const [spacing] = slice.numbers('00280030')
      const view = new DataView(slice.pixels.buffer, slice.pixels.byteOffset)
      const column = Math.round((x - x0) / spacing)
      const row = Math.round((y - y0) / spacing)
      let sum = 0
      for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) sum += view.getInt16(((row + j) * 512 + column + i) * 2, true)
      return sum / 49
    }
    const aorta = at('ct-1-2-08.dcm', 29, 23)
    const liver = at('ct-1-2-11.dcm', -75, -10)
    const muscle = at('ct-1-2-08.dcm', -27, 87)
    expect(aorta).toBeGreaterThan(160)
    expect(aorta).toBeLessThan(200)
    expect(liver).toBeGreaterThan(95)
    expect(liver).toBeLessThan(130)
    expect(muscle).toBeGreaterThan(30)
    expect(muscle).toBeLessThan(90)
  })

  it('gives the same bytes every time', () => {
    expect(digest(sampleStudies())).toEqual(digest(files))
  }, 30_000)
})

/** A reading process that runs what the real one runs, when the test says so. */
function reader() {
  const listeners: Record<string, (message?: unknown) => void> = {}
  let request: IndexRequest
  const helper: Helper = {
    postMessage: (message) => void (request = message as IndexRequest),
    on: (event: string, listener: (message: never) => void) =>
      void (listeners[event] = listener as (message?: unknown) => void),
    kill: vi.fn(() => true),
  }
  return {
    helper,
    // The copy is what crossing the process boundary does.
    finish: async () => {
      const result: IndexResult = await index(request, () => {})
      listeners['message']!({ result: structuredClone(result) })
    },
    exit: () => listeners['exit']!(),
  }
}

describe('opening the samples (APP-04)', () => {
  type Done = Extract<OpenResult, { state: 'done' }>
  const series = (done: Done) => done.studies.flatMap((study) => study.series)
  const ids = (done: Done) => series(done).flatMap((one) => one.instances)

  it('starts the CT at the top of the chest and the MR at the midbrain', async () => {
    const { studies } = await index('samples', () => {})
    const axial = studies[0]!.series[1]!.instances
    expect(axial[0]).toBe('ct-1-2-01.dcm')
    // The file of the nodule.
    expect(axial[4]).toBe('ct-1-2-05.dcm')
    expect(studies[2]!.series[0]!.instances[0]).toBe('mr-3-1-01.dcm')
  }, 30_000)

  it('goes through the helper, gives ids only, and keeps the bytes until close or replacement', async () => {
    let last = reader()
    const session = studySession(() => (last = reader()).helper)
    const open = async (act: (r: ReturnType<typeof reader>) => unknown) => {
      const result = session.open('samples', () => {})
      await act(last)
      return result
    }

    const done = (await open((r) => r.finish())) as Done
    expect(done).toMatchObject({ state: 'done', sample: true, opened: 21, skipped: [], skippedTotal: 0 })
    expect(last.helper.kill).toHaveBeenCalled()
    expect(done.studies).toHaveLength(3)
    expect(series(done)).toHaveLength(5)
    expect(ids(done)).toHaveLength(21)
    expect(JSON.stringify(done)).not.toContain('.dcm')
    const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
    expect(ids(done).map((id) => hash(session.source(id) as Uint8Array)).sort()).toEqual(
      sampleStudies().map((file) => hash(file.bytes)).sort(),
    )

    const first = ids(done)[0]!
    expect(await open((r) => r.exit())).toEqual({ state: 'failed', reason: 'stopped' })
    expect(await open(() => session.cancel())).toEqual({ state: 'cancelled' })
    expect(session.source(first)).toBeInstanceOf(Uint8Array)

    const again = (await open((r) => r.finish())) as Done
    expect(session.source(first)).toBeUndefined()
    const second = ids(again)[0]!
    expect(session.source(second)).toBeInstanceOf(Uint8Array)
    session.close()
    expect(session.source(second)).toBeUndefined()
  }, 60_000)
})
