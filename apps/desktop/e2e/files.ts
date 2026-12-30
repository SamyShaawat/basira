// Readers of exported files that share no code with the app's writers.
import { crc32, inflateRawSync } from 'node:zlib'

/** The files of a ZIP, by its central directory; each is checked against its checksum. */
export function unzip(zip: Buffer): Map<string, Buffer> {
  const end = zip.lastIndexOf('PK\u0005\u0006', undefined, 'latin1')
  if (end < 0) throw new Error('no ZIP')
  const files = new Map<string, Buffer>()
  let at = zip.readUInt32LE(end + 16)
  for (let i = 0; i < zip.readUInt16LE(end + 10); i++) {
    if (zip.readUInt32LE(at) !== 0x02014b50) throw new Error('bad directory')
    const [method, sum, packed, size] = [
      zip.readUInt16LE(at + 10),
      zip.readUInt32LE(at + 16),
      zip.readUInt32LE(at + 20),
      zip.readUInt32LE(at + 24),
    ]
    const name = zip.subarray(at + 46, at + 46 + zip.readUInt16LE(at + 28)).toString()
    const local = zip.readUInt32LE(at + 42)
    if (zip.readUInt32LE(local) !== 0x04034b50) throw new Error('bad entry')
    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28)
    const data = zip.subarray(start, start + packed)
    const content = method === 8 ? inflateRawSync(data) : Buffer.from(data)
    if (content.length !== size || crc32(content) !== sum) throw new Error(`damaged ${name}`)
    files.set(name, content)
    at += 46 + zip.readUInt16LE(at + 28) + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32)
  }
  return files
}

/** Throws unless every tag is closed in order, one root holds all, and every & is an entity. */
export function wellFormed(xml: string): void {
  const open: string[] = []
  let roots = 0
  const body = xml.replace(/^<\?xml[^>]*\?>\s*/, '')
  const rest = body.replace(
    /<(\/?)([\w:.-]+)((?:\s+[\w:.-]+="[^"<]*")*)\s*(\/?)>/g,
    (_, closing: string, name: string, _attributes, empty: string) => {
      if (closing) {
        if (open.pop() !== name) throw new Error(`unexpected </${name}>`)
      } else {
        if (!open.length) roots++
        if (!empty) open.push(name)
      }
      return ''
    },
  )
  if (open.length || roots !== 1 || rest.includes('<')) throw new Error('not well formed')
  if (/&(?!(amp|lt|gt|quot|apos|#\d+);)/.test(xml)) throw new Error('a bare &')
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(xml)) throw new Error('a control character')
}
