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
  /** Columns; rows is above. */
  columns: number
  /** Stored values, 16 bits each, row after row. Zeros without them. */
  values: number[]
  /** One compressed frame, encapsulated, instead of the values. */
  frame: Uint8Array
  signed: boolean
  photometric: string
  /** Between rows, then between columns, in mm. */
  spacing: number[]
  /** Window Center and Width; several pairs are allowed. */
  center: number[]
  width: number[]
  intercept: number
  slope: number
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

/** A Part 10 file with one image, 2 by 2 unless said otherwise. `undefined` in a field leaves its element out. */
export function dicom(fields: Fields = {}): Buffer {
  const f = {
    studyUid: '1.2.3.1',
    seriesUid: '1.2.3.1.1',
    sopUid: uid(),
    modality: 'CT',
    rows: 2,
    columns: 2,
    pixels: true,
    syntax: EXPLICIT,
    ...fields,
  }
  const implicit = f.syntax === IMPLICIT
  const e = (tag: number, vr: string, value: Value) => element(tag, vr, value, implicit)
  const join = (values?: number[]) => values?.join('\\')
  const syntax = element(0x00020010, 'UI', f.syntax, false)
  // The length of the meta group is required (PS3.10), and the image reader insists on it.
  const length = Buffer.alloc(4)
  length.writeUInt32LE(syntax.length)
  const meta = Buffer.concat([element(0x00020000, 'UL', length, false), syntax])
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
    e(0x00280002, 'US', 1),
    e(0x00280004, 'CS', f.photometric ?? 'MONOCHROME2'),
    e(0x00280010, 'US', f.rows),
    e(0x00280011, 'US', f.columns),
    e(0x00280030, 'DS', join(f.spacing)),
    e(0x00280100, 'US', 16),
    e(0x00280101, 'US', 16),
    e(0x00280102, 'US', 15),
    e(0x00280103, 'US', f.signed ? 1 : 0),
    e(0x00281050, 'DS', join(f.center)),
    e(0x00281051, 'DS', join(f.width)),
    e(0x00281052, 'DS', f.intercept?.toString()),
    e(0x00281053, 'DS', f.slope?.toString()),
    e(0x00291000, 'OB', f.padding ? new Uint8Array(f.padding) : undefined),
    !f.pixels ? Buffer.alloc(0) : f.frame ? encapsulated(f.frame) : e(0x7fe00010, 'OW', raw(f)),
  ])
}

function raw({ rows = 0, columns = 0, values }: Fields): Buffer {
  if (!values) return Buffer.alloc(rows * columns * 2)
  const bytes = Buffer.alloc(values.length * 2)
  // Two's complement covers signed and unsigned values alike.
  values.forEach((value, i) => bytes.writeUInt16LE(value & 0xffff, i * 2))
  return bytes
}

/** Pixel data of undefined length: an empty offset table, one fragment, the delimiter. */
function encapsulated(frame: Uint8Array): Buffer {
  const even = Buffer.concat([frame, Buffer.alloc(frame.length % 2)])
  const tag = (group: number, element: number, length: number) => {
    const head = Buffer.alloc(8)
    head.writeUInt16LE(group, 0)
    head.writeUInt16LE(element, 2)
    head.writeUInt32LE(length, 4)
    return head
  }
  const start = Buffer.from([0xe0, 0x7f, 0x10, 0, 0x4f, 0x42, 0, 0, 0xff, 0xff, 0xff, 0xff])
  return Buffer.concat([
    start,
    tag(0xfffe, 0xe000, 0),
    tag(0xfffe, 0xe000, even.length),
    even,
    tag(0xfffe, 0xe0dd, 0),
  ])
}
