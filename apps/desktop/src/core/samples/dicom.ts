// Minimal DICOM Part 10 writer: Explicit VR Little Endian, only the VRs the samples use.
export type Vr = 'CS' | 'DA' | 'TM' | 'LO' | 'PN' | 'UI' | 'SH' | 'ST' | 'DS' | 'IS' | 'US' | 'SS' | 'UL' | 'OB' | 'OW' | 'SQ'
/** [tag as 0xggggeeee, VR, value]; an array of numbers or strings is multi-valued, SQ is always empty. */
export type Element = [number, Vr, string | number | (string | number)[] | Uint8Array]

const encoder = new TextEncoder()

function encodeValue(vr: Vr, value: Element[2]): Uint8Array {
  if (value instanceof Uint8Array) return value
  if (vr === 'US' || vr === 'SS' || vr === 'UL') {
    const numbers = [value].flat() as number[]
    const size = vr === 'UL' ? 4 : 2
    const out = new Uint8Array(numbers.length * size)
    const view = new DataView(out.buffer)
    numbers.forEach((n, i) => (size === 2 ? view.setUint16(i * 2, n, true) : view.setUint32(i * 4, n, true)))
    return out
  }
  // A decimal string holds 16 characters: drop the float noise of computed positions.
  const items = [value].flat().map((v) => (vr === 'DS' && typeof v === 'number' ? Number(v.toFixed(6)) : v))
  const text = encoder.encode(items.join('\\'))
  if (text.length % 2 === 0) return text
  const padded = new Uint8Array(text.length + 1)
  padded.set(text)
  padded[text.length] = vr === 'UI' ? 0 : 32
  return padded
}

function encode(elements: Element[]): Uint8Array {
  const parts = [...elements].sort((a, b) => a[0] - b[0]).map(([tag, vr, value]) => {
    const data = vr === 'SQ' ? new Uint8Array(0) : encodeValue(vr, value)
    const long = vr === 'OB' || vr === 'OW' || vr === 'SQ'
    const header = new Uint8Array(long ? 12 : 8)
    const view = new DataView(header.buffer)
    view.setUint16(0, tag >>> 16, true)
    view.setUint16(2, tag & 0xffff, true)
    header[4] = vr.charCodeAt(0)
    header[5] = vr.charCodeAt(1)
    if (long) view.setUint32(8, data.length, true)
    else view.setUint16(6, data.length, true)
    return [header, data]
  })
  return concat(parts.flat())
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.length
  }
  return out
}

/** A complete Part 10 file. `sopClass` and `sopInstance` also go into the file meta group. */
export function part10(sopClass: string, sopInstance: string, dataset: Element[]): Uint8Array {
  const meta = encode([
    [0x00020001, 'OB', new Uint8Array([0, 1])],
    [0x00020002, 'UI', sopClass],
    [0x00020003, 'UI', sopInstance],
    [0x00020010, 'UI', '1.2.840.10008.1.2.1'],
    [0x00020012, 'UI', '2.25.73019583620194857361029485736102948'],
  ])
  const preamble = new Uint8Array(132)
  preamble.set(encoder.encode('DICM'), 128)
  const full: Element[] = [...dataset, [0x00080016, 'UI', sopClass], [0x00080018, 'UI', sopInstance]]
  return concat([preamble, encode([[0x00020000, 'UL', meta.length]]), meta, encode(full)])
}
