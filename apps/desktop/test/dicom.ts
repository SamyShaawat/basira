// Small synthetic DICOM files, built as bytes. None is ever committed.
export const EXPLICIT = '1.2.840.10008.1.2.1'
export const IMPLICIT = '1.2.840.10008.1.2'

/** A value: text, raw bytes, or a number written as unsigned 16-bit. */
export type Value = string | Uint8Array | number | undefined
export type Fields = Partial<{
  studyUid: string
  seriesUid: string
  sopUid: string
  charset: string
  studyDescription: Value
  patient: Value
  date: string
  seriesDescription: Value
  modality: string
  seriesNumber: number
  instanceNumber: number
  position: number[]
  orientation: number[]
  rows: number
  pixels: boolean
  syntax: string
  /** Bytes of a private element before the pixel data, to make the header long. */
  padding: number
}>

const long = new Set(['OB', 'OW', 'UN'])

function element(tag: number, vr: string, value: Value, implicit: boolean): Buffer {
  if (value === undefined) return Buffer.alloc(0)
  let bytes: Buffer
  if (typeof value === 'number') {
    bytes = Buffer.alloc(2)
    bytes.writeUInt16LE(value)
  } else bytes = Buffer.from(value)
  if (bytes.length % 2) bytes = Buffer.concat([bytes, Buffer.from([vr === 'UI' ? 0 : 0x20])])
  const head = Buffer.alloc(!implicit && long.has(vr) ? 12 : 8)
  head.writeUInt16LE(tag >>> 16, 0)
  head.writeUInt16LE(tag & 0xffff, 2)
  if (implicit) head.writeUInt32LE(bytes.length, 4)
  else {
    head.write(vr, 4)
    if (long.has(vr)) head.writeUInt32LE(bytes.length, 8)
    else head.writeUInt16LE(bytes.length, 6)
  }
  return Buffer.concat([head, bytes])
}

let next = 0
export const uid = () => `1.2.826.0.1.3680043.10.999.${Date.now()}.${++next}`

/** A Part 10 file with one 2 by 2 image. `undefined` in a field leaves its element out. */
export function dicom(fields: Fields = {}): Buffer {
  const f = {
    studyUid: '1.2.3.1',
    seriesUid: '1.2.3.1.1',
    sopUid: uid(),
    modality: 'CT',
    rows: 2,
    pixels: true,
    syntax: EXPLICIT,
    ...fields,
  }
  const implicit = f.syntax === IMPLICIT
  const e = (tag: number, vr: string, value: Value) => element(tag, vr, value, implicit)
  const join = (values?: number[]) => values?.join('\\')
  const meta = element(0x00020010, 'UI', f.syntax, false)
  return Buffer.concat([
    Buffer.alloc(128),
    Buffer.from('DICM'),
    meta,
    e(0x00080005, 'CS', f.charset),
    e(0x00080018, 'UI', f.sopUid),
    e(0x00080020, 'DA', f.date),
    e(0x00080060, 'CS', f.modality),
    e(0x00081030, 'LO', f.studyDescription),
    e(0x0008103e, 'LO', f.seriesDescription),
    e(0x00100010, 'PN', f.patient),
    e(0x0020000d, 'UI', f.studyUid),
    e(0x0020000e, 'UI', f.seriesUid),
    e(0x00200011, 'IS', f.seriesNumber?.toString()),
    e(0x00200013, 'IS', f.instanceNumber?.toString()),
    e(0x00200032, 'DS', join(f.position)),
    e(0x00200037, 'DS', join(f.orientation)),
    e(0x00280010, 'US', f.rows),
    e(0x00280011, 'US', 2),
    e(0x00291000, 'OB', f.padding ? new Uint8Array(f.padding) : undefined),
    e(0x7fe00010, 'OW', f.pixels ? new Uint8Array(8) : undefined),
  ])
}

/** A record of a directory: a Referenced File ID, or the fields of one. */
export type DirectoryRecord = string | { file?: string; inUse?: number; type?: string }

/** A DICOMDIR. The offsets between records are left zero: they are not followed by the app. */
export function dicomdir(records: DirectoryRecord[], { undefinedLength = false } = {}): Buffer {
  const e = (tag: number, vr: string, value: Value) => element(tag, vr, value, false)
  const zero = new Uint8Array(4)
  const header = (tag: number, length: number) => {
    const head = Buffer.alloc(8)
    head.writeUInt16LE(tag >>> 16, 0)
    head.writeUInt16LE(tag & 0xffff, 2)
    head.writeUInt32LE(length, 4)
    return head
  }
  const open = 0xffffffff
  const items = records.map((given) => {
    const record = typeof given === 'string' ? { file: given } : given
    const body = Buffer.concat([
      e(0x00041400, 'UL', zero),
      e(0x00041410, 'US', record.inUse ?? 0xffff),
      e(0x00041420, 'UL', zero),
      e(0x00041430, 'CS', record.type ?? (record.file === undefined ? 'PATIENT' : 'IMAGE')),
      e(0x00041500, 'CS', record.file),
    ])
    return undefinedLength
      ? Buffer.concat([header(0xfffee000, open), body, header(0xfffee00d, 0)])
      : Buffer.concat([header(0xfffee000, body.length), body])
  })
  const body = Buffer.concat(items)
  const sequence = Buffer.alloc(12)
  sequence.writeUInt16LE(0x0004, 0)
  sequence.writeUInt16LE(0x1220, 2)
  sequence.write('SQ', 4)
  sequence.writeUInt32LE(undefinedLength ? open : body.length, 8)
  return Buffer.concat([
    Buffer.alloc(128),
    Buffer.from('DICM'),
    element(0x00020002, 'UI', '1.2.840.10008.1.3.10', false),
    element(0x00020010, 'UI', EXPLICIT, false),
    e(0x00041130, 'CS', 'SYNTHETIC'),
    e(0x00041200, 'UL', zero),
    e(0x00041202, 'UL', zero),
    e(0x00041212, 'US', 0),
    sequence,
    body,
    ...(undefinedLength ? [header(0xfffee0dd, 0)] : []),
  ])
}
